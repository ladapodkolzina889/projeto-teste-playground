import { useEffect, useMemo, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PublicService = { id: string; name: string; description: string | null; duration_minutes: number | null; price: number | null };
const priority = ["consulta geral", "check-up", "vacina", "nutri", "análises", "ecografia", "raios", "cirurgia", "recobro", "banhos", "domicílio", "identificação"];
function order(name: string) {
  const rank = priority.findIndex(part => name.toLocaleLowerCase("pt-PT").includes(part));
  return rank === -1 ? priority.length : rank;
}
function ServiceCard({ service, Icon, onChoose }: { service: PublicService; Icon: LucideIcon; onChoose: () => void }) {
  return (
    <article className="flex h-full min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-xs transition hover:border-secondary/60 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Icon className="size-5" aria-hidden /></span>
        <h3 className="min-w-0 text-base font-extrabold leading-snug text-primary">{service.name}</h3>
      </div>
      <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{service.description}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        {service.duration_minutes ? <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/80"><Clock3 className="size-3.5" /> {service.duration_minutes} min</span> : null}
        {service.price !== null ? <span className="text-xs font-bold text-primary">{new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(service.price)}</span> : null}
      </div>
      <Button variant="ghost" className="mt-2 min-h-11 justify-between rounded-xl px-2 text-primary" onClick={onChoose} aria-label={`Marcar consulta: ${service.name}`}>Marcar consulta <ArrowRight className="size-4" /></Button>
    </article>
  );
}

export function ServicesCarousel({ services, iconFor, onChoose }: { services: PublicService[]; iconFor: (name: string) => LucideIcon; onChoose: (id: string) => void }) {
  const ordered = useMemo(() => [...services].sort((a,b) => order(a.name) - order(b.name)), [services]);
  const [all, setAll] = useState(false);
  const [viewport, api] = useEmblaCarousel({ loop: false, align: "start", slidesToScroll: "auto", containScroll: "trimSnaps", breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } } });
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [prev, setPrev] = useState(false);
  const [next, setNext] = useState(false);
  useEffect(() => {
    if (!api) return;
    const update = () => { setPage(api.selectedScrollSnap()); setPages(Math.max(1, api.scrollSnapList().length)); setPrev(api.canScrollPrev()); setNext(api.canScrollNext()); };
    update();
    api.on("select", update).on("reInit", update);
    return () => { api.off("select", update).off("reInit", update); };
  }, [api]);
  if (!ordered.length) return <p className="mt-8 rounded-2xl border bg-background p-8 text-center text-muted-foreground">Os serviços serão apresentados aqui assim que estiverem disponíveis.</p>;
  const card = (service: PublicService) => <ServiceCard service={service} Icon={iconFor(service.name)} onChoose={() => onChoose(service.id)} />;
  return (
    <div className="mt-8" role="region" aria-label="Serviços veterinários">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">{all ? `${ordered.length} serviços` : `Página ${page+1} de ${pages} · ${ordered.length} serviços`}</p>
        {!all ? <div className="flex gap-2">
          <Button variant="outline" size="icon" className="size-11 rounded-full text-primary" disabled={!prev} onClick={() => api?.scrollPrev()} aria-label="Serviços anteriores"><ChevronLeft /></Button>
          <Button variant="outline" size="icon" className="size-11 rounded-full text-primary" disabled={!next} onClick={() => api?.scrollNext()} aria-label="Próximos serviços"><ChevronRight /></Button>
        </div> : null}
      </div>
      {all ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{ordered.map(service => <div key={service.id}>{card(service)}</div>)}</div> :
        <div ref={viewport} className="overflow-hidden" aria-label="Carrossel de serviços" tabIndex={0} onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft") { event.preventDefault(); api?.scrollPrev(); }
          if (event.key === "ArrowRight") { event.preventDefault(); api?.scrollNext(); }
        }}>
          <div className="-ml-4 flex touch-pan-y">
            {ordered.map(service => <div key={service.id} className="min-w-0 shrink-0 grow-0 basis-full pl-4 sm:basis-1/2 xl:basis-1/4">{card(service)}</div>)}
          </div>
        </div>}
      {!all && pages > 1 ? <div className="mt-3 flex flex-wrap items-center justify-center" aria-label="Páginas de serviços">
        {Array.from({ length: pages }, (_, i) => <button key={i} type="button" onClick={() => api?.scrollTo(i)} aria-label={`Página ${i+1} de ${pages}`} aria-current={page === i ? "true" : undefined} className="grid size-9 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring"><span className={cn("h-2 rounded-full transition-all", i === page ? "w-5 bg-primary" : "w-2 bg-primary/25")} /></button>)}
      </div> : null}
      <div className="mt-3 text-center"><Button variant="outline" className="min-h-11 rounded-full px-6 text-primary" onClick={() => {setAll(v => !v); setPage(0);}} aria-expanded={all}>{all ? "Mostrar menos" : "Ver todos os serviços"}</Button></div>
    </div>
  );
}
