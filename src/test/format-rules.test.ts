import { describe, expect, it } from "vitest";

import { appointmentDateKey, formatShortDateKey, lisbonDateTimeToIso, formatDate, formatAppointmentDate, parsePtDate } from "@/lib/format";

describe("Datas da agenda", () => {
  it("cria uma chave ISO válida independentemente da ordem local das partes", () => {
    expect(appointmentDateKey("2026-11-30T09:00:00Z")).toBe("2026-11-30");
    expect(formatShortDateKey("2026-11-30")).toContain("30");
  });

  it("converte a hora de Lisboa respeitando a hora de inverno", () => {
    expect(lisbonDateTimeToIso("2026-11-30", "10:00")).toBe("2026-11-30T10:00:00.000Z");
  });
});

describe("Formato português de datas", () => {
  it("apresenta datas e horas em formato português", () => {
    expect(formatDate("2026-12-04")).toBe("04/12/2026");
    expect(formatAppointmentDate("2026-12-04T18:30:00Z")).toBe("04/12/2026 às 18:30");
  });
  it("valida datas civis sem aceitar dias inexistentes", () => {
    expect(parsePtDate("29/02/2024")).toBe("2024-02-29");
    expect(parsePtDate("29/02/2026")).toBeNull();
    expect(parsePtDate("31/04/2026")).toBeNull();
    expect(parsePtDate("12/31/2026")).toBeNull();
    expect(parsePtDate("04/12/2026")).toBe("2026-12-04");
  });
});
