import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Directions, GatheringSummary } from "@/components/Gathering";
import { church } from "@/content/church";
import { confirmed, resolveChurch, unconfirmed, type Church } from "@/lib/facts";
import { nextGathering } from "@/lib/schedule";

const now = new Date("2026-12-24T12:00:00Z");
function render(time: boolean, address: boolean, contact: boolean, exceptions: Church["exceptions"] = []) {
  const site = resolveChurch({
    ...church, exceptions, holidays: [],
    services: time ? confirmed([{ id: "manha", weekday: 0, start: "10:00" }]) : unconfirmed("x"),
    address: address ? confirmed({ street: "1 Test St", city: "Marlborough, MA" }) : unconfirmed("x"),
    contact: contact ? confirmed({ phone: "555-555-0100", href: "https://wa.me/15555550100" }) : unconfirmed("x"),
  }, "public");
  const { gathering } = nextGathering(site.schedule, now);
  return renderToStaticMarkup(<><GatheringSummary site={site} gathering={gathering} now={now} /><Directions site={site} gathering={gathering} /></>);
}

const bool = [true, false];
describe.each(bool.flatMap((t) => bool.flatMap((a) => bool.map((c) => [t, a, c] as const))))("time %s, address %s, contact %s", (t, a, c) => {
  const html = render(t, a, c);
  test("shows exactly what is confirmed", () => {
    expect(html.includes("10h")).toBe(t);
    expect(html.includes("1 Test St")).toBe(a);
    expect(html.includes("google.com/maps")).toBe(a);
    expect(html).toContain("Marlborough, MA");
  });
  test("offers a working way to ask whenever something is missing", () => {
    const asks = html.includes("https://wa.me/15555550100") || html.includes("instagram.com");
    if (!(t && a)) expect(asks).toBe(true);
    if (t && a) expect(html).not.toMatch(/Confirme|instagram/);
    if (c && !(t && a)) expect(html).toContain("https://wa.me/15555550100");
  });
  test("has no dead link and no preview marker", () => {
    expect(html).not.toMatch(/href=""|href="#"|<a>|Precisa de confirmação/);
  });
});

test("a changed venue without an address suppresses the usual address and directions", () => {
  const html = render(true, true, false, [{ serviceId: "manha", date: "2026-12-27", venue: null }]);
  expect(html).toContain("O local deste culto mudou");
  expect(html).not.toMatch(/1 Test St|google.com\/maps/);
});
