import { addDays, localDate, type Gathering, type Venue } from "./schedule";

const long = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

export const formatDate = (date: string) => long.format(new Date(`${date}T00:00:00Z`));

export function formatTime(time: string) {
  const [h, m] = time.split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}

export function relativeDay(date: string, now: Date): "hoje" | "amanhã" | null {
  const today = localDate(now);
  if (date === today) return "hoje";
  return date === addDays(today, 1) ? "amanhã" : null;
}

export const formatWhen = (g: Gathering) => `${formatDate(g.date)}, às ${formatTime(g.time)}`;
export const formatVenue = (v: Venue) => [v.street, v.unit, v.city].filter(Boolean).join(", ");
