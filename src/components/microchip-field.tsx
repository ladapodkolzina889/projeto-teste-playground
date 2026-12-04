import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const NO_CHIP = "Não tem";
const isNoChip = (value: string) => /^(não|nao|não tem|nao tem|sem microchip|sem chip)$/i.test(value.trim());
export function MicrochipField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  // A missing value is unknown, not evidence that the animal has no microchip.
  const [choice, setChoice] = useState<"" | "yes" | "no">(() => !value.trim() ? "" : isNoChip(value) ? "no" : "yes");
  return <div className="grid gap-2">
    <Label htmlFor={id}>Tem microchip?</Label>
    <select id={id} required value={choice} onChange={event => {
      const next = event.target.value as "" | "yes" | "no";
      setChoice(next);
      onChange(next === "no" ? NO_CHIP : next === "yes" && value.trim() && !isNoChip(value) ? value : "");
    }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <option value="" disabled>Selecionar</option>
      <option value="yes">Sim</option>
      <option value="no">Não</option>
    </select>
    {choice === "yes" ? <div className="grid gap-2">
      <Label htmlFor={id + "-number"}>Número do microchip</Label>
      <Input id={id + "-number"} inputMode="numeric" required maxLength={80} value={value} onChange={event => onChange(event.target.value)} placeholder="Introduza o número do microchip" />
    </div> : null}
  </div>;
}
