-- Medical attachments are never served from the public photo bucket.
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('clinical-files','clinical-files',false,10485760,ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Existing photo uploads continue to work; medical attachments must use the private bucket.
CREATE POLICY vitavet_public_photos_only_insert ON storage.objects
AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (bucket_id <> 'pet-files' OR (
  (storage.foldername(name))[2] = 'pets'
  AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp')
));
CREATE POLICY vitavet_public_photos_only_update ON storage.objects
AS RESTRICTIVE FOR UPDATE TO authenticated
USING (bucket_id <> 'pet-files' OR (storage.foldername(name))[2] = 'pets')
WITH CHECK (bucket_id <> 'pet-files' OR (
  (storage.foldername(name))[2] = 'pets'
  AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp')
));

CREATE POLICY vitavet_clinical_upload_vet ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'clinical-files'
  AND private.has_role(auth.uid(),'vet')
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND (storage.foldername(name))[2] = 'records'
  AND array_length(storage.foldername(name),1) = 3
  AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp','pdf')
  AND EXISTS (SELECT 1 FROM public.pets p WHERE p.id::text = (storage.foldername(name))[3])
);
CREATE POLICY vitavet_clinical_read_authorized ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'clinical-files'
  AND (
    private.has_role(auth.uid(),'vet')
    OR (
      private.has_role(auth.uid(),'client')
      AND EXISTS (
        SELECT 1 FROM public.medical_records mr
        JOIN public.pets p ON p.id=mr.pet_id
        WHERE p.owner_id=auth.uid()
        AND mr.file_url='clinical-files/' || storage.objects.name
        AND p.id::text=(storage.foldername(storage.objects.name))[3]
      )
    )
  )
);
-- Only canonical private object references can be attached to a clinical record.
ALTER TABLE public.medical_records ADD CONSTRAINT medical_records_private_file_reference
CHECK (file_url IS NULL OR file_url = '' OR (
  file_url ~ '^clinical-files/[0-9a-f-]{36}/records/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|pdf)$'
  AND split_part(file_url,'/',4)=pet_id::text
));
