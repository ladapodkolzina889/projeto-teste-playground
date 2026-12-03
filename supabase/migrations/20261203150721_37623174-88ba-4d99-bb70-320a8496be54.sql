-- 1. Feriados nacionais calculados (fixos e móveis)
CREATE OR REPLACE FUNCTION private.easter_sunday(p_year integer)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'pg_temp'
AS $$
DECLARE
  a integer := p_year % 19;
  b integer := p_year / 100;
  c integer := p_year % 100;
  d integer := b / 4;
  e integer := b % 4;
  f integer := (b + 8) / 25;
  g integer := (b - f + 1) / 3;
  h integer := (19 * a + b - d - g + 15) % 30;
  i integer := c / 4;
  k integer := c % 4;
  l integer := (32 + 2 * e + 2 * i - h - k) % 7;
  m integer := (a + 11 * h + 22 * l) / 451;
BEGIN
  RETURN make_date(p_year, (h + l - 7 * m + 114) / 31, ((h + l - 7 * m + 114) % 31) + 1);
END;
$$;

CREATE OR REPLACE FUNCTION private.national_holiday_name(p_day date)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'pg_temp'
AS $$
DECLARE
  easter date := private.easter_sunday(EXTRACT(YEAR FROM p_day)::integer);
BEGIN
  RETURN CASE
    WHEN p_day = easter - 47 THEN 'Carnaval'
    WHEN p_day = easter - 2 THEN 'Sexta-feira Santa'
    WHEN p_day = easter THEN 'Domingo de Páscoa'
    WHEN p_day = easter + 60 THEN 'Corpo de Deus'
    ELSE CASE to_char(p_day, 'MM-DD')
      WHEN '01-01' THEN 'Ano Novo'
      WHEN '04-25' THEN 'Dia da Liberdade'
      WHEN '05-01' THEN 'Dia do Trabalhador'
      WHEN '06-10' THEN 'Dia de Portugal'
      WHEN '08-15' THEN 'Assunção de Nossa Senhora'
      WHEN '10-05' THEN 'Implantação da República'
      WHEN '11-01' THEN 'Dia de Todos os Santos'
      WHEN '12-01' THEN 'Restauração da Independência'
      WHEN '12-08' THEN 'Imaculada Conceição'
      WHEN '12-25' THEN 'Natal'
      ELSE NULL
    END
  END;
END;
$$;

REVOKE ALL ON FUNCTION private.easter_sunday(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.national_holiday_name(date) FROM PUBLIC, anon, authenticated;

-- 2. Exceções: abrir num feriado ('open') ou encerrar num dia extra ('closed')
CREATE TABLE public.clinic_day_exceptions (
  day date PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('open', 'closed')),
  name text,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX clinic_day_exceptions_created_by_idx ON public.clinic_day_exceptions (created_by);

GRANT SELECT, INSERT, DELETE ON public.clinic_day_exceptions TO authenticated;
GRANT ALL ON public.clinic_day_exceptions TO service_role;

ALTER TABLE public.clinic_day_exceptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vets can view day exceptions" ON public.clinic_day_exceptions
  FOR SELECT TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'vet'::public.app_role)));

CREATE POLICY "Vets can create day exceptions" ON public.clinic_day_exceptions
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_role((SELECT auth.uid()), 'vet'::public.app_role))
    AND created_by = (SELECT auth.uid())
  );

CREATE POLICY "Vets can delete day exceptions" ON public.clinic_day_exceptions
  FOR DELETE TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'vet'::public.app_role)));

CREATE OR REPLACE FUNCTION private.validate_clinic_day_exception()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  holiday text := private.national_holiday_name(NEW.day);
BEGIN
  IF NOT private.has_role(auth.uid(), 'vet') THEN
    RAISE EXCEPTION 'Apenas veterinários podem gerir feriados e exceções.';
  END IF;

  NEW.created_by := auth.uid();
  NEW.name := NULLIF(trim(COALESCE(NEW.name, '')), '');

  IF NEW.day < (now() AT TIME ZONE 'Europe/Lisbon')::date THEN
    RAISE EXCEPTION 'Escolha um dia a partir de hoje.';
  END IF;

  IF NEW.kind = 'open' THEN
    IF holiday IS NULL THEN
      RAISE EXCEPTION 'Este dia não é feriado nacional.';
    END IF;
    NEW.name := NULL;
    RETURN NEW;
  END IF;

  IF holiday IS NOT NULL THEN
    RAISE EXCEPTION 'Este dia já é feriado nacional.';
  END IF;

  IF NEW.name IS NULL THEN
    RAISE EXCEPTION 'Indique o nome do dia de encerramento.';
  END IF;

  PERFORM pg_advisory_xact_lock(734921, 17);

  IF EXISTS (
    SELECT 1 FROM public.appointments AS appointment
    WHERE appointment.status IS DISTINCT FROM 'cancelled'
      AND (appointment.appointment_date AT TIME ZONE 'Europe/Lisbon')::date = NEW.day
  ) THEN
    RAISE EXCEPTION 'Existem consultas neste dia. Trate delas antes de encerrar a clínica.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_clinic_day_exception() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER clinic_day_exceptions_validate
  BEFORE INSERT OR UPDATE ON public.clinic_day_exceptions
  FOR EACH ROW EXECUTE FUNCTION private.validate_clinic_day_exception();

-- 3. Fonte única: nome do encerramento de um dia, ou NULL quando a clínica funciona
CREATE OR REPLACE FUNCTION private.day_closure(p_day date)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.clinic_day_exceptions WHERE day = p_day AND kind = 'open'
    ) THEN NULL
    ELSE COALESCE(
      (SELECT name FROM public.clinic_day_exceptions WHERE day = p_day AND kind = 'closed'),
      private.national_holiday_name(p_day)
    )
  END;
$$;

REVOKE ALL ON FUNCTION private.day_closure(date) FROM PUBLIC, anon, authenticated;

-- 4. Lista de encerramentos e exceções de um intervalo (sem dados pessoais)
CREATE OR REPLACE FUNCTION private.get_closures(p_from date, p_to date)
RETURNS TABLE(day date, name text, kind text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 800 THEN
    RAISE EXCEPTION 'Intervalo de datas inválido.';
  END IF;

  RETURN QUERY
  SELECT
    calendar.day_value,
    CASE WHEN exception.kind = 'closed' THEN exception.name ELSE holiday.name END,
    CASE
      WHEN exception.kind = 'open' THEN 'open'
      WHEN exception.kind = 'closed' THEN 'extra'
      ELSE 'holiday'
    END::text
  FROM generate_series(0, p_to - p_from) AS offset_days(n)
  CROSS JOIN LATERAL (SELECT (p_from + offset_days.n) AS day_value) AS calendar
  CROSS JOIN LATERAL (SELECT private.national_holiday_name(calendar.day_value) AS name) AS holiday
  LEFT JOIN public.clinic_day_exceptions AS exception ON exception.day = calendar.day_value
  WHERE holiday.name IS NOT NULL OR exception.day IS NOT NULL
  ORDER BY calendar.day_value;
END;
$$;

REVOKE ALL ON FUNCTION private.get_closures(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_closures(date, date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_closures(p_from date, p_to date)
RETURNS TABLE(day date, name text, kind text)
LANGUAGE sql
STABLE
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
  SELECT * FROM private.get_closures(p_from, p_to);
$$;

REVOKE ALL ON FUNCTION public.get_closures(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_closures(date, date) TO authenticated, service_role;

-- 5. Cálculo das vagas: igual ao anterior, mas sem dias encerrados
CREATE OR REPLACE FUNCTION private.compute_slots(p_service_id uuid, p_from date, p_to date)
 RETURNS TABLE(slot_start timestamp with time zone, is_available boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  service_duration INTEGER;
BEGIN
  SELECT COALESCE(duration_minutes, 30) INTO service_duration
  FROM public.services
  WHERE id = p_service_id;

  IF NOT FOUND OR service_duration < 1 OR service_duration > 480 THEN
    RAISE EXCEPTION 'Serviço inválido.';
  END IF;

  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 30 THEN
    RAISE EXCEPTION 'Intervalo de datas inválido.';
  END IF;

  RETURN QUERY
  SELECT
    slot.candidate,
    (
      slot.candidate > now()
      AND NOT EXISTS (
        SELECT 1
        FROM public.appointments AS appointment
        JOIN public.services AS service ON service.id = appointment.service_id
        WHERE appointment.status <> 'cancelled'
          AND tstzrange(
            appointment.appointment_date,
            appointment.appointment_date + make_interval(mins => COALESCE(service.duration_minutes, 30)),
            '[)'
          ) && tstzrange(slot.candidate, slot.candidate + make_interval(mins => service_duration), '[)')
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.schedule_blocks AS block
        WHERE tstzrange(block.starts_at, block.ends_at, '[)')
          && tstzrange(slot.candidate, slot.candidate + make_interval(mins => service_duration), '[)')
      )
    )
  FROM (
    SELECT series.candidate
    FROM generate_series(0, p_to - p_from) AS offset_days(n)
    CROSS JOIN LATERAL (SELECT (p_from + offset_days.n) AS day_value) AS calendar_day
    CROSS JOIN LATERAL (
      SELECT CASE
        WHEN EXTRACT(ISODOW FROM calendar_day.day_value) <= 5 THEN TIME '19:00'
        WHEN EXTRACT(ISODOW FROM calendar_day.day_value) = 6 THEN TIME '13:00'
        ELSE NULL
      END AS closing_time
    ) AS hours
    CROSS JOIN LATERAL generate_series(
      (calendar_day.day_value::timestamp + TIME '09:00') AT TIME ZONE 'Europe/Lisbon',
      (calendar_day.day_value::timestamp + hours.closing_time) AT TIME ZONE 'Europe/Lisbon'
        - make_interval(mins => service_duration),
      INTERVAL '30 minutes'
    ) AS series(candidate)
    WHERE hours.closing_time IS NOT NULL
      AND private.day_closure(calendar_day.day_value) IS NULL
  ) AS slot
  ORDER BY slot.candidate;
END;
$function$;

-- 6. Validação das marcações: igual à anterior, mais a recusa em dias encerrados
CREATE OR REPLACE FUNCTION private.validate_appointment_slot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  service_duration INTEGER;
  service_name TEXT;
  local_start TIMESTAMP;
  weekday INTEGER;
  opening_time TIME;
  closing_time TIME;
  appointment_end TIMESTAMPTZ;
  closure_name TEXT;
BEGIN
  SELECT duration_minutes, name
  INTO service_duration, service_name
  FROM public.services
  WHERE id = NEW.service_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Serviço inválido.';
  END IF;

  service_duration := COALESCE(service_duration, 30);
  IF service_duration < 1 OR service_duration > 480 THEN
    RAISE EXCEPTION 'Duração do serviço inválida.';
  END IF;

  NEW.is_home_visit := lower(trim(service_name)) = 'domicílios';
  IF NEW.is_home_visit AND NULLIF(trim(COALESCE(NEW.visit_address, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Indique a morada para a consulta ao domicílio.';
  END IF;

  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
    AND NEW.appointment_date IS NOT DISTINCT FROM OLD.appointment_date
    AND NEW.service_id IS NOT DISTINCT FROM OLD.service_id
    AND OLD.status IS NOT DISTINCT FROM 'cancelled' THEN
    RETURN NEW;
  END IF;

  local_start := NEW.appointment_date AT TIME ZONE 'Europe/Lisbon';

  -- Dias encerrados (feriados e encerramentos extra): só em marcações novas ou com nova data.
  IF TG_OP = 'INSERT' OR NEW.appointment_date IS DISTINCT FROM OLD.appointment_date THEN
    closure_name := private.day_closure(local_start::date);
    IF closure_name IS NOT NULL THEN
      RAISE EXCEPTION 'A clínica está encerrada neste dia (%).', closure_name;
    END IF;
  END IF;

  weekday := EXTRACT(ISODOW FROM local_start);
  opening_time := CASE WHEN weekday <= 5 THEN TIME '09:00' ELSE TIME '09:00' END;
  closing_time := CASE
    WHEN weekday <= 5 THEN TIME '19:00'
    WHEN weekday = 6 THEN TIME '13:00'
    ELSE NULL
  END;

  IF closing_time IS NULL
    OR local_start::time < opening_time
    OR (local_start::time + make_interval(mins => service_duration)) > closing_time THEN
    RAISE EXCEPTION 'A hora escolhida está fora do horário de atendimento.';
  END IF;

  IF EXTRACT(MINUTE FROM local_start)::integer % 30 <> 0
    OR EXTRACT(SECOND FROM local_start) <> 0 THEN
    RAISE EXCEPTION 'As consultas começam à hora certa ou à meia hora.';
  END IF;

  IF NEW.appointment_date <= now()
    AND (TG_OP = 'INSERT' OR NEW.appointment_date IS DISTINCT FROM OLD.appointment_date) THEN
    RAISE EXCEPTION 'Escolha uma data e hora futuras.';
  END IF;

  PERFORM pg_advisory_xact_lock(734921, 17);
  appointment_end := NEW.appointment_date + make_interval(mins => service_duration);

  IF EXISTS (
    SELECT 1
    FROM public.appointments AS existing
    JOIN public.services AS service ON service.id = existing.service_id
    WHERE existing.id <> NEW.id
      AND existing.status <> 'cancelled'
      AND tstzrange(
        existing.appointment_date,
        existing.appointment_date + make_interval(mins => COALESCE(service.duration_minutes, 30)),
        '[)'
      ) && tstzrange(NEW.appointment_date, appointment_end, '[)')
  ) THEN
    RAISE EXCEPTION 'Este horário já não está disponível.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.schedule_blocks AS block
    WHERE tstzrange(block.starts_at, block.ends_at, '[)')
      && tstzrange(NEW.appointment_date, appointment_end, '[)')
  ) THEN
    RAISE EXCEPTION 'Este horário está bloqueado pela clínica.';
  END IF;

  RETURN NEW;
END;
$function$;