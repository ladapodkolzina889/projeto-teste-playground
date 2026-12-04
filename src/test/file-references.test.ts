import { describe, expect, it } from "vitest";
import { clinicalObjectPath } from "@/lib/file-references";
const owner = "00000000-0000-4000-8000-000000000001";
const pet = "00000000-0000-4000-8000-000000000002";
const file = "00000000-0000-4000-8000-000000000003";
const path = owner + "/records/" + pet + "/" + file + ".pdf";
describe("Referências de documentos clínicos", () => {
  it("aceita uma referência privada do próprio paciente", () => {
    expect(clinicalObjectPath("clinical-files/" + path, pet)).toBe(path);
  });
  it("rejeita outros pacientes e URLs públicas ou externas", () => {
    expect(clinicalObjectPath("clinical-files/" + path, owner)).toBeNull();
    expect(clinicalObjectPath("https://example.com/" + path, pet)).toBeNull();
    expect(clinicalObjectPath("pet-files/" + path, pet)).toBeNull();
    expect(clinicalObjectPath("clinical-files/" + path + "?token=abc", pet)).toBeNull();
  });
});
