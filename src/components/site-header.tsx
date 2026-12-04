import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { destinationForRole } from "@/lib/auth";
import { cn } from "@/lib/utils";

const sections = [
  { id: "inicio", label: "Início" },
  { id: "servicos", label: "Serviços" },
  { id: "agendar", label: "Agendamento" },
  { id: "contactos", label: "Contactos" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>("inicio");
  const path = useRouterState({ select: (state) => state.location.pathname });
  const { user, role } = useAuth();
  const accountPath = destinationForRole(role);
  const bookingLink = { to: "/", hash: "agendar" } as const;

  useEffect(() => {
    if (path !== "/") return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        let current: string = "inicio";
        for (const section of sections) {
          const el = document.getElementById(section.id);
          if (el && el.getBoundingClientRect().top <= 120) current = section.id;
        }
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = "contactos";
        setActive(current);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [path]);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const nav = (mobile: boolean) => sections.map(({ id, label }) => (
    <Link key={id} to="/" hash={id} onClick={() => setOpen(false)}
      aria-current={path === "/" && active === id ? "location" : undefined}
      className={cn("text-sm font-semibold text-primary/80 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring",
        mobile ? "rounded-lg px-3 py-3 hover:bg-muted" : "border-b-2 py-2",
        path === "/" && active === id ? (mobile ? "bg-accent text-primary" : "border-secondary text-primary") : "border-transparent")}>
      {label}
    </Link>
  ));
  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Logo />
        <nav aria-label="Navegação principal" className="hidden items-center gap-5 lg:flex xl:gap-8">{nav(false)}</nav>
        <div className="hidden items-center gap-3 lg:flex">
          <Button asChild variant="ghost" className="rounded-full text-primary"><Link to={user ? accountPath : "/auth"}>{user ? "A minha área" : "Entrar"}</Link></Button>
          <Button asChild variant="secondary" className="rounded-full px-5"><Link {...bookingLink}>Marcar consulta <ArrowUpRight /></Link></Button>
        </div>
        <Button variant="ghost" size="icon" className="size-11 rounded-full text-primary lg:hidden" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} aria-controls="mobile-site-menu" onClick={() => setOpen(v => !v)}>{open ? <X /> : <Menu />}</Button>
      </div>
      {open ? (
        <div id="mobile-site-menu" className="border-t bg-background px-5 py-5 lg:hidden">
          <nav aria-label="Navegação móvel" className="mx-auto flex max-w-7xl flex-col gap-2">
            {nav(true)}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Button asChild variant="outline" className="min-h-11 rounded-full"><Link to={user ? accountPath : "/auth"} onClick={() => setOpen(false)}>{user ? "A minha área" : "Entrar"}</Link></Button>
              <Button asChild variant="secondary" className="min-h-11 rounded-full"><Link {...bookingLink} onClick={() => setOpen(false)}>Marcar consulta</Link></Button>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
