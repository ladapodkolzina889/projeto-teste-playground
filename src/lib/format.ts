const lisbonFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Lisbon",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatAppointmentDate(value: string) {
  return `${formatDate(value)} às ${formatAppointmentTime(value)}`;
}

export function formatAppointmentTime(value: string) {
  return new Intl.DateTimeFormat("pt-PT", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Lisbon",
  }).format(new Date(value));
}

export function formatDate(value: string) {
  const key = value.length === 10 ? value : appointmentDateKey(value);
  return key.split("-").reverse().join("/");
}

export function appointmentDateKey(value: string) {
  const parts = Object.fromEntries(
    lisbonFormatter.formatToParts(new Date(value)).map((part) => [part.type, part.value]),
  );
  return `${parts["year"]}-${parts["month"]}-${parts["day"]}`;
}

export function todayDateKey() {
  return appointmentDateKey(new Date().toISOString());
}

export function shiftDateKey(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekDateKeys(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  const day = date.getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  const monday = shiftDateKey(value, offset);
  return Array.from({ length: 7 }, (_, index) => shiftDateKey(monday, index));
}

export function formatShortDateKey(value: string) {
  return new Intl.DateTimeFormat("pt-PT", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function lisbonDateTimeToIso(date: string, time: string) {
  const desiredUtc = new Date(`${date}T${time}:00Z`);
  let result = desiredUtc;
  for (let pass = 0; pass < 2; pass += 1) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Lisbon",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(result);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const represented = new Date(
      `${values["year"]}-${values["month"]}-${values["day"]}T${values["hour"]}:${values["minute"]}:${values["second"]}Z`,
    );
    result = new Date(desiredUtc.getTime() - (represented.getTime() - result.getTime()));
  }
  return result.toISOString();
}

export function formatLongDateKey(value: string) {
  return new Intl.DateTimeFormat("pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function formatMonthKey(value: string) {
  return new Intl.DateTimeFormat("pt-PT", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}-01T12:00:00Z`));
}

/** Converte exclusivamente uma data civil válida DD/MM/AAAA para ISO, sem alterar o fuso horário. */
export function parsePtDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match || match[3] === "0000") return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== iso) return null;
  return iso;
}
