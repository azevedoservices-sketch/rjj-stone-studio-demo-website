import { expect, test } from "vitest";
import { church } from "@/content/church";
import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { pt } from "@/i18n/pt";
import { confirmed, resolveChurch } from "@/lib/facts";
import { formatDate, formatTime } from "@/lib/format";
import { href, LANGS, match, ROUTES, type RouteKey } from "@/lib/routes";

const leaves = (o: unknown, path = ""): [string, string][] =>
  typeof o === "string" ? [[path, o]] : o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => leaves(v, `${path}.${k}`)) : [];

test("every phrase exists in the three languages with the same blanks to fill", () => {
  const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  const base = leaves(pt);
  for (const other of [en, es]) {
    const map = new Map(leaves(other));
    for (const [path, text] of base) {
      expect(map.get(path)?.trim(), path).toBeTruthy();
      expect(blanks(map.get(path)!), path).toBe(blanks(text));
    }
  }
});
test("no phrase uses an en or em dash", () => {
  for (const d of [pt, en, es]) for (const [path, text] of leaves(d)) expect(text, path).not.toMatch(/[\u2013\u2014]/);
});
test("each page keeps its address in every language", () => {
  for (const lang of LANGS) for (const key of Object.keys(ROUTES) as RouteKey[]) {
    expect(match(lang, href(lang, key).split("/").slice(2))).toEqual({ key });
  }
  expect(match("en", ["messages", "comunhao"])).toEqual({ key: "messages", item: "comunhao" });
  expect(match("pt", ["visit"])).toBeNull();
  expect(match("pt", ["sobre", "x"])).toBeNull();
});
test("a language nobody reviewed stays out of the public site", () => {
  expect(resolveChurch(church, "public").languages).toEqual(["pt"]);
  expect(resolveChurch(church, "preview").languages).toEqual(["pt", "en", "es"]);
  expect(resolveChurch({ ...church, translations: { ...church.translations, en: confirmed(true) } }, "public").languages).toEqual(["pt", "en"]);
});
test("dates and times read naturally in English and Spanish", () => {
  expect([formatTime("10:00", "en"), formatTime("18:30", "en"), formatTime("12:00", "en")]).toEqual(["10\u00a0AM", "6:30\u00a0PM", "12\u00a0PM"]);
  expect(formatTime("18:00", "es")).toBe("6\u00a0p.\u00a0m.");
  expect(formatDate("2026-12-27", "en")).toBe("Sunday, December 27");
  expect(formatDate("2026-12-27", "es")).toBe("domingo, 27 de diciembre");
});
