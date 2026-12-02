import { z } from "zod";

// Vaga escolhida no calendário público antes de iniciar sessão.
// Guarda apenas serviço e hora; nunca dados pessoais.
const STORAGE_KEY = "clinic:pending-booking";
export const PENDING_BOOKING_TTL_MS = 2 * 60 * 60 * 1000;

const pendingSchema = z.object({
  serviceId: z.string().uuid(),
  slot: z.string().datetime({ offset: true }),
  savedAt: z.number(),
});

export type PendingBooking = { serviceId: string; slot: string };

/** Devolve a vaga guardada se for válida, tiver menos de 2 horas e ainda estiver no futuro. */
export function parsePendingBooking(raw: string | null, nowMs: number): PendingBooking | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = pendingSchema.safeParse(value);
  if (!parsed.success) return null;
  const { serviceId, slot, savedAt } = parsed.data;
  if (savedAt > nowMs || nowMs - savedAt > PENDING_BOOKING_TTL_MS) return null;
  if (new Date(slot).getTime() <= nowMs) return null;
  return { serviceId, slot };
}

export function savePendingBooking(booking: PendingBooking) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...booking, savedAt: Date.now() }));
  } catch {
    // Sem armazenamento disponível: o cliente escolhe a vaga novamente no assistente.
  }
}

export function readPendingBooking(): PendingBooking | null {
  if (typeof window === "undefined") return null;
  try {
    const booking = parsePendingBooking(window.localStorage.getItem(STORAGE_KEY), Date.now());
    if (!booking) window.localStorage.removeItem(STORAGE_KEY);
    return booking;
  } catch {
    return null;
  }
}

export function clearPendingBooking() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nada a limpar.
  }
}
