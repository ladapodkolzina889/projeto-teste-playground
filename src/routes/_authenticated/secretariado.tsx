import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, UserRound, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { PrivateShell } from "@/components/private-shell";
import { SectionHeading } from "@/components/client-pets";
import { Button } from "@/components/ui/button";
import { PtDateInput } from "@/components/ui/pt-date-input";
import { formatAppointmentTime, shiftDateKey, todayDateKey } from "@/lib/format";
import { getSecretaryPortal, secretaryUpdateAppointment } from "@/lib/staff.functions";
import { statusLabels, type AppointmentStatus } from "@/lib/clinic";

export const Route=createFileRoute("/_authenticated/secretariado")({
  head:()=>({meta:[{title:"Secretariado | VitaVet"},{name:"robots",content:"noindex, nofollow"}]}),component:SecretaryDashboard
});
function SecretaryDashboard(){
  const [day,setDay]=useState(todayDateKey());
  const [section,setSection]=useState("agenda");
  const load=useServerFn(getSecretaryPortal), update=useServerFn(secretaryUpdateAppointment);
  const qc=useQueryClient();
  const query=useQuery({queryKey:["secretary-portal",day],queryFn:()=>load({data:{day}})});
  const mutation=useMutation({mutationFn:(data:{id:string;status:"confirmed"|"cancelled"})=>update({data}),onSuccess:async()=>{await Promise.all([qc.invalidateQueries({queryKey:["secretary-portal"]}),qc.invalidateQueries({queryKey:["public-availability"]}),qc.invalidateQueries({queryKey:["available-slots"]})]);toast.success("Marcação atualizada.")},onError:e=>toast.error(e.message)});
  return <PrivateShell area="secretariado" profileName={query.data?.profile.full_name??"Secretariado"} items={[{id:"agenda",label:"Agenda de Marcações",icon:CalendarDays},{id:"profile",label:"O Meu Perfil",icon:UserRound}]} activeSection={section} onSectionChange={setSection}>
    {section==="profile"?<><SectionHeading eyebrow="Secretariado" title="O Meu Perfil" description="Conta profissional."/><div className="mt-8 rounded-2xl border bg-card p-5"><p>{query.data?.profile.full_name}</p><p>{query.data?.profile.email}</p></div></>:<>
    <SectionHeading eyebrow="Secretariado" title="Agenda de Marcações" description="Consultar marcações e contactos dos clientes, confirmar ou cancelar consultas."/>
    <div className="mt-8 flex flex-wrap items-center gap-2"><Button variant="outline" size="icon" aria-label="Dia anterior" onClick={()=>setDay(shiftDateKey(day,-1))}><ChevronLeft/></Button><PtDateInput aria-label="Data da agenda" value={day} onValueChange={v=>{if(v)setDay(v)}}/><Button variant="outline" size="icon" aria-label="Dia seguinte" onClick={()=>setDay(shiftDateKey(day,1))}><ChevronRight/></Button><Button variant="outline" onClick={()=>setDay(todayDateKey())}>Hoje</Button></div>
    {query.isPending?<p className="mt-5">A carregar…</p>:query.isError?<div role="alert" className="mt-5"><p>Não foi possível carregar a agenda.</p><Button onClick={()=>void query.refetch()}>Tentar novamente</Button></div>:<div className="mt-5 grid gap-3">{query.data.appointments.map(a=>{
      const editable=new Date(a.appointment_date)>new Date()&&["pending","confirmed"].includes(a.status);
      return <article key={a.id} className="rounded-2xl border bg-card p-5"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-extrabold text-primary">{formatAppointmentTime(a.appointment_date)} · {a.service_name} · {a.pet_name}</h2><span className="text-sm font-bold">{statusLabels[a.status as AppointmentStatus]??a.status}</span></div><p className="mt-2 text-sm">Dono / Dona: {a.client_name}</p><p className="text-sm break-all">{a.client_email} · {a.client_phone||"Sem telefone"}</p>{a.is_home_visit?<p className="text-sm">Domicílio: {a.visit_address}</p>:null}{editable?<div className="mt-4 flex flex-wrap gap-2">{a.status==="pending"?<Button variant="secondary" disabled={mutation.isPending} onClick={()=>mutation.mutate({id:a.id,status:"confirmed"})}>Confirmar consulta</Button>:null}<Button variant="outline" disabled={mutation.isPending} onClick={()=>{if(window.confirm("Cancelar esta consulta?"))mutation.mutate({id:a.id,status:"cancelled"})}}>Cancelar consulta</Button></div>:null}</article>
    })}{!query.data.appointments.length?<p className="rounded-xl border bg-card p-5 text-muted-foreground">Sem marcações neste dia.</p>:null}</div>}</>}
  </PrivateShell>
}
