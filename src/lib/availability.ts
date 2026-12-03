import { shiftDateKey } from "@/lib/format";

export type AvailabilityStatus = "available" | "unavailable";
export type PublicSlot = { start: string; status: AvailabilityStatus };
/** Dia em que a clínica está encerrada por feriado ou encerramento extra. */
export type Closure = { day: string; name: string };
export type PublicAvailability = { slots: PublicSlot[]; closures: Closure[] };

export const MAX_AVAILABILITY_RANGE_DAYS = 31;
export const MAX_AVAILABILITY_DAYS_AHEAD = 90;

const dateKeyPattern = /^\d{4}-\d{2}-\d{2}$/;

function isRealDateKey(value: string) {
  if (!dateKeyPattern.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Devolve a mensagem de erro do pedido, ou null quando o intervalo é aceite. */
export function availabilityRangeError(from: string, to: string, today: string) {
  if (!isRealDateKey(from) || !isRealDateKey(to)) return "Indique datas válidas.";
  if (to < from) return "A data final deve ser igual ou posterior à inicial.";
  if (from < today) return "Só é possível consultar datas a partir de hoje.";
  if (to > shiftDateKey(today, MAX_AVAILABILITY_DAYS_AHEAD)) {
    return `Só é possível consultar até ${MAX_AVAILABILITY_DAYS_AHEAD} dias no futuro.`;
  }
  if (to > shiftDateKey(from, MAX_AVAILABILITY_RANGE_DAYS - 1)) {
    return `Consulte no máximo ${MAX_AVAILABILITY_RANGE_DAYS} dias de cada vez.`;
  }
  return null;
}

export type SlotState = "available" | "busy" | "past";
export type DayStatus = "available" | "partial" | "full" | "closed" | "holiday";
export type CalendarDisplayStatus = DayStatus | "neutral" | null;

export const slotStateLabels: Record<SlotState, string> = {
  available: "Disponível",
  busy: "Ocupado",
  past: "Indisponível",
};

export const dayStatusLabels: Record<DayStatus, string> = {
  available: "Disponível",
  partial: "Parcialmente ocupado",
  full: "Sem vagas",
  closed: "Encerrado",
  holiday: "Feriado · Encerrado",
};

/** Hora já passada: "past"; no futuro, livre: "available"; no futuro, não livre: "busy". */
export function slotState(slot: PublicSlot, nowMs: number): SlotState {
  if (new Date(slot.start).getTime() <= nowMs) return "past";
  return slot.status === "available" ? "available" : "busy";
}

/**
 * Estado de um dia a partir das suas vagas; as horas já passadas não contam como ocupadas.
 * Um dia com nome de encerramento (feriado) é sempre "holiday", haja ou não vagas.
 */
export function dayStatus(slots: PublicSlot[], nowMs: number, closureName?: string | null): DayStatus {
  if (closureName) return "holiday";
  if (!slots.length) return "closed";
  const upcoming = slots.filter((slot) => slotState(slot, nowMs) !== "past");
  const free = upcoming.filter((slot) => slot.status === "available").length;
  if (free === 0) return "full";
  return free === upcoming.length ? "available" : "partial";
}

/**
 * Estado visual do calendário: sem serviço, os dias úteis têm aparência neutra;
 * domingos e encerramentos mantêm a sua identificação, sem inventar vagas livres.
 */
export function calendarDisplayStatus(
  day: string,
  options: {
    inRange: boolean;
    closureName?: string | null;
    serviceSelected: boolean;
    slots?: PublicSlot[];
    nowMs: number;
  },
): CalendarDisplayStatus {
  if (options.closureName) return "holiday";
  if (new Date(`${day}T12:00:00Z`).getUTCDay() === 0) return "closed";
  if (!options.inRange) return null;
  if (!options.serviceSelected || !options.slots) return "neutral";
  return dayStatus(options.slots, options.nowMs);
}

export function shiftMonthKey(month: string, delta: number) {
  const date = new Date(`${month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 7);
}

/** Todas as datas (YYYY-MM-DD) de um mês (YYYY-MM). */
export function monthDateKeys(month: string) {
  const keys: string[] = [];
  let key = `${month}-01`;
  while (key.slice(0, 7) === month) {
    keys.push(key);
    key = shiftDateKey(key, 1);
  }
  return keys;
}

/** Último dia que pode ser consultado no calendário público. */
export function lastBookableDateKey(today: string) {
  return shiftDateKey(today, MAX_AVAILABILITY_DAYS_AHEAD);
}

/** Intervalo a pedir para um mês, limitado a hoje e ao período permitido; null se o mês ficar fora. */
export function monthRequestRange(month: string, today: string) {
  const days = monthDateKeys(month);
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return null;
  const limit = lastBookableDateKey(today);
  const from = first < today ? today : first;
  const to = last > limit ? limit : last;
  return from > to ? null : { from, to };
}
