import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CalendarDays, PawPrint } from "lucide-react";

import { PortalError } from "@/components/portal-error";
import { PrivateShell, type PrivateNavItem } from "@/components/private-shell";
import { VetAgenda } from "@/components/vet-agenda";
import { VetPatients } from "@/components/vet-patients";
import { getVetPortal } from "@/lib/dashboard.functions";
import { todayDateKey } from "@/lib/format";

const vetPortalQuery = queryOptions({
  queryKey: ["vet-portal"],
  queryFn: () => getVetPortal(),
  staleTime: 20_000,
});

type VetSection = "agenda" | "patients";
type VetSearch = { section?: VetSection | undefined; date?: string | undefined; view?: "day" | "week" | undefined };

export const Route = createFileRoute("/_authenticated/veterinario")({
  validateSearch: (search: Record<string, unknown>): VetSearch => ({
    section: search["section"] === "patients" ? "patients" : search["section"] === "agenda" ? "agenda" : undefined,
    date: typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"]) ? search["date"] : undefined,
    view: search["view"] === "week" ? "week" : search["view"] === "day" ? "day" : undefined,
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(vetPortalQuery),
  head: () => ({
    meta: [
      { title: "Agenda e pacientes | VitaVet" },
      { name: "description", content: "Área veterinária VitaVet para gerir marcações, bloqueios, pacientes e registos clínicos." },
      { property: "og:title", content: "Área clínica VitaVet" },
      { property: "og:description", content: "Agenda e fichas clínicas reservadas à equipa veterinária." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: VetDashboard,
  errorComponent: PortalError,
});

const navItems: PrivateNavItem[] = [
  { id: "agenda", label: "Agenda de Marcações", icon: CalendarDays },
  { id: "patients", label: "Pacientes e Fichas Clínicas", icon: PawPrint },
];

function VetDashboard() {
  const { data } = useSuspenseQuery(vetPortalQuery);
  const search = Route.useSearch();
  const navigate = useNavigate();
  const section = search.section ?? "agenda";
  const date = search.date ?? todayDateKey();
  const view = search.view ?? "day";

  const updateSearch = (changes: VetSearch) => {
    void navigate({ to: "/veterinario", search: { section: search.section, date: search.date, view: search.view, ...changes } });
  };

  return (
    <PrivateShell area="veterinario" profileName={data.profile.full_name} items={navItems} activeSection={section} onSectionChange={(next) => updateSearch({ section: next as VetSection })}>
      {section === "agenda" ? <VetAgenda appointments={data.appointments} blocks={data.blocks} closures={data.closures} date={date} view={view} onDateChange={(next) => updateSearch({ date: next })} onViewChange={(next) => updateSearch({ view: next })} /> : null}
      {section === "patients" ? <VetPatients pets={data.pets} records={data.records} history={data.history} /> : null}
    </PrivateShell>
  );
}
