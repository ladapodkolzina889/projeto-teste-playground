import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { formatDate, parsePtDate } from "@/lib/format";

type Props = Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange" | "min" | "max" | "defaultValue" | "ref"> & {
  value: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
};
export function PtDateInput({ value, onValueChange, min, max, required, ...props }: Props) {
  const [draft, setDraft] = useState(value ? formatDate(value) : "");
  const inputRef = useRef<HTMLInputElement>(null);
  const emitted = useRef(value);
  const iso = parsePtDate(draft);
  const message = !draft ? (required ? "Indique uma data." : "") : !iso ? "Indique uma data válida no formato DD/MM/AAAA." : min && iso < min ? `A data deve ser igual ou posterior a ${formatDate(min)}.` : max && iso > max ? `A data deve ser igual ou anterior a ${formatDate(max)}.` : "";
  useEffect(() => {
    if (value !== emitted.current) { emitted.current = value; setDraft(value ? formatDate(value) : ""); }
  }, [value]);
  useEffect(() => { inputRef.current?.setCustomValidity(message); }, [message]);
  return <Input {...props} ref={inputRef} lang="pt-PT" type="text" inputMode="numeric" placeholder="DD/MM/AAAA" maxLength={10} required={required} value={draft} aria-invalid={Boolean(draft && message)} onChange={event => {
    const raw = event.target.value;
    const digits = raw.replace(/\D/g, "").slice(0,8);
    const formatted = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? formatDate(raw) : [digits.slice(0,2),digits.slice(2,4),digits.slice(4,8)].filter(Boolean).join("/");
    setDraft(formatted);
    const next = parsePtDate(formatted);
    const valid = next && (!min || next >= min) && (!max || next <= max) ? next : "";
    const error = !formatted ? (required ? "Indique uma data." : "") : valid ? "" : "Indique uma data válida no formato DD/MM/AAAA, dentro do intervalo permitido.";
    event.target.setCustomValidity(error);
    emitted.current = valid;
    onValueChange(valid);
  }} />;
}
