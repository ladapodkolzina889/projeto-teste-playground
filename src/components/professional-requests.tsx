import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SectionHeading } from "@/components/client-pets";
import { useAuth } from "@/hooks/use-auth";
import { listProfessionalRequests, submitProfessionalRequest, reviewProfessionalRequest } from "@/lib/professional-requests.functions";
import { formatAppointmentDate } from "@/lib/format";
const statusLabel=(status:string)=>status==="approved"?"Aprovado":status==="rejected"?"Rejeitado":"Pendente";
const roleLabel=(role:string)=>role==="vet"?"Veterinário":"Secretariado";
function useRequests(){
  const {user}=useAuth();
  const load=useServerFn(listProfessionalRequests);
  return useQuery({queryKey:["professional-requests",user?.id],queryFn:()=>load(),enabled:!!user,staleTime:15_000});
}
export function ProfessionalRequest({eligible}:{eligible:boolean}){
  const query=useRequests(),qc=useQueryClient(),submit=useServerFn(submitProfessionalRequest);
  const [role,setRole]=useState<"vet"|"secretary">("vet");
  const [specialty,setSpecialty]=useState("");
  const [message,setMessage]=useState("");
  const requests=query.data??[];
  const pending=requests.some(r=>r.status==="pending");
  const mutation=useMutation({mutationFn:()=>submit({data:{role,specialty,message}}),onSuccess:async result=>{
    if(result?.ok!==true)throw new Error("O servidor não confirmou o pedido.");
    await qc.invalidateQueries({queryKey:["professional-requests"]});setMessage("");setSpecialty("");toast.success("Pedido enviado à administração.");
  },onError:e=>toast.error(e.message)});
  return <section className="mt-8 max-w-2xl rounded-2xl border bg-card p-5 sm:p-8">
    <h2 className="text-lg font-extrabold text-primary">Pedido de acesso profissional</h2>
    <p className="mt-2 text-sm text-muted-foreground">A administração da clínica analisa todos os pedidos. O registo não concede acesso profissional automaticamente.</p>
    {query.isPending?<p className="mt-4">A carregar…</p>:query.isError?<p role="alert" className="mt-4 text-sm text-destructive">Não foi possível consultar os pedidos.</p>:<>
      {requests.map(r=><div key={r.id} className="mt-3 rounded-xl border p-3 text-sm"><strong>{roleLabel(r.requested_role)} · {statusLabel(r.status)}</strong><p className="text-xs text-muted-foreground">{formatAppointmentDate(r.created_at)}</p></div>)}
      {pending?<p className="mt-4 text-sm">A aguardar decisão da administração.</p>:!eligible?<p className="mt-4 text-sm text-muted-foreground">Para preservar o historial dos seus animais, utilize uma conta separada para solicitar acesso profissional.</p>:<form className="mt-5 grid gap-3" onSubmit={e=>{e.preventDefault();if(!mutation.isPending)mutation.mutate()}}>
        <div><Label htmlFor="request-role">Função pretendida</Label><select id="request-role" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={role} onChange={e=>setRole(e.target.value as "vet"|"secretary")}><option value="vet">Veterinário</option><option value="secretary">Secretariado</option></select></div>
        <div><Label htmlFor="request-specialty">Especialidade (opcional)</Label><Input id="request-specialty" maxLength={160} value={specialty} onChange={e=>setSpecialty(e.target.value)}/></div>
        <div><Label htmlFor="request-message">Motivo do pedido</Label><Textarea id="request-message" maxLength={1000} value={message} onChange={e=>setMessage(e.target.value)} /></div>
        {mutation.isError?<p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>:null}
        <Button type="submit" variant="secondary" disabled={mutation.isPending}>{mutation.isPending?"A enviar…":"Enviar pedido"}</Button>
      </form>}
    </>}
  </section>;
}
export function AdminProfessionalRequests(){
  const query=useRequests(),qc=useQueryClient(),review=useServerFn(reviewProfessionalRequest);
  const mutation=useMutation({mutationFn:(data:{id:string;approve:boolean})=>review({data}),onSuccess:async result=>{
    if(result?.ok!==true)throw new Error("O servidor não confirmou a decisão.");
    await Promise.all([qc.invalidateQueries({queryKey:["professional-requests"]}),qc.invalidateQueries({queryKey:["admin-portal"]})]);toast.success("Pedido analisado.");
  },onError:e=>toast.error(e.message)});
  return <section><SectionHeading eyebrow="Administração" title="Pedidos de acesso profissional" description="Aprovar ou rejeitar pedidos de acesso à equipa clínica."/>
    {query.isPending?<p className="mt-5">A carregar…</p>:query.isError?<p role="alert" className="mt-5">Não foi possível carregar os pedidos.</p>:<div className="mt-6 grid gap-3">{(query.data??[]).map(r=><article key={r.id} className="rounded-2xl border bg-card p-5"><h2 className="font-extrabold text-primary">{r.full_name}</h2><p className="text-sm break-all">{r.email}</p><p className="mt-2 text-sm font-semibold">{roleLabel(r.requested_role)} · {statusLabel(r.status)}</p>{r.specialty?<p className="text-sm">{r.specialty}</p>:null}{r.message?<p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{r.message}</p>:null}<p className="mt-2 text-xs text-muted-foreground">{formatAppointmentDate(r.created_at)}</p>{r.status==="pending"?<div className="mt-4 flex gap-2 flex-wrap"><Button variant="secondary" disabled={mutation.isPending} onClick={()=>{if(window.confirm("Confirma a atribuição de acesso profissional?"))mutation.mutate({id:r.id,approve:true})}}>Aprovar</Button><Button variant="outline" disabled={mutation.isPending} onClick={()=>{if(window.confirm("Rejeitar este pedido?"))mutation.mutate({id:r.id,approve:false})}}>Rejeitar</Button></div>:null}</article>)}{!query.data?.length?<p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Ainda não existem pedidos de acesso profissional.</p>:null}</div>}
    {mutation.isError?<p role="alert" className="mt-3 text-sm text-destructive">{mutation.error.message}</p>:null}
  </section>;
}
