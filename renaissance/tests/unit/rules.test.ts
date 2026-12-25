import { expect, test } from "vitest";
import { remaining } from "@/components/Countdown";
import { filterRows, type Row } from "@/components/Library";
import { church } from "@/content/church";
import { pt } from "@/i18n/pt";
import { confirmed, resolveChurch, type EventItem } from "@/lib/facts";
import { toIcs } from "@/lib/ics";
import { findGathering, nextGathering } from "@/lib/schedule";
import { checkConnect, checkPrayer, cleanConnect, cleanPrayer } from "@/lib/submissions";

const now = new Date("2026-12-24T17:00:00Z");
const at = (id: string, exceptions = church.exceptions) => findGathering(resolveChurch({ ...church, exceptions }, "public").schedule, id, now)!;

test("usual hours are not a confirmation during the holidays", () => {
  expect(at("domingo-manha-2026-12-27").holiday).toBe(true);
  expect(at("domingo-manha-2027-01-03").holiday).toBe(true);
  expect(at("domingo-manha-2027-01-10").holiday).toBe(false);
  expect(toIcs(at("domingo-manha-2026-12-27"), "https://x.test", now, pt.visit)).toMatch(/STATUS:TENTATIVE/);
});
test("the church can confirm one holiday date without touching the others", () => {
  const ok = [{ serviceId: "domingo-manha", date: "2026-12-27", confirmed: true }];
  expect(at("domingo-manha-2026-12-27", ok).holiday).toBe(false);
  expect(at("domingo-noite-2026-12-27", ok).holiday).toBe(true);
});

test("countdown is right across both clock changes and both Sunday services", () => {
  const { schedule } = resolveChurch({ ...church, holidays: [] }, "public");
  const left = (iso: string) => { const t = new Date(iso); return remaining(nextGathering(schedule, t).gathering!.startsAt, t.getTime()); };
  // Saturday 10:00 New York before each change: 23 hours in spring, 25 in autumn.
  expect(left("2027-03-13T15:00:00Z")).toEqual({ days: 0, hours: 23, minutes: 0 });
  expect(left("2026-10-31T14:00:00Z")).toEqual({ days: 1, hours: 1, minutes: 0 });
  // Sunday 13:00, after the morning service: the evening one is next.
  expect(left("2027-01-10T18:00:00Z")).toEqual({ days: 0, hours: 5, minutes: 0 });
  expect(remaining("2027-01-10T18:00:00Z", Date.parse("2027-01-10T19:00:00Z"))).toEqual({ days: 0, hours: 0, minutes: 0 });
});

test("expired events and broadcasts disappear by themselves", () => {
  const event = (slug: string, endsAt: string): EventItem => ({ slug, kind: "evento", title: slug, text: "x", startsAt: endsAt, endsAt });
  const data = { ...church, events: [confirmed(event("old", "2026-12-24T16:59:00Z")), confirmed(event("new", "2026-12-24T17:01:00Z"))] };
  expect(resolveChurch(data, "public", "pt", now).events.map((e) => e.slug)).toEqual(["new"]);
  const live = (until: string) => resolveChurch({ ...church, live: { videoId: "x", until } }, "public", "pt", now).live;
  expect(live("2026-12-24T16:59:00Z")).toBeNull();
  expect(live("2026-12-24T17:01:00Z")).not.toBeNull();
});
test("forms never show to the public without both approval and a working server", () => {
  const open = { ...church, forms: { ...church.forms, prayer: confirmed(true as const) } };
  const seen = (c: typeof church, prayer: boolean) => resolveChurch(c, "public", "pt", now, { giving: false, email: false, connect: false, prayer }).forms.prayer.visible;
  expect([seen(church, true), seen(open, false), seen(open, true)]).toEqual([false, false, true]);
});

const rows = [
  { slug: "a", title: "Comunhão", speaker: "Pr. Moabe Azevedo", series: "Uma Vida com Propósito" },
  { slug: "b", title: "Movidos por Fé", speaker: "Pr. Moabe Azevedo" },
  { slug: "c", title: "Café de Pastores", speaker: "Pr. Ariosvaldo Silva", topics: ["fé"] },
] as Row[];
test("library search ignores accents and combines with filters", () => {
  const find = (q: string, series = "", speaker = "", topic = "") => filterRows(rows, q, series, speaker, topic).map((r) => r.slug);
  expect(find("comunhao")).toEqual(["a"]);
  expect(find("FE moabe")).toEqual(["b"]);
  expect(find("", "Uma Vida com Propósito")).toEqual(["a"]);
  expect(find("", "", "", "fé")).toEqual(["c"]);
  expect(find("nada disso")).toEqual([]);
});

test("connection card rules", () => {
  const good = { adult: true, interests: ["visita"], name: "Ana", way: "telefone", contact: "(508) 555-0100", extra: "", privacy: true };
  expect(checkConnect(cleanConnect(good))).toEqual({});
  expect(checkConnect(cleanConnect({}))).toEqual({ adult: "required", interests: "choose", name: "required", way: "choose", contact: "required", privacy: "required" });
  expect(checkConnect(cleanConnect({ ...good, contact: "123" })).contact).toBe("contactBad");
  expect(checkConnect(cleanConnect({ ...good, way: "email", contact: "ana@x" })).contact).toBe("contactBad");
  expect(cleanConnect({ ...good, sms: "yes", interests: ["visita", "<b>"] })).toMatchObject({ sms: false, whatsapp: false, interests: ["visita"] });
});
test("prayer may be anonymous, and contact details are dropped unless a reply is wanted", () => {
  expect(checkPrayer(cleanPrayer({ adult: true, text: "Peço oração." }))).toEqual({});
  expect(cleanPrayer({ adult: true, text: "x", contact: "a@b.co" }).contact).toBe("");
  expect(checkPrayer(cleanPrayer({ adult: true, text: "x", reply: true })).contact).toBe("required");
  expect(checkPrayer(cleanPrayer({ adult: true, text: "a".repeat(4001) })).text).toBe("tooLong");
});
