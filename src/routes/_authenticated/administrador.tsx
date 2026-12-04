import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, LayoutDashboard, UserRound, Plus, Pencil, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { PrivateShell } from "@/components/private-shell";
import { SectionHeading } from "@/components/client-pets";
import { AdminProfessionalRequests } from "@/components/professional-requests";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createStaffMember, editStaffMember, getAdminPortal } from "@/lib/staff.functions";

export const Route=createFileRoute("/_authenticated/administrador")({
  head:()=>({meta:[{title:"Administração | VitaVet"},{name:"robots",content:"noindex, nofollow"}]}),
  component:AdminDashboard,
});
type Staff={id:string;fullName:string;email:string;phone:string;specialty:string;role:"vet"|"secretary";active:boolean};
const items=[{id:"overview",label:"Visão geral",icon:LayoutDashboard},{id:"staff",label:"Equipa clínica",icon:Users},{id:"requests",label:"Pedidos de acesso",icon:ClipboardList},{id:"profile",label:"O Meu Perfil",icon:UserRound}];
function AdminDashboard(){
  const load=useServerFn(getAdminPortal);
  const query=useQuery({queryKey:["admin-portal"],queryFn:()=>load()});
  const [section,setSection]=useState("staff");
  const [dialog,setDialog]=useState<Staff|"new"|null>(null);
  const [search,setSearch]=useState("");
  const staff=query.data?.staff ?? [];
  const filtered=staff.filter(s=>[s.fullName,s.email,s.specialty,s.role==="vet"?"Veterinário":"Secretariado"].join(" ").toLocaleLowerCase("pt-PT").includes(search.toLocaleLowerCase("pt-PT")));
  return <PrivateShell area="administrador" profileName={query.data?.profile.full_name ?? "Administração VitaVet"} items={items} activeSection={section} onSectionChange={setSection}>
    {query.isPending?<p>A carregar…</p>:query.isError?<div role="alert"><p>Não foi possível carregar a administração.</p><Button onClick={()=>void query.refetch()}>Tentar novamente</Button></div>:<>
      {section==="overview"?<><SectionHeading eyebrow="Administração" title="Visão geral" description="Acompanhe a equipa clínica."/><div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[["Veterinários",staff.filter(s=>s.role==="vet").length],["Secretariado",staff.filter(s=>s.role==="secretary").length],["Ativos",staff.filter(s=>s.active).length],["Inativos",staff.filter(s=>!s.active).length]].map(([label,count])=><div key={label} className="rounded-2xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-extrabold text-primary">{count}</p></div>)}</div></>:null}
      {section==="staff"?<><SectionHeading eyebrow="Administração" title="Equipa clínica" description="Gerir profissionais e permissões de acesso." action={<Button variant="secondary" onClick={()=>setDialog("new")}><Plus/> Adicionar profissional</Button>}/><Input aria-label="Pesquisar profissionais" className="mt-8 max-w-xl bg-card" placeholder="Pesquisar nome, email ou especialidade…" value={search} onChange={e=>setSearch(e.target.value)}/><div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(s=><article key={s.id} className="rounded-2xl border bg-card p-5"><h2 className="text-lg font-extrabold text-primary">{s.fullName}</h2><p className="text-sm text-muted-foreground break-all">{s.email}</p><p className="mt-3 text-sm">{s.role==="vet"?"Veterinário":"Secretariado"}{s.specialty?" · "+s.specialty:""}</p><p className="text-sm">{s.phone || "Sem telefone"}</p><p className="mt-2 text-sm font-bold">{s.active?"Ativo":"Inativo"}</p><Button variant="outline" className="mt-4 w-full" onClick={()=>setDialog(s)}><Pencil/> Editar profissional</Button></article>)}</div>{!filtered.length?<p className="mt-5 text-muted-foreground">Nenhum profissional encontrado.</p>:null}</>:null}
      {section==="requests"?<AdminProfessionalRequests/>:null}
      {section==="profile"?<><SectionHeading eyebrow="Administração" title="O Meu Perfil" description="Conta de administração protegida."/><div className="mt-8 rounded-2xl border bg-card p-5"><p className="font-bold">{query.data?.profile.full_name}</p><p>{query.data?.profile.email}</p></div></>:null}
    </>}
    {dialog?<StaffDialog key={dialog==="new"?"new":dialog.id} staff={dialog==="new"?null:dialog} onClose={()=>setDialog(null)}/>:null}
  </PrivateShell>
}
function StaffDialog({staff,onClose}:{staff:Staff|null;onClose:()=>void}){
  const [fullName,setName]=useState(staff?.fullName??"");
  const [email,setEmail]=useState(staff?.email??"");
  const [phone,setPhone]=useState(staff?.phone??"");
  const [specialty,setSpecialty]=useState(staff?.specialty??"");
  const [role,setRole]=useState<"vet"|"secretary">(staff?.role??"vet");
  const [active,setActive]=useState(staff?.active??true);
  const [password,setPassword]=useState("");
  const create=useServerFn(createStaffMember),edit=useServerFn(editStaffMember),reload=useServerFn(getAdminPortal);
  const qc=useQueryClient();
  const mutation=useMutation({mutationFn:async()=>{
    const fields={fullName:fullName.trim(),phone:phone.trim(),specialty:specialty.trim(),role,active};
    if(fields.fullName.length<2) throw new Error("Indique o nome completo.");
    if(!staff && password.length<12) throw new Error("A palavra-passe deve ter pelo menos 12 caracteres.");
    const result=staff?await edit({data:{...fields,id:staff.id}}):await create({data:{...fields,email:email.trim().toLowerCase(),password}});
    if(result?.ok!==true) throw new Error("O servidor não confirmou a gravação. Tente novamente.");
    const portal=await reload();
    if(!portal?.staff) throw new Error("Não foi possível verificar a gravação. Atualize a página antes de tentar novamente.");
    qc.setQueryData(["admin-portal"],portal);
    const saved=portal.staff.find(s=>staff?s.id===staff.id:s.email.toLowerCase()===email.trim().toLowerCase());
    if(!saved || saved.role!==role || saved.active!==active || saved.fullName!==fields.fullName) throw new Error("Não foi possível confirmar os dados guardados. Atualize a lista antes de tentar novamente.");
    return result;
  },onSuccess:()=>{setPassword("");toast.success("Profissional guardado.");onClose()},onError:e=>toast.error(e instanceof Error?e.message:"Não foi possível guardar o profissional.")});
  return <Dialog open onOpenChange={open=>{if(!open&&!mutation.isPending)onClose()}}><DialogContent className="max-h-[92vh] overflow-y-auto" onInteractOutside={event=>event.preventDefault()} onEscapeKeyDown={event=>{if(mutation.isPending)event.preventDefault()}}><DialogHeader><DialogTitle>{staff?"Editar profissional":"Adicionar profissional"}</DialogTitle><DialogDescription>As contas inativas perdem as permissões profissionais. O historial é preservado.</DialogDescription></DialogHeader><form className="grid gap-4" onSubmit={e=>{e.preventDefault();e.stopPropagation();if(!mutation.isPending)mutation.mutate()}}>
    <div><Label htmlFor="staff-name">Nome completo</Label><Input id="staff-name" required minLength={2} maxLength={100} value={fullName} onChange={e=>setName(e.target.value)}/></div>
    <div><Label htmlFor="staff-email">Email</Label><Input id="staff-email" type="email" required readOnly={!!staff} value={email} onChange={e=>setEmail(e.target.value)}/></div>
    {!staff?<div><Label htmlFor="staff-password">Palavra-passe inicial (mín. 12 caracteres)</Label><Input id="staff-password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)}/></div>:null}
    <div><Label htmlFor="staff-role">Função</Label><Select value={role} onValueChange={v=>setRole(v as "vet"|"secretary")}><SelectTrigger id="staff-role" type="button"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="vet">Veterinário</SelectItem><SelectItem value="secretary">Secretariado</SelectItem></SelectContent></Select></div>
    <div><Label htmlFor="staff-phone">Telemóvel</Label><Input id="staff-phone" type="tel" maxLength={40} value={phone} onChange={e=>setPhone(e.target.value)}/></div>
    <div><Label htmlFor="staff-specialty">Especialidade</Label><Input id="staff-specialty" maxLength={160} value={specialty} onChange={e=>setSpecialty(e.target.value)}/></div>
    <label className="flex items-center gap-2"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> Conta ativa</label>
    {staff?.active&&!active?<p role="status" className="text-sm text-destructive">O acesso profissional será retirado ao guardar.</p>:null}
    {mutation.isError?<div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{mutation.error instanceof Error?mutation.error.message:"Não foi possível guardar o profissional. Tente novamente."}</div>:null}
    <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancelar</Button><Button className="flex-1" type="submit" variant="secondary" disabled={mutation.isPending}>{mutation.isPending?"A guardar e verificar…":"Guardar profissional"}</Button></div>
  </form></DialogContent></Dialog>
}
