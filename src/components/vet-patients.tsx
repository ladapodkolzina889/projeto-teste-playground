import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Archive, FilePlus2, Mail, Phone, Plus, RotateCcw, Search, Upload, Pencil, Save } from "lucide-react";
import { toast } from "sonner";

import { SectionHeading } from "@/components/client-pets";
import { PetAvatar, PetFile, PetStatusBadges } from "@/components/pet-file";
import { PatientActionDialog, StatusHistory, type PatientAction } from "@/components/vet-patient-status";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PtDateInput } from "@/components/ui/pt-date-input";
import { todayDateKey } from "@/lib/format";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { addMedicalRecord, updateVetPet } from "@/lib/dashboard.functions";
import { filterPatients, patientFilterLabels, patientStatusOf, recordTypeLabels, type MedicalRecord, type PatientFilter, type RecordType, type StatusHistoryEntry, type VetPet } from "@/lib/clinic";
import { cn } from "@/lib/utils";

const patientFilters: PatientFilter[] = ["active", "archived", "deceased", "all"];
import { uploadPetFile } from "@/lib/storage";

export function VetPatients({ pets, records, history }: { pets: VetPet[]; records: MedicalRecord[]; history: StatusHistoryEntry[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PatientFilter>("active");
  const [action, setAction] = useState<PatientAction | null>(null);
  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const selectedPet = pets.find(pet => pet.id === selectedPetId) ?? null;
  const [editingPet, setEditingPet] = useState<VetPet | null>(null);
  const [recordPet, setRecordPet] = useState<VetPet | null>(null);
  const normalized = search.trim().toLocaleLowerCase("pt-PT");
  const inFilter = filterPatients(pets, filter);
  const selectedStatus = selectedPet ? patientStatusOf(selectedPet) : "active";
  const filtered = inFilter.filter((pet) => [pet.name, pet.species, pet.breed, pet.microchip, pet.profiles?.full_name, pet.profiles?.email].filter(Boolean).join(" ").toLocaleLowerCase("pt-PT").includes(normalized));

  return (
    <section>
      <SectionHeading eyebrow="Pacientes" title="Pacientes e Fichas Clínicas" description="Pesquise por animal ou dono/dona e mantenha o historial clínico completo." />
      <div className="relative mt-8 max-w-xl"><Search className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Pesquisar pacientes" className="h-12 bg-card pl-10" placeholder="Nome, espécie, microchip ou dono/dona…" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar pacientes por estado">
        {patientFilters.map((item) => (
          <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={cn("min-h-10 rounded-full border px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", filter === item ? "border-primary bg-primary text-primary-foreground" : "bg-card text-primary hover:border-secondary")}>
            {patientFilterLabels[item]} ({filterPatients(pets, item).length})
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs font-semibold text-muted-foreground">{filtered.length} de {inFilter.length} animais</p>

      {filtered.length ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((pet) => (
            <button key={pet.id} type="button" onClick={() => setSelectedPetId(pet.id)} className="rounded-2xl border bg-card p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-secondary/60 hover:shadow-lg">
              <div className="flex items-center gap-4"><PetAvatar pet={pet} /><div className="min-w-0"><h2 className="truncate text-lg font-extrabold text-primary">{pet.name}</h2><p className="mt-1 truncate text-sm text-muted-foreground">{pet.species}{pet.breed ? ` · ${pet.breed}` : ""}</p></div></div>
              <div className="mt-5 border-t pt-4"><p className="text-xs text-muted-foreground">Dono / Dona</p><p className="mt-1 truncate text-sm font-bold text-primary">{pet.profiles?.full_name ?? "Não indicado"}</p></div>
              <PetStatusBadges pet={pet} className="mt-4" />
              <span className="mt-2 block text-xs font-semibold text-muted-foreground">{records.filter((record) => record.pet_id === pet.id).length} registos</span>
            </button>
          ))}
        </div>
      ) : <div className="mt-6 rounded-2xl border border-dashed bg-card p-10 text-center"><Search className="mx-auto size-8 text-secondary" /><p className="mt-3 text-sm text-muted-foreground">{normalized ? "Nenhum paciente corresponde à pesquisa." : "Não existem pacientes neste estado."}</p></div>}

      <Dialog open={selectedPet !== null && recordPet === null && editingPet === null && action === null} onOpenChange={(open) => { if (!open && !recordPet && !editingPet && !action) setSelectedPetId(null); }}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-5 sm:p-7">
          <DialogHeader><DialogTitle>Ficha clínica do paciente</DialogTitle><DialogDescription>Perfil completo, contactos do dono ou da dona e historial.</DialogDescription></DialogHeader>
          {selectedPet ? <>
            <div className="mb-5 flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-xs text-muted-foreground">Dono / Dona</p><p className="mt-1 font-extrabold text-primary">{selectedPet.profiles?.full_name ?? "Não indicado"}</p><div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Mail className="size-3.5" />{selectedPet.profiles?.email}</span><span className="flex items-center gap-1"><Phone className="size-3.5" />{selectedPet.profiles?.phone || "Sem telefone"}</span></div></div>
              <div className="flex flex-wrap gap-2"><Button variant="outline" className="text-primary" onClick={() => setEditingPet(selectedPet)}><Pencil /> Editar paciente</Button><Button variant="secondary" onClick={() => setRecordPet(selectedPet)}><FilePlus2 /> Novo registo clínico</Button></div>
            </div>
            {selectedStatus === "deceased" ? null : (
              <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Estado do paciente">
                <Button variant="outline" size="sm" className="text-primary" onClick={() => setAction({ type: "clinical", pet: selectedPet })}><Activity /> Atualizar estado clínico</Button>
                {selectedStatus === "active" ? <Button variant="outline" size="sm" className="text-primary" onClick={() => setAction({ type: "archive", pet: selectedPet })}><Archive /> Arquivar paciente</Button> : null}
                {selectedStatus === "archived" ? <Button variant="outline" size="sm" className="text-primary" onClick={() => setAction({ type: "reactivate", pet: selectedPet })}><RotateCcw /> Reativar paciente</Button> : null}
                <Button variant="outline" size="sm" className="text-muted-foreground" onClick={() => setAction({ type: "deceased", pet: selectedPet })}>Registar falecimento</Button>
              </div>
            )}
            <PetFile pet={selectedPet} records={records.filter((record) => record.pet_id === selectedPet.id)} />
            <StatusHistory entries={history.filter((entry) => entry.pet_id === selectedPet.id)} />
          </> : null}
        </DialogContent>
      </Dialog>

      {editingPet ? <VetPetEditDialog key={editingPet.id} pet={editingPet} onClose={() => setEditingPet(null)} /> : null}
      {action ? <PatientActionDialog key={`${action.type}-${action.pet.id}`} action={action} onClose={() => setAction(null)} /> : null}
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
  const [dateAdministered, setDateAdministered] = useState(todayDateKey());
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
            <div className="grid gap-2"><Label htmlFor="record-date">Data</Label><PtDateInput id="record-date" required max={todayDateKey()} value={dateAdministered} onValueChange={setDateAdministered} /></div>
          </div>
          <div className="grid gap-2"><Label htmlFor="record-title">Título</Label><Input id="record-title" required maxLength={160} placeholder="Ex.: Vacina antirrábica, Hemograma…" value={title} onChange={(event) => setTitle(event.target.value)} /></div>
          <div className="grid gap-2"><Label htmlFor="record-description">Descrição</Label><Textarea id="record-description" rows={4} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
          <div className="grid gap-2"><Label htmlFor="record-next">Data do próximo reforço <span className="font-normal text-muted-foreground">(opcional)</span></Label><PtDateInput id="record-next" value={nextDueDate} onValueChange={setNextDueDate} /></div>
          <div className="rounded-xl border bg-muted p-4"><Label htmlFor="record-file" className="flex items-center gap-2"><Upload className="size-4 text-secondary" /> PDF ou imagem do exame</Label><Input id="record-file" className="mt-2 bg-background" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><p className="mt-2 text-xs text-muted-foreground">PDF, JPG, PNG ou WebP, até 10 MB.</p></div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" variant="secondary" disabled={mutation.isPending}>{mutation.isPending ? "A guardar…" : <><Plus /> Adicionar registo</>}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VetPetEditDialog({ pet, onClose }: { pet: VetPet; onClose: () => void }) {
  const [name, setName] = useState(pet.name);
  const [species, setSpecies] = useState(pet.species);
  const [breed, setBreed] = useState(pet.breed ?? "");
  const [birthDate, setBirthDate] = useState(pet.birth_date ?? "");
  const [weight, setWeight] = useState(pet.weight?.toString() ?? "");
  const [microchip, setMicrochip] = useState(pet.microchip ?? "");
  const queryClient = useQueryClient();
  const update = useServerFn(updateVetPet);
  const mutation = useMutation({
    mutationFn: () => update({ data: { id: pet.id, name, species, breed, birthDate, weight: weight === "" ? null : Number(weight), microchip } }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["vet-portal"] }),
        queryClient.invalidateQueries({ queryKey: ["client-portal"] }),
      ]);
      toast.success("Dados do paciente atualizados.");
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <Dialog open onOpenChange={open => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar paciente · {pet.name}</DialogTitle>
          <DialogDescription>Atualize os dados de identificação do animal. As alterações do estado de saúde devem ser documentadas num novo registo clínico, preservando o historial.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2"><Label htmlFor="vet-pet-name">Nome</Label><Input id="vet-pet-name" required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></div>
            <div className="grid gap-2"><Label htmlFor="vet-pet-species">Espécie</Label><Input id="vet-pet-species" required maxLength={80} value={species} onChange={event => setSpecies(event.target.value)} /></div>
            <div className="grid gap-2"><Label htmlFor="vet-pet-breed">Raça (opcional)</Label><Input id="vet-pet-breed" maxLength={120} value={breed} onChange={event => setBreed(event.target.value)} /></div>
            <div className="grid gap-2"><Label htmlFor="vet-pet-birth">Data de nascimento</Label><PtDateInput id="vet-pet-birth" max={todayDateKey()} value={birthDate} onValueChange={setBirthDate} /></div>
            <div className="grid gap-2"><Label htmlFor="vet-pet-weight">Peso (kg)</Label><Input id="vet-pet-weight" type="number" min="0.01" max="1000" step="0.01" value={weight} onChange={event => setWeight(event.target.value)} /></div>
            <div className="grid gap-2"><Label htmlFor="vet-pet-microchip">Microchip (opcional)</Label><Input id="vet-pet-microchip" maxLength={80} value={microchip} onChange={event => setMicrochip(event.target.value)} /></div>
          </div>
          {mutation.isError ? <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancelar</Button>
            <Button type="submit" variant="secondary" disabled={mutation.isPending}><Save /> {mutation.isPending ? "A guardar…" : "Guardar alterações"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
