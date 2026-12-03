import type { Tables } from "@/integrations/supabase/types";

export type Pet = Tables<"pets">;
export type Service = Tables<"services">;
export type MedicalRecord = Tables<"medical_records">;
export type ScheduleBlock = Tables<"schedule_blocks">;
/** Feriado nacional encerrado, dia de encerramento extra, ou feriado aberto por exceção. */
export type ClinicClosure = { day: string; name: string; kind: "holiday" | "extra" | "open" };
export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type RecordType = "vaccine" | "deworming" | "disease" | "surgery" | "exam";

export type ClientAppointment = Tables<"appointments"> & {
  pets: { name: string } | null;
  services: { name: string; duration_minutes: number | null } | null;
};

export type VetAppointment = Tables<"appointments"> & {
  pets: { name: string; species: string; photo_url: string | null } | null;
  services: { name: string; duration_minutes: number | null } | null;
  profiles: { full_name: string; email: string; phone: string | null } | null;
};

export type VetPet = Pet & {
  profiles: { full_name: string; email: string; phone: string | null } | null;
};

export const statusLabels: Record<AppointmentStatus, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  completed: "Concluída",
  cancelled: "Cancelada",
};

export const recordTypeLabels: Record<RecordType, string> = {
  vaccine: "Vacina",
  deworming: "Desparasitação",
  disease: "Doença",
  surgery: "Cirurgia",
  exam: "Exame",
};

export function isHomeVisitService(serviceName: string) {
  return serviceName.trim().toLocaleLowerCase("pt-PT") === "domicílios";
}

export function canCancelAppointment(
  status: string | null,
  appointmentDate: string,
  now: Date = new Date(),
) {
  return (
    (status === "pending" || status === "confirmed") && new Date(appointmentDate) > now
  );
}

export function isUpcomingAppointment(appointment: ClientAppointment, now: Date = new Date()) {
  return (
    new Date(appointment.appointment_date) > now &&
    appointment.status !== "cancelled" &&
    appointment.status !== "completed"
  );
}

export function recordsForTab(records: MedicalRecord[], tab: "prevention" | "history") {
  return records.filter((record) =>
    tab === "prevention"
      ? record.record_type === "vaccine" || record.record_type === "deworming"
      : record.record_type !== "vaccine" && record.record_type !== "deworming",
  );
}
