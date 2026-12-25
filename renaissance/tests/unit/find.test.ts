import { expect, test } from "vitest";
import { church } from "@/content/church";
import { resolveChurch } from "@/lib/facts";
import { find, findList } from "@/lib/find";

const site = resolveChurch(church, "public", "pt", new Date("2026-12-24T15:00:00Z"));
const items = findList(site, ["visit", "messages", "contact"]);
const first = (typed: string) => find(items, typed)[0]?.label;

test("finds what people type, with or without accents, in any language", () => {
  expect(first("horario")).toBe(site.t.nav.visit);
  expect(first("HORÁRIO culto")).toBe(site.t.nav.visit);
  expect(first("parking")).toBe(site.t.nav.visit);
  expect(first("telefone")).toBe(site.t.nav.contact);
  expect(first("comunhao")).toBe("Comunhão");
  expect(first("fe movidos")).toBe("Movidos por Fé");
  expect(first("fe")).toBe("Movidos por Fé");
  expect(find(items, "xyz")).toEqual([]);
  expect(find(items, "   ").length).toBeGreaterThan(2);
});
test("never reveals a page or message that is not public", () => {
  expect(find(items, "oracao")).toEqual([]);
  expect(find(items, "dizimo")).toEqual([]);
  expect(JSON.stringify(items)).not.toMatch(/Caf\u00e9 de Pastores|cafe-de-pastores/);
});
