import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CalendarDays, CalendarPlus, PawPrint, UserRound } from "lucide-react";

import { ClientAppointments } from "@/components/client-appointments";
import { ClientBooking } from "@/components/client-booking";
import { ClientProfile } from "@/components/client-profile";
import { ProfessionalRequest } from "@/components/professional-requests";
import { ClientPets } from "@/components/client-pets";
import { PortalError } from "@/components/portal-error";
import { PrivateShell, type PrivateNavItem } from "@/components/private-shell";
import { getClientPortal } from "@/lib/dashboard.functions";
import { readPendingBooking } from "@/lib/pending-booking";

const clientPortalQuery = queryOptions({
  queryKey: ["client-portal"],
  queryFn: () => getClientPortal(),
  staleTime: 20_000,
});

type ClientSection = "pets" | "booking" | "appointments" | "profile";
type ClientSearch = { section?: ClientSection | undefined };

export const Route = createFileRoute("/_authenticated/cliente")({
  validateSearch: (search: Record<string, unknown>): ClientSearch => ({
    section: search["section"] === "booking" || search["section"] === "appointments" || search["section"] === "profile" ? search["section"] : search["section"] === "pets" ? "pets" : undefined,
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(clientPortalQuery),
  head: () => ({
    meta: [
      { title: "Os meus pets e consultas | VitaVet" },
      { name: "description", content: "Gerir animais, marcar consultas e consultar fichas clínicas na área privada VitaVet." },
      { property: "og:title", content: "Área de cliente VitaVet" },
      { property: "og:description", content: "Animais, consultas e historial clínico num espaço reservado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ClientDashboard,
  errorComponent: PortalError,
});

const navItems: PrivateNavItem[] = [
  { id: "pets", label: "Os Meus Pets", icon: PawPrint },
  { id: "booking", label: "Marcar Consulta", icon: CalendarPlus },
  { id: "appointments", label: "As Minhas Marcações", icon: CalendarDays },
  { id: "profile", label: "O Meu Perfil", icon: UserRound },
];

function ClientDashboard() {
  const { data } = useSuspenseQuery(clientPortalQuery);
  // Esta rota não é renderizada no servidor, por isso a vaga guardada pode ser lida aqui.
  const [hasPendingBooking] = useState(() => readPendingBooking() !== null);
  const { section = hasPendingBooking ? "booking" : "pets" } = Route.useSearch();
  const navigate = useNavigate();
  const changeSection = (next: string) => {
    const section = next as ClientSection;
    void navigate({ to: "/cliente", search: { section } });
  };

  return (
    <PrivateShell area="cliente" profileName={data.profile.full_name} items={navItems} activeSection={section} onSectionChange={changeSection}>
      {section === "pets" ? <ClientPets pets={data.pets} records={data.records} /> : null}
      {section === "booking" ? <ClientBooking pets={data.pets} services={data.services} veterinarians={data.veterinarians} defaultAddress={data.profile.address} onBooked={() => changeSection("appointments")} /> : null}
      {section === "appointments" ? <ClientAppointments appointments={data.appointments} /> : null}
      {section === "profile" ? <><ClientProfile profile={data.profile} /><ProfessionalRequest eligible={!data.pets.length && !data.appointments.length} /></> : null}
    </PrivateShell>
  );
}
