import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bone,
  CalendarCheck,
  Check,
  Clock3,
  HeartPulse,
  Home,
  Mail,
  MapPin,
  Microscope,
  PawPrint,
  Phone,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  ScanLine,
  type LucideIcon,
} from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { destinationForRole } from "@/lib/auth";
import { getPublicServices } from "@/lib/services.functions";

const servicesQuery = queryOptions({
  queryKey: ["public-services"],
  queryFn: () => getPublicServices(),
  staleTime: 60_000,
});

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(servicesQuery),
  head: () => ({
    meta: [
      { title: "VitaVet | Clínica veterinária e cuidado animal" },
      {
        name: "description",
        content:
          "Consultas, prevenção, diagnóstico e cirurgia. Conheça os serviços veterinários VitaVet e marque a próxima consulta do seu animal.",
      },
      { property: "og:title", content: "VitaVet | Cuidado veterinário próximo" },
      {
        property: "og:description",
        content:
          "Serviços veterinários completos, com uma equipa dedicada à saúde e ao bem-estar do seu animal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function serviceIcon(name: string): LucideIcon {
  const normalized = name.toLowerCase();
  if (normalized.includes("vacina") || normalized.includes("desparasita")) return Syringe;
  if (normalized.includes("banho") || normalized.includes("tosquia")) return Scissors;
  if (normalized.includes("análise") || normalized.includes("sangu")) return Microscope;
  if (normalized.includes("cirurgia") || normalized.includes("recobro")) return Activity;
  if (normalized.includes("domicílio")) return Home;
  if (normalized.includes("raios")) return ScanLine;
  if (normalized.includes("ecografia")) return Activity;
  if (normalized.includes("nutri")) return Bone;
  if (normalized.includes("identifica")) return ShieldCheck;
  return Stethoscope;
}

function HomePage() {
  const { data: services } = useSuspenseQuery(servicesQuery);
  const { user, role } = useAuth();
  const accountPath = destinationForRole(role);
  const bookingLink = !user
    ? ({ to: "/registo" } as const)
    : role === "vet"
      ? ({ to: "/veterinario" } as const)
      : ({ to: "/cliente", search: { section: "booking" } } as const);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-grid opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
          <div className="absolute -right-32 top-16 size-96 rounded-full bg-highlight/20 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:py-28">
            <div className="min-w-0 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <span className="inline-flex items-center gap-2 rounded-full bg-highlight px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
                <Sparkles className="size-4" /> Cuidado que os faz sentir em casa
              </span>
              <h1 className="text-balance mt-7 max-w-3xl text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] text-primary sm:text-6xl lg:text-[4.4rem]">
                A saúde do seu melhor amigo,{" "}
                <span className="relative inline-block">
                  em boas mãos.
                  <span className="absolute -bottom-2 left-0 h-2 w-full rounded-full bg-secondary/70" />
                </span>
              </h1>
              <p className="mt-8 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
                Medicina veterinária atenta, moderna e próxima. Da prevenção ao tratamento, cuidamos
                de cada animal como se fosse nosso.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Button
                  asChild
                  variant="secondary"
                  size="lg"
                  className="h-13 rounded-full px-7 text-base"
                >
                  <Link {...bookingLink}>
                    Marcar consulta <ArrowUpRight />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-13 rounded-full border-primary/20 px-7 text-base text-primary hover:bg-accent"
                >
                  <a href="#servicos">
                    Conhecer serviços <ArrowRight />
                  </a>
                </Button>
              </div>
              <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm font-semibold text-primary">
                <span className="flex items-center gap-2">
                  <Check className="size-4 text-secondary" /> {services.length} serviços disponíveis
                </span>
                <span className="flex items-center gap-2">
                  <Check className="size-4 text-secondary" /> Atendimento personalizado
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full min-w-0 max-w-lg animate-in fade-in slide-in-from-right-6 duration-700 lg:max-w-none">
              <div className="absolute -left-8 -top-8 size-28 rounded-3xl bg-secondary/20 rotate-12" />
              <div className="relative overflow-hidden rounded-[2rem] bg-primary p-7 shadow-2xl shadow-primary/20 sm:p-10">
                <div className="absolute -right-20 -top-20 size-64 rounded-full border-[44px] border-highlight/10" />
                <div className="relative flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-highlight">
                      O seu companheiro
                    </p>
                    <h2 className="mt-3 text-2xl font-extrabold text-primary-foreground">
                      Sempre acompanhado.
                    </h2>
                  </div>
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                    <PawPrint className="size-7" />
                  </span>
                </div>
                <div className="relative mt-12 rounded-2xl bg-background p-5 shadow-xl">
                  <div className="flex items-center gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-primary">
                      <CalendarCheck className="size-6" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-muted-foreground">
                        Próxima consulta
                      </p>
                      <p className="truncate font-extrabold text-primary">
                        Tudo organizado, sem preocupações.
                      </p>
                    </div>
                  </div>
                  <div className="my-5 h-px bg-border" />
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Historial</p>
                      <p className="mt-1 font-bold text-primary">Sempre acessível</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Cuidado</p>
                      <p className="mt-1 font-bold text-primary">À medida</p>
                    </div>
                  </div>
                </div>
                <div className="relative mt-6 flex items-center gap-3 text-sm text-primary-foreground/75">
                  <HeartPulse className="size-5 text-secondary" /> Uma equipa dedicada em cada
                  etapa.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="servicos" className="scroll-mt-24 bg-muted py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid gap-6 md:grid-cols-[1fr_0.7fr] md:items-end">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-primary/60">
                  Cuidados completos
                </p>
                <h2 className="text-balance mt-4 text-3xl font-extrabold tracking-tight text-primary sm:text-5xl">
                  Serviços pensados para cada fase da vida.
                </h2>
              </div>
              <p className="max-w-lg text-sm leading-7 text-muted-foreground md:justify-self-end">
                Da consulta de rotina ao diagnóstico especializado, reunimos os cuidados essenciais
                numa experiência simples e tranquila.
              </p>
            </div>
            {services.length ? (
              <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {services.map((service, index) => {
                  const Icon = serviceIcon(service.name);
                  return (
                    <article
                      key={service.id}
                      className="group flex min-h-64 flex-col rounded-2xl border bg-card p-6 shadow-xs transition duration-300 hover:-translate-y-1 hover:border-secondary/60 hover:shadow-xl hover:shadow-primary/5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <span className="grid size-12 place-items-center rounded-xl bg-accent text-primary transition-colors group-hover:bg-secondary">
                          <Icon className="size-6" />
                        </span>
                        <span className="text-xs font-extrabold text-primary/25">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <h3 className="mt-6 text-lg font-extrabold leading-snug text-primary">
                        {service.name}
                      </h3>
                      <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                        {service.description}
                      </p>
                      <div className="mt-5 flex items-center justify-between gap-3 border-t pt-4">
                        {service.duration_minutes ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/70">
                            <Clock3 className="size-3.5" /> {service.duration_minutes} min
                          </span>
                        ) : (
                          <span />
                        )}
                        {service.price !== null ? (
                          <span className="rounded-full bg-highlight px-3 py-1 text-xs font-extrabold text-primary">
                            {new Intl.NumberFormat("pt-PT", {
                              style: "currency",
                              currency: "EUR",
                            }).format(service.price)}
                          </span>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="mt-12 rounded-2xl border bg-background p-8 text-center text-muted-foreground">
                Os serviços serão apresentados aqui assim que estiverem disponíveis.
              </p>
            )}
          </div>
        </section>

        <section id="contactos" className="scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto grid max-w-7xl overflow-hidden rounded-[2rem] bg-primary md:grid-cols-[1fr_0.9fr]">
            <div className="p-8 text-primary-foreground sm:p-12 lg:p-16">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-highlight">
                Estamos por perto
              </p>
              <h2 className="text-balance mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Vamos cuidar do próximo capítulo juntos.
              </h2>
              <p className="mt-5 max-w-lg text-sm leading-7 text-primary-foreground/75">
                Fale connosco para esclarecer dúvidas ou criar a sua conta para acompanhar os
                cuidados do seu animal.
              </p>
              <Button asChild variant="secondary" size="lg" className="mt-8 rounded-full px-7">
                <Link {...bookingLink}>
                  Começar agora <ArrowUpRight />
                </Link>
              </Button>
            </div>
            <div className="grid gap-6 bg-primary-foreground/5 p-8 sm:grid-cols-2 sm:p-12 md:grid-cols-1 lg:p-16">
              <ContactItem icon={Phone} label="Telefone" value="+351 210 000 000" />
              <ContactItem icon={Mail} label="Email" value="geral@vitavet.pt" />
              <ContactItem icon={MapPin} label="Morada" value="Rua da Saúde Animal, 25 · Lisboa" />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-muted">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.2fr_0.8fr_0.8fr]">
          <div>
            <Logo />
            <p className="mt-5 max-w-sm text-sm leading-6 text-muted-foreground">
              Cuidado veterinário próximo, atento e dedicado ao bem-estar do seu animal.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-primary">Horário</h2>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>Segunda a sexta · 09:00–19:00</li>
              <li>Sábado · 09:00–13:00</li>
              <li>Domingo · Encerrado</li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-primary">Contactos</h2>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>+351 210 000 000</li>
              <li>geral@vitavet.pt</li>
              <li>Lisboa, Portugal</li>
            </ul>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p>© 2026 VitaVet. Todos os direitos reservados.</p>
            <p>Feito para quem os ama.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ContactItem({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-highlight/15 text-highlight">
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-xs text-primary-foreground/60">{label}</p>
        <p className="mt-1 text-sm font-semibold text-primary-foreground">{value}</p>
      </div>
    </div>
  );
}
