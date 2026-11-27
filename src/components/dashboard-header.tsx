import { Link } from "@tanstack/react-router";
import { ArrowLeft, LogOut } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function DashboardHeader({ area }: { area: "cliente" | "veterinario" }) {
  const { signOut } = useAuth();

  return (
    <header className="border-b bg-background">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 sm:flex sm:justify-between sm:px-8">
        <Logo />
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <span className="hidden rounded-full bg-highlight px-3 py-1.5 text-xs font-bold text-primary sm:inline-flex">
            {area === "veterinario" ? "Acesso clínico" : "Área de cliente"}
          </span>
          <Button asChild variant="ghost" size="sm" className="hidden text-primary sm:inline-flex">
            <Link to="/">
              <ArrowLeft /> Voltar ao site
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => void signOut()}
          >
            <LogOut /> <span className="hidden min-[420px]:inline">Terminar sessão</span>
            <span className="min-[420px]:hidden">Sair</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
