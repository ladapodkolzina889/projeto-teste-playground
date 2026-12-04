import { describe, expect, it } from "vitest";

import { destinationForRole } from "@/lib/auth";

describe("Redirecionamento após autenticação", () => {
  it("envia clientes para /cliente", () => {
    expect(destinationForRole("client")).toBe("/cliente");
  });

  it("envia veterinários para /veterinario", () => {
    expect(destinationForRole("vet")).toBe("/veterinario");
  });

  it("envia a administração e o secretariado para as áreas corretas", () => {
    expect(destinationForRole("admin")).toBe("/administrador");
    expect(destinationForRole("secretary")).toBe("/secretariado");
  });

  it("nunca atribui acesso clínico quando o papel é desconhecido", () => {
    expect(destinationForRole(null)).toBe("/auth");
    expect(destinationForRole(undefined)).toBe("/auth");
  });
});
