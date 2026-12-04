import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatAppointmentDate } from "@/lib/format";

export function AppointmentNotifications(){
  const {user,role}=useAuth();
  const [open,setOpen]=useState(false);
  const qc=useQueryClient();
  const key=["appointment-notifications",user?.id];
  const query=useQuery({queryKey:key,enabled:!!user&&(role==="client"||role==="vet"),staleTime:30_000,refetchInterval:45_000,refetchIntervalInBackground:false,queryFn:async()=>{
    const {data,error}=await supabase.from("appointment_notifications").select("id,message,created_at,read_at").order("created_at",{ascending:false}).limit(30);
    if(error)throw new Error("Não foi possível carregar as notificações.");
    return data;
  }});
  const unread=(query.data??[]).filter(n=>!n.read_at);
  const mark=useMutation({mutationFn:async()=>{
    if(!unread.length)return;
    const {error}=await supabase.from("appointment_notifications").update({read_at:new Date().toISOString()}).in("id",unread.map(n=>n.id));
    if(error)throw new Error("Não foi possível marcar as notificações como lidas.");
  },onSuccess:()=>qc.invalidateQueries({queryKey:key})});
  if(role!=="client"&&role!=="vet")return null;
  return <div className="mb-4 flex justify-end">
    <Button type="button" variant="outline" aria-label={"Notificações"+(unread.length?" ("+unread.length+" por ler)":"")} onClick={()=>{setOpen(true);void query.refetch()}}><Bell/> Notificações {unread.length?<span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-primary">{unread.length}</span>:null}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Notificações</DialogTitle><DialogDescription>Novas marcações e alterações de estado das consultas.</DialogDescription></DialogHeader>
      {query.isPending?<p>A carregar…</p>:query.isError?<p role="alert">Não foi possível carregar as notificações.</p>:!query.data?.length?<p className="text-sm text-muted-foreground">Ainda não tem notificações.</p>:<ul className="grid gap-2">{query.data.map(n=><li key={n.id} className={"rounded-xl border p-3 text-sm "+(!n.read_at?"bg-accent":"bg-card")}><p className="font-semibold text-primary">{n.message}</p><p className="mt-1 text-xs text-muted-foreground">{formatAppointmentDate(n.created_at)}{!n.read_at?" · Nova":""}</p></li>)}</ul>}
      {mark.isError?<p role="alert" className="text-sm text-destructive">{mark.error.message}</p>:null}
      <Button type="button" variant="outline" disabled={!unread.length||mark.isPending} onClick={()=>mark.mutate()}><Check/> Marcar como lidas</Button>
    </DialogContent></Dialog>
  </div>;
}
