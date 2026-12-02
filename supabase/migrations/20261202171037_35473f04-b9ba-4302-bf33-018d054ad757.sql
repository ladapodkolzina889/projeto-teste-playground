CREATE FUNCTION private.compute_slots(p_service_id uuid, p_from date, p_to date)
RETURNS TABLE(slot_start timestamptz, is_available boolean)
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
  ) AS slot
  ORDER BY slot.candidate;
END;
$function$;

REVOKE ALL ON FUNCTION private.compute_slots(uuid, date, date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.get_available_slots(p_service_id uuid, p_day date)
RETURNS TABLE(slot_start timestamp with time zone)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão.';
  END IF;

  RETURN QUERY
  SELECT computed.slot_start
  FROM private.compute_slots(p_service_id, p_day, p_day) AS computed
  WHERE computed.is_available
  ORDER BY computed.slot_start;
END;
$function$;

CREATE FUNCTION private.get_public_availability(p_service_id uuid, p_from date, p_to date)
RETURNS TABLE(slot_start timestamptz, status text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  today_lisbon DATE := (now() AT TIME ZONE 'Europe/Lisbon')::date;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 30 THEN
    RAISE EXCEPTION 'Intervalo de datas inválido.';
  END IF;

  IF p_from < today_lisbon OR p_to > today_lisbon + 90 THEN
    RAISE EXCEPTION 'Datas fora do período de consulta.';
  END IF;

  RETURN QUERY
  SELECT
    computed.slot_start,
    CASE WHEN computed.is_available THEN 'available' ELSE 'unavailable' END::text
  FROM private.compute_slots(p_service_id, p_from, p_to) AS computed
  ORDER BY computed.slot_start;
END;
$function$;

REVOKE ALL ON FUNCTION private.get_public_availability(uuid, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.get_public_availability(uuid, date, date) TO service_role;

CREATE FUNCTION public.get_public_availability(p_service_id uuid, p_from date, p_to date)
RETURNS TABLE(slot_start timestamptz, status text)
LANGUAGE sql
STABLE
SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
  SELECT * FROM private.get_public_availability(p_service_id, p_from, p_to);
$function$;

REVOKE ALL ON FUNCTION public.get_public_availability(uuid, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_availability(uuid, date, date) TO service_role;