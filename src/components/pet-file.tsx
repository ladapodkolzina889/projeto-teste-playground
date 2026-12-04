import { useState } from "react";
import { toast } from "sonner";
import { downloadClinicalFile } from "@/lib/storage";
import { CalendarClock, Download, FileText, PawPrint, Syringe } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  clinicalStatusLabels,
  clinicalStatusOf,
  patientStatusLabels,
  patientStatusOf,
  recordTypeLabels,
  recordsForTab,
  type MedicalRecord,
  type Pet,
  type RecordType,
} from "@/lib/clinic";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PetAvatar({ pet, className }: { pet: Pick<Pet, "name" | "photo_url">; className?: string }) {
  return (
    <span className={cn("grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-accent text-primary", className)}>
      {pet.photo_url ? (
        <img src={pet.photo_url} alt={`Fotografia de ${pet.name}`} className="size-full object-cover" />
      ) : (
        <PawPrint className="size-7" />
      )}
    </span>
  );
}

/** Estado do paciente e estado clínico; para falecidos mostra apenas o primeiro. */
export function PetStatusBadges({
  pet,
  hideActive = false,
  className,
}: {
  pet: Pick<Pet, "patient_status" | "clinical_status">;
  hideActive?: boolean;
  className?: string;
}) {
  const patient = patientStatusOf(pet);
  return (
    <span className={cn("flex flex-wrap gap-1.5", className)}>
      {patient === "active" && hideActive ? null : (
        <span
          className={cn(
            "inline-flex rounded-full px-2.5 py-1 text-xs font-bold",
            patient === "active" ? "bg-secondary/15 text-primary" : "border bg-muted text-muted-foreground",
          )}
        >
          {patientStatusLabels[patient]}
        </span>
      )}
      {patient === "deceased" ? null : (
        <span className="inline-flex rounded-full bg-highlight px-2.5 py-1 text-xs font-bold text-primary">
          {clinicalStatusLabels[clinicalStatusOf(pet)]}
        </span>
      )}
    </span>
  );
}

export function PetFile({ pet, records }: { pet: Pet; records: MedicalRecord[] }) {
  const prevention = recordsForTab(records, "prevention");
  const history = recordsForTab(records, "history");

  return (
    <div>
      <div className="flex flex-col gap-5 rounded-2xl bg-muted p-5 sm:flex-row sm:items-center">
        <PetAvatar pet={pet} className="size-24" />
        <div className="min-w-0 flex-1">
          <h3 className="text-2xl font-extrabold text-primary">{pet.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {[pet.species, pet.breed].filter(Boolean).join(" · ")}
          </p>
          <PetStatusBadges pet={pet} className="mt-3" />
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <Detail label="Nascimento" value={pet.birth_date ? formatDate(pet.birth_date) : "Não indicado"} />
        <Detail label="Peso" value={pet.weight !== null ? `${pet.weight} kg` : "Não indicado"} />
        <Detail label="Microchip" value={pet.microchip || "Não indicado"} />
        <Detail label="Registos" value={String(records.length)} />
        {pet.deceased_at ? <Detail label="Data de falecimento" value={formatDate(pet.deceased_at)} /> : null}
      </dl>

      <Tabs defaultValue="prevention" className="mt-7">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1">
          <TabsTrigger value="prevention" className="min-h-11 whitespace-normal px-2 text-xs sm:text-sm">
            Vacinas e Desparasitação ({prevention.length})
          </TabsTrigger>
          <TabsTrigger value="history" className="min-h-11 whitespace-normal px-2 text-xs sm:text-sm">
            Histórico Clínico e Exames ({history.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="prevention" className="mt-5">
          <RecordList records={prevention} empty="Ainda não existem vacinas ou desparasitações registadas." />
        </TabsContent>
        <TabsContent value="history" className="mt-5">
          <RecordList records={history} empty="Ainda não existe historial clínico ou exames registados." />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-background p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-bold text-primary">{value}</dd>
    </div>
  );
}

export function RecordList({ records, empty }: { records: MedicalRecord[]; empty: string }) {
  if (!records.length) {
    return (
      <div className="rounded-2xl border border-dashed p-8 text-center">
        <FileText className="mx-auto size-7 text-secondary" />
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      </div>
    );
  }

  return (
    <ul className="grid gap-3">
      {records.map((record) => {
        const type = record.record_type as RecordType | null;
        const preventive = type === "vaccine" || type === "deworming";
        return (
          <li key={record.id} className="rounded-2xl border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                {preventive ? <Syringe className="size-5" /> : <FileText className="size-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-extrabold text-primary">{record.title}</h4>
                  <Badge variant="secondary" className="bg-highlight text-primary">
                    {type ? recordTypeLabels[type] : "Registo"}
                  </Badge>
                </div>
                <p className="mt-2 text-xs font-semibold text-muted-foreground">
                  Realizado em {formatDate(record.date_administered)}
                </p>
                {record.description ? (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{record.description}</p>
                ) : null}
                {record.next_due_date ? (
                  <p className="mt-3 flex items-center gap-2 text-xs font-bold text-primary">
                    <CalendarClock className="size-4 text-secondary" /> Próximo reforço: {formatDate(record.next_due_date)}
                  </p>
                ) : null}
              </div>
              {record.file_url ? (
                <ClinicalDownload reference={record.file_url} petId={record.pet_id} />
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ClinicalDownload({ reference, petId }: { reference: string; petId: string }) {
  const [busy, setBusy] = useState(false);
  return <Button type="button" variant="outline" size="sm" className="shrink-0" disabled={busy} onClick={async () => {
    setBusy(true);
    try { await downloadClinicalFile(reference, petId); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível descarregar o ficheiro."); }
    finally { setBusy(false); }
  }}><Download /> {busy ? "A descarregar…" : "Descarregar"}</Button>;
}
