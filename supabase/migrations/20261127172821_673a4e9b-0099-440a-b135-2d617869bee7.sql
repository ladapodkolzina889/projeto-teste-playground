CREATE INDEX appointments_service_id_idx ON public.appointments (service_id);
CREATE INDEX medical_records_appointment_id_idx ON public.medical_records (appointment_id);