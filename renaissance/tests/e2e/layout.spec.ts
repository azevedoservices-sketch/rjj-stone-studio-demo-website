import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openPreview, PREVIEW, PUBLIC } from "./helpers";

test.use({ reducedMotion: "reduce" } as object);

const problems = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
  const visible = (el: Element) => !el.closest("[aria-hidden=true], dialog:not([open])") && !el.classList.contains("sr");
  for (const el of document.querySelectorAll<HTMLElement>("h1, h2, h3, .btn, .button, .btn-text, .link, .library-title, .steps a, .arrive-title, .look-for-unit, .menu-links a, .footer-mark, .sunday-hours a, .rail h3")) {
    if (!visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    // The journey and the messages are rows that scroll sideways on purpose.
    if (!el.closest(".journey-track, .rail")) for (const r of range.getClientRects()) if (r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push(`cut off: ${el.textContent}`);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) for (const m of n.textContent!.matchAll(/\S+/g)) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(`split word: ${m[0]}`);
    }
  }
  for (const el of document.querySelectorAll<HTMLElement>("a, button, select, input[type=search], input[type=text], textarea, label.choice")) {
    if (!visible(el) || el.classList.contains("skip")) continue;
    const r = el.getBoundingClientRect();
    if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${el.textContent}`);
  }
  const h1 = document.querySelectorAll("h1").length;
  if (h1 !== 1) out.push(`${h1} main headings`);
  let last = 0;
  for (const h of document.querySelectorAll("h1, h2, h3, h4")) { const n = Number(h.tagName[1]); if (n > last + 1 && last) out.push(`heading jumps to ${h.tagName}: ${h.textContent}`); last = n; }
  for (const img of document.images) if (!img.hasAttribute("alt")) out.push(`no alt: ${img.src}`);
  return [...new Set(out)];
});

for (const [mode, list] of [["public", PUBLIC], ["preview", PREVIEW]] as const) for (const path of list) {
  test(`${mode} ${path}: layout, targets, headings, WCAG A/AA`, async ({ page }) => {
    if (mode === "preview") await openPreview(page);
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    expect(await problems(page)).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`)).toEqual([]);
  });
}

test("the open menu is usable and passes WCAG A/AA", async ({ page }) => {
  await page.goto("/pt");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await problems(page)).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("the open search is usable and passes WCAG A/AA", async ({ page }) => {
  await page.goto("/pt");
  await page.getByRole("button", { name: "Buscar no site" }).click();
  expect(await problems(page)).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).include("dialog.find").analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("first screen: headline, place, both actions and the next service are visible, above the bottom bar", async ({ page }) => {
  await page.goto("/pt");
  await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => {
    const bar = document.querySelector(".bar")!;
    const floor = getComputedStyle(bar).display === "none" ? innerHeight : bar.getBoundingClientRect().top;
    return [...document.querySelectorAll(".hero h1, .hero-sub, .hero-actions a, .hero-next strong")].filter((e) => e.getBoundingClientRect().bottom > floor + 1).map((e) => e.textContent);
  });
  expect(m).toEqual([]);
});

test("text at 200% still fits", async ({ page }) => {
  for (const path of ["/pt", "/pt/primeira-visita", "/pt/mensagens", "/pt/contato", "/pt/comunidade"]) {
    await page.goto(path);
    await page.addStyleTag({ content: "html{font-size:200%}" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
