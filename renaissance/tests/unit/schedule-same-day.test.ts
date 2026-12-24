import { expect, test } from "vitest";
import { nextGathering, type Schedule } from "@/lib/schedule";

const s: Schedule = {
  services: [{ id: "manha", weekday: 0, start: "10:00" }, { id: "noite", weekday: 0, start: "18:00" }],
  exceptions: [], venue: null,
};
const now = new Date("2026-12-24T12:00:00Z");

test("offers the other gathering on the same day", () =>
  expect(nextGathering(s, now).alsoThatDay.map((g) => g.id)).toEqual(["noite-2026-12-27"]));
test("a cancelled evening is announced, not offered", () => {
  const r = nextGathering({ ...s, exceptions: [{ serviceId: "noite", date: "2026-12-27", cancelled: true }] }, now);
  expect(r.alsoThatDay).toEqual([]);
  expect(r.cancelled.map((g) => g.id)).toEqual(["noite-2026-12-27"]);
});
