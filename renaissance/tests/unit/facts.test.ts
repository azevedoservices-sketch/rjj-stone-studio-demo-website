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
test("the public site shows what the church confirmed and hides the rest", () => {
  const out = resolveChurch(church, "public");
  expect(out.schedule.venue).toEqual({ street: "221 Boston Post Rd East", unit: "Suite 130", city: "Marlborough, MA" });
  expect(out.schedule.services.map((x) => x.start)).toEqual(["10:00", "18:00"]);
  expect(out.contact.value?.href).toBe("tel:+19784179798");
  expect(out.arrival).toEqual({ photo: { value: null, unconfirmed: false }, entrance: { value: null, unconfirmed: false }, parking: { value: null, unconfirmed: false }, accessible: { value: null, unconfirmed: false } });
  expect(out.questions).toEqual([]);
});
test("Já cheguei needs something to look for", () => {
  expect(resolveChurch(church, "public").hasArrival).toBe(true);
  expect(resolveChurch({ ...church, address: confirmed({ street: "1 Test St", city: "X" }) }, "public").hasArrival).toBe(false);
});
