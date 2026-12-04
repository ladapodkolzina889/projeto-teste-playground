import { Logo } from "@/components/logo";
export const informationLinks = [
  { href: "/acessibilidade", label: "Acessibilidade" },
  { href: "/livro-de-reclamacoes", label: "Livro de Reclamações" },
  { href: "/politica-de-privacidade", label: "Política de Privacidade" },
  { href: "/politica-de-cookies", label: "Política de Cookies" },
];
export function SiteFooter() {
  return <footer className="border-t bg-muted">
    <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.2fr_0.85fr_0.85fr_1fr]">
      <div><Logo /><p className="mt-5 max-w-sm text-sm leading-6 text-muted-foreground">Cuidado veterinário próximo, atento e dedicado ao bem-estar do seu animal.</p></div>
      <div><h2 className="text-sm font-extrabold text-primary">Horário</h2><ul className="mt-4 space-y-2 text-sm text-muted-foreground"><li>Segunda a sexta · 09:00–19:00</li><li>Sábado · 09:00–13:00</li><li>Domingo e feriados · Encerrado (salvo exceções)</li></ul></div>
      <div><h2 className="text-sm font-extrabold text-primary">Contactos</h2><ul className="mt-4 space-y-2 text-sm text-muted-foreground"><li>+351 210 000 000</li><li>geral@vitavet.pt</li><li>Lisboa, Portugal</li></ul></div>
      <nav aria-label="Informações úteis"><h2 className="text-sm font-extrabold text-primary">Informações úteis</h2><ul className="mt-3 space-y-1 text-sm">{informationLinks.map(link => <li key={link.href}><a href={link.href} className="inline-block py-1.5 font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring">{link.label}</a></li>)}</ul></nav>
    </div>
    <div className="border-t"><div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8"><p>© 2026 VitaVet. Todos os direitos reservados.</p><p>Projeto académico demonstrativo · Feito para quem os ama.</p></div></div>
  </footer>;
}
