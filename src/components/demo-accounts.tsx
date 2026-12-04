import { useRef, useState } from "react";
import { ArrowUpRight, FileUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { demoRoleLabels, parseDemoAccounts, type DemoAccount } from "@/lib/demo-accounts";

// Local demonstration credentials never go into the source, cookies, URL, storage, or a request.
// Keep only in browser memory so the teacher can switch accounts after signing out.
let localDemoAccounts: DemoAccount[] = [];

export function DemoAccounts({ onChoose }: { onChoose: (account: DemoAccount) => void }) {
  const [accounts, setAccounts] = useState<DemoAccount[]>(() => localDemoAccounts);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function loadFile(file: File) {
    setError("");
    try {
      if (file.size > 50_000) throw new Error("Ficheiro demasiado grande.");
      const next = parseDemoAccounts(await file.text());
      localDemoAccounts = next;
      setAccounts(next);
    } catch {
      setError("Ficheiro inválido. Confirme as funções, nomes, emails e palavras-passe no ficheiro JSON de demonstração.");
    }
  }

  return <details className="mt-6 rounded-2xl border border-secondary/30 bg-secondary/10 p-4" open={accounts.length > 0 ? true : undefined}>
    <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold text-primary"><Users className="size-4 shrink-0" /> Contas de demonstração</summary>
    <p className="mt-2 text-xs leading-5 text-muted-foreground">Área de avaliação do projeto. Carregue o ficheiro de contas fornecido em privado pela equipa.</p>
    <input ref={inputRef} type="file" accept=".json,application/json" className="hidden" onChange={event => {
      const file = event.target.files?.[0];
      if (file) void loadFile(file);
      event.target.value = "";
    }}/>
    {accounts.length ? <ul className="mt-3 grid gap-2">
      {accounts.map((account, i) => <li key={account.email + i}>
        <button type="button" className="group flex w-full items-center gap-2 rounded-xl border border-transparent bg-background/70 p-3 text-left transition hover:border-secondary hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary" onClick={() => onChoose(account)}>
          <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-primary">{demoRoleLabels[account.role]}</span><span className="block text-sm font-bold text-foreground">{account.name}</span><span className="block break-all text-xs text-muted-foreground">{account.email}</span></span>
          <ArrowUpRight className="size-4 shrink-0 text-primary opacity-60 group-hover:opacity-100" />
        </button>
      </li>)}
    </ul> : null}
    {error ? <p role="alert" className="mt-3 text-xs text-destructive">{error}</p> : null}
    <div className="mt-3 flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}><FileUp /> {accounts.length ? "Substituir ficheiro" : "Carregar contas"}</Button>
      {accounts.length ? <Button type="button" size="sm" variant="ghost" onClick={() => {localDemoAccounts = []; setAccounts([]); setError("");}}>Limpar lista</Button> : null}
    </div>
    <p className="mt-2 text-xs leading-5 text-muted-foreground">As contas ficam apenas na memória desta página. Utilize exclusivamente dados fictícios e não partilhe o ficheiro publicamente.</p>
  </details>;
}
