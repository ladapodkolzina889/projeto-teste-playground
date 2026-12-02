import { describe, expect, it } from "vitest";

import { availabilityRangeError } from "@/lib/availability";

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
    expect(availabilityRangeError("2026-02-30", "2026-03-01", "2026-02-01")).toBe("Indique datas válidas.");
  });
});
