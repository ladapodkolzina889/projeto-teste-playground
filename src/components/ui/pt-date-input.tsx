import { useEffect, useRef, useState, type ComponentProps } from "react";
import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate, parsePtDate, todayDateKey } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange" | "min" | "max" | "defaultValue" | "ref"> & {
  value: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
};
const asLocalDate = (iso: string) => new Date(iso + "T12:00:00");
const localDateKey = (date: Date) => [date.getFullYear().toString().padStart(4, "0"), String(date.getMonth()+1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");

export function PtDateInput({ value, onValueChange, min, max, required, className, ...props }: Props) {
  const [draft, setDraft] = useState(value ? formatDate(value) : "");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const emitted = useRef(value);
  const iso = parsePtDate(draft);
  const message = !draft ? (required ? "Indique uma data." : "") : !iso ? "Indique uma data válida no formato DD/MM/AAAA." : min && iso < min ? `A data deve ser igual ou posterior a ${formatDate(min)}.` : max && iso > max ? `A data deve ser igual ou anterior a ${formatDate(max)}.` : "";
  useEffect(() => {
    if (value !== emitted.current) { emitted.current = value; setDraft(value ? formatDate(value) : ""); }
  }, [value]);
  useEffect(() => { inputRef.current?.setCustomValidity(message); }, [message]);

  const setText = (formatted: string) => {
    setDraft(formatted);
    const next = parsePtDate(formatted);
    const valid = next && (!min || next >= min) && (!max || next <= max) ? next : "";
    const error = !formatted ? (required ? "Indique uma data." : "") : valid ? "" : "Indique uma data válida no formato DD/MM/AAAA, dentro do intervalo permitido.";
    inputRef.current?.setCustomValidity(error);
    emitted.current = valid;
    onValueChange(valid);
  };
  const initial = iso && !message ? iso : value || todayDateKey();
  const shown = min && initial < min ? min : max && initial > max ? max : initial;
  const start = min ?? (shown < "1900-01-01" ? shown : "1900-01-01");
  const end = max ?? (shown > "2100-12-31" ? shown : "2100-12-31");
  return <div className={cn("flex min-w-0 items-center gap-1", className)}>
    <Input {...props} className="min-w-0 flex-1" ref={inputRef} lang="pt-PT" type="text" inputMode="numeric" placeholder="DD/MM/AAAA" maxLength={10} required={required} value={draft} aria-invalid={Boolean(draft && message)} onChange={event => {
      const raw = event.target.value;
      const digits = raw.replace(/\D/g, "").slice(0,8);
      const formatted = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? formatDate(raw) : [digits.slice(0,2),digits.slice(2,4),digits.slice(4,8)].filter(Boolean).join("/");
      setText(formatted);
    }} />
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button type="button" variant="outline" size="icon" className="size-10 shrink-0 text-primary" aria-label="Abrir calendário" disabled={props.disabled}><CalendarDays aria-hidden /></Button></PopoverTrigger>
      <PopoverContent align="end" className="w-auto max-w-[calc(100vw-1rem)] p-0" aria-label="Escolher data">
        <Calendar mode="single" captionLayout="dropdown" defaultMonth={asLocalDate(shown)} selected={iso && !message ? asLocalDate(iso) : undefined}
          startMonth={asLocalDate(start)} endMonth={asLocalDate(end)}
          disabled={date => { const key = localDateKey(date); return Boolean((min && key < min) || (max && key > max)); }}
          onSelect={date => { if (!date) return; setText(formatDate(localDateKey(date))); setOpen(false); }} />
      </PopoverContent>
    </Popover>
  </div>;
}
