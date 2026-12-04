import { redirect } from "@tanstack/react-router";
import { destinationForRole, parseAuthRole } from "@/lib/auth";
import { clinicalObjectPath } from "@/lib/file-references";
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import type {
  AppointmentStatus,
  ClientAppointment,
  RecordType,
  VetAppointment,
  ClinicClosure,
  StatusHistoryEntry,
  VetPet,
} from "@/lib/clinic";
import { todayDateKey, parsePtDate, formatDate } from "@/lib/format";

async function getRole(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase.rpc("current_app_role");
  if (error) throw new Error("Não foi possível validar as permissões.");
  return parseAuthRole(data);
}

async function requireVet(supabase: SupabaseClient<Database>, _userId: string) {
  if (await getRole(supabase) !== "vet") throw new Error("Acesso reservado a veterinários.");
}

async function requireClient(supabase: SupabaseClient<Database>) {
  if (await getRole(supabase) !== "client") throw new Error("Acesso reservado à área de cliente.");
}

function databaseMessage(error: { message: string; code?: string }, fallback: string) {
  const safeMessages = [
    "Este horário já não está disponível.",
    "Este horário está bloqueado pela clínica.",
    "Indique a morada para a consulta ao domicílio.",
    "A hora escolhida está fora do horário de atendimento.",
    "As consultas começam à hora certa ou à meia hora.",
    "Escolha uma data e hora futuras.",
    "Só é possível cancelar consultas futuras.",
    "Esta marcação já não pode ser cancelada.",
    "Existem consultas neste período. Cancele-as antes de bloquear o horário.",
    "Já existe um bloqueio neste período.",
    "O fim do bloqueio deve ser posterior ao início.",
    "Escolha um horário futuro para bloquear.",
    "Escolha um dia a partir de hoje.",
    "Este dia não é feriado nacional.",
    "Este dia já é feriado nacional.",
    "Indique o nome do dia de encerramento.",
    "Existem consultas neste dia. Trate delas antes de encerrar a clínica.",
    "Este animal já não pode ter novas marcações.",
    "O estado do paciente só pode ser alterado pela equipa veterinária na ficha clínica.",
    "Acesso reservado a veterinários.",
    "Paciente não encontrado.",
    "Não é possível alterar o estado clínico de um paciente falecido.",
    "O paciente já tem este estado clínico.",
    "O falecimento deste paciente já está registado.",
    "Só é possível arquivar pacientes ativos.",
    "Indique a data de falecimento.",
    "A data de falecimento não pode ser futura.",
    "A data de falecimento não pode ser anterior à data de nascimento.",
    "Um paciente falecido não pode ser reativado.",
    "Só é possível reativar pacientes arquivados.",
  ];
  // A base de dados indica o nome do feriado: "A clínica está encerrada neste dia (Natal)."
  const closure = error.message.match(/A clínica está encerrada neste dia \([^)]{1,120}\)\./);
  if (closure) return new Error(closure[0]);
  if (error.code === "23505" && error.message.includes("clinic_day_exceptions")) {
    return new Error("Já existe uma exceção para este dia.");
  }
  const message = safeMessages.find((candidate) => error.message.includes(candidate));
  if (message) return new Error(message);
  console.error(error);
  return new Error(fallback);
}

const petInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Indique o nome.").max(80),
  species: z.string().trim().min(1, "Indique a espécie.").max(80),
  breed: z.string().trim().max(120),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")),
  weight: z.number().finite().positive().max(1000).nullable(),
  microchip: z.string().trim().max(80),
  photoUrl: z.string().url().max(2000).or(z.literal("")),
});

const bookingInput = z.object({
  veterinarianId: z.string().uuid(),
  petId: z.string().uuid(),
  serviceId: z.string().uuid(),
  appointmentDate: z.string().datetime({ offset: true }),
  visitAddress: z.string().trim().max(500),
  symptomsNotes: z.string().trim().max(2000),
});

const statusInput = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "completed", "cancelled"]),
});

const blockInput = z.object({
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  reason: z.string().trim().max(300),
});

const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const dayExceptionInput = z.object({
  day: dayKey,
  kind: z.enum(["open", "closed"]),
  name: z.string().trim().max(120),
});

function toClosure(row: { day: string; name: string | null; kind: string }): ClinicClosure {
  return {
    day: row.day,
    name: row.name ?? "Feriado",
    kind: row.kind === "open" ? "open" : row.kind === "extra" ? "extra" : "holiday",
  };
}

const recordInput = z.object({
  petId: z.string().uuid(),
  recordType: z.enum(["vaccine", "deworming", "disease", "surgery", "exam"]),
  title: z.string().trim().min(1, "Indique o título.").max(160),
  description: z.string().trim().max(4000),
  dateAdministered: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")),
  fileUrl: z.string().max(2000),
}).refine(data => !data.fileUrl || clinicalObjectPath(data.fileUrl, data.petId) !== null, {
  message: "Ficheiro clínico inválido.",
  path: ["fileUrl"],
});

export const getClientPortal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const role = await getRole(supabase);
    if (role !== "client") throw redirect({ to: destinationForRole(role) });

    const [profile, pets, records, appointments, services, veterinarians] = await Promise.all([
      supabase.from("profiles").select("full_name, email, phone, address").eq("id", userId).single(),
      supabase.from("pets").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("medical_records").select("*").order("date_administered", { ascending: false }).limit(500),
      supabase
        .from("appointments")
        .select("*, pets(name), services(name, duration_minutes)")
        .order("appointment_date", { ascending: false })
        .limit(300),
      supabase.from("services").select("*").order("name", { ascending: true }).limit(100),
      supabase.rpc("list_active_veterinarians"),
    ]);

    const error = profile.error ?? pets.error ?? records.error ?? appointments.error ?? services.error ?? veterinarians.error;
    if (error) throw databaseMessage(error, "Não foi possível carregar a área de cliente.");

    return {
      profile: profile.data!,
      pets: pets.data ?? [],
      records: records.data ?? [],
      appointments: (appointments.data ?? []) as ClientAppointment[],
      services: services.data ?? [],
      veterinarians: veterinarians.data ?? [],
    };
  });

// O utilizador só pode alterar os seus próprios contactos, nunca a função ou o email de autenticação.
export const saveClientProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    fullName: z.string().trim().min(2, "Indique o nome completo.").max(100),
    phone: z.string().trim().max(40).refine(value => !value || /^[+0-9 ()-]+$/.test(value), "Indique um telefone válido."),
    address: z.string().trim().max(500),
  }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireClient(supabase);
    const { data: updated, error } = await supabase.from("profiles")
      .update({ full_name: data.fullName, phone: data.phone || null, address: data.address || null })
      .eq("id", userId)
      .select("full_name, email, phone, address")
      .single();
    if (error) throw databaseMessage(error, "Não foi possível guardar os dados pessoais.");
    return updated;
  });

export const savePet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(petInput)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireClient(supabase);

    const values = {
      name: data.name,
      species: data.species,
      breed: data.breed || null,
      birth_date: data.birthDate || null,
      weight: data.weight,
      microchip: data.microchip || null,
      photo_url: data.photoUrl || null,
    };

    const result = data.id
      ? await supabase.from("pets").update(values).eq("id", data.id).eq("owner_id", userId).select("id").single()
      : await supabase.from("pets").insert({ ...values, owner_id: userId }).select("id").single();

    if (result.error) throw databaseMessage(result.error, "Não foi possível guardar o animal.");
    return result.data;
  });

// O veterinário pode corrigir os dados identificativos do paciente, mas não
// transferir a titularidade, eliminar o historial ou alterar o estado de vida.
export const updateVetPet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(petInput.omit({ photoUrl: true }).extend({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireVet(supabase, userId);
    if (data.birthDate && (parsePtDate(formatDate(data.birthDate)) !== data.birthDate || data.birthDate > todayDateKey())) {
      throw new Error("Indique uma data de nascimento válida.");
    }
    const { data: updated, error } = await supabase.from("pets")
      .update({
        name: data.name,
        species: data.species,
        breed: data.breed || null,
        birth_date: data.birthDate || null,
        weight: data.weight,
        microchip: data.microchip || null,
      })
      .eq("id", data.id)
      .select("id")
      .single();
    if (error) throw databaseMessage(error, "Não foi possível atualizar o paciente.");
    return updated;
  });

export const getAvailableSlots = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ serviceId: z.string().uuid(), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
  .handler(async ({ data, context }) => {
    const { data: slots, error } = await context.supabase.rpc("get_available_slots", {
      p_service_id: data.serviceId,
      p_day: data.day,
    });
    if (error) throw databaseMessage(error, "Não foi possível consultar os horários disponíveis.");
    return (slots ?? []).map((slot) => slot.slot_start);
  });

// Nome do feriado ou encerramento de um dia; null quando a clínica funciona.
export const getDayClosure = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ day: dayKey }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("get_closures", {
      p_from: data.day,
      p_to: data.day,
    });
    if (error) throw databaseMessage(error, "Não foi possível consultar os feriados.");
    const closure = (rows ?? []).map(toClosure).find((row) => row.kind !== "open");
    return closure ? { name: closure.name } : null;
  });

export const bookAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(bookingInput)
  .handler(async ({ data, context }) => {
    await requireClient(context.supabase);
    const { data: id, error } = await context.supabase.rpc("book_with_veterinarian", {
      p_veterinarian_id: data.veterinarianId,
      p_pet_id: data.petId,
      p_service_id: data.serviceId,
      p_appointment_date: data.appointmentDate,
      p_visit_address: data.visitAddress,
      p_symptoms_notes: data.symptomsNotes,
    });
    if (error) throw databaseMessage(error, "Não foi possível concluir a marcação.");
    return { id };
  });

export const cancelAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await requireClient(context.supabase);
    const { error } = await context.supabase.rpc("cancel_appointment", { p_appointment_id: data.id });
    if (error) throw databaseMessage(error, "Não foi possível cancelar a marcação.");
    return { ok: true };
  });

export const getVetPortal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const role = await getRole(supabase);
    if (role !== "vet") throw redirect({ to: destinationForRole(role) });

    const year = Number(todayDateKey().slice(0, 4));
    const [profile, pets, records, appointments, blocks, closures, history] = await Promise.all([
      supabase.from("profiles").select("full_name, email").eq("id", userId).single(),
      supabase
        .from("pets")
        .select("*, profiles!pets_owner_id_fkey(full_name, email, phone)")
        .order("name", { ascending: true })
        .limit(300),
      supabase.from("medical_records").select("*").order("date_administered", { ascending: false }).limit(500),
      supabase
        .from("appointments")
        .select("*, pets(name, species, photo_url), services(name, duration_minutes), profiles!appointments_client_id_fkey(full_name, email, phone)")
        .order("appointment_date", { ascending: true })
        .limit(500),
      supabase.from("schedule_blocks").select("*").order("starts_at", { ascending: true }).limit(300),
      supabase.rpc("get_closures", { p_from: `${year}-01-01`, p_to: `${year + 1}-12-31` }),
      supabase
        .from("pet_status_history")
        .select("*, profiles!pet_status_history_changed_by_fkey(full_name)")
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);

    const error =
      profile.error ?? pets.error ?? records.error ?? appointments.error ?? blocks.error ?? closures.error ?? history.error;
    if (error) throw databaseMessage(error, "Não foi possível carregar a área clínica.");

    return {
      profile: profile.data!,
      pets: (pets.data ?? []) as VetPet[],
      records: records.data ?? [],
      appointments: (appointments.data ?? []) as VetAppointment[],
      blocks: blocks.data ?? [],
      closures: (closures.data ?? []).map(toClosure),
      history: (history.data ?? []) as StatusHistoryEntry[],
    };
  });

export const updateAppointmentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(statusInput)
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("appointments")
      .update({ status: data.status as AppointmentStatus })
      .eq("id", data.id);
    if (error) throw databaseMessage(error, "Não foi possível alterar o estado da consulta.");
    return { ok: true };
  });

export const createScheduleBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(blockInput)
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase.from("schedule_blocks").insert({
      starts_at: data.startsAt,
      ends_at: data.endsAt,
      reason: data.reason || null,
      created_by: context.userId,
    });
    if (error) throw databaseMessage(error, "Não foi possível bloquear o horário.");
    return { ok: true };
  });

export const deleteScheduleBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase.from("schedule_blocks").delete().eq("id", data.id);
    if (error) throw databaseMessage(error, "Não foi possível remover o bloqueio.");
    return { ok: true };
  });

// "open": abre a clínica num feriado nacional; "closed": encerra num dia extra (ex.: feriado municipal).
export const saveDayException = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(dayExceptionInput)
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase.from("clinic_day_exceptions").insert({
      day: data.day,
      kind: data.kind,
      name: data.name || null,
      created_by: context.userId,
    });
    if (error) throw databaseMessage(error, "Não foi possível guardar a exceção.");
    return { ok: true };
  });

export const deleteDayException = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ day: dayKey }))
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase.from("clinic_day_exceptions").delete().eq("day", data.day);
    if (error) throw databaseMessage(error, "Não foi possível remover a exceção.");
    return { ok: true };
  });

export const addMedicalRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(recordInput)
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase.from("medical_records").insert({
      pet_id: data.petId,
      record_type: data.recordType as RecordType,
      title: data.title,
      description: data.description || null,
      date_administered: data.dateAdministered,
      next_due_date: data.nextDueDate || null,
      file_url: data.fileUrl || null,
    });
    if (error) throw databaseMessage(error, "Não foi possível adicionar o registo clínico.");
    return { ok: true };
  });

const statusNotes = z.string().trim().max(1000);

// Consultas futuras que serão canceladas se o paciente for arquivado ou dado como falecido.
export const getPetFutureAppointments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ petId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { data: rows, error } = await context.supabase
      .from("appointments")
      .select("id, appointment_date, status, services(name)")
      .eq("pet_id", data.petId)
      .gt("appointment_date", new Date().toISOString())
      .in("status", ["pending", "confirmed"])
      .order("appointment_date", { ascending: true })
      .limit(100);
    if (error) throw databaseMessage(error, "Não foi possível consultar as marcações futuras.");
    return (rows ?? []).map((row) => ({
      id: row.id,
      appointmentDate: row.appointment_date,
      status: row.status,
      serviceName: row.services?.name ?? "Serviço",
    }));
  });

export const updatePetClinicalStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    petId: z.string().uuid(),
    status: z.enum(["unknown", "healthy", "observation", "treatment", "recovery", "chronic"]),
    notes: statusNotes,
  }))
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase.rpc("set_pet_clinical_status", {
      p_pet_id: data.petId,
      p_status: data.status,
      p_notes: data.notes,
    });
    if (error) throw databaseMessage(error, "Não foi possível atualizar o estado clínico.");
    return { ok: true };
  });

// Arquivar ou registar falecimento: estado, histórico e cancelamentos numa só operação na base de dados.
export const changePatientStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    petId: z.string().uuid(),
    status: z.enum(["archived", "deceased"]),
    deceasedAt: dayKey.or(z.literal("")),
    notes: statusNotes,
  }))
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { data: cancelled, error } = await context.supabase.rpc("set_pet_patient_status", {
      p_pet_id: data.petId,
      p_status: data.status,
      p_notes: data.notes,
      ...(data.status === "deceased" && data.deceasedAt ? { p_deceased_at: data.deceasedAt } : {}),
    });
    if (error) throw databaseMessage(error, "Não foi possível alterar o estado do paciente.");
    return { cancelled: cancelled ?? 0 };
  });

export const reactivatePatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ petId: z.string().uuid(), notes: statusNotes }))
  .handler(async ({ data, context }) => {
    await requireVet(context.supabase, context.userId);
    const { error } = await context.supabase.rpc("reactivate_pet", { p_pet_id: data.petId, p_notes: data.notes });
    if (error) throw databaseMessage(error, "Não foi possível reativar o paciente.");
    return { ok: true };
  });
