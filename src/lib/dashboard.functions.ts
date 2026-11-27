import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

async function isVet(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "vet")
    .maybeSingle();
  if (error) throw new Error("Não foi possível validar as permissões");
  return data?.role === "vet";
}

export const getClientDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    if (await isVet(supabase, userId)) throw redirect({ to: "/veterinario" });

    const now = new Date().toISOString();
    const [profileResult, petsResult, appointmentsResult] = await Promise.all([
      supabase.from("profiles").select("full_name, email, phone").eq("id", userId).single(),
      supabase.from("pets").select("id", { count: "exact", head: true }),
      supabase
        .from("appointments")
        .select("id, appointment_date, status, is_home_visit, pets(name), services(name)")
        .gte("appointment_date", now)
        .order("appointment_date", { ascending: true })
        .limit(5),
    ]);

    if (profileResult.error || petsResult.error || appointmentsResult.error) {
      console.error(profileResult.error ?? petsResult.error ?? appointmentsResult.error);
      throw new Error("Não foi possível carregar a área de cliente");
    }

    return {
      profile: profileResult.data,
      petsCount: petsResult.count ?? 0,
      appointments: appointmentsResult.data,
    };
  });

export const getVetDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    if (!(await isVet(supabase, userId))) throw redirect({ to: "/cliente" });

    const now = new Date().toISOString();
    const [profileResult, petsResult, servicesResult, appointmentsResult] = await Promise.all([
      supabase.from("profiles").select("full_name, email").eq("id", userId).single(),
      supabase.from("pets").select("id", { count: "exact", head: true }),
      supabase.from("services").select("id", { count: "exact", head: true }),
      supabase
        .from("appointments")
        .select("id, appointment_date, status, pets(name), services(name), profiles(full_name)")
        .gte("appointment_date", now)
        .order("appointment_date", { ascending: true })
        .limit(8),
    ]);

    if (
      profileResult.error ||
      petsResult.error ||
      servicesResult.error ||
      appointmentsResult.error
    ) {
      console.error(
        profileResult.error ?? petsResult.error ?? servicesResult.error ?? appointmentsResult.error,
      );
      throw new Error("Não foi possível carregar a área clínica");
    }

    return {
      profile: profileResult.data,
      petsCount: petsResult.count ?? 0,
      servicesCount: servicesResult.count ?? 0,
      appointments: appointmentsResult.data,
    };
  });
