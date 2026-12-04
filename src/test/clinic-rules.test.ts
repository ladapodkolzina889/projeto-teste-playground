import { describe, expect, it } from "vitest";

import {
  canBookForPet,
  canCancelAppointment,
  clinicalStatusLabels,
  filterPatients,
  groupPetsByStatus,
  isHomeVisitService,
  recordsForTab,
  statusChangeLabel,
  type MedicalRecord,
} from "@/lib/clinic";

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

describe("Estado dos pacientes", () => {
  const pets = [
    { id: "a", patient_status: "active" },
    { id: "b", patient_status: "archived" },
    { id: "c", patient_status: "deceased" },
    { id: "d", patient_status: "active" },
  ];

  it("apresenta os estados clínicos em português europeu", () => {
    expect(clinicalStatusLabels).toEqual({
      unknown: "Não avaliado",
      healthy: "Saudável",
      observation: "Em observação",
      treatment: "Em tratamento",
      recovery: "Em recuperação",
      chronic: "Doença crónica",
    });
  });

  it("filtra por Ativos, Arquivados, Falecidos e Todos", () => {
    expect(filterPatients(pets, "active").map((pet) => pet.id)).toEqual(["a", "d"]);
    expect(filterPatients(pets, "archived").map((pet) => pet.id)).toEqual(["b"]);
    expect(filterPatients(pets, "deceased").map((pet) => pet.id)).toEqual(["c"]);
    expect(filterPatients(pets, "all")).toHaveLength(4);
  });

  it("só permite novas marcações para animais ativos", () => {
    expect(canBookForPet({ patient_status: "active" })).toBe(true);
    expect(canBookForPet({ patient_status: "archived" })).toBe(false);
    expect(canBookForPet({ patient_status: "deceased" })).toBe(false);
  });

  it("separa os animais do cliente em ativos, arquivados e falecidos", () => {
    const groups = groupPetsByStatus(pets);
    expect(groups.active.map((pet) => pet.id)).toEqual(["a", "d"]);
    expect(groups.archived.map((pet) => pet.id)).toEqual(["b"]);
    expect(groups.deceased.map((pet) => pet.id)).toEqual(["c"]);
  });

  it("descreve as alterações de estado no histórico", () => {
    expect(statusChangeLabel({ change_type: "clinical", previous_status: "healthy", new_status: "treatment" })).toBe("Saudável → Em tratamento");
    expect(statusChangeLabel({ change_type: "patient", previous_status: "active", new_status: "archived" })).toBe("Ativo → Arquivado");
  });
});
