import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CalendarOff,
  Check,
  Clock3,
  Home,
  PawPrint,
  Plus,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";

import { PetFormDialog, SectionHeading } from "@/components/client-pets";
import { PetAvatar } from "@/components/pet-file";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PtDateInput } from "@/components/ui/pt-date-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { bookAppointment, getAvailableSlots, getDayClosure } from "@/lib/dashboard.functions";
import { dayStatusLabels } from "@/lib/availability";
import { canBookForPet, isHomeVisitService, type Pet, type Service } from "@/lib/clinic";
import { appointmentDateKey, formatAppointmentTime, formatLongDateKey, todayDateKey } from "@/lib/format";
import { clearPendingBooking, readPendingBooking } from "@/lib/pending-booking";
import { cn } from "@/lib/utils";

const steps = ["Animal", "Serviço", "Data e hora", "Detalhes"];

const sameInstant = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();

class SlotTakenError extends Error {}

export function ClientBooking({
  pets: allPets,
  services,
  veterinarians,
  defaultAddress,
  onBooked,
}: {
  pets: Pet[];
  services: Service[];
  veterinarians: { id: string; full_name: string; specialty: string | null }[];
  defaultAddress: string | null;
  onBooked: () => void;
}) {
  // Animais arquivados ou falecidos não podem ter novas marcações.
  const pets = useMemo(() => allPets.filter(canBookForPet), [allPets]);
  // Vaga escolhida no calendário público antes de iniciar sessão (rota sem renderização no servidor).
  const [preselected] = useState(() => {
    const pending = readPendingBooking();
    return pending && services.some((item) => item.id === pending.serviceId) ? pending : null;
  });
  const [step, setStep] = useState(0);
  const [veterinarianId, setVeterinarianId] = useState(veterinarians.length === 1 ? veterinarians[0]?.id ?? "" : "");
  const selectedVet = veterinarians.find(v => v.id === veterinarianId);
  const [petId, setPetId] = useState("");
  const [serviceId, setServiceId] = useState(preselected?.serviceId ?? "");
  const [day, setDay] = useState(preselected ? appointmentDateKey(preselected.slot) : "");
  const [slot, setSlot] = useState(preselected?.slot ?? "");
  const [slotTaken, setSlotTaken] = useState(false);
  const [addingPet, setAddingPet] = useState(false);
  const [visitAddress, setVisitAddress] = useState(defaultAddress ?? "");
  const [symptoms, setSymptoms] = useState("");
  const queryClient = useQueryClient();
  const fetchSlots = useServerFn(getAvailableSlots);
  const book = useServerFn(bookAppointment);

  const pet = pets.find((item) => item.id === petId);
  const service = services.find((item) => item.id === serviceId);
  const homeVisit = service ? isHomeVisitService(service.name) : false;

  const slotsQuery = useQuery({
    queryKey: ["available-slots", serviceId, day],
    queryFn: () => fetchSlots({ data: { serviceId, day } }),
    enabled: Boolean(serviceId && day),
    staleTime: 15_000,
  });

  const fetchClosure = useServerFn(getDayClosure);
  const closureQuery = useQuery({
    queryKey: ["day-closure", day],
    queryFn: () => fetchClosure({ data: { day } }),
    enabled: Boolean(day),
    staleTime: 60_000,
  });
  const closure = closureQuery.data ?? null;

  const mutation = useMutation({
    mutationFn: async () => {
      // Verifica de novo a vaga imediatamente antes de gravar; a base de dados volta a validar.
      const fresh = await fetchSlots({ data: { serviceId, day } });
      if (!fresh.some((time) => sameInstant(time, slot))) throw new SlotTakenError();
      if (!selectedVet) throw new Error("Escolha um médico veterinário.");
      return book({ data: { petId, serviceId, veterinarianId, appointmentDate: slot, visitAddress, symptomsNotes: symptoms } });
    },
    onSuccess: async () => {
      toast.success("Consulta marcada. Pode acompanhá-la nas suas marcações.");
      clearPendingBooking();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["client-portal"] }),
        queryClient.invalidateQueries({ queryKey: ["available-slots"] }),
      ]);
      setStep(0);
      setPetId("");
      setServiceId("");
      setDay("");
      setSlot("");
      setVisitAddress(defaultAddress ?? "");
      setSymptoms("");
      onBooked();
    },
    onError: async (error) => {
      if (!(error instanceof SlotTakenError)) toast.error(error.message);
      // A lista atualizada decide: se a vaga já não existir, o aviso abaixo trata do resto.
      await queryClient.invalidateQueries({ queryKey: ["available-slots", serviceId, day] });
    },
  });

  // Se a hora escolhida deixou de estar livre, avisa e volta ao passo de data e hora.
  const freshSlots = slotsQuery.isFetching ? undefined : slotsQuery.data;
  const mutationBusy = mutation.isPending;
  useEffect(() => {
    if (!slot || !freshSlots || mutationBusy) return;
    if (freshSlots.some((time) => sameInstant(time, slot))) return;
    clearPendingBooking();
    setSlot("");
    setSlotTaken(true);
    setStep(2);
  }, [freshSlots, mutationBusy, slot]);

  const chosenSlotSummary =
    serviceId && day && slot
      ? `${services.find((item) => item.id === serviceId)?.name ?? "Serviço"} · ${formatLongDateKey(day)} às ${formatAppointmentTime(slot)}`
      : "";

  const canContinue = useMemo(() => {
    if (step === 0) return Boolean(petId);
    if (step === 1) return Boolean(serviceId);
    if (step === 2) return Boolean(day && slot);
    return Boolean(selectedVet) && (!homeVisit || Boolean(visitAddress.trim()));
  }, [day, homeVisit, petId, serviceId, slot, step, visitAddress, selectedVet]);

  if (!pets.length) {
    return (
      <section>
        <SectionHeading eyebrow="Nova marcação" title="Marcar Consulta" description="Escolha o animal, o serviço e uma vaga disponível." />
        <div className="mt-8 rounded-3xl border bg-card p-10 text-center">
          <PawPrint className="mx-auto size-10 text-secondary" />
          <h2 className="mt-4 text-xl font-extrabold text-primary">Comece por adicionar um pet</h2>
          <p className="mt-2 text-sm text-muted-foreground">{allPets.length ? "Só é possível marcar consultas para animais ativos. Adicione um animal para continuar." : "Precisa de ter pelo menos um animal registado antes de marcar."}</p>
          {chosenSlotSummary ? <p className="mt-4 text-sm font-bold text-primary">A sua vaga fica guardada: {chosenSlotSummary}</p> : null}
          <Button variant="secondary" className="mt-6 rounded-full" onClick={() => setAddingPet(true)}><Plus /> Adicionar animal</Button>
        </div>
        {addingPet ? <PetFormDialog pet={null} onClose={() => setAddingPet(false)} /> : null}
      </section>
    );
  }

  return (
    <section>
      <SectionHeading eyebrow="Nova marcação" title="Marcar Consulta" description="Quatro passos simples para escolher o cuidado certo e uma vaga disponível." />
      {preselected && chosenSlotSummary && step < 2 ? (
        <p className="mt-6 flex items-start gap-3 rounded-2xl border border-secondary/50 bg-secondary/10 p-4 text-sm font-bold text-primary">
          <CalendarCheck className="mt-0.5 size-5 shrink-0 text-secondary" /> <span>Vaga escolhida no calendário: {chosenSlotSummary}</span>
        </p>
      ) : null}
      <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Passos da marcação">
        {steps.map((label, index) => (
          <li key={label} className="min-w-0">
            <div className={cn("h-1.5 rounded-full", index <= step ? "bg-secondary" : "bg-border")} />
            <p className={cn("mt-2 truncate text-[10px] font-bold sm:text-xs", index === step ? "text-primary" : "text-muted-foreground")}>{index + 1}. {label}</p>
          </li>
        ))}
      </ol>

      <div className="mt-6 rounded-3xl border bg-card p-5 shadow-xs sm:p-8">
        {step === 0 ? (
          <StepContent title="Qual é o animal?" description="Selecione o pet que vai ser acompanhado.">
            <div className="grid gap-3 sm:grid-cols-2">
              {pets.map((item) => (
                <ChoiceButton key={item.id} selected={petId === item.id} onClick={() => setPetId(item.id)} ariaLabel={`Escolher ${item.name}`}>
                  <PetAvatar pet={item} className="size-12 rounded-xl" />
                  <span><strong className="block text-primary">{item.name}</strong><span className="text-xs text-muted-foreground">{item.species}{item.breed ? ` · ${item.breed}` : ""}</span></span>
                </ChoiceButton>
              ))}
            </div>
          </StepContent>
        ) : null}

        {step === 1 ? (
          <StepContent title="Que cuidado precisa?" description="A duração do serviço determina as vagas apresentadas.">
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((item) => (
                <ChoiceButton key={item.id} selected={serviceId === item.id} onClick={() => { if (item.id !== serviceId) { setServiceId(item.id); setSlot(""); setSlotTaken(false); } }} ariaLabel={`Escolher ${item.name}`}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Stethoscope className="size-5" /></span>
                  <span className="min-w-0"><strong className="block text-primary">{item.name}</strong><span className="text-xs text-muted-foreground">{item.duration_minutes ?? 30} minutos{item.name === "Domicílios" ? " · ao domicílio" : ""}</span></span>
                </ChoiceButton>
              ))}
            </div>
          </StepContent>
        ) : null}

        {step === 2 ? (
          <StepContent title="Quando fica consigo?" description="Só mostramos horários livres para toda a duração do serviço.">
            {slotTaken ? (
              <p role="alert" className="mb-5 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-semibold text-destructive">
                Este horário foi ocupado entretanto. Escolha outra hora disponível.
              </p>
            ) : null}
            <div className="max-w-xs">
              <Label htmlFor="booking-day">Data</Label>
              <PtDateInput id="booking-day" className="mt-2" min={todayDateKey()} value={day} onValueChange={(value) => { setDay(value); setSlot(""); setSlotTaken(false); }} />
            </div>
            {day && closure ? (
              <div role="status" className="mt-6 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/10 p-5 text-sm text-primary">
                <CalendarOff className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="font-extrabold">{dayStatusLabels.holiday} · {closure.name}</p>
                  <p className="mt-1 text-muted-foreground">A clínica está encerrada neste dia. Escolha outra data.</p>
                </div>
              </div>
            ) : null}
            {day && !closure ? (
              <div className="mt-6">
                <p className="text-sm font-bold text-primary">Horas disponíveis</p>
                {slotsQuery.isPending ? <p className="mt-4 text-sm text-muted-foreground">A procurar vagas…</p> : null}
                {slotsQuery.isError ? <p role="alert" className="mt-4 text-sm font-semibold text-destructive">Não foi possível consultar as vagas. Tente escolher a data novamente.</p> : null}
                {slotsQuery.data && !slotsQuery.data.length ? (
                  <div className="mt-4 rounded-xl bg-muted p-5 text-sm text-muted-foreground">Não existem vagas neste dia. Experimente outra data.</div>
                ) : null}
                {slotsQuery.data?.length ? (
                  <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                    {slotsQuery.data.map((time) => (
                      <button key={time} type="button" aria-pressed={Boolean(slot) && sameInstant(slot, time)} onClick={() => { setSlot(time); setSlotTaken(false); }} className={cn("flex min-h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-bold transition", slot && sameInstant(slot, time) ? "border-secondary bg-secondary text-secondary-foreground" : "bg-background text-primary hover:border-secondary hover:bg-accent")}>
                        <Clock3 className="size-4" /> {formatAppointmentTime(time)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </StepContent>
        ) : null}

        {step === 3 && pet && service ? (
          <StepContent title="Últimos detalhes" description="Reveja a marcação e partilhe informação útil com a equipa.">
            <div className="rounded-2xl bg-muted p-5">
              <div className="flex items-start gap-3"><CalendarCheck className="mt-0.5 size-5 text-secondary" /><div><p className="font-extrabold text-primary">{service.name} · {pet.name}</p><p className="mt-1 text-sm text-muted-foreground">{day.split("-").reverse().join("/")} às {formatAppointmentTime(slot)} · {service.duration_minutes ?? 30} min</p></div></div>
              {homeVisit ? <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-highlight px-3 py-1.5 text-xs font-bold text-primary"><Home className="size-4" /> Consulta ao domicílio</span> : null}
            </div>
            <div className="mt-5 grid gap-2"><Label htmlFor="booking-vet">Médico veterinário <span className="text-destructive">*</span></Label><select id="booking-vet" value={veterinarianId} onChange={event=>setVeterinarianId(event.target.value)} className="h-11 w-full rounded-xl border bg-background px-3 text-sm" required><option value="">Escolher veterinário</option>{veterinarians.map(v=><option key={v.id} value={v.id}>{v.full_name}{v.specialty ? ` · ${v.specialty}` : ""}</option>)}</select>{!veterinarians.length?<p role="status" className="text-sm text-muted-foreground">De momento não existem veterinários disponíveis. Contacte a clínica.</p>:null}</div>
            {homeVisit ? (
              <div className="mt-5 grid gap-2"><Label htmlFor="visit-address">Morada da visita <span className="text-destructive">*</span></Label><Textarea id="visit-address" required maxLength={500} placeholder="Rua, número, código postal e localidade" value={visitAddress} onChange={(event) => setVisitAddress(event.target.value)} /></div>
            ) : null}
            <div className="mt-5 grid gap-2"><Label htmlFor="symptoms">Sintomas ou observações <span className="font-normal text-muted-foreground">(opcional)</span></Label><Textarea id="symptoms" maxLength={2000} rows={4} placeholder="Há quanto tempo sente os sintomas, alterações de apetite ou comportamento…" value={symptoms} onChange={(event) => setSymptoms(event.target.value)} /></div>
          </StepContent>
        ) : null}

        <div className="mt-8 flex items-center justify-between gap-3 border-t pt-5">
          <Button variant="outline" disabled={step === 0 || mutation.isPending} onClick={() => setStep((current) => Math.max(0, current - 1))}><ArrowLeft /> Anterior</Button>
          {step < 3 ? (
            <Button variant="secondary" disabled={!canContinue} onClick={() => setStep((current) => (current === 0 && serviceId && day && slot ? 3 : Math.min(3, current + 1)))}>Continuar <ArrowRight /></Button>
          ) : (
            <Button variant="secondary" disabled={!canContinue || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? "A marcar…" : <><Check /> Confirmar marcação</>}</Button>
          )}
        </div>
      </div>
    </section>
  );
}

function StepContent({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <div><h2 className="text-2xl font-extrabold text-primary">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{description}</p><div className="mt-6">{children}</div></div>;
}

function ChoiceButton({ selected, onClick, ariaLabel, children }: { selected: boolean; onClick: () => void; ariaLabel: string; children: React.ReactNode }) {
  return <button type="button" aria-label={ariaLabel} aria-pressed={selected} onClick={onClick} className={cn("flex min-h-20 items-center gap-4 rounded-2xl border p-4 text-left transition", selected ? "border-secondary bg-accent ring-2 ring-secondary/25" : "bg-background hover:border-secondary/60 hover:bg-muted")}><span className="flex min-w-0 flex-1 items-center gap-4">{children}</span>{selected ? <Check className="size-5 shrink-0 text-secondary" /> : null}</button>;
}
