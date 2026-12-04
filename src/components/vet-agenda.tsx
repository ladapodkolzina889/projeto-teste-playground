import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Ban,
  CalendarDays,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Home,
  Mail,
  Phone,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { SectionHeading } from "@/components/client-pets";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PtDateInput } from "@/components/ui/pt-date-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createScheduleBlock, deleteDayException, deleteScheduleBlock, saveDayException, updateAppointmentStatus } from "@/lib/dashboard.functions";
import { dayStatusLabels } from "@/lib/availability";
import { statusLabels, type AppointmentStatus, type ClinicClosure, type ScheduleBlock, type VetAppointment } from "@/lib/clinic";
import { appointmentDateKey, formatAppointmentTime, formatLongDateKey, formatShortDateKey, lisbonDateTimeToIso, shiftDateKey, todayDateKey, weekDateKeys } from "@/lib/format";
import { cn } from "@/lib/utils";

export function VetAgenda({
  appointments,
  blocks,
  closures,
  date,
  view,
  onDateChange,
  onViewChange,
}: {
  appointments: VetAppointment[];
  blocks: ScheduleBlock[];
  closures: ClinicClosure[];
  date: string;
  view: "day" | "week";
  onDateChange: (date: string) => void;
  onViewChange: (view: "day" | "week") => void;
}) {
  const [blockOpen, setBlockOpen] = useState(false);
  const [holidaysOpen, setHolidaysOpen] = useState(false);
  const closureByDay = new Map(closures.map((item) => [item.day, item]));
  const dates = view === "day" ? [date] : weekDateKeys(date);
  const visibleAppointments = appointments.filter((item) => dates.includes(appointmentDateKey(item.appointment_date)));
  const visibleBlocks = blocks.filter((item) => dates.includes(appointmentDateKey(item.starts_at)));

  return (
    <section>
      <SectionHeading
        eyebrow="Gestão clínica"
        title="Agenda de Marcações"
        description="Consulte a atividade diária ou semanal, atualize estados e reserve períodos indisponíveis."
        action={<div className="flex flex-wrap gap-2"><Button variant="outline" className="text-primary" onClick={() => setHolidaysOpen(true)}><CalendarOff /> Feriados e exceções</Button><Button variant="secondary" onClick={() => setBlockOpen(true)}><Ban /> Bloquear horário</Button></div>}
      />

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label={view === "day" ? "Dia anterior" : "Semana anterior"} onClick={() => onDateChange(shiftDateKey(date, view === "day" ? -1 : -7))}><ChevronLeft /></Button>
          <PtDateInput aria-label="Data da agenda" value={date} onValueChange={(value) => { if (value) onDateChange(value); }} className="w-40" />
          <Button variant="outline" size="icon" aria-label={view === "day" ? "Dia seguinte" : "Semana seguinte"} onClick={() => onDateChange(shiftDateKey(date, view === "day" ? 1 : 7))}><ChevronRight /></Button>
          <Button variant="ghost" size="sm" onClick={() => onDateChange(todayDateKey())}>Hoje</Button>
        </div>
        <div className="grid grid-cols-2 rounded-xl bg-muted p-1">
          <ViewButton active={view === "day"} onClick={() => onViewChange("day")}>Dia</ViewButton>
          <ViewButton active={view === "week"} onClick={() => onViewChange("week")}>Semana</ViewButton>
        </div>
      </div>

      <div className="mt-6 grid gap-5">
        {dates.map((day) => {
          const dayAppointments = visibleAppointments.filter((item) => appointmentDateKey(item.appointment_date) === day);
          const dayBlocks = visibleBlocks.filter((item) => appointmentDateKey(item.starts_at) === day);
          const closure = closureByDay.get(day);
          return (
            <section key={day} className="overflow-hidden rounded-2xl border bg-card shadow-xs">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/70 px-5 py-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h2 className="font-extrabold capitalize text-primary">{formatShortDateKey(day)}</h2>
                  {closure ? (
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", closure.kind === "open" ? "bg-secondary/20 text-primary" : "bg-primary text-primary-foreground")}>
                      <CalendarOff className="size-3.5" />
                      {closure.kind === "open" ? `${closure.name} · aberto por exceção` : `${dayStatusLabels.holiday} · ${closure.name}`}
                    </span>
                  ) : null}
                </div>
                <span className="rounded-full bg-highlight px-2.5 py-1 text-xs font-bold text-primary">{dayAppointments.length} {dayAppointments.length === 1 ? "consulta" : "consultas"}</span>
              </header>
              <div className="grid gap-4 p-4 sm:p-5">
                {dayBlocks.map((block) => <BlockCard key={block.id} block={block} />)}
                {dayAppointments.length ? dayAppointments.map((appointment) => <AgendaAppointment key={appointment.id} appointment={appointment} />) : null}
                {!dayAppointments.length && !dayBlocks.length ? <p className="py-6 text-center text-sm text-muted-foreground">{closure && closure.kind !== "open" ? "Clínica encerrada. Não são aceites novas marcações neste dia." : "Sem marcações neste dia."}</p> : null}
              </div>
            </section>
          );
        })}
      </div>

      {blockOpen ? <BlockDialog key={date} defaultDate={date} onClose={() => setBlockOpen(false)} /> : null}
      {holidaysOpen ? <HolidaysDialog closures={closures} onClose={() => setHolidaysOpen(false)} /> : null}
    </section>
  );
}

function AgendaAppointment({ appointment }: { appointment: VetAppointment }) {
  const queryClient = useQueryClient();
  const update = useServerFn(updateAppointmentStatus);
  const status = (appointment.status ?? "pending") as AppointmentStatus;
  const mutation = useMutation({
    mutationFn: (nextStatus: AppointmentStatus) => update({ data: { id: appointment.id, status: nextStatus } }),
    onSuccess: async () => {
      toast.success("Estado da consulta atualizado.");
      await queryClient.invalidateQueries({ queryKey: ["vet-portal"] });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <article className={cn("rounded-2xl border p-5", appointment.is_home_visit ? "border-secondary bg-accent" : "bg-background")}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-24 items-center gap-2 font-extrabold text-primary"><Clock3 className="size-5 text-secondary" />{formatAppointmentTime(appointment.appointment_date)}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-extrabold text-primary">{appointment.pets?.name ?? "Animal"} · {appointment.services?.name ?? "Consulta"}</h3>
            {appointment.is_home_visit ? <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-extrabold text-secondary-foreground"><Home className="size-3.5" /> Domicílio</span> : null}
          </div>
          <p className="mt-2 text-sm font-semibold text-primary">{appointment.profiles?.full_name ?? "Cliente"}</p>
          <p className="mt-1 text-sm text-muted-foreground">Veterinário: {appointment.veterinarian_name ?? "A definir pela clínica"}</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
            <a className="flex items-center gap-1.5 hover:text-primary" href={`mailto:${appointment.profiles?.email ?? ""}`}><Mail className="size-3.5" />{appointment.profiles?.email ?? "Email indisponível"}</a>
            <span className="flex items-center gap-1.5"><Phone className="size-3.5" />{appointment.profiles?.phone || "Telefone não indicado"}</span>
          </div>
          {appointment.is_home_visit ? <p className="mt-3 rounded-xl bg-background p-3 text-sm font-semibold text-primary"><Home className="mr-2 inline size-4 text-secondary" />{appointment.visit_address}</p> : null}
          <div className="mt-3 rounded-xl bg-muted p-3 text-sm leading-6 text-muted-foreground"><span className="font-bold text-primary">Sintomas:</span> {appointment.symptoms_notes || "Não indicados"}</div>
        </div>
        <div className="w-full shrink-0 lg:w-44">
          <Label htmlFor={`status-${appointment.id}`} className="text-xs">Estado da consulta</Label>
          <Select value={status} onValueChange={(value) => mutation.mutate(value as AppointmentStatus)} disabled={mutation.isPending}>
            <SelectTrigger id={`status-${appointment.id}`} className="mt-2 w-full bg-background"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(statusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
    </article>
  );
}

function BlockCard({ block }: { block: ScheduleBlock }) {
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteScheduleBlock);
  const mutation = useMutation({
    mutationFn: () => remove({ data: { id: block.id } }),
    onSuccess: async () => { toast.success("Bloqueio removido."); await queryClient.invalidateQueries({ queryKey: ["vet-portal"] }); },
    onError: (error) => toast.error(error.message),
  });
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-dashed border-primary/30 bg-muted p-4 sm:flex-row sm:items-center">
      <Ban className="size-5 shrink-0 text-primary" />
      <div className="flex-1"><p className="text-sm font-bold text-primary">Horário bloqueado · {formatAppointmentTime(block.starts_at)}–{formatAppointmentTime(block.ends_at)}</p><p className="mt-1 text-xs text-muted-foreground">{block.reason || "Indisponibilidade da clínica"}</p></div>
      <Button variant="ghost" size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate()}><Trash2 /> Desbloquear</Button>
    </div>
  );
}

const halfHours = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i/2)).padStart(2,"0")}:${i % 2 ? "30" : "00"}`);

function BlockDialog({ defaultDate, onClose }: { defaultDate: string; onClose: () => void }) {
  const [date, setDate] = useState(defaultDate >= todayDateKey() ? defaultDate : todayDateKey());
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("09:30");
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();
  const create = useServerFn(createScheduleBlock);
  const mutation = useMutation({
    mutationFn: () => create({ data: { startsAt: lisbonDateTimeToIso(date, start), endsAt: lisbonDateTimeToIso(date, end), reason } }),
    onSuccess: async () => {
      toast.success("Horário bloqueado com sucesso.");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["vet-portal"] }), queryClient.invalidateQueries({ queryKey: ["available-slots"] })]);
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Bloquear horário</DialogTitle><DialogDescription>O período deixa de aparecer como vaga. Não pode sobrepor consultas ativas.</DialogDescription></DialogHeader>
        <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
          <div className="grid gap-2"><Label htmlFor="block-date">Data</Label><PtDateInput id="block-date" min={todayDateKey()} required value={date} onValueChange={setDate} /></div>
          <div className="grid grid-cols-2 gap-3"><div className="grid gap-2"><Label htmlFor="block-start">Início</Label><select id="block-start" className="h-10 w-full rounded-md border bg-background px-2 text-sm" required value={start} onChange={(event) => setStart(event.target.value)}>{halfHours.map(time => <option key={time} value={time}>{time}</option>)}</select></div><div className="grid gap-2"><Label htmlFor="block-end">Fim</Label><select id="block-end" className="h-10 w-full rounded-md border bg-background px-2 text-sm" required value={end} onChange={(event) => setEnd(event.target.value)}>{halfHours.map(time => <option key={time} value={time}>{time}</option>)}</select></div></div>
          <div className="grid gap-2"><Label htmlFor="block-reason">Motivo (opcional)</Label><Textarea id="block-reason" maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" variant="secondary" disabled={mutation.isPending}>{mutation.isPending ? "A bloquear…" : <><Plus /> Confirmar bloqueio</>}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function HolidaysDialog({ closures, onClose }: { closures: ClinicClosure[]; onClose: () => void }) {
  const today = todayDateKey();
  const upcoming = closures.filter((item) => item.day >= today).slice(0, 20);
  const [day, setDay] = useState("");
  const [name, setName] = useState("");
  const queryClient = useQueryClient();
  const save = useServerFn(saveDayException);
  const remove = useServerFn(deleteDayException);
  const refresh = () =>
    Promise.all(
      ["vet-portal", "available-slots", "day-closure", "public-availability", "public-closures"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  const mutation = useMutation({
    mutationFn: (change: { day: string; action: "open" | "closed" | "remove"; name?: string }) =>
      change.action === "remove"
        ? remove({ data: { day: change.day } })
        : save({ data: { day: change.day, kind: change.action, name: change.name ?? "" } }),
    onSuccess: async (_result, change) => {
      toast.success(
        change.action === "open"
          ? "A clínica passa a abrir neste feriado."
          : change.action === "closed"
            ? "Dia de encerramento acrescentado."
            : "Exceção removida.",
      );
      if (change.action === "closed") {
        setDay("");
        setName("");
      }
      await refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Feriados e exceções</DialogTitle>
          <DialogDescription>
            A clínica encerra nos feriados nacionais e na Terça-feira de Carnaval. Pode abrir num feriado ou acrescentar um dia de encerramento, como um feriado municipal. As consultas já marcadas nunca são alteradas.
          </DialogDescription>
        </DialogHeader>

        <ul className="grid gap-2" aria-label="Próximos feriados e exceções">
          {upcoming.map((item) => (
            <li key={item.day} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-primary">{item.name}</p>
                <p className="text-xs text-muted-foreground first-letter:uppercase">{formatLongDateKey(item.day)}</p>
                <p className="mt-1 text-xs font-bold text-primary/70">
                  {item.kind === "open" ? "Aberto por exceção" : item.kind === "extra" ? "Encerramento extra" : dayStatusLabels.holiday}
                </p>
              </div>
              {item.kind === "holiday" ? (
                <Button variant="outline" size="sm" className="shrink-0 text-primary" disabled={mutation.isPending} aria-label={`Abrir a clínica em ${formatLongDateKey(item.day)}`} onClick={() => mutation.mutate({ day: item.day, action: "open" })}>Abrir a clínica</Button>
              ) : (
                <Button variant="ghost" size="sm" className="shrink-0" disabled={mutation.isPending} aria-label={`${item.kind === "open" ? "Voltar a encerrar" : "Remover"} ${formatLongDateKey(item.day)}`} onClick={() => mutation.mutate({ day: item.day, action: "remove" })}>
                  {item.kind === "open" ? "Voltar a encerrar" : <><Trash2 /> Remover</>}
                </Button>
              )}
            </li>
          ))}
        </ul>

        <form className="grid gap-4 border-t pt-5" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ day, action: "closed", name }); }}>
          <h3 className="text-sm font-extrabold text-primary">Acrescentar dia de encerramento</h3>
          <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="grid gap-2"><Label htmlFor="closure-day">Data</Label><PtDateInput id="closure-day" min={today} required value={day} onValueChange={setDay} /></div>
            <div className="grid gap-2"><Label htmlFor="closure-name">Nome</Label><Input id="closure-name" required maxLength={120} placeholder="Ex.: Feriado municipal" value={name} onChange={(event) => setName(event.target.value)} /></div>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Fechar</Button><Button type="submit" variant="secondary" disabled={mutation.isPending}><Plus /> Acrescentar</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ViewButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={cn("flex min-h-9 items-center justify-center gap-2 rounded-lg px-5 text-sm font-bold", active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground")}><CalendarDays className="size-4" />{children}</button>;
}
