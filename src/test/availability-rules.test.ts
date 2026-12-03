import { describe, expect, it } from "vitest";

import {
  availabilityRangeError,
  calendarDisplayStatus,
  dayStatus,
  dayStatusLabels,
  monthRequestRange,
  slotState,
  slotStateLabels,
} from "@/lib/availability";
import { parsePendingBooking } from "@/lib/pending-booking";

describe("Pedido de disponibilidade pública", () => {
  const today = "2026-12-02";

  it("aceita um intervalo de 31 dias a partir de hoje", () => {
    expect(availabilityRangeError("2026-12-02", "2027-01-01", today)).toBeNull();
  });

  it("recusa mais de 31 dias de cada vez", () => {
    expect(availabilityRangeError("2026-12-02", "2027-01-02", today)).toMatch(/31 dias/);
  });

  it("recusa datas passadas", () => {
    expect(availabilityRangeError("2026-12-01", "2026-12-05", today)).toMatch(/a partir de hoje/);
  });

  it("recusa datas a mais de 90 dias no futuro", () => {
    expect(availabilityRangeError("2027-03-02", "2027-03-02", today)).toBeNull();
    expect(availabilityRangeError("2027-03-03", "2027-03-03", today)).toMatch(/90 dias/);
  });

  it("recusa data final anterior à inicial e datas inexistentes", () => {
    expect(availabilityRangeError("2026-12-10", "2026-12-05", today)).not.toBeNull();
    expect(availabilityRangeError("2026-02-30", "2026-03-01", "2026-02-01")).toBe(
      "Indique datas válidas.",
    );
  });
});

describe("Estados do calendário público", () => {
  const now = new Date("2026-12-10T10:15:00Z").getTime();
  const slot = (time: string, status: "available" | "unavailable") => ({
    start: `2026-12-10T${time}:00+00:00`,
    status,
  });

  it("hora livre no futuro é Disponível, ocupada é Ocupado e já passada é Indisponível", () => {
    expect(slotStateLabels[slotState(slot("11:00", "available"), now)]).toBe("Disponível");
    expect(slotStateLabels[slotState(slot("11:00", "unavailable"), now)]).toBe("Ocupado");
    expect(slotStateLabels[slotState(slot("09:00", "unavailable"), now)]).toBe("Indisponível");
    expect(slotStateLabels[slotState(slot("10:15", "available"), now)]).toBe("Indisponível");
  });

  it("dia sem vagas devolvidas está Encerrado", () => {
    expect(dayStatusLabels[dayStatus([], now)]).toBe("Encerrado");
  });

  it("feriado está Feriado · Encerrado, mesmo que existam horas livres devolvidas", () => {
    expect(dayStatusLabels[dayStatus([], now, "Natal")]).toBe("Feriado · Encerrado");
    expect(dayStatusLabels[dayStatus([slot("11:00", "available")], now, "Carnaval")]).toBe(
      "Feriado · Encerrado",
    );
  });

  it("dia sem nome de encerramento mantém o estado das suas vagas", () => {
    expect(dayStatusLabels[dayStatus([slot("11:00", "available")], now, null)]).toBe("Disponível");
  });

  it("dia com todas as horas futuras livres está Disponível, mesmo com horas já passadas", () => {
    const slots = [
      slot("09:00", "unavailable"),
      slot("11:00", "available"),
      slot("11:30", "available"),
    ];
    expect(dayStatusLabels[dayStatus(slots, now)]).toBe("Disponível");
  });

  it("dia com horas livres e ocupadas está Parcialmente ocupado", () => {
    const slots = [slot("11:00", "available"), slot("11:30", "unavailable")];
    expect(dayStatusLabels[dayStatus(slots, now)]).toBe("Parcialmente ocupado");
  });

  it("dia sem nenhuma hora livre está Sem vagas", () => {
    expect(dayStatusLabels[dayStatus([slot("11:00", "unavailable")], now)]).toBe("Sem vagas");
    expect(dayStatusLabels[dayStatus([slot("09:00", "unavailable")], now)]).toBe("Sem vagas");
  });

  it("mostra datas neutras, domingos e feriados sem serviço escolhido", () => {
    const base = { inRange: true, serviceSelected: false, nowMs: now };
    expect(calendarDisplayStatus("2026-12-10", base)).toBe("neutral");
    expect(calendarDisplayStatus("2026-12-13", base)).toBe("closed");
    expect(calendarDisplayStatus("2026-12-25", { ...base, closureName: "Natal" })).toBe("holiday");
    expect(
      calendarDisplayStatus("2026-12-25", { ...base, inRange: false, closureName: "Natal" }),
    ).toBe("holiday");
    expect(calendarDisplayStatus("2026-12-11", { ...base, inRange: false })).toBeNull();
  });

  it("mostra a disponibilidade real apenas depois de escolher o serviço", () => {
    const base = { inRange: true, serviceSelected: true, nowMs: now };
    expect(calendarDisplayStatus("2026-12-10", { ...base })).toBe("neutral");
    expect(calendarDisplayStatus("2026-12-10", { ...base, slots: [] })).toBe("closed");
    expect(
      calendarDisplayStatus("2026-12-10", { ...base, slots: [slot("11:00", "available")] }),
    ).toBe("available");
  });

  it("pede cada mês só entre hoje e 90 dias no futuro", () => {
    expect(monthRequestRange("2026-12", "2026-12-10")).toEqual({
      from: "2026-12-10",
      to: "2026-12-31",
    });
    expect(monthRequestRange("2027-03", "2026-12-10")).toEqual({
      from: "2027-03-01",
      to: "2027-03-10",
    });
    expect(monthRequestRange("2027-04", "2026-12-10")).toBeNull();
    expect(monthRequestRange("2026-11", "2026-12-10")).toBeNull();
  });
});

describe("Vaga guardada antes de iniciar sessão", () => {
  const now = new Date("2026-12-10T10:00:00Z").getTime();
  const stored = (savedAt: number, slot = "2026-12-12T09:00:00+00:00") =>
    JSON.stringify({ serviceId: "3f2b1c9e-6d1a-4b7e-9a51-0c2d4e6f8a10", slot, savedAt });

  it("mantém a vaga durante duas horas", () => {
    expect(parsePendingBooking(stored(now - 2 * 60 * 60 * 1000), now)).toEqual({
      serviceId: "3f2b1c9e-6d1a-4b7e-9a51-0c2d4e6f8a10",
      slot: "2026-12-12T09:00:00+00:00",
    });
  });

  it("descarta a vaga depois de duas horas, se a hora já passou ou se o conteúdo for inválido", () => {
    expect(parsePendingBooking(stored(now - 2 * 60 * 60 * 1000 - 1), now)).toBeNull();
    expect(parsePendingBooking(stored(now, "2026-12-10T09:00:00+00:00"), now)).toBeNull();
    expect(parsePendingBooking('{"serviceId":"x"}', now)).toBeNull();
    expect(parsePendingBooking("não é json", now)).toBeNull();
    expect(parsePendingBooking(null, now)).toBeNull();
  });
});
