import { formatVenue, formatWhen } from "./format";
import type { Gathering, Venue } from "./schedule";

export const HOME = "/pt";
export const VISIT = "/pt/primeira-visita";
export const ARRIVAL = "/pt/primeira-visita/ja-cheguei";
export const calendarPath = (id: string) => `${VISIT}/calendario/${id}`;
export const invitePath = (id: string) => `${VISIT}?convite=${id}`;

export function directionLinks(venue: Venue) {
  const to = encodeURIComponent(formatVenue(venue));
  return [
    { name: "Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${to}` },
    { name: "Apple Maps", href: `https://maps.apple.com/?daddr=${to}` },
    { name: "Waze", href: `https://waze.com/ul?q=${to}&navigate=yes` },
  ];
}

export function whatsappShare(g: Gathering, origin: string) {
  const text = [
    "Quer ir comigo à Renaissance Church?",
    `Culto: ${formatWhen(g)}`,
    g.venue && `Endereço: ${formatVenue(g.venue)}`,
    origin + invitePath(g.id),
  ].filter(Boolean).join("\n");
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
