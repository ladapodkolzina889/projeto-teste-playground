-- 1. Novos campos em pets
ALTER TABLE public.pets
  ADD COLUMN patient_status text NOT NULL DEFAULT 'active'
    CONSTRAINT pets_patient_status_check CHECK (patient_status IN ('active', 'archived', 'deceased')),
  ADD COLUMN clinical_status text NOT NULL DEFAULT 'unknown'
    CONSTRAINT pets_clinical_status_check CHECK (clinical_status IN ('healthy', 'observation', 'treatment', 'recovery', 'chronic', 'unknown')),
  ADD COLUMN deceased_at date,
  ADD COLUMN archived_at timestamptz;

CREATE INDEX pets_patient_status_idx ON public.pets (patient_status);

-- 2. Histórico das alterações de estado
CREATE TABLE public.pet_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id uuid NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  change_type text NOT NULL CONSTRAINT pet_status_history_change_type_check CHECK (change_type IN ('patient', 'clinical')),
  previous_status text NOT NULL,
  new_status text NOT NULL,
  notes text,
  changed_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX pet_status_history_pet_id_idx ON public.pet_status_history (pet_id, created_at DESC);
CREATE INDEX pet_status_history_changed_by_idx ON public.pet_status_history (changed_by);

GRANT SELECT ON public.pet_status_history TO authenticated;
GRANT ALL ON public.pet_status_history TO service_role;

ALTER TABLE public.pet_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clients can view status history of their pets and vets can view all"
ON public.pet_status_history FOR SELECT TO authenticated
USING (
  (SELECT private.has_role((SELECT auth.uid()), 'vet'::public.app_role))
  OR EXISTS (
    SELECT 1 FROM public.pets
    WHERE pets.id = pet_status_history.pet_id AND pets.owner_id = (SELECT auth.uid())
  )
);

-- 3. Proteção dos novos campos: pedidos diretos da API (authenticated/anon) nunca os alteram.
CREATE FUNCTION private.guard_pet_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  -- As operações protegidas correm como dono da função; a API corre como authenticated/anon.
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.patient_status := 'active';
    NEW.clinical_status := 'unknown';
    NEW.deceased_at := NULL;
    NEW.archived_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.patient_status IS DISTINCT FROM OLD.patient_status
    OR NEW.clinical_status IS DISTINCT FROM OLD.clinical_status
    OR NEW.deceased_at IS DISTINCT FROM OLD.deceased_at
    OR NEW.archived_at IS DISTINCT FROM OLD.archived_at THEN
    RAISE EXCEPTION 'O estado do paciente só pode ser alterado pela equipa veterinária na ficha clínica.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_pet_status() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER pets_guard_status
BEFORE INSERT OR UPDATE ON public.pets
FOR EACH ROW EXECUTE FUNCTION private.guard_pet_status();

-- 4. Operações protegidas (só veterinários, validados em user_roles)
CREATE FUNCTION private.set_pet_clinical_status(p_pet_id uuid, p_status text, p_notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  pet_row public.pets%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(), 'vet'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso reservado a veterinários.';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('healthy', 'observation', 'treatment', 'recovery', 'chronic', 'unknown') THEN
    RAISE EXCEPTION 'Estado clínico inválido.';
  END IF;

  SELECT * INTO pet_row FROM public.pets WHERE id = p_pet_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paciente não encontrado.';
  END IF;

  IF pet_row.patient_status = 'deceased' THEN
    RAISE EXCEPTION 'Não é possível alterar o estado clínico de um paciente falecido.';
  END IF;

  IF pet_row.clinical_status = p_status THEN
    RAISE EXCEPTION 'O paciente já tem este estado clínico.';
  END IF;

  UPDATE public.pets SET clinical_status = p_status WHERE id = p_pet_id;

  INSERT INTO public.pet_status_history (pet_id, change_type, previous_status, new_status, notes, changed_by)
  VALUES (p_pet_id, 'clinical', pet_row.clinical_status, p_status, NULLIF(trim(COALESCE(p_notes, '')), ''), auth.uid());
END;
$$;

CREATE FUNCTION private.set_pet_patient_status(p_pet_id uuid, p_status text, p_deceased_at date DEFAULT NULL, p_notes text DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  pet_row public.pets%ROWTYPE;
  cancelled_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(), 'vet'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso reservado a veterinários.';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('archived', 'deceased') THEN
    RAISE EXCEPTION 'Estado do paciente inválido.';
  END IF;

  SELECT * INTO pet_row FROM public.pets WHERE id = p_pet_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paciente não encontrado.';
  END IF;

  IF pet_row.patient_status = 'deceased' THEN
    RAISE EXCEPTION 'O falecimento deste paciente já está registado.';
  END IF;

  IF p_status = 'archived' THEN
    IF pet_row.patient_status <> 'active' THEN
      RAISE EXCEPTION 'Só é possível arquivar pacientes ativos.';
    END IF;
    UPDATE public.pets SET patient_status = 'archived', archived_at = now() WHERE id = p_pet_id;
  ELSE
    IF p_deceased_at IS NULL THEN
      RAISE EXCEPTION 'Indique a data de falecimento.';
    END IF;
    IF p_deceased_at > (now() AT TIME ZONE 'Europe/Lisbon')::date THEN
      RAISE EXCEPTION 'A data de falecimento não pode ser futura.';
    END IF;
    IF pet_row.birth_date IS NOT NULL AND p_deceased_at < pet_row.birth_date THEN
      RAISE EXCEPTION 'A data de falecimento não pode ser anterior à data de nascimento.';
    END IF;
    UPDATE public.pets SET patient_status = 'deceased', deceased_at = p_deceased_at WHERE id = p_pet_id;
  END IF;

  -- Consultas futuras ainda ativas são canceladas na mesma transação; as anteriores ficam intactas.
  UPDATE public.appointments
  SET status = 'cancelled'
  WHERE pet_id = p_pet_id
    AND appointment_date > now()
    AND status IN ('pending', 'confirmed');
  GET DIAGNOSTICS cancelled_count = ROW_COUNT;

  INSERT INTO public.pet_status_history (pet_id, change_type, previous_status, new_status, notes, changed_by)
  VALUES (p_pet_id, 'patient', pet_row.patient_status, p_status, NULLIF(trim(COALESCE(p_notes, '')), ''), auth.uid());

  RETURN cancelled_count;
END;
$$;

CREATE FUNCTION private.reactivate_pet(p_pet_id uuid, p_notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  pet_row public.pets%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(), 'vet'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso reservado a veterinários.';
  END IF;

  SELECT * INTO pet_row FROM public.pets WHERE id = p_pet_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paciente não encontrado.';
  END IF;

  IF pet_row.patient_status = 'deceased' THEN
    RAISE EXCEPTION 'Um paciente falecido não pode ser reativado.';
  END IF;
  IF pet_row.patient_status <> 'archived' THEN
    RAISE EXCEPTION 'Só é possível reativar pacientes arquivados.';
  END IF;

  UPDATE public.pets SET patient_status = 'active', archived_at = NULL WHERE id = p_pet_id;

  INSERT INTO public.pet_status_history (pet_id, change_type, previous_status, new_status, notes, changed_by)
  VALUES (p_pet_id, 'patient', 'archived', 'active', NULLIF(trim(COALESCE(p_notes, '')), ''), auth.uid());
END;
$$;

REVOKE ALL ON FUNCTION private.set_pet_clinical_status(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.set_pet_patient_status(uuid, text, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.reactivate_pet(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.set_pet_clinical_status(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.set_pet_patient_status(uuid, text, date, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.reactivate_pet(uuid, text) TO authenticated, service_role;

CREATE FUNCTION public.set_pet_clinical_status(p_pet_id uuid, p_status text, p_notes text DEFAULT NULL)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
  SELECT private.set_pet_clinical_status(p_pet_id, p_status, p_notes);
$$;

CREATE FUNCTION public.set_pet_patient_status(p_pet_id uuid, p_status text, p_deceased_at date DEFAULT NULL, p_notes text DEFAULT NULL)
RETURNS integer
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
  SELECT private.set_pet_patient_status(p_pet_id, p_status, p_deceased_at, p_notes);
$$;

CREATE FUNCTION public.reactivate_pet(p_pet_id uuid, p_notes text DEFAULT NULL)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
  SELECT private.reactivate_pet(p_pet_id, p_notes);
$$;

REVOKE EXECUTE ON FUNCTION public.set_pet_clinical_status(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_pet_patient_status(uuid, text, date, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reactivate_pet(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_pet_clinical_status(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_pet_patient_status(uuid, text, date, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reactivate_pet(uuid, text) TO authenticated, service_role;

-- 5. Marcações: animais arquivados ou falecidos não recebem novas consultas.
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

  -- Animais arquivados ou falecidos: sem consultas novas, reagendadas, transferidas ou reativadas.
  IF (
      TG_OP = 'INSERT'
      OR NEW.appointment_date IS DISTINCT FROM OLD.appointment_date
      OR NEW.pet_id IS DISTINCT FROM OLD.pet_id
      OR OLD.status IS NOT DISTINCT FROM 'cancelled'
    )
    AND EXISTS (
      SELECT 1 FROM public.pets
      WHERE id = NEW.pet_id AND patient_status <> 'active'
    ) THEN
    RAISE EXCEPTION 'Este animal já não pode ter novas marcações.';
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

-- 6. Sem eliminação definitiva de animais (as relações usam ON DELETE CASCADE).
DROP POLICY "Clients can delete their pets and vets can delete all pets" ON public.pets;
REVOKE DELETE ON public.pets FROM authenticated, anon;