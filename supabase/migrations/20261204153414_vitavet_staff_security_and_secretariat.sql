-- VitaVet staff directory: user_roles is the only source of professional roles.
CREATE TABLE public.staff_members (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE RESTRICT,
  specialty text CHECK (specialty IS NULL OR char_length(specialty) <= 160),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Preserve every existing professional, including the current veterinarian.
INSERT INTO public.staff_members (user_id)
SELECT DISTINCT ur.user_id FROM public.user_roles ur
JOIN public.profiles p ON p.id = ur.user_id
WHERE ur.role IN ('vet', 'secretary', 'admin')
ON CONFLICT (user_id) DO NOTHING;

ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.staff_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.staff_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.staff_members TO service_role;

CREATE UNIQUE INDEX user_roles_one_professional_role
ON public.user_roles(user_id) WHERE role IN ('vet', 'secretary', 'admin');
CREATE UNIQUE INDEX user_roles_single_admin
ON public.user_roles(role) WHERE role = 'admin';

-- profiles.role is a legacy display field, never an authorization source.
ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
CHECK (role IN ('client', 'vet', 'secretary', 'admin'));

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.user_roles ur
   WHERE ur.user_id = _user_id AND ur.role = _role
     AND (
       (_role = 'client' AND NOT EXISTS (
         SELECT 1 FROM public.user_roles professional
         WHERE professional.user_id = _user_id AND professional.role IN ('vet', 'secretary', 'admin')
       ))
       OR (_role IN ('vet', 'secretary', 'admin') AND EXISTS (
         SELECT 1 FROM public.staff_members sm
         WHERE sm.user_id = _user_id AND sm.active
       ))
     )
 );
$$;

CREATE POLICY staff_read_self_or_admin ON public.staff_members
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT private.has_role(auth.uid(), 'admin'::public.app_role)));

CREATE FUNCTION private.is_staff_profile(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
 SELECT EXISTS (SELECT 1 FROM public.staff_members s WHERE s.user_id = p_user_id)
 OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_user_id AND r.role IN ('vet','secretary','admin'));
$$;
REVOKE ALL ON FUNCTION private.is_staff_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_staff_profile(uuid) TO authenticated, service_role;

-- A veterinarian's broad legacy profile permissions must not allow staff-account edits.
CREATE POLICY profiles_protect_staff_update ON public.profiles
AS RESTRICTIVE FOR UPDATE TO authenticated
USING (NOT private.is_staff_profile(id))
WITH CHECK (NOT private.is_staff_profile(id));
CREATE POLICY profiles_protect_staff_delete ON public.profiles
AS RESTRICTIVE FOR DELETE TO authenticated
USING (NOT private.is_staff_profile(id));

-- Return a role for the caller only. Inactive/missing staff never falls back to client.
CREATE FUNCTION private.current_app_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
 SELECT CASE
   WHEN auth.uid() IS NULL THEN NULL
   WHEN private.has_role(auth.uid(), 'admin') THEN 'admin'
   WHEN private.has_role(auth.uid(), 'vet') THEN 'vet'
   WHEN private.has_role(auth.uid(), 'secretary') THEN 'secretary'
   WHEN private.is_staff_profile(auth.uid()) THEN 'inactive'
   WHEN private.has_role(auth.uid(), 'client') THEN 'client'
   ELSE NULL
 END;
$$;
REVOKE ALL ON FUNCTION private.current_app_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_app_role() TO authenticated, service_role;
CREATE FUNCTION public.current_app_role()
RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.current_app_role(); $$;
REVOKE ALL ON FUNCTION public.current_app_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_app_role() TO authenticated, service_role;

-- Only the trusted backend may provision or edit staff; it must pass the verified
-- caller ID. The database independently rechecks active administrator privileges.
CREATE FUNCTION public.manage_staff_member(
 p_actor_id uuid, p_user_id uuid, p_role public.app_role,
 p_full_name text, p_phone text, p_specialty text, p_active boolean
)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
 IF NOT private.has_role(p_actor_id, 'admin') THEN
   RAISE EXCEPTION 'Acesso reservado à administração.';
 END IF;
 IF p_role IS NULL OR p_role NOT IN ('vet','secretary') OR p_user_id = p_actor_id OR p_active IS NULL THEN
   RAISE EXCEPTION 'Operação inválida.';
 END IF;
 IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin') THEN
   RAISE EXCEPTION 'A conta de administrador está protegida.';
 END IF;
 IF char_length(btrim(coalesce(p_full_name,''))) NOT BETWEEN 2 AND 100
   OR char_length(coalesce(p_phone,'')) > 40 OR char_length(coalesce(p_specialty,'')) > 160 THEN
   RAISE EXCEPTION 'Dados do profissional inválidos.';
 END IF;
 PERFORM 1 FROM public.profiles WHERE id = p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Perfil não encontrado.'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.staff_members WHERE user_id = p_user_id)
   AND (EXISTS (SELECT 1 FROM public.pets WHERE owner_id = p_user_id)
     OR EXISTS (SELECT 1 FROM public.appointments WHERE client_id = p_user_id)) THEN
   RAISE EXCEPTION 'Uma conta de cliente com historial não pode ser convertida.';
 END IF;
 INSERT INTO public.staff_members(user_id, specialty, active)
 VALUES (p_user_id, nullif(btrim(coalesce(p_specialty,'')),''), p_active)
 ON CONFLICT (user_id) DO UPDATE SET specialty = EXCLUDED.specialty,
   active = EXCLUDED.active, updated_at = now();
 DELETE FROM public.user_roles WHERE user_id = p_user_id AND role IN ('vet','secretary') AND role <> p_role;
 INSERT INTO public.user_roles(user_id,role) VALUES (p_user_id,p_role)
 ON CONFLICT (user_id,role) DO NOTHING;
 UPDATE public.profiles SET full_name = btrim(p_full_name), phone = nullif(btrim(coalesce(p_phone,'')),''), role = p_role::text
 WHERE id = p_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.manage_staff_member(uuid,uuid,public.app_role,text,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_staff_member(uuid,uuid,public.app_role,text,text,text,boolean) TO service_role;

-- Secretary agenda exposes only necessary operational columns, not clinical data.
CREATE FUNCTION private.secretary_agenda(p_from timestamptz, p_to timestamptz)
RETURNS TABLE(id uuid, appointment_date timestamptz, status text, pet_name text,
 client_name text, client_email text, client_phone text, service_name text, duration_minutes integer,
 is_home_visit boolean, visit_address text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF NOT private.has_role(auth.uid(),'secretary') THEN RAISE EXCEPTION 'Acesso reservado ao secretariado.'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to <= p_from OR p_to - p_from > interval '32 days' THEN
   RAISE EXCEPTION 'Intervalo de datas inválido.';
 END IF;
 RETURN QUERY SELECT a.id,a.appointment_date,a.status,pet.name,
   pr.full_name,pr.email,pr.phone,s.name,coalesce(s.duration_minutes,30),
   a.is_home_visit,a.visit_address
 FROM public.appointments a
 JOIN public.pets pet ON pet.id=a.pet_id
 JOIN public.profiles pr ON pr.id=a.client_id
 JOIN public.services s ON s.id=a.service_id
 WHERE a.appointment_date >= p_from AND a.appointment_date < p_to
 ORDER BY a.appointment_date LIMIT 1000;
END;
$$;
REVOKE ALL ON FUNCTION private.secretary_agenda(timestamptz,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.secretary_agenda(timestamptz,timestamptz) TO authenticated, service_role;
CREATE FUNCTION public.secretary_agenda(p_from timestamptz,p_to timestamptz)
RETURNS TABLE(id uuid, appointment_date timestamptz, status text, pet_name text,
 client_name text, client_email text, client_phone text, service_name text, duration_minutes integer,
 is_home_visit boolean, visit_address text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$ SELECT * FROM private.secretary_agenda(p_from,p_to); $$;
REVOKE ALL ON FUNCTION public.secretary_agenda(timestamptz,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secretary_agenda(timestamptz,timestamptz) TO authenticated, service_role;

CREATE FUNCTION private.secretary_update_appointment(p_id uuid,p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
 IF NOT private.has_role(auth.uid(),'secretary') THEN RAISE EXCEPTION 'Acesso reservado ao secretariado.'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('confirmed','cancelled') THEN RAISE EXCEPTION 'Estado inválido.'; END IF;
 UPDATE public.appointments SET status=p_status
 WHERE id=p_id AND appointment_date>now() AND status IN ('pending','confirmed');
 IF NOT FOUND THEN RAISE EXCEPTION 'Marcação não disponível para alteração.'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.secretary_update_appointment(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.secretary_update_appointment(uuid,text) TO authenticated, service_role;
CREATE FUNCTION public.secretary_update_appointment(p_id uuid,p_status text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.secretary_update_appointment(p_id,p_status); $$;
REVOKE ALL ON FUNCTION public.secretary_update_appointment(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secretary_update_appointment(uuid,text) TO authenticated, service_role;

