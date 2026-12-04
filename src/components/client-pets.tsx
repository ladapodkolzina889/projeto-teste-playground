import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Edit3, PawPrint, Plus } from "lucide-react";
import { toast } from "sonner";

import { PetAvatar, PetFile, PetStatusBadges } from "@/components/pet-file";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PtDateInput } from "@/components/ui/pt-date-input";
import { todayDateKey } from "@/lib/format";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { savePet } from "@/lib/dashboard.functions";
import { groupPetsByStatus, type MedicalRecord, type Pet } from "@/lib/clinic";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { uploadPetFile } from "@/lib/storage";
import { MicrochipField } from "@/components/microchip-field";

const emptyForm = {
  name: "",
  species: "",
  breed: "",
  birthDate: "",
  weight: "",
  microchip: "",
};

type PetFormState = typeof emptyForm;

export function ClientPets({ pets, records }: { pets: Pet[]; records: MedicalRecord[] }) {
  const [formPet, setFormPet] = useState<Pet | null | undefined>(undefined);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const groups = groupPetsByStatus(pets);
  const recordCount = (pet: Pet) => records.filter((record) => record.pet_id === pet.id).length;

  return (
    <section>
      <SectionHeading
        eyebrow="A minha família animal"
        title="Os Meus Pets"
        description="Mantenha os dados atualizados e consulte cada ficha clínica."
        action={<Button variant="secondary" onClick={() => setFormPet(null)}><Plus /> Adicionar pet</Button>}
      />

      {groups.active.length ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {groups.active.map((pet) => (
            <PetCard key={pet.id} pet={pet} recordCount={recordCount(pet)} onOpen={() => setSelectedPet(pet)} onEdit={() => setFormPet(pet)} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-3xl border border-dashed bg-card p-10 text-center">
          <PawPrint className="mx-auto size-10 text-secondary" />
          <h2 className="mt-4 text-xl font-extrabold text-primary">{pets.length ? "Não tem animais ativos" : "Ainda não registou nenhum animal"}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{pets.length ? "Adicione um animal para poder marcar consultas. As fichas anteriores continuam disponíveis abaixo." : "Adicione o primeiro pet para poder marcar consultas e consultar a ficha clínica."}</p>
          <Button variant="secondary" className="mt-6" onClick={() => setFormPet(null)}><Plus /> {pets.length ? "Adicionar pet" : "Adicionar o primeiro pet"}</Button>
        </div>
      )}

      {groups.archived.length ? (
        <div className="mt-12">
          <h2 className="text-lg font-extrabold text-primary">Arquivados</h2>
          <p className="mt-1 text-sm text-muted-foreground">Fichas arquivadas pela clínica. Pode consultar o historial, mas não marcar novas consultas.</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {groups.archived.map((pet) => (
              <PetCard key={pet.id} pet={pet} recordCount={recordCount(pet)} onOpen={() => setSelectedPet(pet)} />
            ))}
          </div>
        </div>
      ) : null}

      {groups.deceased.length ? (
        <div className="mt-12">
          <h2 className="text-lg font-extrabold text-primary">Em memória</h2>
          <p className="mt-1 text-sm text-muted-foreground">As fichas e o historial clínico continuam disponíveis para consulta.</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {groups.deceased.map((pet) => (
              <PetCard key={pet.id} pet={pet} recordCount={recordCount(pet)} onOpen={() => setSelectedPet(pet)} />
            ))}
          </div>
        </div>
      ) : null}

      {formPet !== undefined ? (
        <PetFormDialog key={formPet?.id ?? "new"} pet={formPet} onClose={() => setFormPet(undefined)} />
      ) : null}

      <Dialog open={selectedPet !== null} onOpenChange={(open) => !open && setSelectedPet(null)}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-5 sm:p-7">
          <DialogHeader>
            <DialogTitle>Ficha completa</DialogTitle>
            <DialogDescription>Dados do animal e historial partilhado pela clínica.</DialogDescription>
          </DialogHeader>
          {selectedPet ? <PetFile pet={selectedPet} records={records.filter((record) => record.pet_id === selectedPet.id)} /> : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Cartão de um animal; sem "Editar dados" quando a ficha é só de consulta (arquivado ou falecido). */
function PetCard({ pet, recordCount, onOpen, onEdit }: { pet: Pet; recordCount: number; onOpen: () => void; onEdit?: () => void }) {
  const deceased = pet.patient_status === "deceased";
  return (
    <article className={cn("group overflow-hidden rounded-2xl border bg-card shadow-xs transition hover:shadow-lg", deceased ? "bg-muted/60" : "hover:-translate-y-0.5")}>
      <button type="button" className="w-full p-5 text-left" onClick={onOpen}>
        <div className="flex items-center gap-4">
          <PetAvatar pet={pet} className={cn("size-20", deceased && "grayscale")} />
          <div className="min-w-0">
            <h3 className="truncate text-xl font-extrabold text-primary">{pet.name}</h3>
            <p className="mt-1 truncate text-sm text-muted-foreground">{[pet.species, pet.breed].filter(Boolean).join(" · ")}</p>
            {deceased ? (
              <p className="mt-3 text-xs font-semibold text-muted-foreground">{pet.deceased_at ? `Faleceu a ${formatDate(pet.deceased_at)}` : "Falecido"}</p>
            ) : (
              <PetStatusBadges pet={pet} hideActive className="mt-3" />
            )}
            <p className="mt-2 text-xs font-semibold text-muted-foreground">{recordCount} registos clínicos</p>
          </div>
        </div>
        <span className="mt-5 block text-sm font-bold text-primary group-hover:underline">Abrir ficha completa</span>
      </button>
      {onEdit ? (
        <div className="border-t p-3">
          <Button variant="ghost" size="sm" className="w-full" onClick={onEdit}>
            <Edit3 /> Editar dados
          </Button>
        </div>
      ) : null}
    </article>
  );
}

export function PetFormDialog({ pet, onClose }: { pet: Pet | null; onClose: () => void }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const save = useServerFn(savePet);
  const [form, setForm] = useState<PetFormState>(pet ? {
    name: pet.name,
    species: pet.species,
    breed: pet.breed ?? "",
    birthDate: pet.birth_date ?? "",
    weight: pet.weight?.toString() ?? "",
    microchip: pet.microchip ?? "",
  } : emptyForm);
  const [file, setFile] = useState<File | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("A sessão terminou. Inicie sessão novamente.");
      const photoUrl = file ? await uploadPetFile({ file, userId: user.id, kind: "pets", ...(pet?.id ? { petId: pet.id } : {}) }) : pet?.photo_url ?? "";
      return save({ data: {
        id: pet?.id,
        ...form,
        weight: form.weight ? Number(form.weight) : null,
        photoUrl,
      } });
    },
    onSuccess: async () => {
      toast.success(pet ? "Dados do animal atualizados." : "Animal adicionado com sucesso.");
      await queryClient.invalidateQueries({ queryKey: ["client-portal"] });
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  const update = (field: keyof PetFormState, value: string) => setForm((current) => ({ ...current, [field]: value }));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{pet ? `Editar ${pet.name}` : "Adicionar pet"}</DialogTitle>
          <DialogDescription>Os campos nome e espécie são obrigatórios.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome" id="pet-name"><Input id="pet-name" required maxLength={80} value={form.name} onChange={(e) => update("name", e.target.value)} /></Field>
            <Field label="Espécie" id="pet-species"><Input id="pet-species" required maxLength={80} placeholder="Cão, gato, coelho…" value={form.species} onChange={(e) => update("species", e.target.value)} /></Field>
            <Field label="Raça" id="pet-breed"><Input id="pet-breed" maxLength={120} value={form.breed} onChange={(e) => update("breed", e.target.value)} /></Field>
            <Field label="Data de nascimento" id="pet-birth"><PtDateInput id="pet-birth" max={todayDateKey()} value={form.birthDate} onValueChange={(value) => update("birthDate", value)} /></Field>
            <Field label="Peso (kg)" id="pet-weight"><Input id="pet-weight" type="number" min="0.01" max="1000" step="0.01" value={form.weight} onChange={(e) => update("weight", e.target.value)} /></Field>
            <MicrochipField id="pet-chip" value={form.microchip} onChange={value => update("microchip", value)} />
          </div>
          <div className="rounded-xl border bg-muted p-4">
            <Label htmlFor="pet-photo" className="flex items-center gap-2"><Camera className="size-4 text-secondary" /> Fotografia</Label>
            <Input id="pet-photo" className="mt-2 bg-background" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <p className="mt-2 text-xs text-muted-foreground">JPG, PNG ou WebP, até 10 MB.</p>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" variant="secondary" disabled={mutation.isPending}>{mutation.isPending ? "A guardar…" : pet ? "Guardar alterações" : "Adicionar pet"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SectionHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-secondary">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label>{children}</div>;
}
