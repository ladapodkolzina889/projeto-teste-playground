import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { CircleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PortalError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted p-5">
      <div role="alert" className="max-w-md rounded-3xl border bg-card p-8 text-center shadow-lg">
        <CircleAlert className="mx-auto size-9 text-destructive" />
        <h1 className="mt-4 text-xl font-extrabold text-primary">Não foi possível abrir esta área</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{error instanceof Error ? error.message : "Ocorreu um erro inesperado."}</p>
        <Button variant="secondary" className="mt-6" onClick={() => void router.invalidate()}>Tentar novamente</Button>
      </div>
    </div>
  );
}
