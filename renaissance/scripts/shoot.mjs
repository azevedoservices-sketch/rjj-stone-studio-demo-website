// node scripts/shoot.mjs OUT_DIR [BASE_URL]: screenshots of the running site, public and preview.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const out = process.argv[2] ?? "screenshots";
const base = process.argv[3] ?? "http://localhost:3000";
const scale = Number(process.env.SCALE ?? 1);
mkdirSync(out, { recursive: true });
const sizes = [[360, 640], [390, 844], [768, 1024], [1440, 900]];
const browser = await chromium.launch();
for (const mode of ["public", "preview"]) {
  for (const [width, height] of sizes) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
    const page = await ctx.newPage();
    if (mode === "preview") {
      const res = await page.goto(`${base}/preview?chave=${process.env.PREVIEW_SECRET}`);
      if (!res.ok()) throw new Error("Preview refused. Set PREVIEW_SECRET to the server's value.");
    }
    const shot = (name, o = {}) => page.screenshot({ path: `${out}/${mode}-${width}-${name}.png`, ...o });
    await page.evaluate(() => sessionStorage.clear()).catch(() => {});
    const fresh = await ctx.newPage();
    await fresh.goto(`${base}/pt`);
    const f = (name) => fresh.screenshot({ path: `${out}/${mode}-${width}-${name}.png` });
    await fresh.evaluate(() => document.fonts.ready);
    for (const [i, p] of [0, 0.25, 0.45, 0.6].entries()) {
      await fresh.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), p * height);
      await fresh.waitForTimeout(150);
      await f(`home-${i}`);
    }
    await fresh.reload();
    await fresh.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await fresh.waitForTimeout(150);
    await fresh.screenshot({ path: `${out}/${mode}-${width}-home-full.png`, fullPage: true });
    await page.goto(`${base}/pt/primeira-visita`);
    await shot("visita-fold");
    await shot("visita-full", { fullPage: true });
    if (mode === "preview") {
      await page.goto(`${base}/pt/primeira-visita/ja-cheguei`);
      await shot("cheguei-full", { fullPage: true });
    }
    await ctx.close();
  }
}
await browser.close();
