import { useMemo, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Ban,
  CalendarCheck,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  Contrast,
  Minus,
  type LucideIcon,
} from "lucide-react";

import { PublicSlotDialog } from "@/components/public-slot-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import {
  dayStatus,
  dayStatusLabels,
  lastBookableDateKey,
  monthDateKeys,
  monthRequestRange,
  shiftMonthKey,
  type DayStatus,
  type PublicSlot,
} from "@/lib/availability";
import { getPublicAvailability, getPublicClosures } from "@/lib/availability.functions";
import {
  appointmentDateKey,
  formatAppointmentTime,
  formatLongDateKey,
  formatMonthKey,
  shiftDateKey,
  todayDateKey,
} from "@/lib/format";
import { readPendingBooking } from "@/lib/pending-booking";
import { cn } from "@/lib/utils";

type CalendarService = { id: string; name: string; duration_minutes: number | null };

const weekdays = [
  ["S", "Segunda-feira"],
  ["T", "Terça-feira"],
  ["Q", "Quarta-feira"],
  ["Q", "Quinta-feira"],
  ["S", "Sexta-feira"],
  ["S", "Sábado"],
  ["D", "Domingo"],
] as const;

const statusIcons: Record<DayStatus, LucideIcon> = {
  available: Circle,
  partial: Contrast,
  full: Ban,
  closed: Minus,
  holiday: CalendarOff,
};

const statusClasses: Record<DayStatus, string> = {
  available: "border-secondary/60 bg-secondary/15 text-primary hover:bg-secondary/30",
  partial: "border-highlight bg-highlight/25 text-primary hover:bg-highlight/45",
  full: "border-border bg-muted text-muted-foreground hover:border-primary/30",
  closed: "cursor-not-allowed border-dashed border-border text-muted-foreground",
  holiday: "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20",
};

const legendOrder: DayStatus[] = ["available", "partial", "full", "closed", "holiday"];

export function PublicBookingCalendar({ services, selectedServiceId, onServiceChange }: { services: CalendarService[]; selectedServiceId?: string; onServiceChange?: (id: string) => void }) {
  const hydrated = useHydrated();
  const { user, role } = useAuth();
  const fetchAvailability = useServerFn(getPublicAvailability);
  const fetchClosures = useServerFn(getPublicClosures);
  const [localServiceId, setLocalServiceId] = useState("");
  const serviceId = selectedServiceId ?? localServiceId;
  const setServiceId = onServiceChange ?? setLocalServiceId;
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const [focusedDay, setFocusedDay] = useState<string | null>(null);
  const [openDay, setOpenDay] = useState<string | null>(null);

  const today = hydrated ? todayDateKey() : null;
  const firstMonth = today?.slice(0, 7) ?? null;
  const lastDay = today ? lastBookableDateKey(today) : null;
  const lastMonth = lastDay?.slice(0, 7) ?? null;
  const month = chosenMonth ?? firstMonth;
  const service = services.find((item) => item.id === serviceId);
  const range = month && today ? monthRequestRange(month, today) : null;

  const availability = useQuery({
    queryKey: ["public-availability", serviceId, month],
    queryFn: () =>
      fetchAvailability({ data: { serviceId, from: range?.from ?? "", to: range?.to ?? "" } }),
    enabled: Boolean(serviceId && range),
    staleTime: 30_000,
  });

  const closures = useQuery({
    queryKey: ["public-closures", month],
    queryFn: () => fetchClosures({ data: { month: month ?? "" } }),
    enabled: Boolean(month && hydrated),
    staleTime: 5 * 60_000,
  });

  const nowMs = availability.dataUpdatedAt;
  const slotsByDay = useMemo(() => {
    const grouped = new Map<string, PublicSlot[]>();
    for (const slot of availability.data?.slots ?? []) {
      const key = appointmentDateKey(slot.start);
      const list = grouped.get(key);
      if (list) list.push(slot);
      else grouped.set(key, [slot]);
    }
    return grouped;
  }, [availability.data]);

  const closureByDay = useMemo(
    () => new Map((closures.data ?? availability.data?.closures ?? []).map((closure) => [closure.day, closure.name])),
    [closures.data, availability.data],
  );

  const days = useMemo(() => (month ? monthDateKeys(month) : []), [month]);
  const leadingBlanks = days[0] ? (new Date(`${days[0]}T12:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const cells: (string | null)[] = [...Array.from({ length: leadingBlanks }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) =>
    cells.slice(index * 7, index * 7 + 7),
  );

  const inRange = (day: string) => Boolean(today && lastDay && day >= today && day <= lastDay);
  const statusOf = (day: string): DayStatus | null => {
    if (closureByDay.has(day)) return "holiday";
    if (new Date(`${day}T12:00:00Z`).getUTCDay() === 0) return "closed";
    if (serviceId && availability.data && inRange(day)) {
      return dayStatus(slotsByDay.get(day) ?? [], nowMs);
    }
    return null; // Estado neutro: a disponibilidade depende do serviço.
  };
  const canOpen = (day: string) => {
    const status = statusOf(day);
    return Boolean(serviceId && availability.data && inRange(day) && status && status !== "closed");
  };
  const monthClosures = (closures.data ?? []).filter((closure) => closure.day.startsWith(month ?? ""));

  const fallbackFocus = today && days.includes(today) ? today : days[0];
  const tabStop = focusedDay && days.includes(focusedDay) ? focusedDay : fallbackFocus;

  const changeMonth = (delta: number) => {
    if (!month) return;
    setChosenMonth(shiftMonthKey(month, delta));
    setFocusedDay(null);
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (!tabStop) return;
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const target = shiftDateKey(tabStop, step);
    if (!days.includes(target)) return;
    setFocusedDay(target);
    document.getElementById(`agendar-dia-${target}`)?.focus();
  };

  const pending = hydrated && user && role === "client" ? readPendingBooking() : null;
  const pendingService = pending
    ? services.find((item) => item.id === pending.serviceId)
    : undefined;

  return (
    <section id="agendar" className="scroll-mt-24 bg-background py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-primary/60">
            Marcação online
          </p>
          <h2 className="text-balance mt-4 text-3xl font-extrabold tracking-tight text-primary sm:text-5xl">
            Agende a sua consulta
          </h2>
          <p className="mt-5 max-w-lg text-sm leading-7 text-muted-foreground">
            Escolha o serviço, veja os dias com vaga e selecione a hora que lhe dá mais jeito. Só
            pedimos que entre na sua conta para confirmar.
          </p>

          {pending && pendingService ? (
            <div className="mt-6 rounded-2xl border border-secondary/50 bg-secondary/10 p-4">
              <p className="text-sm font-bold text-primary">
                Tem uma vaga escolhida: {pendingService.name},{" "}
                {formatLongDateKey(appointmentDateKey(pending.slot))} às{" "}
                {formatAppointmentTime(pending.slot)}.
              </p>
              <Button asChild variant="secondary" size="sm" className="mt-3 rounded-full">
                <Link to="/cliente" search={{ section: "booking" }}>
                  Continuar com a marcação <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : null}

          <div className="mt-8 max-w-md">
            <Label htmlFor="agendar-servico" className="text-sm font-extrabold text-primary">
              Serviço
            </Label>
            <select
              id="agendar-servico"
              value={serviceId}
              onChange={(event) => {
                setServiceId(event.target.value);
                setOpenDay(null);
              }}
              className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-4 text-sm font-semibold text-primary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <option value="">Escolha um serviço</option>
              {services.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            {service ? (
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-primary/80">
                <Clock3 className="size-4 text-secondary" /> {service.duration_minutes ?? 30}{" "}
                minutos
              </p>
            ) : null}
          </div>

          <div className="mt-8">
            <h3 className="text-sm font-extrabold text-primary">Legenda</h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm text-primary lg:grid-cols-1">
              {legendOrder.map((status) => {
                const Icon = statusIcons[status];
                return (
                  <li key={status} className="flex items-center gap-3">
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-lg border",
                        statusClasses[status],
                        "cursor-default",
                      )}
                    >
                      <Icon className={cn("size-3.5", status === "available" && "fill-current")} />
                    </span>
                    <span className="min-w-0 font-semibold">{dayStatusLabels[status]}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="min-w-0 rounded-3xl border bg-card p-4 shadow-xs sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-primary">Data da consulta</h3>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="rounded-full text-primary"
                aria-label="Mês anterior"
                disabled={!month || !firstMonth || month <= firstMonth}
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft />
              </Button>
              <p
                aria-live="polite"
                className="min-w-36 text-center text-base font-extrabold text-primary first-letter:uppercase"
              >
                {month ? formatMonthKey(month) : "\u00a0"}
              </p>
              <Button
                variant="outline"
                size="icon"
                className="rounded-full text-primary"
                aria-label="Mês seguinte"
                disabled={!month || !lastMonth || month >= lastMonth}
                onClick={() => changeMonth(1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>

          <p role="status" className="mt-4 min-h-5 text-sm text-muted-foreground">
            {!serviceId
              ? "Escolha um serviço para ver a disponibilidade. Feriados e domingos estão assinalados."
              : availability.isPending && range
                ? "A consultar a disponibilidade…"
                : availability.isError
                  ? ""
                  : "Selecione um dia para ver as horas ou o nome do feriado."}
          </p>
          {closures.isError ? (
            <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              <span className="min-w-0 flex-1">Não foi possível consultar os feriados.</span>
              <Button variant="outline" size="sm" onClick={() => void closures.refetch()}>Tentar novamente</Button>
            </div>
          ) : null}
          {serviceId && availability.isError ? (
            <div
              role="alert"
              className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
              <span className="min-w-0 flex-1">Não foi possível consultar a disponibilidade.</span>
              <Button variant="outline" size="sm" onClick={() => void availability.refetch()}>
                Tentar novamente
              </Button>
            </div>
          ) : null}

          <table
            className="mt-4 w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5"
            aria-label={month ? `Calendário de ${formatMonthKey(month)}` : "Calendário"}
            onKeyDown={onGridKeyDown}
          >
            <thead>
              <tr>
                {weekdays.map(([short, long]) => (
                  <th
                    key={long}
                    scope="col"
                    abbr={long}
                    className="pb-2 text-xs font-extrabold text-primary/60"
                  >
                    {short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.length
                ? weeks.map((week, weekIndex) => (
                    <tr key={weekIndex}>
                      {week.map((day, dayIndex) => {
                        if (!day) return <td key={`vazio-${dayIndex}`} />;
                        const status = statusOf(day);
                        const openable = canOpen(day);
                        const Icon = status ? statusIcons[status] : null;
                        const loading = Boolean(
                          serviceId && inRange(day) && availability.isPending,
                        );
                        const description = status === "holiday"
                          ? `${dayStatusLabels.holiday}, ${closureByDay.get(day) ?? "Feriado"}`
                          : !inRange(day)
                            ? "fora do período de marcação"
                            : status === "closed"
                              ? dayStatusLabels.closed
                              : !serviceId
                                ? "escolha um serviço para ver a disponibilidade"
                                : status
                                  ? dayStatusLabels[status]
                                  : "a carregar";
                        return (
                          <td key={day} className="p-0">
                            <button
                              type="button"
                              id={`agendar-dia-${day}`}
                              tabIndex={day === tabStop ? 0 : -1}
                              aria-disabled={!openable}
                              aria-label={`${formatLongDateKey(day)}, ${description}`}
                              aria-current={day === today ? "date" : undefined}
                              onFocus={() => setFocusedDay(day)}
                              onClick={() => openable && setOpenDay(day)}
                              className={cn(
                                "flex h-12 w-full flex-col items-center justify-center gap-0.5 rounded-xl border text-sm font-bold transition focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:h-16 sm:text-base",
                                status
                                  ? statusClasses[status]
                                  : inRange(day)
                                    ? "border-border/70 bg-card text-primary hover:border-primary/30"
                                    : "border-transparent text-muted-foreground/60",
                                loading && "animate-pulse bg-muted",
                                day === today && "ring-2 ring-primary/40",
                              )}
                            >
                              <span>{Number(day.slice(8))}</span>
                              {Icon ? (
                                <Icon
                                  aria-hidden
                                  className={cn("size-3", status === "available" && "fill-current")}
                                />
                              ) : (
                                <span className="size-3" />
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))
                : Array.from({ length: 5 }, (_, row) => (
                    <tr key={row}>
                      {weekdays.map(([, long]) => (
                        <td key={long} className="p-0">
                          <div className="h-12 rounded-xl bg-muted sm:h-16" />
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarCheck className="size-4 shrink-0 text-secondary" /> Marcações até 90 dias, na
            hora de Lisboa.
          </p>
          <div className="mt-5 border-t border-border pt-4" aria-live="polite">
            <h4 className="flex items-center gap-2 text-sm font-bold text-primary">
              <CalendarOff className="size-4 text-secondary" /> Feriados e encerramentos deste mês
            </h4>
            {closures.isPending ? (
              <p className="mt-2 text-sm text-muted-foreground">A consultar os feriados…</p>
            ) : closures.isError ? (
              <p className="mt-2 text-sm text-muted-foreground">Não foi possível apresentar os encerramentos.</p>
            ) : monthClosures.length ? (
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {monthClosures.map((closure) => (
                  <li key={closure.day} className="flex items-start gap-2">
                    <CalendarOff className="mt-0.5 size-4 shrink-0 text-primary/70" aria-hidden />
                    <span><strong className="font-semibold text-primary">{Number(closure.day.slice(8))} {formatMonthKey(closure.day.slice(0, 7)).split(" de ")[0]}</strong> — {closure.name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Sem feriados ou encerramentos adicionais neste mês.</p>
            )}
          </div>
        </div>
      </div>

      {openDay && service ? (
        <PublicSlotDialog
          key={`${service.id}-${openDay}`}
          day={openDay}
          service={service}
          slots={slotsByDay.get(openDay) ?? []}
          closureName={closureByDay.get(openDay) ?? null}
          nowMs={nowMs}
          onClose={() => setOpenDay(null)}
        />
      ) : null}
    </section>
  );
}
