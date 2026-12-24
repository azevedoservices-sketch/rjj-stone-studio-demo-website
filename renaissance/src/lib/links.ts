import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { pt } from "@/i18n/pt";
import { fill, formatVenue, formatWhen } from "./format";
import { href, type Lang } from "./routes";
import type { Gathering, Venue } from "./schedule";

export const calendarPath = (id: string, lang: Lang = "pt") => `/calendario/${id}${lang === "pt" ? "" : `?lang=${lang}`}`;
export const invitePath = (id: string, lang: Lang = "pt") => `${href(lang, "visit")}?convite=${id}`;

export function directionLinks(venue: Venue) {
  const to = encodeURIComponent(formatVenue(venue));
  return [
    { name: "Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${to}` },
    { name: "Apple Maps", href: `https://maps.apple.com/?daddr=${to}` },
    { name: "Waze", href: `https://waze.com/ul?q=${to}&navigate=yes` },
  ];
}

export function whatsappShare(g: Gathering, origin: string, lang: Lang = "pt") {
  const t = { pt, en, es }[lang].visit;
  const text = [
    t.inviteText,
    fill(t.inviteWhen, { when: formatWhen(g, lang) }),
    g.venue && fill(t.inviteWhere, { where: formatVenue(g.venue) }),
    origin + invitePath(g.id, lang),
  ].filter(Boolean).join("\n");
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export const watchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;
