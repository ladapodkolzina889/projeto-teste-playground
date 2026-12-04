import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { KeyRound, MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { clearRecoveryUser, useRecoveryUserId } from "@/lib/password-recovery";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const redirectTo = new URL("/auth?mode=reset", window.location.origin).href;
      const result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      // Do not reveal whether the address is registered.
      if (result.error) {
        setError("Não foi possível enviar o pedido. Aguarde alguns minutos e tente novamente.");
      } else setSent(true);
    } catch { setError("Não foi possível enviar o pedido. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <AuthLayout eyebrow="Recuperação de acesso" title="Esqueceu a palavra-passe?" description="Introduza o email associado à sua conta.">
    {sent ? <div role="status" className="rounded-2xl border bg-accent p-6 text-center"><MailCheck className="mx-auto size-9 text-primary"/><p className="mt-4 font-bold text-primary">Verifique a sua caixa de correio.</p><p className="mt-2 text-sm text-muted-foreground">Se existir uma conta associada a este email, receberá uma ligação para recuperar o acesso. Verifique também o spam.</p></div> :
      <form className="grid gap-4" onSubmit={submit}><div><Label htmlFor="recovery-email">Email</Label><Input id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></div>
        {error?<p role="alert" className="text-sm text-destructive">{error}</p>:null}
        <Button type="submit" variant="secondary" disabled={busy}>{busy?"A enviar…":"Enviar ligação de recuperação"}</Button>
      </form>}
    <Link to="/auth" search={{mode:undefined}} className="mt-6 block text-center text-sm font-bold text-primary hover:underline">Voltar à entrada</Link>
  </AuthLayout>;
}

export function ResetPassword() {
  const recoveryUserId=useRecoveryUserId();
  const {user,loading}=useAuth();
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [error,setError]=useState("");
  const authorized=!!recoveryUserId && recoveryUserId===user?.id;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if(busy||!authorized)return;
    setError("");
    if(password.length<12 || password.length>72){setError("Use uma palavra-passe entre 12 e 72 caracteres.");return;}
    if(password!==confirm){setError("As palavras-passe não coincidem.");return;}
    setBusy(true);
    try{
      const current=await supabase.auth.getUser();
      if(current.error || current.data.user?.id!==recoveryUserId){setError("A ligação deixou de ser válida. Solicite uma nova.");return;}
      const result=await supabase.auth.updateUser({password});
      if(result.error){setError("Não foi possível atualizar a palavra-passe. Escolha uma palavra-passe diferente ou solicite uma nova ligação.");return;}
      setPassword("");setConfirm("");clearRecoveryUser();setDone(true);
      await supabase.auth.signOut();
    }catch{setError("Não foi possível concluir o pedido. Tente novamente.");}
    finally{setBusy(false);}
  }
  return <AuthLayout eyebrow="Segurança da conta" title="Definir nova palavra-passe" description="Escolha uma palavra-passe forte e exclusiva para a sua conta.">
    {done?<div role="status" className="rounded-2xl border bg-accent p-6"><p className="font-bold text-primary">Palavra-passe atualizada.</p><p className="mt-2 text-sm">Inicie sessão novamente com a nova palavra-passe.</p><Button asChild variant="secondary" className="mt-4"><Link to="/auth" search={{mode:undefined}}>Entrar</Link></Button></div>:
      loading?<p role="status">A validar a ligação…</p>:
      !authorized?<div role="alert" className="rounded-2xl border bg-muted p-5"><p>Ligação inválida, expirada ou já utilizada. Solicite uma nova ligação de recuperação.</p><Button asChild variant="secondary" className="mt-4"><Link to="/auth" search={{mode:"forgot"}}>Pedir nova ligação</Link></Button></div>:
      <form className="grid gap-4" onSubmit={submit}>
        <p className="text-sm text-muted-foreground">Conta: {user?.email}</p>
        <div><Label htmlFor="new-password">Nova palavra-passe (mín. 12 caracteres)</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={e=>setPassword(e.target.value)}/></div>
        <div><Label htmlFor="confirm-new-password">Confirmar palavra-passe</Label><Input id="confirm-new-password" type="password" autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)}/></div>
        {error?<p role="alert" className="text-sm text-destructive">{error}</p>:null}
        <Button type="submit" variant="secondary" disabled={busy}><KeyRound/>{busy?"A guardar…":"Guardar nova palavra-passe"}</Button>
      </form>}
  </AuthLayout>;
}
