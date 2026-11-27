import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ClipboardList, Clock3, PawPrint, Stethoscope } from "lucide-react";

import { DashboardHeader } from "@/components/dashboard-header";
import { getVetDashboard } from "@/lib/dashboard.functions";
import { formatAppointmentDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/veterinario")({
  loader: () => getVetDashboard(),
  head: () => ({
    meta: [
      { title: "Área clínica | VitaVet" },
      {
        name: "description",
        content:
          "Área reservada da equipa veterinária VitaVet para consultar a atividade da clínica.",
      },
      { property: "og:title", content: "Área clínica VitaVet" },
      {
        property: "og:description",
        content: "Acesso veterinário reservado aos dados e consultas da clínica.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: VetDashboard,
});

const statusLabels: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  completed: "Concluída",
  cancelled: "Cancelada",
};

function VetDashboard() {
  const data = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-muted">
      <DashboardHeader area="veterinario" />
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
        <span className="inline-flex items-center gap-2 rounded-full bg-highlight px-3 py-1.5 text-xs font-bold text-primary">
          <Stethoscope className="size-3.5" /> Acesso de veterinário
        </span>
        <h1 className="text-balance mt-5 text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">
          Bem-vindo, {data.profile.full_name}.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Uma visão rápida da atividade e das próximas consultas da clínica.
        </p>

        <div className="mt-9 grid gap-5 sm:grid-cols-3">
          <SummaryCard
            icon={PawPrint}
            value={String(data.petsCount)}
            label="animais acompanhados"
          />
          <SummaryCard
            icon={ClipboardList}
            value={String(data.servicesCount)}
            label="serviços disponíveis"
          />
          <SummaryCard
            icon={CalendarDays}
            value={String(data.appointments.length)}
            label="próximas consultas visíveis"
          />
        </div>

        <section className="mt-10 rounded-2xl border bg-card shadow-xs">
          <div className="border-b p-6">
            <h2 className="text-xl font-extrabold text-primary">Agenda futura</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              As próximas marcações registadas na clínica.
            </p>
          </div>
          {data.appointments.length ? (
            <ul className="divide-y">
              {data.appointments.map((appointment) => (
                <li
                  key={appointment.id}
                  className="grid gap-4 p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                      <Clock3 className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-primary">
                        {appointment.services?.name ?? "Consulta veterinária"}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {appointment.pets?.name ?? "Animal"} ·{" "}
                        {appointment.profiles?.full_name ?? "Cliente"} ·{" "}
                        {formatAppointmentDate(appointment.appointment_date)}
                      </p>
                    </div>
                  </div>
                  <span className="w-fit rounded-full bg-highlight px-3 py-1.5 text-xs font-bold text-primary">
                    {statusLabels[appointment.status ?? "pending"] ??
                      appointment.status ??
                      "Pendente"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-10 text-center">
              <CalendarDays className="mx-auto size-8 text-secondary" />
              <h3 className="mt-4 font-bold text-primary">Não existem consultas futuras</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                A agenda futura está atualmente vazia.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof PawPrint;
  value: string;
  label: string;
}) {
  return (
    <article className="rounded-2xl border bg-card p-6 shadow-xs">
      <Icon className="size-6 text-secondary" />
      <p className="mt-5 text-3xl font-extrabold text-primary">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </article>
  );
}
