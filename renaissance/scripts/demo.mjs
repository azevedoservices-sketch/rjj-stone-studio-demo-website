// node scripts/demo.mjs OUT.html [BASE_URL]
// Packs the real pages into one file that opens anywhere, for showing in person.
// Needs a running production server, only to read the finished CSS.
import { chromium } from "@playwright/test";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { rolldown } from "rolldown";

const out = process.argv[2] ?? "demo/index.html";
const base = process.argv[3] ?? "http://localhost:3000";
const b64 = (f) => readFileSync(f).toString("base64");
const images = { "/logo.webp": "public/logo.webp", "/pastor-1575.webp": "public/pastor-1575.webp" };
for (const f of readdirSync("public/fotos")) images[`/fotos/${f}`] = `public/fotos/${f}`;

const bundle = await rolldown({
  input: "src/demo/App.tsx",
  platform: "browser",
  onLog: (level, log, show) => { if (log.code !== "MODULE_LEVEL_DIRECTIVE") show(level, log); },
  transform: { define: { "process.env.NODE_ENV": '"production"' } },
  resolve: { alias: { "@": resolve("src"), "next/navigation": resolve("src/demo/navigation.ts") } },
  plugins: [{
    name: "images-inside",
    resolveId(id, from) {
      if (id === "react/jsx-runtime?real") return this.resolve("react/jsx-runtime", from, { skipSelf: true });
      if (id === "react/jsx-runtime" && from?.includes("/src/") && !from.includes("/node_modules/")) return resolve("src/demo/jsx-runtime.ts");
    },
  }],
});
const { output } = await bundle.generate({ format: "iife", minify: true, codeSplitting: false });

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/pt`);
const { css, fontClass } = await page.evaluate(async () => ({
  css: (await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(async (l) => (await fetch(l.href)).text().then((t) => t.replace(/url\((?!data:)["']?([^)"']+)["']?\)/g, (_, u) => `url(${new URL(u, l.href).href})`))))).join("\n"),
  fontClass: document.documentElement.className,
}));
const fonts = {};
for (const [, url] of css.matchAll(/url\((http[^)]+\.woff2)\)/g)) fonts[url] ??= Buffer.from(await (await fetch(url)).arrayBuffer()).toString("base64");
await browser.close();

const data = `const DEMO_IMAGES=${JSON.stringify(Object.fromEntries(Object.entries(images).map(([k, f]) => [k, `data:image/webp;base64,${b64(f)}`])))};`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `<!DOCTYPE html>
<html lang="pt-BR" class="${fontClass}">
<head>
<meta charset="utf-8">
<title>Renaissance Church</title>
<meta name="claude:search" content="Private website preview for a Brazilian church in Marlborough, MA: home page with an eclipse opening, first visit, messages, community and contact, in Portuguese with English and Spanish drafts.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0b0b0b">
<style>${css.replace(/url\((http[^)]+\.woff2)\)/g, (_, u) => `url(data:font/woff2;base64,${fonts[u]})`)}
.demo-switch{position:fixed;z-index:30;left:14px;bottom:calc(76px + env(safe-area-inset-bottom));min-height:44px;padding:0 18px;border:1px solid rgb(255 255 255/.35);border-radius:999px;background:#160d08;color:#fff6ea;font:600 14px/1 var(--font-archivo),Arial,sans-serif;cursor:pointer}
.demo-switch:focus-visible{outline:3px solid #ff9a45;outline-offset:3px}
@media(min-width:900px){.demo-switch{left:auto;right:24px;bottom:24px}}</style>
</head>
<body>
<script>try{if(!(navigator.connection&&navigator.connection.saveData)&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.motion=""}catch{}</script>
<div id="demo"></div>
<script>${data}</script>
<script>${output[0].code.replace(/<\/script/g, "<\\/script")}</script>
</body>
</html>
`);
console.log(out, `${Math.round(readFileSync(out).length / 1024)} KB`);
