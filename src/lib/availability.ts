import { shiftDateKey } from "@/lib/format";

export type AvailabilityStatus = "available" | "unavailable";
export type PublicSlot = { start: string; status: AvailabilityStatus };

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
