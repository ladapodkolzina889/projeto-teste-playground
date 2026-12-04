import { describe, expect, it } from "vitest";
import { parseDemoAccounts } from "@/lib/demo-accounts";
describe("Contas de demonstração", () => {
  const account = { role:"vet", name:"Profissional de teste", email:"vet@example.com", password:"TEST_ONLY_PASSWORD" };
  it("valida o formato de um ficheiro local", () => {
    expect(parseDemoAccounts(JSON.stringify([account]))).toEqual([account]);
  });
  it("rejeita formatos e palavras-passe de exemplo", () => {
    expect(() => parseDemoAccounts(JSON.stringify([{...account,role:"other"}]))).toThrow();
    expect(() => parseDemoAccounts(JSON.stringify([{...account,password:"SUBSTITUIR_PASSWORD"}]))).toThrow();
    expect(() => parseDemoAccounts("{}")).toThrow();
  });
});
