import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { destinationForRole } from "@/lib/auth";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, role } = useAuth();
  const accountPath = destinationForRole(role);
  const bookingLink = !user
    ? ({ to: "/registo" } as const)
    : role === "vet"
      ? ({ to: "/veterinario" } as const)
      : ({ to: "/cliente", search: { section: "booking" } } as const);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Logo />
        <nav aria-label="Navegação principal" className="hidden items-center gap-8 md:flex">
          <a
            className="text-sm font-semibold text-primary/80 transition-colors hover:text-primary"
            href="#servicos"
          >
            Serviços
          </a>
          <a
            className="text-sm font-semibold text-primary/80 transition-colors hover:text-primary"
            href="#contactos"
          >
            Contactos
          </a>
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <Button asChild variant="ghost" className="rounded-full text-primary">
              <Link to={accountPath}>A minha área</Link>
            </Button>
          ) : (
            <Button asChild variant="ghost" className="rounded-full text-primary">
              <Link to="/auth">Entrar</Link>
            </Button>
          )}
          <Button asChild variant="secondary" className="rounded-full px-5">
            <Link {...bookingLink}>
              Marcar consulta <ArrowUpRight />
            </Link>
          </Button>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full text-primary md:hidden"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X /> : <Menu />}
        </Button>
      </div>
      {open ? (
        <div className="border-t bg-background px-5 py-5 md:hidden">
          <nav aria-label="Navegação móvel" className="mx-auto flex max-w-7xl flex-col gap-2">
            <a
              className="rounded-lg px-3 py-3 text-sm font-semibold text-primary hover:bg-muted"
              href="#servicos"
              onClick={() => setOpen(false)}
            >
              Serviços
            </a>
            <a
              className="rounded-lg px-3 py-3 text-sm font-semibold text-primary hover:bg-muted"
              href="#contactos"
              onClick={() => setOpen(false)}
            >
              Contactos
            </a>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Button asChild variant="outline" className="rounded-full">
                <Link to={user ? accountPath : "/auth"}>{user ? "A minha área" : "Entrar"}</Link>
              </Button>
              <Button asChild variant="secondary" className="rounded-full">
                <Link {...bookingLink}>Marcar consulta</Link>
              </Button>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
