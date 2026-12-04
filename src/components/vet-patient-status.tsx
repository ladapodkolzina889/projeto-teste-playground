import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Archive, CalendarX2, History, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PtDateInput } from "@/components/ui/pt-date-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  clinicalStatusLabels,
  clinicalStatusOf,
  statusChangeLabel,
  statusLabels,
  type AppointmentStatus,
  type ClinicalStatus,
  type StatusHistoryEntry,
  type VetPet,
} from "@/lib/clinic";
import {
  changePatientStatus,
  getPetFutureAppointments,
  reactivatePatient,
  updatePetClinicalStatus,
} from "@/lib/dashboard.functions";
import { formatAppointmentDate, todayDateKey } from "@/lib/format";

export type PatientAction = { type: "clinical" | "archive" | "deceased" | "reactivate"; pet: VetPet };

export function PatientActionDialog({ action, onClose }: { action: PatientAction; onClose: () => void }) {
  if (action.type === "clinical") return <ClinicalStatusDialog pet={action.pet} onClose={onClose} />;
  if (action.type === "reactivate") return <ReactivateDialog pet={action.pet} onClose={onClose} />;
  return <EndOfCareDialog pet={action.pet} kind={action.type} onClose={onClose} />;
}

function useRefreshClinic() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["vet-portal"] }),
      queryClient.invalidateQueries({ queryKey: ["client-portal"] }),
      queryClient.invalidateQueries({ queryKey: ["available-slots"] }),
      queryClient.invalidateQueries({ queryKey: ["pet-future-appointments"] }),
    ]);
}

function NotesField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Observações <span className="font-normal text-muted-foreground">(opcional)</span></Label>
      <Textarea id={id} rows={3} maxLength={1000} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function DialogActions({ pending, onClose, children }: { pending: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancelar</Button>
      {children}
    </div>
  );
}

function ClinicalStatusDialog({ pet, onClose }: { pet: VetPet; onClose: () => void }) {
  const current = clinicalStatusOf(pet);
  const [status, setStatus] = useState<ClinicalStatus>(current);
  const [notes, setNotes] = useState("");
  const refresh = useRefreshClinic();
  const update = useServerFn(updatePetClinicalStatus);
  const mutation = useMutation({
    mutationFn: () => update({ data: { petId: pet.id, status, notes } }),
    onSuccess: async () => {
      await refresh();
      toast.success("Estado clínico atualizado.");
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Atualizar estado clínico · {pet.name}</DialogTitle>
          <DialogDescription>Estado atual: {clinicalStatusLabels[current]}. A alteração fica registada no histórico do paciente.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
          <div className="grid gap-2">
            <Label htmlFor="clinical-status">Novo estado clínico</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as ClinicalStatus)}>
              <SelectTrigger id="clinical-status" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(clinicalStatusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <NotesField id="clinical-notes" value={notes} onChange={setNotes} />
          <DialogActions pending={mutation.isPending} onClose={onClose}>
            <Button type="submit" variant="secondary" disabled={mutation.isPending || status === current}><Save /> {mutation.isPending ? "A guardar…" : "Guardar estado clínico"}</Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EndOfCareDialog({ pet, kind, onClose }: { pet: VetPet; kind: "archive" | "deceased"; onClose: () => void }) {
  const deceased = kind === "deceased";
  const [deceasedAt, setDeceasedAt] = useState(todayDateKey());
  const [notes, setNotes] = useState("");
  const refresh = useRefreshClinic();
  const fetchFuture = useServerFn(getPetFutureAppointments);
  const change = useServerFn(changePatientStatus);
  const future = useQuery({
    queryKey: ["pet-future-appointments", pet.id],
    queryFn: () => fetchFuture({ data: { petId: pet.id } }),
    staleTime: 0,
  });
  const mutation = useMutation({
    mutationFn: () => change({ data: { petId: pet.id, status: deceased ? "deceased" : "archived", deceasedAt: deceased ? deceasedAt : "", notes } }),
    onSuccess: async (result) => {
      await refresh();
      const cancelled = result.cancelled === 1 ? " 1 marcação futura foi cancelada." : result.cancelled > 1 ? ` ${result.cancelled} marcações futuras foram canceladas.` : "";
      toast.success(`${deceased ? "Falecimento registado." : "Paciente arquivado."}${cancelled}`);
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });
  const appointments = future.data ?? [];

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{deceased ? "Registar falecimento" : "Arquivar paciente"} · {pet.name}</DialogTitle>
          <DialogDescription>
            {deceased
              ? "O paciente deixa de poder ter novas marcações e este registo não pode ser revertido por uma reativação. A ficha clínica e o historial são preservados."
              : "O paciente deixa de poder ter novas marcações até ser reativado. A ficha clínica e o historial são preservados."}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (!mutation.isPending && future.isSuccess) mutation.mutate(); }}>
          <div className="rounded-xl border bg-muted p-4" aria-live="polite">
            <p className="flex items-center gap-2 text-sm font-extrabold text-primary"><CalendarX2 className="size-4 text-secondary" /> Marcações futuras que serão canceladas</p>
            {future.isPending ? <p className="mt-2 text-sm text-muted-foreground">A consultar as marcações…</p> : null}
            {future.isError ? (
              <div className="mt-2">
                <p role="alert" className="text-sm text-destructive">{future.error.message}</p>
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => void future.refetch()}>Tentar novamente</Button>
              </div>
            ) : null}
            {future.isSuccess && !appointments.length ? <p className="mt-2 text-sm text-muted-foreground">Este paciente não tem marcações futuras pendentes ou confirmadas.</p> : null}
            {appointments.length ? (
              <ul className="mt-3 grid gap-2">
                {appointments.map((item) => (
                  <li key={item.id} className="rounded-lg border bg-background px-3 py-2 text-sm">
                    <strong className="text-primary">{formatAppointmentDate(item.appointmentDate)}</strong>
                    <span className="text-muted-foreground"> · {item.serviceName} · {statusLabels[item.status as AppointmentStatus] ?? "Pendente"}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {deceased ? (
            <div className="grid gap-2 sm:max-w-xs">
              <Label htmlFor="deceased-date">Data de falecimento</Label>
              <PtDateInput id="deceased-date" required max={todayDateKey()} {...(pet.birth_date ? { min: pet.birth_date } : {})} value={deceasedAt} onValueChange={setDeceasedAt} />
              <p className="text-xs text-muted-foreground">Formato DD/MM/AAAA.</p>
            </div>
          ) : null}
          <NotesField id="patient-status-notes" value={notes} onChange={setNotes} />
          <DialogActions pending={mutation.isPending} onClose={onClose}>
            <Button type="submit" disabled={mutation.isPending || !future.isSuccess || (deceased && !deceasedAt)}>
              {deceased ? null : <Archive />}
              {mutation.isPending ? "A guardar…" : deceased ? "Confirmar falecimento" : "Confirmar arquivamento"}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReactivateDialog({ pet, onClose }: { pet: VetPet; onClose: () => void }) {
  const [notes, setNotes] = useState("");
  const refresh = useRefreshClinic();
  const reactivate = useServerFn(reactivatePatient);
  const mutation = useMutation({
    mutationFn: () => reactivate({ data: { petId: pet.id, notes } }),
    onSuccess: async () => {
      await refresh();
      toast.success("Paciente reativado.");
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reativar paciente · {pet.name}</DialogTitle>
          <DialogDescription>O paciente volta à lista de ativos e pode ter novas marcações. As consultas canceladas no arquivamento não são repostas.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
          <NotesField id="reactivate-notes" value={notes} onChange={setNotes} />
          <DialogActions pending={mutation.isPending} onClose={onClose}>
            <Button type="submit" variant="secondary" disabled={mutation.isPending}><RotateCcw /> {mutation.isPending ? "A guardar…" : "Reativar paciente"}</Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StatusHistory({ entries }: { entries: StatusHistoryEntry[] }) {
  return (
    <section className="mt-7" aria-labelledby="status-history-title">
      <h3 id="status-history-title" className="flex items-center gap-2 text-sm font-extrabold text-primary"><History className="size-4 text-secondary" /> Histórico de estados</h3>
      {entries.length ? (
        <ul className="mt-3 grid gap-2">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-xl border bg-card p-3 text-sm">
              <p className="font-bold text-primary">{entry.change_type === "clinical" ? "Estado clínico" : "Estado do paciente"}: {statusChangeLabel(entry)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{formatAppointmentDate(entry.created_at)} · {entry.profiles?.full_name ?? "Equipa veterinária"}</p>
              {entry.notes ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{entry.notes}</p> : null}
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-muted-foreground">Ainda não existem alterações de estado registadas.</p>}
    </section>
  );
}
