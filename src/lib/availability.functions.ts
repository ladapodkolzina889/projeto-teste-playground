import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { availabilityRangeError, type PublicSlot } from "@/lib/availability";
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

// Público: não exige sessão e devolve apenas hora de início e estado de cada vaga.
export const getPublicAvailability = createServerFn({ method: "GET" })
  .inputValidator(availabilityInput)
  .handler(async ({ data }): Promise<PublicSlot[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: slots, error } = await supabaseAdmin.rpc("get_public_availability", {
      p_service_id: data.serviceId,
      p_from: data.from,
      p_to: data.to,
    });

    if (error) {
      if (error.message.includes("Serviço inválido.")) throw new Error("Serviço inválido.");
      console.error("Erro ao consultar a disponibilidade pública", error);
      throw new Error("Não foi possível consultar a disponibilidade.");
    }

    return (slots ?? []).map((slot) => ({
      start: slot.slot_start,
      status: slot.status === "available" ? "available" : "unavailable",
    }));
  });
