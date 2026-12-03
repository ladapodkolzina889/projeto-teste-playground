import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarOff, LogIn, UserRoundPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { dayStatusLabels, slotState, slotStateLabels, type PublicSlot } from "@/lib/availability";
import { formatAppointmentTime, formatLongDateKey } from "@/lib/format";
import { savePendingBooking } from "@/lib/pending-booking";
import { cn } from "@/lib/utils";

export function PublicSlotDialog({
  day,
  service,
  slots,
  closureName,
  nowMs,
  onClose,
}: {
  day: string;
  service: { id: string; name: string; duration_minutes: number | null };
  slots: PublicSlot[];
  /** Nome do feriado quando a clínica está encerrada nesse dia. */
  closureName: string | null;
  nowMs: number;
  onClose: () => void;
}) {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState("");
  const [askAuth, setAskAuth] = useState(false);
  const dateLabel = formatLongDateKey(day);
  const hasFree = slots.some((slot) => slotState(slot, nowMs) === "available");

  const continueBooking = () => {
    if (!selected) return;
    if (user && role === "vet") {
      void navigate({ to: "/veterinario" });
      return;
    }
    savePendingBooking({ serviceId: service.id, slot: selected });
    if (user) {
      void navigate({ to: "/cliente", search: { section: "booking" } });
      return;
    }
    setAskAuth(true);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-xl overflow-y-auto p-5 sm:p-7"
        onCloseAutoFocus={(event) => {
          // Devolve o foco ao dia escolhido no calendário.
          event.preventDefault();
          document.getElementById(`agendar-dia-${day}`)?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold text-primary first-letter:uppercase">
            {dateLabel}
          </DialogTitle>
          <DialogDescription>
            {service.name} · {service.duration_minutes ?? 30} minutos
          </DialogDescription>
        </DialogHeader>

        {closureName ? (
          <div>
            <div className="flex items-start gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-5">
              <CalendarOff className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <p className="font-extrabold text-primary">{closureName}</p>
                <p className="mt-1 text-sm font-bold text-primary/80">{dayStatusLabels.holiday}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  A clínica está encerrada neste dia. Escolha outra data para marcar a sua consulta.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end border-t pt-5">
              <Button variant="outline" className="rounded-full text-primary" onClick={onClose}>
                Escolher outra data
              </Button>
            </div>
          </div>
        ) : askAuth ? (
          <div>
            <div className="flex items-start gap-3 rounded-2xl bg-muted p-5">
              <CalendarCheck className="mt-0.5 size-5 shrink-0 text-secondary" />
              <div>
                <p className="font-extrabold text-primary">
                  Vaga escolhida: {formatAppointmentTime(selected)}
                </p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Entre ou crie a sua conta para confirmar. Guardamos o serviço, a data e a hora que
                  escolheu.
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Button asChild variant="secondary" size="lg" className="rounded-full">
                <Link to="/auth">
                  <LogIn /> Entrar
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="rounded-full text-primary">
                <Link to="/registo">
                  <UserRoundPlus /> Criar conta
                </Link>
              </Button>
            </div>
            <Button variant="ghost" className="mt-3 text-primary" onClick={() => setAskAuth(false)}>
              <ArrowLeft /> Escolher outra hora
            </Button>
          </div>
        ) : (
          <div>
            {!hasFree ? (
              <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                Não existem horas livres neste dia. Experimente outra data.
              </p>
            ) : null}
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Horários do dia">
              {slots.map((slot) => {
                const state = slotState(slot, nowMs);
                const time = formatAppointmentTime(slot.start);
                const isSelected = selected === slot.start;
                return (
                  <li key={slot.start}>
                    <button
                      type="button"
                      disabled={state !== "available"}
                      aria-pressed={state === "available" ? isSelected : undefined}
                      aria-label={`${time}, ${slotStateLabels[state]}`}
                      onClick={() => setSelected(slot.start)}
                      className={cn(
                        "flex min-h-14 w-full flex-col items-center justify-center rounded-xl border px-2 py-2 text-sm transition focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                        state === "available" &&
                          !isSelected &&
                          "border-secondary/50 bg-background text-primary hover:bg-secondary/15",
                        state === "available" &&
                          isSelected &&
                          "border-secondary bg-secondary text-secondary-foreground",
                        state === "busy" &&
                          "cursor-not-allowed border-border bg-muted text-muted-foreground",
                        state === "past" &&
                          "cursor-not-allowed border-dashed border-border bg-transparent text-muted-foreground",
                      )}
                    >
                      <span className={cn("font-extrabold", state === "busy" && "line-through")}>
                        {time}
                      </span>
                      <span className="text-xs font-semibold">{slotStateLabels[state]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-6 flex justify-end border-t pt-5">
              <Button
                variant="secondary"
                size="lg"
                className="w-full rounded-full sm:w-auto"
                disabled={!selected}
                onClick={continueBooking}
              >
                Continuar com a marcação <ArrowRight />
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
