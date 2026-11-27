CREATE TABLE public.schedule_blocks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  reason TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT schedule_blocks_valid_range CHECK (ends_at > starts_at)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedule_blocks TO authenticated;
GRANT ALL ON public.schedule_blocks TO service_role;

ALTER TABLE public.schedule_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vets can view schedule blocks"
ON public.schedule_blocks FOR SELECT TO authenticated
USING ((SELECT private.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Vets can create schedule blocks"
ON public.schedule_blocks FOR INSERT TO authenticated
WITH CHECK (
  (SELECT private.has_role((SELECT auth.uid()), 'vet'))
  AND created_by = (SELECT auth.uid())
);

CREATE POLICY "Vets can update schedule blocks"
ON public.schedule_blocks FOR UPDATE TO authenticated
USING ((SELECT private.has_role((SELECT auth.uid()), 'vet')))
WITH CHECK (
  (SELECT private.has_role((SELECT auth.uid()), 'vet'))
  AND created_by = (SELECT auth.uid())
);

CREATE POLICY "Vets can delete schedule blocks"
ON public.schedule_blocks FOR DELETE TO authenticated
USING ((SELECT private.has_role((SELECT auth.uid()), 'vet')));

CREATE INDEX schedule_blocks_range_idx ON public.schedule_blocks (starts_at, ends_at);
CREATE INDEX schedule_blocks_created_by_idx ON public.schedule_blocks (created_by);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

CREATE TRIGGER schedule_blocks_set_updated_at
BEFORE UPDATE ON public.schedule_blocks
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.sync_profile_role_from_user_roles()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  affected_user_id UUID := COALESCE(NEW.user_id, OLD.user_id);
BEGIN
  UPDATE public.profiles
  SET role = CASE
    WHEN EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = affected_user_id AND role = 'vet'
    ) THEN 'vet'
    ELSE 'client'
  END
  WHERE id = affected_user_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER user_roles_sync_profile_role
AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_role_from_user_roles();

CREATE OR REPLACE FUNCTION public.validate_appointment_slot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  service_duration INTEGER;
  service_name TEXT;
  local_start TIMESTAMP;
  weekday INTEGER;
  opening_time TIME;
  closing_time TIME;
  appointment_end TIMESTAMPTZ;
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
$$;

CREATE TRIGGER appointments_validate_slot
BEFORE INSERT OR UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.validate_appointment_slot();

CREATE OR REPLACE FUNCTION public.validate_schedule_block()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'vet') THEN
    RAISE EXCEPTION 'Apenas veterinários podem bloquear horários.';
  END IF;

  NEW.created_by := auth.uid();

  IF NEW.ends_at <= NEW.starts_at THEN
    RAISE EXCEPTION 'O fim do bloqueio deve ser posterior ao início.';
  END IF;

  IF NEW.starts_at <= now()
    AND (TG_OP = 'INSERT' OR NEW.starts_at IS DISTINCT FROM OLD.starts_at) THEN
    RAISE EXCEPTION 'Escolha um horário futuro para bloquear.';
  END IF;

  PERFORM pg_advisory_xact_lock(734921, 17);

  IF EXISTS (
    SELECT 1
    FROM public.appointments AS appointment
    JOIN public.services AS service ON service.id = appointment.service_id
    WHERE appointment.status <> 'cancelled'
      AND tstzrange(
        appointment.appointment_date,
        appointment.appointment_date + make_interval(mins => COALESCE(service.duration_minutes, 30)),
        '[)'
      ) && tstzrange(NEW.starts_at, NEW.ends_at, '[)')
  ) THEN
    RAISE EXCEPTION 'Existem consultas neste período. Cancele-as antes de bloquear o horário.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.schedule_blocks AS block
    WHERE block.id <> NEW.id
      AND tstzrange(block.starts_at, block.ends_at, '[)')
        && tstzrange(NEW.starts_at, NEW.ends_at, '[)')
  ) THEN
    RAISE EXCEPTION 'Já existe um bloqueio neste período.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER schedule_blocks_validate
BEFORE INSERT OR UPDATE ON public.schedule_blocks
FOR EACH ROW EXECUTE FUNCTION public.validate_schedule_block();

CREATE OR REPLACE FUNCTION public.book_appointment(
  p_pet_id UUID,
  p_service_id UUID,
  p_appointment_date TIMESTAMPTZ,
  p_visit_address TEXT DEFAULT NULL,
  p_symptoms_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  new_appointment_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.pets
    WHERE id = p_pet_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Animal inválido.';
  END IF;

  INSERT INTO public.appointments (
    pet_id,
    client_id,
    service_id,
    appointment_date,
    status,
    visit_address,
    symptoms_notes
  ) VALUES (
    p_pet_id,
    auth.uid(),
    p_service_id,
    p_appointment_date,
    'pending',
    NULLIF(trim(COALESCE(p_visit_address, '')), ''),
    NULLIF(trim(COALESCE(p_symptoms_notes, '')), '')
  )
  RETURNING id INTO new_appointment_id;

  RETURN new_appointment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_appointment(p_appointment_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  appointment_row public.appointments%ROWTYPE;
BEGIN
  SELECT * INTO appointment_row
  FROM public.appointments
  WHERE id = p_appointment_id AND client_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Marcação não encontrada.';
  END IF;

  IF appointment_row.appointment_date <= now() THEN
    RAISE EXCEPTION 'Só é possível cancelar consultas futuras.';
  END IF;

  IF appointment_row.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Esta marcação já não pode ser cancelada.';
  END IF;

  UPDATE public.appointments
  SET status = 'cancelled'
  WHERE id = p_appointment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_available_slots(p_service_id UUID, p_day DATE)
RETURNS TABLE (slot_start TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  service_duration INTEGER;
  weekday INTEGER := EXTRACT(ISODOW FROM p_day);
  closing_time TIME;
  candidate TIMESTAMPTZ;
  last_start TIMESTAMPTZ;
  candidate_end TIMESTAMPTZ;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão.';
  END IF;

  SELECT COALESCE(duration_minutes, 30) INTO service_duration
  FROM public.services
  WHERE id = p_service_id;

  IF NOT FOUND OR service_duration < 1 OR service_duration > 480 THEN
    RAISE EXCEPTION 'Serviço inválido.';
  END IF;

  closing_time := CASE
    WHEN weekday <= 5 THEN TIME '19:00'
    WHEN weekday = 6 THEN TIME '13:00'
    ELSE NULL
  END;

  IF closing_time IS NULL THEN
    RETURN;
  END IF;

  candidate := (p_day::timestamp + TIME '09:00') AT TIME ZONE 'Europe/Lisbon';
  last_start := (p_day::timestamp + closing_time) AT TIME ZONE 'Europe/Lisbon'
    - make_interval(mins => service_duration);

  WHILE candidate <= last_start LOOP
    candidate_end := candidate + make_interval(mins => service_duration);

    IF candidate > now()
      AND NOT EXISTS (
        SELECT 1
        FROM public.appointments AS appointment
        JOIN public.services AS service ON service.id = appointment.service_id
        WHERE appointment.status <> 'cancelled'
          AND tstzrange(
            appointment.appointment_date,
            appointment.appointment_date + make_interval(mins => COALESCE(service.duration_minutes, 30)),
            '[)'
          ) && tstzrange(candidate, candidate_end, '[)')
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.schedule_blocks AS block
        WHERE tstzrange(block.starts_at, block.ends_at, '[)')
          && tstzrange(candidate, candidate_end, '[)')
      ) THEN
      slot_start := candidate;
      RETURN NEXT;
    END IF;

    candidate := candidate + INTERVAL '30 minutes';
  END LOOP;
END;
$$;

DROP POLICY "Clients can update their appointments and vets can update all appointments" ON public.appointments;
CREATE POLICY "Vets can update all appointments"
ON public.appointments FOR UPDATE TO authenticated
USING ((SELECT private.has_role((SELECT auth.uid()), 'vet')))
WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'vet')));

DROP POLICY "Clients can delete their appointments and vets can delete all appointments" ON public.appointments;
CREATE POLICY "Vets can delete all appointments"
ON public.appointments FOR DELETE TO authenticated
USING ((SELECT private.has_role((SELECT auth.uid()), 'vet')));

REVOKE EXECUTE ON FUNCTION public.book_appointment(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_appointment(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_available_slots(UUID, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.book_appointment(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_appointment(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_available_slots(UUID, DATE) TO authenticated, service_role;

CREATE POLICY "Clients can view own pet files and vets can view all pet files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'pet-files'
  AND (
    (SELECT private.has_role((SELECT auth.uid()), 'vet'))
    OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
);

CREATE POLICY "Clients can upload own pet photos and vets can upload pet files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'pet-files'
  AND (
    (SELECT private.has_role((SELECT auth.uid()), 'vet'))
    OR (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      AND (storage.foldername(name))[2] = 'pets'
    )
  )
);

CREATE POLICY "Clients can update own pet files and vets can update all pet files"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'pet-files'
  AND (
    (SELECT private.has_role((SELECT auth.uid()), 'vet'))
    OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
)
WITH CHECK (
  bucket_id = 'pet-files'
  AND (
    (SELECT private.has_role((SELECT auth.uid()), 'vet'))
    OR (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      AND (storage.foldername(name))[2] = 'pets'
    )
  )
);

CREATE POLICY "Clients can delete own pet files and vets can delete all pet files"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'pet-files'
  AND (
    (SELECT private.has_role((SELECT auth.uid()), 'vet'))
    OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
);