// node scripts/demo.mjs OUT.html [BASE_URL]
// Packs the three public pages into one file that opens anywhere, for showing in person.
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { rolldown } from "rolldown";

const out = process.argv[2] ?? "renaissance-demo.html";
const base = process.argv[3] ?? "http://localhost:3000";
const views = { inicio: "/pt", "primeira-visita": "/pt/primeira-visita", "ja-cheguei": "/pt/primeira-visita/ja-cheguei" };

const bundle = await rolldown({ input: "src/demo/live.ts", resolve: { alias: { "@": `${process.cwd()}/src` } } });
const { output } = await bundle.generate({ format: "iife", minify: false });
const script = output[0].code;

const browser = await chromium.launch();
const page = await browser.newPage();
let css = "";
const parts = [];
for (const [id, path] of Object.entries(views)) {
  await page.goto(base + path);
  css ||= await page.evaluate(async () => (await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(async (l) => (await fetch(l.href)).text()))).join("\n"));
  const html = await page.evaluate(({ views }) => {
    document.querySelectorAll("script, next-route-announcer, link, template").forEach((e) => e.remove());
    const known = Object.fromEntries(Object.entries(views).map(([k, v]) => [v, `#${k}`]));
    for (const a of document.querySelectorAll("a")) {
      const href = a.getAttribute("href");
      if (known[href]) a.setAttribute("href", known[href]);
      else if (href.endsWith("#como-chegar")) a.setAttribute("href", "#como-chegar");
      else if (href.includes("/calendario/")) { a.dataset.calendar = ""; a.textContent = "Salvar no Google Agenda"; }
      else if (href.startsWith("https://wa.me/")) a.dataset.share = "";
      else if (href.includes("?convite=")) { const s = document.createElement("span"); s.dataset.also = ""; s.textContent = a.textContent; a.replaceWith(s); }
      else if (href.startsWith("/")) throw new Error(`Unhandled link ${href}`);
    }
    for (const b of document.querySelectorAll("button")) b.dataset.copy = "";
    return document.body.innerHTML;
  }, { views });
  const inlined = html.replace(/src="\/([\w-]+\.webp)"/g, (_, f) => `src="data:image/webp;base64,${readFileSync(`public/${f}`).toString("base64")}"`);
  parts.push(`<div data-view id="${id}"${id === "inicio" ? "" : " hidden"}>${inlined}</div>`);
}
const fontClass = await page.evaluate(() => document.documentElement.className);
await browser.close();

const font = readFileSync("src/fonts/archivo.woff2").toString("base64");
css = css.replace(/url\([^)]*\.woff2[^)]*\)/g, `url(data:font/woff2;base64,${font})`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `<!DOCTYPE html>
<html lang="pt-BR" class="${fontClass}">
<head>
<meta charset="utf-8">
<title>Renaissance Church</title>
<meta name="claude:search" content="Website preview for a Brazilian church in Marlborough, MA, in Portuguese. Shows the next Sunday service, address, directions and a first-visit page. Dark eclipse opening that turns to morning light on scroll.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0b0b0b">
<style>${css}
[hidden]{display:none!important}</style>
</head>
<body>
${parts.join("\n")}
<script>
${script.replace(/<\/script/g, "<\\/script")}
</script>
</body>
</html>
`);
console.log(out, "written");
