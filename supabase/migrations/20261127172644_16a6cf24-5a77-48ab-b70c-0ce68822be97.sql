CREATE TYPE public.app_role AS ENUM ('client', 'vet');

CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

CREATE POLICY "Users can view their own roles and vets can view all roles"
ON public.user_roles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);
CREATE INDEX pets_owner_id_idx ON public.pets (owner_id);
CREATE INDEX appointments_client_id_idx ON public.appointments (client_id);
CREATE INDEX appointments_pet_id_idx ON public.appointments (pet_id);
CREATE INDEX medical_records_pet_id_idx ON public.medical_records (pet_id);

GRANT SELECT ON public.services TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medical_records TO authenticated;
GRANT ALL ON public.services TO service_role;
GRANT ALL ON public.profiles TO service_role;
GRANT ALL ON public.pets TO service_role;
GRANT ALL ON public.appointments TO service_role;
GRANT ALL ON public.medical_records TO service_role;

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Services are publicly readable"
ON public.services FOR SELECT TO anon, authenticated
USING (TRUE);

CREATE POLICY "Vets can create services"
ON public.services FOR INSERT TO authenticated
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Vets can update services"
ON public.services FOR UPDATE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'vet')))
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Vets can delete services"
ON public.services FOR DELETE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can view their profile and vets can view all profiles"
ON public.profiles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can update their profile and vets can update all profiles"
ON public.profiles FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')))
WITH CHECK ((SELECT auth.uid()) = id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Vets can create profiles"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Vets can delete profiles"
ON public.profiles FOR DELETE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can view their pets and vets can view all pets"
ON public.pets FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = owner_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can create their pets and vets can create all pets"
ON public.pets FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) = owner_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can update their pets and vets can update all pets"
ON public.pets FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = owner_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')))
WITH CHECK ((SELECT auth.uid()) = owner_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can delete their pets and vets can delete all pets"
ON public.pets FOR DELETE TO authenticated
USING ((SELECT auth.uid()) = owner_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can view their appointments and vets can view all appointments"
ON public.appointments FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = client_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can book their pets and vets can create all appointments"
ON public.appointments FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'vet'))
  OR (
    (SELECT auth.uid()) = client_id
    AND EXISTS (
      SELECT 1 FROM public.pets
      WHERE pets.id = appointments.pet_id
        AND pets.owner_id = (SELECT auth.uid())
    )
  )
);

CREATE POLICY "Clients can update their appointments and vets can update all appointments"
ON public.appointments FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = client_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')))
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'vet'))
  OR (
    (SELECT auth.uid()) = client_id
    AND EXISTS (
      SELECT 1 FROM public.pets
      WHERE pets.id = appointments.pet_id
        AND pets.owner_id = (SELECT auth.uid())
    )
  )
);

CREATE POLICY "Clients can delete their appointments and vets can delete all appointments"
ON public.appointments FOR DELETE TO authenticated
USING ((SELECT auth.uid()) = client_id OR (SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Clients can view records for their pets and vets can view all records"
ON public.medical_records FOR SELECT TO authenticated
USING (
  (SELECT public.has_role((SELECT auth.uid()), 'vet'))
  OR EXISTS (
    SELECT 1 FROM public.pets
    WHERE pets.id = medical_records.pet_id
      AND pets.owner_id = (SELECT auth.uid())
  )
);

CREATE POLICY "Vets can create medical records"
ON public.medical_records FOR INSERT TO authenticated
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Vets can update medical records"
ON public.medical_records FOR UPDATE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'vet')))
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE POLICY "Vets can delete medical records"
ON public.medical_records FOR DELETE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'vet')));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), 'Cliente'),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'client')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.profiles (id, full_name, email)
SELECT
  users.id,
  COALESCE(NULLIF(TRIM(users.raw_user_meta_data ->> 'full_name'), ''), SPLIT_PART(COALESCE(users.email, ''), '@', 1), 'Cliente'),
  COALESCE(users.email, '')
FROM auth.users AS users
WHERE NOT EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = users.id)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT profiles.id, profiles.role::public.app_role
FROM public.profiles
WHERE profiles.role IN ('client', 'vet')
ON CONFLICT (user_id, role) DO NOTHING;