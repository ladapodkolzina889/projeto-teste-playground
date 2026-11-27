import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, HeartPulse } from "lucide-react";

import { Logo } from "@/components/logo";

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function AuthLayout({ eyebrow, title, description, children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-28 -top-28 size-96 rounded-full bg-secondary/15" />
        <div className="absolute -bottom-36 -left-24 size-[28rem] rounded-full border-[70px] border-highlight/10" />
        <Logo inverse />
        <div className="relative max-w-lg">
          <span className="mb-8 grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
            <HeartPulse className="size-7" />
          </span>
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-highlight">
            Cuidado que fica
          </p>
          <h2 className="text-balance text-4xl font-extrabold leading-tight xl:text-5xl">
            Toda a saúde do seu animal, num só lugar.
          </h2>
          <ul className="mt-8 space-y-4 text-sm text-primary-foreground/80">
            <li className="flex items-center gap-3">
              <Check className="text-secondary" /> Consultas e historial organizados
            </li>
            <li className="flex items-center gap-3">
              <Check className="text-secondary" /> Dados protegidos e acesso personalizado
            </li>
            <li className="flex items-center gap-3">
              <Check className="text-secondary" /> Uma equipa sempre por perto
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-primary-foreground/60">
          Medicina veterinária com tempo, atenção e carinho.
        </p>
      </aside>
      <section className="flex min-w-0 flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Logo />
          </div>
          <ButtonBack />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-primary/60">
            {eyebrow}
          </p>
          <h1 className="text-balance text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}

function ButtonBack() {
  return (
    <Link
      to="/"
      className="ml-auto inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline lg:ml-0"
    >
      <ArrowLeft className="size-4" /> Voltar ao site
    </Link>
  );
}
