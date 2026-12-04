import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { lisbonDateTimeToIso, shiftDateKey } from "@/lib/format";

async function requireRole(supabase: SupabaseClient<Database>, role: "admin" | "secretary") {
  const { data, error } = await supabase.rpc("current_app_role");
  if (error || data !== role) throw new Error("Acesso não autorizado.");
}

const staffFields = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(40),
  specialty: z.string().trim().max(160),
  role: z.enum(["vet", "secretary"]),
  active: z.boolean(),
});

export const getAdminPortal = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireRole(context.supabase, "admin");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [staff, roles, profile] = await Promise.all([
      supabaseAdmin.from("staff_members").select("user_id, specialty, active, profiles(full_name,email,phone)").order("created_at"),
      supabaseAdmin.from("user_roles").select("user_id,role").in("role", ["vet","secretary"]),
      context.supabase.from("profiles").select("full_name,email").eq("id",context.userId).single(),
    ]);
    if (staff.error || roles.error || profile.error) throw new Error("Não foi possível carregar a equipa clínica.");
    const roleById = new Map(roles.data.map(r => [r.user_id, r.role]));
    return { profile: profile.data, staff: staff.data.flatMap(s => {
      const role = roleById.get(s.user_id);
      const p = s.profiles;
      return p && (role === "vet" || role === "secretary") ? [{
        id:s.user_id, fullName:p.full_name, email:p.email, phone:p.phone ?? "", specialty:s.specialty ?? "", active:s.active, role,
      }] : [];
    }) };
  });

export const createStaffMember = createServerFn({ method:"POST" }).middleware([requireSupabaseAuth])
  .inputValidator(staffFields.extend({ email:z.string().trim().email().max(254), password:z.string().min(12).max(72) }))
  .handler(async ({data, context}) => {
    await requireRole(context.supabase, "admin");
    const {supabaseAdmin} = await import("@/integrations/supabase/client.server");
    const created = await supabaseAdmin.auth.admin.createUser({ email:data.email, password:data.password, email_confirm:true, user_metadata:{full_name:data.fullName} });
    if(created.error || !created.data.user) throw new Error("Não foi possível criar a conta. Verifique o email e a palavra-passe.");
    const id=created.data.user.id;
    const {error}=await supabaseAdmin.rpc("manage_staff_member",{p_actor_id:context.userId,p_user_id:id,p_role:data.role,p_full_name:data.fullName,p_phone:data.phone,p_specialty:data.specialty,p_active:data.active});
    if(error){
      // Newly created account only: avoid leaving a partially provisioned account.
      await supabaseAdmin.auth.admin.deleteUser(id);
      throw new Error("Não foi possível atribuir a função ao profissional.");
    }
    return {ok:true};
  });

export const editStaffMember = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(staffFields.extend({id:z.string().uuid()}))
  .handler(async ({data,context}) => {
    await requireRole(context.supabase,"admin");
    const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
    const {data:existing,error:lookupError}=await supabaseAdmin.from("staff_members").select("user_id").eq("user_id",data.id).maybeSingle();
    if(lookupError || !existing || data.id===context.userId) throw new Error("Profissional não encontrado ou protegido.");
    const {error}=await supabaseAdmin.rpc("manage_staff_member",{p_actor_id:context.userId,p_user_id:data.id,p_role:data.role,p_full_name:data.fullName,p_phone:data.phone,p_specialty:data.specialty,p_active:data.active});
    if(error) throw new Error("Não foi possível atualizar o profissional.");
    return {ok:true};
  });

export const getSecretaryPortal = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(z.object({day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}))
  .handler(async ({data,context}) => {
    await requireRole(context.supabase,"secretary");
    const from=lisbonDateTimeToIso(data.day,"00:00");
    const to=lisbonDateTimeToIso(shiftDateKey(data.day,1),"00:00");
    const [agenda, profile]=await Promise.all([
      context.supabase.rpc("secretary_agenda",{p_from:from,p_to:to}),
      context.supabase.from("profiles").select("full_name,email").eq("id",context.userId).single(),
    ]);
    if(agenda.error || profile.error) throw new Error("Não foi possível carregar a agenda.");
    return {appointments:agenda.data ?? [],profile:profile.data};
  });

export const secretaryUpdateAppointment = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(z.object({id:z.string().uuid(),status:z.enum(["confirmed","cancelled"])}))
  .handler(async ({data,context}) => {
    await requireRole(context.supabase,"secretary");
    const {error}=await context.supabase.rpc("secretary_update_appointment",{p_id:data.id,p_status:data.status});
    if(error) throw new Error("A marcação já não está disponível para alteração.");
    return {ok:true};
  });
