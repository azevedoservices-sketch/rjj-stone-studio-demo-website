import { describe, expect, test } from "vitest";
import { findGathering, nextGathering, zonedToUtc, type Schedule } from "@/lib/schedule";

const usual = { street: "1 Test St", city: "Marlborough, MA" };
const base: Schedule = {
  services: [
    { id: "manha", weekday: 0, start: "10:00" },
    { id: "noite", weekday: 0, start: "18:00" },
  ],
  exceptions: [],
  venue: usual,
};
const at = (iso: string) => new Date(iso);

describe("New York time", () => {
  test("uses EST in winter", () => expect(zonedToUtc("2026-12-27", "10:00").toISOString()).toBe("2026-12-27T15:00:00.000Z"));
  test("uses EDT in summer", () => expect(zonedToUtc("2026-07-05", "10:00").toISOString()).toBe("2026-07-05T14:00:00.000Z"));
  test("switches on the morning clocks go forward", () =>
    expect(zonedToUtc("2027-03-14", "10:00").toISOString()).toBe("2027-03-14T14:00:00.000Z"));
  test("switches on the morning clocks go back", () =>
    expect(zonedToUtc("2027-11-07", "10:00").toISOString()).toBe("2027-11-07T15:00:00.000Z"));
});

describe("next gathering", () => {
  test("picks the earliest upcoming service", () =>
    expect(nextGathering(base, at("2026-12-24T12:00:00Z")).gathering?.id).toBe("manha-2026-12-27"));
  test("keeps a service that has just started, marked as started", () => {
    const g = nextGathering(base, at("2026-12-27T15:30:00Z")).gathering;
    expect(g).toMatchObject({ id: "manha-2026-12-27", phase: "started" });
  });
  test("moves to the evening service once the morning one is over", () =>
    expect(nextGathering(base, at("2026-12-27T18:00:00Z")).gathering?.id).toBe("noite-2026-12-27"));
  test("late Sunday in New York is still Sunday although it is Monday in UTC", () =>
    expect(nextGathering(base, at("2026-12-28T04:30:00Z")).gathering?.id).toBe("manha-2027-01-03"));
  test("no services gives no gathering", () =>
    expect(nextGathering({ ...base, services: [] }, at("2026-12-24T12:00:00Z")).gathering).toBeNull());
  test("a permanent schedule change applies from its date", () => {
    const s: Schedule = { ...base, services: [
      { id: "antigo", weekday: 0, start: "10:00", until: "2026-12-31" },
      { id: "novo", weekday: 0, start: "11:00", from: "2027-01-01" } ] };
    expect(nextGathering(s, at("2026-12-24T12:00:00Z")).gathering?.id).toBe("antigo-2026-12-27");
    expect(nextGathering(s, at("2026-12-29T12:00:00Z")).gathering?.id).toBe("novo-2027-01-03");
  });
});

describe("exceptions override the recurring schedule", () => {
  const now = at("2026-12-24T12:00:00Z");
  test("a cancellation is skipped and still announced", () => {
    const r = nextGathering({ ...base, exceptions: [{ serviceId: "manha", date: "2026-12-27", cancelled: true }] }, now);
    expect(r.gathering?.id).toBe("noite-2026-12-27");
    expect(r.cancelled.map((g) => g.id)).toEqual(["manha-2026-12-27"]);
  });
  test("a time change affects only that date and can reorder the day", () => {
    const s: Schedule = { ...base, exceptions: [{ serviceId: "manha", date: "2026-12-27", start: "19:00" }] };
    expect(nextGathering(s, now).gathering?.id).toBe("noite-2026-12-27");
    expect(findGathering(s, "manha-2026-12-27", now)?.time).toBe("19:00");
    expect(findGathering(s, "manha-2027-01-03", now)?.time).toBe("10:00");
  });
  test("a temporary venue replaces the usual one", () => {
    const venue = { street: "2 Other St", city: "Hudson, MA" };
    expect(nextGathering({ ...base, exceptions: [{ serviceId: "manha", date: "2026-12-27", venue }] }, now).gathering?.venue).toEqual(venue);
  });
  test("a venue change with no address yet never falls back to the usual address", () => {
    const g = nextGathering({ ...base, exceptions: [{ serviceId: "manha", date: "2026-12-27", venue: null }] }, now).gathering;
    expect(g).toMatchObject({ venue: null, venueChanged: true });
  });
});

describe("invitations", () => {
  test("an old invitation is past", () =>
    expect(findGathering(base, "manha-2026-12-20", at("2026-12-24T12:00:00Z"))?.phase).toBe("past"));
  test("a cancelled invitation keeps its notice after the date", () =>
    expect(findGathering({ ...base, exceptions: [{ serviceId: "manha", date: "2026-12-20", cancelled: true }] }, "manha-2026-12-20", at("2026-12-24T12:00:00Z"))?.cancelled).toBe(true));
  test.each(["manha-2026-12-28", "nada-2026-12-27", "manha-2026-13-45", "", "manha-../../x"])("rejects %j", (id) =>
    expect(findGathering(base, id, at("2026-12-24T12:00:00Z"))).toBeNull());
});
