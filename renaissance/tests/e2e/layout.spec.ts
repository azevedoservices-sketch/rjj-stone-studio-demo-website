import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openPreview, PAGES, PREVIEW_PAGES, scrollToShare } from "./helpers";

for (const preview of [false, true]) {
  for (const path of preview ? PREVIEW_PAGES : PAGES) {
    const name = `${preview ? "preview" : "public"} ${path}`;

    test(`${name}: nothing overflows, targets are 44px, headings fit`, async ({ page }) => {
      if (preview) await openPreview(page);
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const problems = await page.evaluate(() => {
        const out: string[] = [];
        if (document.documentElement.scrollWidth > innerWidth) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
        for (const el of document.querySelectorAll<HTMLElement>("h1, h2, h3, .display span, .place, .button, .link, .when-time, .arrive-title")) {
          const range = document.createRange();
          range.selectNodeContents(el);
          for (const r of range.getClientRects()) if (r.right > innerWidth || r.left < 0) out.push(`cut off: ${el.textContent}`);
        }
        // A word is split if any single word occupies two lines.
        for (const el of document.querySelectorAll("h1, h2, h3, .display span, .place, .footer-line, .arrive-title")) {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const node = walker.currentNode as Text;
            for (const m of node.data.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, m.index);
              range.setEnd(node, m.index + m[0].length);
              if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(`split word: ${m[0]}`);
            }
          }
        }
        for (const el of document.querySelectorAll<HTMLElement>("a, button, label.choice")) {
          if (el.closest("[inert]")) continue;
          const r = el.getBoundingClientRect();
          if (r.width && (r.height < 44 || r.width < 44)) out.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${el.textContent}`);
        }
        return out;
      });
      expect(problems).toEqual([]);
    });

    test(`${name}: axe finds no WCAG A/AA violation`, async ({ page }) => {
      if (preview) await openPreview(page);
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    });
  }
}

test("hero: headline, place and both actions are in the first screen, clear of the ring", async ({ page }) => {
  await page.goto("/pt");
  await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => {
    const bottom = (s: string) => document.querySelector(s)!.getBoundingClientRect().bottom;
    const h1 = document.querySelector("h1")!.getBoundingClientRect();
    const ring = document.querySelector(".corona")!.getBoundingClientRect();
    const words = [...document.querySelectorAll("h1 span")].map((s) => { const r = document.createRange(); r.selectNodeContents(s); return r.getBoundingClientRect().right; });
    return { size: parseFloat(getComputedStyle(document.querySelector("h1")!).fontSize), clear: h1.top >= ring.bottom || Math.max(...words) <= ring.left, actions: bottom("h1 ~ .actions"), screen: innerHeight, wide: innerWidth >= 900 };
  });
  expect(m.clear).toBe(true);
  expect(m.actions).toBeLessThanOrEqual(m.screen);
  expect(m.size).toBeGreaterThanOrEqual(m.wide ? 80 : 42);
});

test("the town name stays on one line", async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path);
    const lines = await page.locator(".place").evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    expect(lines).toBeLessThan(1.5);
    const spill = await page.locator(".place").evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right - el.getBoundingClientRect().right; });
    expect(spill).toBeLessThanOrEqual(0);
  }
});

test("200% text still fits", async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path);
    await page.addStyleTag({ content: "html{font-size:200%}" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("reveal: dark at the top, open at 60% of a screen, and it stays open", async ({ page }) => {
  await page.goto("/pt");
  const radius = () => page.evaluate(() => parseFloat(/circle\(([\d.]+)px/.exec(getComputedStyle(document.querySelector(".opening-light")!).clipPath)![1]));
  const start = await radius();
  await scrollToShare(page, 0.3);
  const middle = await radius();
  const seen: number[] = [];
  for (const s of [0.601, 0.8, 1.2]) { await scrollToShare(page, s); seen.push(await radius()); }
  const width = page.viewportSize()!.width;
  expect(middle).toBeGreaterThan(start);
  expect(middle).toBeLessThan(seen[0]);
  for (const r of seen) expect(r).toBeCloseTo(width * 1.3, 0);
});

test("reveal: second page view in a session is already open", async ({ page }) => {
  await page.goto("/pt");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-returning", "");
  await expect(page.locator(".opening-light")).toHaveCSS("clip-path", /circle\((468|507|998\.4|1872)px/);
});

test("reveal: reduced motion gets a still opening with no extra scrolling", async ({ browser, baseURL }, info) => {
  const page = await browser.newPage({ viewport: info.project.use.viewport!, reducedMotion: "reduce" });
  await page.goto(`${baseURL}/pt`);
  const m = await page.evaluate(() => ({ animations: document.getAnimations().length, opening: document.querySelector(".opening")!.clientHeight, stage: document.querySelector(".opening-stage")!.clientHeight }));
  expect(m.animations).toBe(0);
  expect(m.opening).toBe(m.stage);
  await page.close();
});

test("reveal causes no layout shift", async ({ page }) => {
  await page.goto("/pt");
  const cls = await page.evaluate(async () => {
    let sum = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number }[]) sum += e.value; }).observe({ type: "layout-shift", buffered: true });
    for (let y = 0; y <= innerHeight * 1.5; y += 40) { scrollTo({ top: y, behavior: "instant" }); await new Promise(requestAnimationFrame); }
    return sum;
  });
  expect(cls).toBeLessThan(0.1);
});
