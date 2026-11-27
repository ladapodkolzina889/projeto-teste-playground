ALTER FUNCTION public.sync_profile_role_from_user_roles() SET SCHEMA private;
ALTER FUNCTION public.validate_appointment_slot() SET SCHEMA private;
ALTER FUNCTION public.validate_schedule_block() SET SCHEMA private;

REVOKE ALL ON FUNCTION private.sync_profile_role_from_user_roles() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.validate_appointment_slot() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.validate_schedule_block() FROM PUBLIC, anon, authenticated, service_role;

ALTER FUNCTION public.book_appointment(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) SET SCHEMA private;
ALTER FUNCTION public.cancel_appointment(UUID) SET SCHEMA private;
ALTER FUNCTION public.get_available_slots(UUID, DATE) SET SCHEMA private;

CREATE FUNCTION public.book_appointment(
  p_pet_id UUID,
  p_service_id UUID,
  p_appointment_date TIMESTAMPTZ,
  p_visit_address TEXT DEFAULT NULL,
  p_symptoms_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE SQL
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
  SELECT private.book_appointment(
    p_pet_id,
    p_service_id,
    p_appointment_date,
    p_visit_address,
    p_symptoms_notes
  );
$$;

CREATE FUNCTION public.cancel_appointment(p_appointment_id UUID)
RETURNS VOID
LANGUAGE SQL
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
  SELECT private.cancel_appointment(p_appointment_id);
$$;

CREATE FUNCTION public.get_available_slots(p_service_id UUID, p_day DATE)
RETURNS TABLE (slot_start TIMESTAMPTZ)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = public, private, pg_temp
AS $$
  SELECT * FROM private.get_available_slots(p_service_id, p_day);
$$;

REVOKE EXECUTE ON FUNCTION public.book_appointment(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_appointment(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_available_slots(UUID, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.book_appointment(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_appointment(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_available_slots(UUID, DATE) TO authenticated, service_role;