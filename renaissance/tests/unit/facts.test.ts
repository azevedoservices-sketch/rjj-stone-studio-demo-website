import { expect, test } from "vitest";
import { church } from "@/content/church";
import { confirmed, resolveChurch, unconfirmed, type Church } from "@/lib/facts";

const SECRET = "UNCONFIRMED-VALUE";
const sample: Church = {
  ...church,
  address: unconfirmed("Endereço", { street: SECRET, city: "Marlborough, MA" }),
  services: unconfirmed("Horários", [{ id: "manha", weekday: 0, start: "10:00" }]),
  contact: unconfirmed("Contato"),
  arrival: { ...church.arrival, parking: unconfirmed("Estacionamento", SECRET) },
  questions: [
    { id: "a", question: "A?", topics: [], answer: confirmed("Sim.") },
    { id: "b", question: "B?", topics: [], answer: unconfirmed("B", SECRET) },
    { id: "c", question: "C?", topics: [], answer: unconfirmed("C") },
  ],
};

test("public data contains no unconfirmed value or label", () => {
  const out = resolveChurch(sample, "public");
  expect(JSON.stringify(out)).not.toContain(SECRET);
  expect(out.schedule).toMatchObject({ services: [], venue: null });
  expect(out.questions.map((q) => q.id)).toEqual(["a"]);
  expect(out.pending).toEqual([]);
});
test("preview keeps unconfirmed values and says so", () => {
  const out = resolveChurch(sample, "preview");
  expect(out.schedule.venue?.street).toBe(SECRET);
  expect(out.unconfirmed.address).toBe(true);
  expect(out.questions.map((q) => [q.id, q.answer, q.unconfirmed])).toEqual([["a", "Sim.", false], ["b", SECRET, true], ["c", null, true]]);
  expect(out.pending).toContain("Endereço");
});
test("the real public content has no address, schedule or phone until the church confirms", () => {
  const json = JSON.stringify(resolveChurch(church, "public"));
  expect(json).not.toMatch(/Boston Post|10:00|18:00/);
});
