// node scripts/check-demo.mjs FILE: opens the showing copy from disk and walks through every page, public and unconfirmed.
import { chromium } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
const file = `file://${resolve(process.argv[2] ?? "demo/index.html")}`;
const browser = await chromium.launch();
const bad = [];
const name = (to) => to.replace("?convite=", "__convite__").replace("?valor=", "__valor__").slice(1).replaceAll("/", "--");
await Promise.all([[390, 844], [1440, 900]].map(async ([width, height]) => {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.route(/^https?:/, (r) => r.fulfill({ body: "ok" }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => bad.push(`${width} ${e.message}`));
  page.on("request", (r) => { if (/^http/.test(r.url())) bad.push(`${width} asked the network for ${r.url()}`); });
  await page.goto(file);
  for (const mode of ["public", "preview"]) {
    if (mode === "preview") await page.getByRole("button", { name: "Ver o que falta confirmar" }).click();
    const seen = new Set(), queue = ["/pt"];
    while (queue.length) {
      const path = queue.shift();
      if (seen.has(path)) continue;
      seen.add(path);
      await page.evaluate((p) => { location.hash = p; }, name(path));
      await page.waitForTimeout(60);
      const s = await page.evaluate(() => ({ h1: document.querySelector("h1")?.textContent, n: document.querySelectorAll("h1").length, wide: document.documentElement.scrollWidth - innerWidth, flags: document.querySelectorAll(".flag").length, broken: [...document.images].filter((i) => !(i.currentSrc || i.src).startsWith("data:")).map((i) => i.currentSrc || i.src), links: [...document.querySelectorAll("a")].map((a) => a.getAttribute("href")) }));
      if (s.n !== 1 || /não existe/.test(s.h1)) bad.push(`${width} ${mode} ${path}: ${s.n} ${s.h1}`);
      if (s.wide > 0) bad.push(`${width} ${mode} ${path}: ${s.wide}px too wide`);
      if (s.broken.length) bad.push(`${width} ${mode} ${path}: ${s.broken}`);
      if (mode === "public" && s.flags) bad.push(`${width} ${path}: unconfirmed content in public`);
      for (const l of s.links) if (l?.startsWith("/") && !/^\/(preview|calendario)/.test(l)) queue.push(l.split("#")[0]);
    }
    console.log(width, mode, seen.size, "pages");
  }
  await page.evaluate(() => { location.hash = "pt--mensagens--movidos-por-fe"; });
  const [video] = await Promise.all([ctx.waitForEvent("page"), page.locator(".play").click()]);
  if (!video.url().includes("watch?v=tS68RZPf0oQ")) bad.push(`play opened ${video.url()}`);
  await video.close();
  const html = await page.content();
  if (existsSync("private/fotos")) for (const f of readdirSync("private/fotos").filter((f) => !process.env.COM_POSTS || !f.startsWith("post-"))) if (html.includes(readFileSync(`private/fotos/${f}`).toString("base64").slice(0, 400))) bad.push(`holds ${f}, which still needs permission`);
  await page.evaluate(() => { location.hash = "pt"; });
  await page.locator(".sunday .btn").first().click();
  await page.waitForFunction(() => location.hash === "#pt--primeira-visita__em__como-chegar" && Math.abs(document.getElementById("como-chegar")?.getBoundingClientRect().top ?? 999) < 200);
  const [map] = await Promise.all([ctx.waitForEvent("page"), page.getByRole("link", { name: "Google Maps" }).click()]);
  if (!map.url().includes("google.com/maps/dir")) bad.push(`directions opened ${map.url()}`);
  await map.close();
  await page.evaluate(() => { location.hash = "pt--oracao"; });
  await page.getByRole("button", { name: "Tenho 18 anos ou mais" }).click();
  if (!(await page.locator("form .btn").isDisabled())) bad.push("the prayer form can be sent from the showing copy");
}));
await browser.close();
console.log(bad.length ? [...new Set(bad)].join("\n") : "all good");
process.exit(bad.length ? 1 : 0);
