import type { Dictionary } from "@/i18n/pt";
import { formatVenue } from "./format";
import type { Lang } from "./routes";
import { invitePath } from "./links";
import type { Gathering } from "./schedule";

const stamp = (iso: string) => iso.replace(/[-:]|\.\d{3}/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");

/** RFC 5545: lines hold at most 75 bytes, continuation lines start with a space. */
function fold(line: string) {
  const out: string[] = [];
  let current = "";
  for (const ch of line) {
    if (Buffer.byteLength(current + ch) > 74) {
      out.push(current);
      current = " ";
    }
    current += ch;
  }
  return [...out, current].join("\r\n");
}

export function toIcs(g: Gathering, origin: string, now: Date, t: Dictionary["visit"], lang: Lang = "pt") {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Renaissance Church//Site//PT",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${g.id}@renaissance-church`,
    `DTSTAMP:${stamp(now.toISOString())}`,
    `DTSTART:${stamp(g.startsAt)}`,
    g.endsAt && `DTEND:${stamp(g.endsAt)}`,
    `SUMMARY:${escape(t.calendarName)}`,
    g.venue && `LOCATION:${escape(formatVenue(g.venue))}`,
    `URL:${origin}${invitePath(g.id, lang)}`,
    g.holiday && `DESCRIPTION:${escape(t.calendarHoliday)}`,
    `STATUS:${g.cancelled ? "CANCELLED" : g.holiday ? "TENTATIVE" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].filter((line): line is string => typeof line === "string").map(fold).join("\r\n");
}
