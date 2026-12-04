import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock, CalendarX, Clock3, History, Home } from "lucide-react";
import { toast } from "sonner";

import { SectionHeading } from "@/components/client-pets";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cancelAppointment } from "@/lib/dashboard.functions";
import {
  canCancelAppointment,
  isUpcomingAppointment,
  statusLabels,
  type AppointmentStatus,
  type ClientAppointment,
} from "@/lib/clinic";
import { formatAppointmentDate } from "@/lib/format";

export function ClientAppointments({ appointments }: { appointments: ClientAppointment[] }) {
  const [cancelling, setCancelling] = useState<ClientAppointment | null>(null);
  const queryClient = useQueryClient();
  const cancel = useServerFn(cancelAppointment);
  const upcoming = appointments.filter((item) => isUpcomingAppointment(item)).sort((a, b) => a.appointment_date.localeCompare(b.appointment_date));
  const history = appointments.filter((item) => !isUpcomingAppointment(item));

  const mutation = useMutation({
    mutationFn: (id: string) => cancel({ data: { id } }),
    onSuccess: async () => {
      toast.success("Marcação cancelada. A hora voltou a ficar disponível.");
      setCancelling(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["client-portal"] }),
        queryClient.invalidateQueries({ queryKey: ["available-slots"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <section>
      <SectionHeading eyebrow="Acompanhamento" title="As Minhas Marcações" description="Consulte as próximas visitas e todo o historial de marcações." />
      <AppointmentGroup title="Próximas Consultas" icon={CalendarClock} appointments={upcoming} empty="Não tem consultas futuras ativas." onCancel={setCancelling} />
      <AppointmentGroup title="Histórico de Marcações" icon={History} appointments={history} empty="Ainda não existem marcações no historial." />

      <AlertDialog open={cancelling !== null} onOpenChange={(open) => !open && setCancelling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar esta consulta?</AlertDialogTitle>
            <AlertDialogDescription>{cancelling ? `${cancelling.services?.name ?? "Consulta"} de ${cancelling.pets?.name ?? "animal"}, ${formatAppointmentDate(cancelling.appointment_date)}. Esta ação liberta o horário.` : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter consulta</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={mutation.isPending} onClick={(event) => { event.preventDefault(); if (cancelling) mutation.mutate(cancelling.id); }}>{mutation.isPending ? "A cancelar…" : "Sim, cancelar"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function AppointmentGroup({ title, icon: Icon, appointments, empty, onCancel }: { title: string; icon: typeof Clock3; appointments: ClientAppointment[]; empty: string; onCancel?: (appointment: ClientAppointment) => void }) {
  return (
    <div className="mt-9">
      <h2 className="flex items-center gap-2 text-xl font-extrabold text-primary"><Icon className="size-5 text-secondary" /> {title}<span className="rounded-full bg-highlight px-2.5 py-1 text-xs">{appointments.length}</span></h2>
      {appointments.length ? (
        <ul className="mt-4 grid gap-4">
          {appointments.map((appointment) => {
            const status = (appointment.status ?? "pending") as AppointmentStatus;
            return (
              <li key={appointment.id} className="rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Clock3 className="size-6" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold text-primary">{appointment.services?.name ?? "Consulta veterinária"}</h3><span className="rounded-full bg-highlight px-2.5 py-1 text-xs font-bold text-primary">{statusLabels[status]}</span></div>
                    <p className="mt-2 text-sm text-muted-foreground">{appointment.pets?.name ?? "Animal"} · {formatAppointmentDate(appointment.appointment_date)}</p>
                    <p className="mt-2 text-sm font-semibold text-primary">Veterinário: {appointment.veterinarian_name ?? "A definir pela clínica"}</p>
                    {appointment.is_home_visit ? <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-primary"><Home className="mt-0.5 size-4 shrink-0 text-secondary" /> Domicílio: {appointment.visit_address}</p> : null}
                    {appointment.symptoms_notes ? <p className="mt-2 text-xs leading-5 text-muted-foreground">Sintomas: {appointment.symptoms_notes}</p> : null}
                  </div>
                  {onCancel && canCancelAppointment(appointment.status, appointment.appointment_date) ? <Button variant="outline" size="sm" className="shrink-0 text-destructive" onClick={() => onCancel(appointment)}><CalendarX /> Cancelar</Button> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-4 rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}
