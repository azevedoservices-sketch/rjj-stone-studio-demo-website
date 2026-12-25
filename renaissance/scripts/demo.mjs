// node scripts/demo.mjs OUT.html [BASE_URL]
// Packs the real pages into one file that opens anywhere, for showing in person.
// COM_POSTS=1 also packs the posts in private/fotos, for a file only the owner sees.
// Needs a running production server, only to read the finished CSS.
import { chromium } from "@playwright/test";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { rolldown } from "rolldown";

const out = process.argv[2] ?? "demo/index.html";
const base = process.argv[3] ?? "http://localhost:3000";
const b64 = (f) => readFileSync(f).toString("base64");
const images = { "/logo.webp": "public/logo.webp" };
const posts = Boolean(process.env.COM_POSTS);
for (const f of readdirSync("public/fotos")) images[`/fotos/${f}`] = `public/fotos/${f}`;
for (const f of readdirSync("public/capas")) images[`/capas/${f}`] = `public/capas/${f}`;
for (const f of readdirSync("public/letras")) images[`/letras/${f}`] = `public/letras/${f}`;
if (posts) for (const f of readdirSync("private/fotos").filter((f) => f.startsWith("post-"))) images[`/reservado/${f}`] = `private/fotos/${f}`;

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

const data = `const DEMO_POSTS=${posts},DEMO_IMAGES=${JSON.stringify(Object.fromEntries(Object.entries(images).map(([k, f]) => [k, `data:image/${f.endsWith("svg") ? "svg+xml" : "webp"};base64,${b64(f)}`])))};`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `<!DOCTYPE html>
<html lang="pt-BR" class="${fontClass}">
<head>
<meta charset="utf-8">
<title>Renaissance Church</title>
<meta name="claude:search" content="Private website preview for a Brazilian church in Marlborough, MA: home page, first visit, messages, giving with receipts, community and contact, in Portuguese with English and Spanish drafts.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0b0a09">
<style>${css.replace(/url\((http[^)]+\.woff2)\)/g, (_, u) => `url(data:font/woff2;base64,${fonts[u]})`)}
.demo-switch{display:block;width:100%;min-height:64px;padding:0 20px;border:0;background:#1b1916;color:#f3eee4;font:600 1rem/1.3 var(--font-archivo),Arial,sans-serif;text-decoration:underline;text-underline-offset:.3em;cursor:pointer}
.demo-switch:focus-visible{outline:3px solid #e0a93f;outline-offset:-6px}
@media(max-width:899px){.footer{padding-bottom:24px}.demo-switch{margin-bottom:calc(var(--bar) + env(safe-area-inset-bottom))}}</style>
</head>
<body>
<div id="demo"></div>
<script>${data}</script>
<script>${output[0].code.replace(/<\/script/g, "<\\/script")}</script>
</body>
</html>
`);
console.log(out, `${Math.round(readFileSync(out).length / 1024)} KB`);
