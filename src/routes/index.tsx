import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bone,
  CalendarCheck,
  Check,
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

import { PublicBookingCalendar } from "@/components/public-booking-calendar";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { ServicesCarousel } from "@/components/services-carousel";
import { useAuth } from "@/hooks/use-auth";
import { destinationForRole } from "@/lib/auth";
import { Button } from "@/components/ui/button";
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
      { title: "VitaVet | Clínica Veterinária" },
      {
        name: "description",
        content:
          "Consultas, prevenção, diagnóstico e cirurgia. Conheça os serviços veterinários VitaVet e marque a próxima consulta do seu animal.",
      },
      { property: "og:title", content: "VitaVet | Clínica Veterinária" },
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
  const bookingLink = { to: "/", hash: "agendar" } as const;
  const [serviceId, setServiceId] = useState("");
  const { user, role } = useAuth();
  function chooseService(id: string) {
    setServiceId(id);
    document.getElementById("agendar")?.scrollIntoView({ block: "start" });
    document.getElementById("agendar-servico")?.focus({ preventScroll: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section id="inicio" className="relative scroll-mt-24 overflow-hidden">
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
            <ServicesCarousel services={services} iconFor={serviceIcon} onChoose={chooseService} />
          </div>
        </section>

        <PublicBookingCalendar services={services} selectedServiceId={serviceId} onServiceChange={setServiceId} />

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
              <div className="mt-8 flex flex-wrap gap-3">
                {user ? (
                  <Button asChild variant="secondary" size="lg" className="rounded-full px-7">
                    <Link to={destinationForRole(role)}>Aceder à minha área <ArrowUpRight /></Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="secondary" size="lg" className="rounded-full px-7">
                      <Link to="/registo">Criar conta <ArrowUpRight /></Link>
                    </Button>
                    <Button asChild variant="outline" size="lg" className="rounded-full border-white/70 bg-transparent px-7 text-white hover:bg-white/10 hover:text-white">
                      <Link to="/auth">Entrar</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
            <div className="grid gap-6 bg-primary-foreground/5 p-8 sm:grid-cols-2 sm:p-12 md:grid-cols-1 lg:p-16">
              <ContactItem icon={Phone} label="Telefone" value="+351 210 000 000" />
              <ContactItem icon={Mail} label="Email" value="geral@vitavet.pt" />
              <ContactItem icon={MapPin} label="Morada" value="Rua da Saúde Animal, 25 · Lisboa" />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <BackToTop />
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
