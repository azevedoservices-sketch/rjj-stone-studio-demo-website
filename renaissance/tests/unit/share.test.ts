import { expect, test } from "vitest";
import { formatDate, formatTime, formatVenue, relativeDay } from "@/lib/format";
import { directionLinks, whatsappShare } from "@/lib/links";
import { pt } from "@/i18n/pt";
import { toIcs } from "@/lib/ics";
import { findGathering, type Schedule } from "@/lib/schedule";

const now = new Date("2026-12-24T12:00:00Z");
const s: Schedule = { services: [{ id: "manha", weekday: 0, start: "10:00" }], exceptions: [], venue: { street: "1 Test St, Ste 2", city: "Marlborough, MA" } };
const g = findGathering(s, "manha-2026-12-27", now)!;

test("times read naturally in Portuguese", () => {
  expect([formatTime("10:00"), formatTime("18:30"), formatTime("09:05")]).toEqual(["10h", "18h30", "9h05"]);
});
test("dates read naturally in Portuguese", () => expect(formatDate("2026-12-27")).toBe("domingo, 27 de dezembro"));
test("the unit is part of the address", () =>
  expect(formatVenue({ street: "1 Test St", unit: "Suite 9", city: "X, MA" })).toBe("1 Test St, Suite 9, X, MA"));
test("today and tomorrow follow New York, not UTC", () => {
  expect(relativeDay("2026-12-27", new Date("2026-12-27T03:00:00Z"))).toBe("amanhã");
  expect(relativeDay("2026-12-27", new Date("2026-12-28T03:00:00Z"))).toBe("hoje");
  expect(relativeDay("2026-12-27", now)).toBeNull();
});
test("directions encode the whole address for each app", () => {
  const links = directionLinks(s.venue!);
  expect(links.map((l) => l.name)).toEqual(["Google Maps", "Apple Maps", "Waze"]);
  for (const l of links) expect([...new URL(l.href).searchParams.values()]).toContain("1 Test St, Ste 2, Marlborough, MA");
});
test("WhatsApp text carries date, time, address and invitation link", () => {
  const text = new URL(whatsappShare(g, "https://x.test")).searchParams.get("text")!;
  expect(text).toContain("domingo, 27 de dezembro, às 10h");
  expect(text).toContain("1 Test St, Ste 2, Marlborough, MA");
  expect(text).toContain("https://x.test/pt/primeira-visita?convite=manha-2026-12-27");
});
test("calendar file is valid, in UTC, escaped and without an invented end time", () => {
  const ics = toIcs(g, "https://x.test", now, pt.visit);
  expect(ics).toContain("DTSTART:20261227T150000Z\r\n");
  expect(ics).toContain("LOCATION:1 Test St\\, Ste 2\\, Marlborough\\, MA\r\n");
  expect(ics).not.toContain("DTEND");
  expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
});
test("a cancelled gathering is cancelled in the calendar too", () => {
  const c = findGathering({ ...s, exceptions: [{ serviceId: "manha", date: "2026-12-27", cancelled: true }] }, "manha-2026-12-27", now)!;
  expect(toIcs(c, "https://x.test", now, pt.visit)).toContain("STATUS:CANCELLED");
});
