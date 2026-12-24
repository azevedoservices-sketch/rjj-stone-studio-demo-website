import { LOCALE, type Lang } from "./routes";
import { addDays, localDate, type Gathering, type Venue } from "./schedule";

const dates = Object.fromEntries((Object.keys(LOCALE) as Lang[]).map((l) => [l, new Intl.DateTimeFormat(LOCALE[l], { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })]));

export const formatDate = (date: string, lang: Lang = "pt") => dates[lang].format(new Date(`${date}T00:00:00Z`));

export function formatTime(time: string, lang: Lang = "pt") {
  const [h, m] = time.split(":").map(Number);
  const minutes = m ? String(m).padStart(2, "0") : "";
  if (lang === "pt") return `${h}h${minutes}`;
  const half = lang === "en" ? (h < 12 ? "AM" : "PM") : h < 12 ? "a.\u00a0m." : "p.\u00a0m.";
  return `${h % 12 || 12}${minutes && `:${minutes}`}\u00a0${half}`;
}

const NEAR = { pt: ["hoje", "amanhã"], en: ["today", "tomorrow"], es: ["hoy", "mañana"] } as const;
export function relativeDay(date: string, now: Date, lang: Lang = "pt"): string | null {
  const today = localDate(now);
  if (date === today) return NEAR[lang][0];
  return date === addDays(today, 1) ? NEAR[lang][1] : null;
}

const AT = { pt: "às", en: "at", es: "a las" };
export const formatWhen = (g: Gathering, lang: Lang = "pt") => `${formatDate(g.date, lang)}, ${AT[lang]} ${formatTime(g.time, lang)}`;
export const formatVenue = (v: Venue) => [v.street, v.unit, v.city].filter(Boolean).join(", ");

/** "Olá, {nome}" with { nome: "Ana" }. */
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

export const formatInstant = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALE[lang], { timeZone: "America/New_York", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
