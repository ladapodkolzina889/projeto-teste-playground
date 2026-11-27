import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FilePlus2, Mail, Phone, Plus, Search, Upload } from "lucide-react";
import { toast } from "sonner";

import { SectionHeading } from "@/components/client-pets";
import { PetAvatar, PetFile } from "@/components/pet-file";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { addMedicalRecord } from "@/lib/dashboard.functions";
import { recordTypeLabels, type MedicalRecord, type RecordType, type VetPet } from "@/lib/clinic";
import { uploadPetFile } from "@/lib/storage";

export function VetPatients({ pets, records }: { pets: VetPet[]; records: MedicalRecord[] }) {
  const [search, setSearch] = useState("");
  const [selectedPet, setSelectedPet] = useState<VetPet | null>(null);
  const [recordPet, setRecordPet] = useState<VetPet | null>(null);
  const normalized = search.trim().toLocaleLowerCase("pt-PT");
  const filtered = pets.filter((pet) => [pet.name, pet.species, pet.breed, pet.microchip, pet.profiles?.full_name, pet.profiles?.email].filter(Boolean).join(" ").toLocaleLowerCase("pt-PT").includes(normalized));

  return (
    <section>
      <SectionHeading eyebrow="Pacientes" title="Pacientes e Fichas Clínicas" description="Pesquise por animal ou tutor e mantenha o historial clínico completo." />
      <div className="relative mt-8 max-w-xl"><Search className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Pesquisar pacientes" className="h-12 bg-card pl-10" placeholder="Nome, espécie, microchip ou tutor…" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      <p className="mt-3 text-xs font-semibold text-muted-foreground">{filtered.length} de {pets.length} animais</p>

      {filtered.length ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((pet) => (
            <button key={pet.id} type="button" onClick={() => setSelectedPet(pet)} className="rounded-2xl border bg-card p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-secondary/60 hover:shadow-lg">
              <div className="flex items-center gap-4"><PetAvatar pet={pet} /><div className="min-w-0"><h2 className="truncate text-lg font-extrabold text-primary">{pet.name}</h2><p className="mt-1 truncate text-sm text-muted-foreground">{pet.species}{pet.breed ? ` · ${pet.breed}` : ""}</p></div></div>
              <div className="mt-5 border-t pt-4"><p className="text-xs text-muted-foreground">Tutor</p><p className="mt-1 truncate text-sm font-bold text-primary">{pet.profiles?.full_name ?? "Não indicado"}</p></div>
              <span className="mt-4 inline-flex rounded-full bg-highlight px-2.5 py-1 text-xs font-bold text-primary">{records.filter((record) => record.pet_id === pet.id).length} registos</span>
            </button>
          ))}
        </div>
      ) : <div className="mt-6 rounded-2xl border border-dashed bg-card p-10 text-center"><Search className="mx-auto size-8 text-secondary" /><p className="mt-3 text-sm text-muted-foreground">Nenhum paciente corresponde à pesquisa.</p></div>}

      <Dialog open={selectedPet !== null && recordPet === null} onOpenChange={(open) => !open && setSelectedPet(null)}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-5 sm:p-7">
          <DialogHeader><DialogTitle>Ficha clínica do paciente</DialogTitle><DialogDescription>Perfil completo, contactos do tutor e historial.</DialogDescription></DialogHeader>
          {selectedPet ? <>
            <div className="mb-5 flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-xs text-muted-foreground">Tutor</p><p className="mt-1 font-extrabold text-primary">{selectedPet.profiles?.full_name ?? "Não indicado"}</p><div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Mail className="size-3.5" />{selectedPet.profiles?.email}</span><span className="flex items-center gap-1"><Phone className="size-3.5" />{selectedPet.profiles?.phone || "Sem telefone"}</span></div></div>
              <Button variant="secondary" onClick={() => setRecordPet(selectedPet)}><FilePlus2 /> Novo registo clínico</Button>
            </div>
            <PetFile pet={selectedPet} records={records.filter((record) => record.pet_id === selectedPet.id)} />
          </> : null}
        </DialogContent>
      </Dialog>

      {recordPet ? <MedicalRecordDialog key={recordPet.id} pet={recordPet} onClose={() => setRecordPet(null)} /> : null}
    </section>
  );
}

function MedicalRecordDialog({ pet, onClose }: { pet: VetPet; onClose: () => void }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const addRecord = useServerFn(addMedicalRecord);
  const [recordType, setRecordType] = useState<RecordType>("exam");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dateAdministered, setDateAdministered] = useState(new Date().toISOString().slice(0, 10));
  const [nextDueDate, setNextDueDate] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("A sessão terminou. Inicie sessão novamente.");
      const fileUrl = file ? await uploadPetFile({ file, userId: user.id, kind: "records", petId: pet.id }) : "";
      return addRecord({ data: { petId: pet.id, recordType, title, description, dateAdministered, nextDueDate, fileUrl } });
    },
    onSuccess: async () => {
      toast.success("Registo clínico adicionado à ficha do paciente.");
      await queryClient.invalidateQueries({ queryKey: ["vet-portal"] });
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Novo registo · {pet.name}</DialogTitle><DialogDescription>Adicione o episódio clínico e, se necessário, um exame em PDF ou imagem.</DialogDescription></DialogHeader>
        <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2"><Label htmlFor="record-type">Tipo</Label><Select value={recordType} onValueChange={(value) => setRecordType(value as RecordType)}><SelectTrigger id="record-type" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(recordTypeLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-2"><Label htmlFor="record-date">Data</Label><Input id="record-date" type="date" required max={new Date().toISOString().slice(0, 10)} value={dateAdministered} onChange={(event) => setDateAdministered(event.target.value)} /></div>
          </div>
          <div className="grid gap-2"><Label htmlFor="record-title">Título</Label><Input id="record-title" required maxLength={160} placeholder="Ex.: Vacina antirrábica, Hemograma…" value={title} onChange={(event) => setTitle(event.target.value)} /></div>
          <div className="grid gap-2"><Label htmlFor="record-description">Descrição</Label><Textarea id="record-description" rows={4} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
          <div className="grid gap-2"><Label htmlFor="record-next">Data do próximo reforço <span className="font-normal text-muted-foreground">(opcional)</span></Label><Input id="record-next" type="date" value={nextDueDate} onChange={(event) => setNextDueDate(event.target.value)} /></div>
          <div className="rounded-xl border bg-muted p-4"><Label htmlFor="record-file" className="flex items-center gap-2"><Upload className="size-4 text-secondary" /> PDF ou imagem do exame</Label><Input id="record-file" className="mt-2 bg-background" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><p className="mt-2 text-xs text-muted-foreground">PDF, JPG, PNG ou WebP, até 10 MB.</p></div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" variant="secondary" disabled={mutation.isPending}>{mutation.isPending ? "A guardar…" : <><Plus /> Adicionar registo</>}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
