import { describe, expect, it } from "vitest";

import { appointmentDateKey, formatShortDateKey, lisbonDateTimeToIso } from "@/lib/format";

describe("Datas da agenda", () => {
  it("cria uma chave ISO válida independentemente da ordem local das partes", () => {
    expect(appointmentDateKey("2026-11-30T09:00:00Z")).toBe("2026-11-30");
    expect(formatShortDateKey("2026-11-30")).toContain("30");
  });

  it("converte a hora de Lisboa respeitando a hora de inverno", () => {
    expect(lisbonDateTimeToIso("2026-11-30", "10:00")).toBe("2026-11-30T10:00:00.000Z");
  });
});
