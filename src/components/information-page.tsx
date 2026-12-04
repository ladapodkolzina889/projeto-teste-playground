import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
export function InformationPage({ title, children }: { title: string; children: ReactNode }) {
  return <div className="min-h-screen bg-background"><SiteHeader />
    <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-20">
      <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary hover:underline"><ArrowLeft className="size-4" /> Voltar à página inicial</Link>
      <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-primary sm:text-5xl">{title}</h1>
      <p className="mt-5 rounded-xl border bg-muted p-4 text-sm leading-6 text-muted-foreground">VitaVet é um projeto académico demonstrativo. Esta informação é provisória e não representa uma clínica real nem uma declaração de conformidade jurídica. Utilize apenas dados fictícios.</p>
      <div className="mt-8 space-y-5 text-sm leading-7 text-muted-foreground [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-primary [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6">{children}</div>
    </main><SiteFooter /><BackToTop /></div>;
}
