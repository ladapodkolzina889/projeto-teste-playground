import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { availabilityRangeError, lastBookableDateKey, monthDateKeys, type Closure, type PublicAvailability } from "@/lib/availability";
import { todayDateKey } from "@/lib/format";

const availabilityInput = z
  .object({
    serviceId: z.string().uuid("Serviço inválido."),
    from: z.string(),
    to: z.string(),
  })
  .superRefine((value, context) => {
    const message = availabilityRangeError(value.from, value.to, todayDateKey());
    if (message) context.addIssue({ code: z.ZodIssueCode.custom, message });
  });

// Público: não exige sessão e devolve apenas hora de início e estado de cada vaga,
// mais a data e o nome dos dias encerrados (feriados), sem dados pessoais.
export const getPublicAvailability = createServerFn({ method: "GET" })
  .inputValidator(availabilityInput)
  .handler(async ({ data }): Promise<PublicAvailability> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: slots, error }, closures] = await Promise.all([
      supabaseAdmin.rpc("get_public_availability", {
        p_service_id: data.serviceId,
        p_from: data.from,
        p_to: data.to,
      }),
      supabaseAdmin.rpc("get_closures", { p_from: data.from, p_to: data.to }),
    ]);

    if (error) {
      if (error.message.includes("Serviço inválido.")) throw new Error("Serviço inválido.");
      console.error("Erro ao consultar a disponibilidade pública", error);
      throw new Error("Não foi possível consultar a disponibilidade.");
    }

    if (closures.error) {
      console.error("Erro ao consultar os feriados", closures.error);
      throw new Error("Não foi possível consultar a disponibilidade.");
    }

    return {
      slots: (slots ?? []).map((slot) => ({
        start: slot.slot_start,
        status: slot.status === "available" ? "available" : "unavailable",
      })),
      // Um feriado em que a clínica abre por exceção ("open") não é um encerramento.
      closures: (closures.data ?? [])
        .filter((closure) => closure.kind !== "open")
        .map((closure) => ({ day: closure.day, name: closure.name ?? "Feriado" })),
    };
  });

// Consulta pública e independente do serviço: apenas datas e nomes de encerramento.
// A validação limita os pedidos aos meses atualmente navegáveis no calendário.
const publicMonthInput = z
  .object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês inválido.") })
  .superRefine(({ month }, context) => {
    const today = todayDateKey();
    if (month < today.slice(0, 7) || month > lastBookableDateKey(today).slice(0, 7)) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "Mês fora do período permitido." });
    }
  });

export const getPublicClosures = createServerFn({ method: "GET" })
  .inputValidator(publicMonthInput)
  .handler(async ({ data }): Promise<Closure[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const days = monthDateKeys(data.month);
    const { data: closures, error } = await supabaseAdmin.rpc("get_closures", {
      p_from: days[0],
      p_to: days[days.length - 1],
    });

    if (error) {
      console.error("Erro ao consultar os encerramentos públicos", error);
      throw new Error("Não foi possível consultar os feriados.");
    }

    return (closures ?? [])
      .filter((closure) => closure.kind !== "open")
      .map((closure) => ({ day: closure.day, name: closure.name ?? "Encerramento" }));
  });
