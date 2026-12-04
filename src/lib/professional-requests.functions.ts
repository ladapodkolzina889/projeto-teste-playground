import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listProfessionalRequests=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data:role,error:roleError}=await context.supabase.rpc("current_app_role");
  if(roleError|| (role!=="client"&&role!=="admin"))throw new Error("Acesso não autorizado.");
  if(role==="admin"){
    const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
    const {data,error}=await supabaseAdmin.from("professional_access_requests").select("id,user_id,requested_role,specialty,message,status,created_at,profiles!professional_access_requests_user_id_fkey(full_name,email)").order("created_at",{ascending:false}).limit(100);
    if(error)throw new Error("Não foi possível carregar os pedidos.");
    return data.map(r=>({...r,full_name:r.profiles?.full_name??"Profissional",email:r.profiles?.email??""}));
  }
  const {data,error}=await context.supabase.from("professional_access_requests").select("id,user_id,requested_role,specialty,message,status,created_at").eq("user_id",context.userId).order("created_at",{ascending:false}).limit(20);
  if(error)throw new Error("Não foi possível carregar os pedidos.");
  return data.map(r=>({...r,full_name:"",email:""}));
});
export const submitProfessionalRequest=createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
.inputValidator(z.object({role:z.enum(["vet","secretary"]),specialty:z.string().trim().max(160),message:z.string().trim().max(1000)}))
.handler(async({data,context})=>{
  const {data:id,error}=await context.supabase.rpc("submit_professional_request",{p_role:data.role,p_specialty:data.specialty,p_message:data.message});
  if(error||!id)throw new Error("Não foi possível enviar o pedido. Verifique se já existe um pedido pendente ou se esta conta tem animais ou marcações.");
  return {ok:true};
});
export const reviewProfessionalRequest=createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
.inputValidator(z.object({id:z.string().uuid(),approve:z.boolean()})).handler(async({data,context})=>{
  const {data:role,error:roleError}=await context.supabase.rpc("current_app_role");
  if(roleError||role!=="admin")throw new Error("Acesso não autorizado.");
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  const {error}=await supabaseAdmin.rpc("review_professional_request",{p_actor_id:context.userId,p_request_id:data.id,p_approve:data.approve});
  if(error)throw new Error("Não foi possível analisar o pedido. Verifique se a conta ainda está elegível.");
  return {ok:true};
});
