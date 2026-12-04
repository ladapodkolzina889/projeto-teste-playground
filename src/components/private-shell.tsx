import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, LogOut, Menu, type LucideIcon } from "lucide-react";

import { Logo } from "@/components/logo";
import { AppointmentNotifications } from "@/components/appointment-notifications";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

export type PrivateNavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
};

type PrivateShellProps = {
  area: "cliente" | "veterinario" | "administrador" | "secretariado";
  profileName: string;
  items: PrivateNavItem[];
  activeSection: string;
  onSectionChange: (section: string) => void;
  children: ReactNode;
};

export function PrivateShell({
  area,
  profileName,
  items,
  activeSection,
  onSectionChange,
  children,
}: PrivateShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { signOut } = useAuth();
  const areaLabel = { cliente: "Área de cliente", veterinario: "Área clínica", administrador: "Área administrativa", secretariado: "Área de secretariado" }[area];

  const navigation = (mobile = false) => (
    <nav aria-label={areaLabel} className="grid gap-2">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeSection;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => {
              onSectionChange(item.id);
              if (mobile) setMobileOpen(false);
            }}
            className={cn(
              "flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-left text-sm font-semibold transition-colors",
              active
                ? "bg-secondary text-secondary-foreground shadow-lg"
                : "text-primary-foreground/75 hover:bg-primary-foreground/10 hover:text-primary-foreground",
            )}
          >
            <Icon className="size-5 shrink-0" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );

  const sessionActions = (
    <div className="grid gap-2">
      <Button
        asChild
        variant="ghost"
        className="justify-start text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
      >
        <Link to="/">
          <ArrowLeft /> Voltar ao site
        </Link>
      </Button>
      <Button
        variant="ghost"
        className="justify-start text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
        onClick={() => void signOut()}
      >
        <LogOut /> Terminar sessão
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col bg-primary p-6 lg:flex">
        <Logo inverse />
        <div className="mt-10 rounded-xl border border-primary-foreground/15 bg-primary-foreground/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-highlight">
            {areaLabel}
          </p>
          <p className="mt-2 truncate text-sm font-bold text-primary-foreground">{profileName}</p>
        </div>
        <div className="mt-8">{navigation()}</div>
        <div className="mt-auto">{sessionActions}</div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background px-5 py-3 lg:hidden">
        <Logo />
        <Button variant="outline" size="icon" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
          <Menu />
        </Button>
      </header>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="flex w-80 flex-col border-primary bg-primary p-6">
          <SheetHeader className="text-left">
            <SheetTitle><Logo inverse /></SheetTitle>
            <SheetDescription className="text-primary-foreground/70">
              {profileName} · {areaLabel}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5">{navigation(true)}</div>
          <div className="mt-auto">{sessionActions}</div>
        </SheetContent>
      </Sheet>

      <main className="min-w-0 lg:pl-72">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10 xl:px-12">{area==="cliente"||area==="veterinario"?<AppointmentNotifications/>:null}{children}</div>
      </main>
    </div>
  );
}
