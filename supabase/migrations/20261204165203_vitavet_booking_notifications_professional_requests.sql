-- Keep clinic-wide capacity and existing availability rules; store the selected veterinarian.
ALTER TABLE public.appointments ADD COLUMN veterinarian_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.appointments ADD COLUMN veterinarian_name text;
CREATE INDEX appointments_veterinarian_date_idx ON public.appointments(veterinarian_id, appointment_date);
CREATE INDEX appointments_date_idx ON public.appointments(appointment_date);
CREATE INDEX appointments_client_date_idx ON public.appointments(client_id, appointment_date DESC);
CREATE INDEX medical_records_pet_date_idx ON public.medical_records(pet_id,date_administered DESC);

CREATE FUNCTION private.list_active_veterinarians()
RETURNS TABLE(id uuid,full_name text,specialty text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$ SELECT p.id,p.full_name,s.specialty
FROM public.profiles p JOIN public.staff_members s ON s.user_id=p.id
WHERE private.has_role(auth.uid(),'client') AND s.active AND private.has_role(p.id,'vet')
ORDER BY p.full_name $$;
REVOKE ALL ON FUNCTION private.list_active_veterinarians() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.list_active_veterinarians() TO authenticated;
CREATE FUNCTION public.list_active_veterinarians()
RETURNS TABLE(id uuid,full_name text,specialty text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $$ SELECT * FROM private.list_active_veterinarians() $$;
REVOKE ALL ON FUNCTION public.list_active_veterinarians() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.list_active_veterinarians() TO authenticated;

CREATE FUNCTION private.set_appointment_veterinarian_name()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.veterinarian_id IS NOT DISTINCT FROM OLD.veterinarian_id THEN
  NEW.veterinarian_name:=OLD.veterinarian_name;
  RETURN NEW;
 END IF;
 IF NEW.veterinarian_id IS NULL THEN NEW.veterinarian_name:=NULL; RETURN NEW; END IF;
 IF NOT private.has_role(NEW.veterinarian_id,'vet') THEN RAISE EXCEPTION 'O veterinário selecionado já não está disponível.'; END IF;
 SELECT full_name INTO NEW.veterinarian_name FROM public.profiles WHERE id=NEW.veterinarian_id;
 RETURN NEW;
END $$;
CREATE TRIGGER appointment_veterinarian_name BEFORE INSERT OR UPDATE OF veterinarian_id,veterinarian_name
ON public.appointments FOR EACH ROW EXECUTE FUNCTION private.set_appointment_veterinarian_name();

CREATE FUNCTION private.book_with_veterinarian(p_pet_id uuid,p_service_id uuid,p_appointment_date timestamptz,p_veterinarian_id uuid,p_visit_address text,p_symptoms_notes text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE aid uuid;
BEGIN
 IF NOT private.has_role(auth.uid(),'client') THEN RAISE EXCEPTION 'Acesso reservado a clientes.'; END IF;
 IF p_veterinarian_id IS NULL OR NOT private.has_role(p_veterinarian_id,'vet') THEN RAISE EXCEPTION 'Escolha um veterinário disponível.'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pets WHERE id=p_pet_id AND owner_id=auth.uid() AND patient_status='active') THEN RAISE EXCEPTION 'Animal inválido.'; END IF;
 INSERT INTO public.appointments(pet_id,client_id,service_id,appointment_date,status,visit_address,symptoms_notes,veterinarian_id)
 VALUES(p_pet_id,auth.uid(),p_service_id,p_appointment_date,'pending',nullif(trim(coalesce(p_visit_address,'')),''),nullif(trim(coalesce(p_symptoms_notes,'')),''),p_veterinarian_id)
 RETURNING id INTO aid;
 RETURN aid;
END $$;
REVOKE ALL ON FUNCTION private.book_with_veterinarian(uuid,uuid,timestamptz,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.book_with_veterinarian(uuid,uuid,timestamptz,uuid,text,text) TO authenticated;
CREATE FUNCTION public.book_with_veterinarian(p_pet_id uuid,p_service_id uuid,p_appointment_date timestamptz,p_veterinarian_id uuid,p_visit_address text,p_symptoms_notes text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT private.book_with_veterinarian(p_pet_id,p_service_id,p_appointment_date,p_veterinarian_id,p_visit_address,p_symptoms_notes) $$;
REVOKE ALL ON FUNCTION public.book_with_veterinarian(uuid,uuid,timestamptz,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.book_with_veterinarian(uuid,uuid,timestamptz,uuid,text,text) TO authenticated;

-- In-app notifications, never include clinical notes or contact data.
CREATE TABLE public.appointment_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
 message text NOT NULL CHECK (char_length(message)<=500),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz
);
ALTER TABLE public.appointment_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX appointment_notifications_recipient_idx ON public.appointment_notifications(recipient_id,created_at DESC);
CREATE INDEX appointment_notifications_appointment_idx ON public.appointment_notifications(appointment_id);
REVOKE ALL ON public.appointment_notifications FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE(read_at) ON public.appointment_notifications TO authenticated;
GRANT ALL ON public.appointment_notifications TO service_role;
CREATE POLICY notifications_own_read ON public.appointment_notifications FOR SELECT TO authenticated
USING (recipient_id=auth.uid() AND (private.has_role(auth.uid(),'client') OR private.has_role(auth.uid(),'vet')));
CREATE POLICY notifications_own_update ON public.appointment_notifications FOR UPDATE TO authenticated
USING (recipient_id=auth.uid() AND (private.has_role(auth.uid(),'client') OR private.has_role(auth.uid(),'vet')))
WITH CHECK (recipient_id=auth.uid() AND (private.has_role(auth.uid(),'client') OR private.has_role(auth.uid(),'vet')));

CREATE FUNCTION private.notify_appointment_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE label text; stamp text; client_message text; vet_message text;
BEGIN
 IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
 IF NEW.status IS NULL OR NEW.status NOT IN ('pending','confirmed','completed','cancelled') THEN RETURN NEW; END IF;
 stamp:=to_char(NEW.appointment_date AT TIME ZONE 'Europe/Lisbon','DD/MM/YYYY "às" HH24:MI');
 label:=CASE NEW.status WHEN 'pending' THEN 'pendente' WHEN 'confirmed' THEN 'confirmada' WHEN 'completed' THEN 'concluída' ELSE 'cancelada' END;
 client_message:=CASE WHEN TG_OP='INSERT' THEN 'Nova marcação registada: ' ELSE 'Consulta '||label||': ' END ||stamp||'.';
 vet_message:=CASE WHEN TG_OP='INSERT' THEN 'Nova consulta marcada: ' ELSE 'Consulta '||label||': ' END ||stamp||'.';
 INSERT INTO public.appointment_notifications(recipient_id,appointment_id,message) VALUES (NEW.client_id,NEW.id,client_message);
 IF NEW.veterinarian_id IS NOT NULL THEN
  INSERT INTO public.appointment_notifications(recipient_id,appointment_id,message) VALUES (NEW.veterinarian_id,NEW.id,vet_message);
 ELSE
  INSERT INTO public.appointment_notifications(recipient_id,appointment_id,message)
  SELECT sm.user_id,NEW.id,vet_message FROM public.staff_members sm WHERE private.has_role(sm.user_id,'vet');
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER notify_appointment_change AFTER INSERT OR UPDATE OF status ON public.appointments
FOR EACH ROW EXECUTE FUNCTION private.notify_appointment_change();

-- Access applications from an authenticated account, no automatic elevation.
CREATE TABLE public.professional_access_requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 requested_role public.app_role NOT NULL CHECK(requested_role IN ('vet','secretary')),
 specialty text NOT NULL DEFAULT '' CHECK(char_length(specialty)<=160),
 message text NOT NULL DEFAULT '' CHECK(char_length(message)<=1000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,
 reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT
);
ALTER TABLE public.professional_access_requests ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX professional_request_one_pending_idx ON public.professional_access_requests(user_id) WHERE status='pending';
CREATE INDEX professional_request_status_idx ON public.professional_access_requests(status,created_at DESC);
CREATE INDEX professional_request_user_idx ON public.professional_access_requests(user_id,created_at DESC);
REVOKE ALL ON public.professional_access_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.professional_access_requests TO authenticated;
GRANT ALL ON public.professional_access_requests TO service_role;
CREATE POLICY professional_request_read ON public.professional_access_requests FOR SELECT TO authenticated
USING (user_id=auth.uid() OR private.has_role(auth.uid(),'admin'));

CREATE FUNCTION private.submit_professional_request(p_role public.app_role,p_specialty text,p_message text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE rid uuid;
BEGIN
 IF NOT private.has_role(auth.uid(),'client') OR p_role IS NULL OR p_role NOT IN ('vet','secretary') THEN RAISE EXCEPTION 'Pedido inválido.'; END IF;
 IF EXISTS(SELECT 1 FROM public.pets WHERE owner_id=auth.uid()) OR EXISTS(SELECT 1 FROM public.appointments WHERE client_id=auth.uid()) THEN RAISE EXCEPTION 'Utilize uma conta separada para o acesso profissional.'; END IF;
 IF EXISTS(SELECT 1 FROM public.professional_access_requests WHERE user_id=auth.uid() AND status='pending') THEN RAISE EXCEPTION 'Já existe um pedido pendente.'; END IF;
 INSERT INTO public.professional_access_requests(user_id,requested_role,specialty,message)
 VALUES(auth.uid(),p_role,trim(coalesce(p_specialty,'')),trim(coalesce(p_message,''))) RETURNING id INTO rid;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION private.submit_professional_request(public.app_role,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.submit_professional_request(public.app_role,text,text) TO authenticated;
CREATE FUNCTION public.submit_professional_request(p_role public.app_role,p_specialty text,p_message text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT private.submit_professional_request(p_role,p_specialty,p_message) $$;
REVOKE ALL ON FUNCTION public.submit_professional_request(public.app_role,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_professional_request(public.app_role,text,text) TO authenticated;

CREATE FUNCTION public.review_professional_request(p_actor_id uuid,p_request_id uuid,p_approve boolean)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE req public.professional_access_requests%ROWTYPE; person public.profiles%ROWTYPE;
BEGIN
 IF NOT private.has_role(p_actor_id,'admin') OR p_approve IS NULL THEN RAISE EXCEPTION 'Acesso reservado à administração.'; END IF;
 SELECT * INTO req FROM public.professional_access_requests WHERE id=p_request_id AND status='pending' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pedido já analisado ou inexistente.'; END IF;
 IF p_approve THEN
  IF NOT private.has_role(req.user_id,'client') THEN RAISE EXCEPTION 'A conta já tem uma função profissional.'; END IF;
  SELECT * INTO person FROM public.profiles WHERE id=req.user_id;
  PERFORM public.manage_staff_member(p_actor_id,req.user_id,req.requested_role,person.full_name,coalesce(person.phone,''),req.specialty,true);
  DELETE FROM public.user_roles WHERE user_id=req.user_id AND role='client';
 END IF;
 UPDATE public.professional_access_requests SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,reviewed_at=now(),reviewed_by=p_actor_id WHERE id=req.id;
END $$;
REVOKE ALL ON FUNCTION public.review_professional_request(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_professional_request(uuid,uuid,boolean) TO service_role;
