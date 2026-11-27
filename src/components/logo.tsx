import { Link } from "@tanstack/react-router";
import { PawPrint } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link to="/" aria-label="VitaVet — página inicial" className="inline-flex items-center gap-2.5">
      <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary shadow-sm">
        <PawPrint className="size-5" strokeWidth={2.4} />
      </span>
      <span
        className={cn(
          "text-xl font-extrabold tracking-tight",
          inverse ? "text-primary-foreground" : "text-primary",
        )}
      >
        Vita<span className="text-secondary">Vet</span>
      </span>
    </Link>
  );
}
