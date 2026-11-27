import { describe, expect, it } from "vitest";

import { canCancelAppointment, isHomeVisitService, recordsForTab, type MedicalRecord } from "@/lib/clinic";

describe("Regras de marcação", () => {
  it("reconhece Domicílios sem depender de maiúsculas ou espaços", () => {
    expect(isHomeVisitService("  DOMICÍLIOS ")).toBe(true);
    expect(isHomeVisitService("Consulta Geral")).toBe(false);
  });

  it("permite cancelar consultas futuras pendentes ou confirmadas", () => {
    const now = new Date("2026-11-27T10:00:00Z");
    expect(canCancelAppointment("pending", "2026-11-28T10:00:00Z", now)).toBe(true);
    expect(canCancelAppointment("confirmed", "2026-11-28T10:00:00Z", now)).toBe(true);
  });

  it("não permite cancelar consultas passadas", () => {
    const now = new Date("2026-11-27T10:00:00Z");
    expect(canCancelAppointment("confirmed", "2026-11-27T09:00:00Z", now)).toBe(false);
  });

  it("não permite cancelar consultas concluídas ou já canceladas", () => {
    const now = new Date("2026-11-27T10:00:00Z");
    expect(canCancelAppointment("completed", "2026-11-28T10:00:00Z", now)).toBe(false);
    expect(canCancelAppointment("cancelled", "2026-11-28T10:00:00Z", now)).toBe(false);
  });
});

describe("Separadores da ficha clínica", () => {
  const record = (id: string, type: string) => ({ id, record_type: type }) as MedicalRecord;

  it("coloca apenas vacinas e desparasitação na prevenção", () => {
    const records = [record("1", "vaccine"), record("2", "deworming"), record("3", "exam")];
    expect(recordsForTab(records, "prevention").map((item) => item.id)).toEqual(["1", "2"]);
  });

  it("coloca doenças, cirurgias e exames no historial", () => {
    const records = [record("1", "vaccine"), record("2", "disease"), record("3", "surgery"), record("4", "exam")];
    expect(recordsForTab(records, "history").map((item) => item.id)).toEqual(["2", "3", "4"]);
  });
});
