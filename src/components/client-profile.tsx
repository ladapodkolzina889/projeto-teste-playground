import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import { SectionHeading } from "@/components/client-pets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveClientProfile } from "@/lib/dashboard.functions";

type Profile = { full_name: string; email: string; phone: string | null; address: string | null };

export function ClientProfile({ profile }: { profile: Profile }) {
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [address, setAddress] = useState(profile.address ?? "");
  const save = useServerFn(saveClientProfile);
  const queryClient = useQueryClient();
  const changed = fullName.trim() !== profile.full_name || phone.trim() !== (profile.phone ?? "") || address.trim() !== (profile.address ?? "");
  const mutation = useMutation({
    mutationFn: () => save({ data: { fullName, phone, address } }),
    onSuccess: async (updated) => {
      setFullName(updated.full_name);
      setPhone(updated.phone ?? "");
      setAddress(updated.address ?? "");
      await queryClient.invalidateQueries({ queryKey: ["client-portal"] });
      toast.success("Dados pessoais atualizados.");
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <section>
      <SectionHeading eyebrow="A minha conta" title="O Meu Perfil" description="Consulte e atualize os seus dados de contacto." />
      <form className="mt-8 max-w-2xl space-y-5 rounded-2xl border bg-card p-5 shadow-xs sm:p-8" onSubmit={event => {event.preventDefault(); if(changed) mutation.mutate();}}>
        <div className="flex items-center gap-3 border-b pb-5">
          <span className="grid size-12 place-items-center rounded-xl bg-accent text-primary"><UserRound /></span>
          <div><h2 className="font-extrabold text-primary">Dados pessoais</h2><p className="text-sm text-muted-foreground">Mantenha os seus contactos atualizados.</p></div>
        </div>
        <div className="space-y-2"><Label htmlFor="profile-name">Nome completo</Label><Input id="profile-name" autoComplete="name" required minLength={2} maxLength={100} value={fullName} onChange={event => setFullName(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="profile-email">Email</Label><Input id="profile-email" type="email" autoComplete="email" readOnly value={profile.email} className="bg-muted" /><p className="text-xs text-muted-foreground">Email associado à autenticação. Não pode ser alterado neste formulário.</p></div>
        <div className="space-y-2"><Label htmlFor="profile-phone">Telemóvel (opcional)</Label><Input id="profile-phone" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={event => setPhone(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="profile-address">Morada (opcional)</Label><Textarea id="profile-address" autoComplete="street-address" rows={3} maxLength={500} value={address} onChange={event => setAddress(event.target.value)} /><p className="text-xs text-muted-foreground">Pode facilitar futuras marcações ao domicílio.</p></div>
        {mutation.isError ? <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p> : null}
        <Button type="submit" variant="secondary" className="min-h-11 w-full sm:w-auto" disabled={!changed || mutation.isPending}><Save /> {mutation.isPending ? "A guardar…" : "Guardar alterações"}</Button>
      </form>
    </section>
  );
}
