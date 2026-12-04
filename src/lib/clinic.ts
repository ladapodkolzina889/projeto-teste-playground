import type { Tables } from "@/integrations/supabase/types";

export type Pet = Tables<"pets">;
export type Service = Tables<"services">;
export type MedicalRecord = Tables<"medical_records">;
export type ScheduleBlock = Tables<"schedule_blocks">;
/** Feriado nacional encerrado, dia de encerramento extra, ou feriado aberto por exceção. */
export type ClinicClosure = { day: string; name: string; kind: "holiday" | "extra" | "open" };
export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type RecordType = "vaccine" | "deworming" | "disease" | "surgery" | "exam";

export type PatientStatus = "active" | "archived" | "deceased";
export type ClinicalStatus = "unknown" | "healthy" | "observation" | "treatment" | "recovery" | "chronic";
export type PatientFilter = PatientStatus | "all";
export type StatusHistoryEntry = Tables<"pet_status_history"> & {
  profiles: { full_name: string } | null;
};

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

export const patientStatusLabels: Record<PatientStatus, string> = {
  active: "Ativo",
  archived: "Arquivado",
  deceased: "Falecido",
};

export const patientFilterLabels: Record<PatientFilter, string> = {
  active: "Ativos",
  archived: "Arquivados",
  deceased: "Falecidos",
  all: "Todos",
};

export const clinicalStatusLabels: Record<ClinicalStatus, string> = {
  unknown: "Não avaliado",
  healthy: "Saudável",
  observation: "Em observação",
  treatment: "Em tratamento",
  recovery: "Em recuperação",
  chronic: "Doença crónica",
};

export function patientStatusOf(pet: Pick<Pet, "patient_status">): PatientStatus {
  return pet.patient_status === "archived" || pet.patient_status === "deceased" ? pet.patient_status : "active";
}

export function clinicalStatusOf(pet: Pick<Pet, "clinical_status">): ClinicalStatus {
  return pet.clinical_status in clinicalStatusLabels ? (pet.clinical_status as ClinicalStatus) : "unknown";
}

export function filterPatients<T extends Pick<Pet, "patient_status">>(pets: T[], filter: PatientFilter) {
  return filter === "all" ? pets : pets.filter((pet) => patientStatusOf(pet) === filter);
}

/** Só animais ativos podem ter novas marcações; a base de dados volta a validar. */
export function canBookForPet(pet: Pick<Pet, "patient_status">) {
  return patientStatusOf(pet) === "active";
}

export function groupPetsByStatus<T extends Pick<Pet, "patient_status">>(pets: T[]) {
  return {
    active: filterPatients(pets, "active"),
    archived: filterPatients(pets, "archived"),
    deceased: filterPatients(pets, "deceased"),
  };
}

/** "Saudável → Em tratamento" ou "Ativo → Arquivado", conforme o tipo de alteração. */
export function statusChangeLabel(entry: Pick<StatusHistoryEntry, "change_type" | "previous_status" | "new_status">) {
  const labels: Record<string, string> = entry.change_type === "clinical" ? clinicalStatusLabels : patientStatusLabels;
  return `${labels[entry.previous_status] ?? entry.previous_status} → ${labels[entry.new_status] ?? entry.new_status}`;
}
