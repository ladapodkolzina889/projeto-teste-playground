import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, CalendarPlus, Clock3, PawPrint, ShieldCheck } from "lucide-react";

import { DashboardHeader } from "@/components/dashboard-header";
import { getClientDashboard } from "@/lib/dashboard.functions";
import { formatAppointmentDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/cliente")({
  loader: () => getClientDashboard(),
  head: () => ({
    meta: [
      { title: "Área de cliente | VitaVet" },
      {
        name: "description",
        content: "Acompanhe os seus animais e as próximas consultas na área de cliente VitaVet.",
      },
      { property: "og:title", content: "Área de cliente VitaVet" },
      {
        property: "og:description",
        content: "Os seus animais e consultas num espaço reservado e protegido.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ClientDashboard,
});

const statusLabels: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  completed: "Concluída",
  cancelled: "Cancelada",
};

function ClientDashboard() {
  const data = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-muted">
      <DashboardHeader area="cliente" />
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
        <span className="inline-flex rounded-full bg-highlight px-3 py-1.5 text-xs font-bold text-primary">
          Área de cliente
        </span>
        <h1 className="text-balance mt-5 text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">
          Olá, {data.profile.full_name}.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Aqui encontra um resumo dos seus animais e das próximas consultas.
        </p>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <SummaryCard
            icon={PawPrint}
            value={String(data.petsCount)}
            label={data.petsCount === 1 ? "animal registado" : "animais registados"}
          />
          <SummaryCard
            icon={CalendarDays}
            value={String(data.appointments.length)}
            label="próximas consultas visíveis"
          />
          <SummaryCard
            icon={ShieldCheck}
            value="Protegidos"
            label="dados acessíveis apenas à sua conta e à clínica"
          />
        </div>

        <section className="mt-10 rounded-2xl border bg-card shadow-xs">
          <div className="border-b p-6">
            <h2 className="text-xl font-extrabold text-primary">Próximas consultas</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              As marcações futuras associadas à sua conta.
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
                        {formatAppointmentDate(appointment.appointment_date)}
                      </p>
                      {appointment.is_home_visit ? (
                        <p className="mt-1 text-xs font-semibold text-primary">
                          Consulta ao domicílio
                        </p>
                      ) : null}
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
              <CalendarPlus className="mx-auto size-8 text-secondary" />
              <h3 className="mt-4 font-bold text-primary">Ainda não há consultas futuras</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Quando uma marcação for registada pela clínica, poderá acompanhá-la aqui.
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
      <p className="mt-5 text-2xl font-extrabold text-primary">{value}</p>
      <p className="mt-1 text-sm leading-5 text-muted-foreground">{label}</p>
    </article>
  );
}
