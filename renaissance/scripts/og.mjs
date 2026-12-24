// Renders public/og.png (the WhatsApp preview) from the site's own wall, letters and font.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const b64 = (f) => readFileSync(f).toString("base64");
const { h, letters } = JSON.parse(readFileSync("src/art/title.json", "utf8")).wide;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face{font-family:A;src:url(data:font/woff2;base64,${b64("src/fonts/archivo.woff2")});font-weight:400 800;font-stretch:75% 112%}
@font-face{font-family:I;src:url(data:font/woff2;base64,${b64("src/fonts/instrument-serif-latin-400-italic.woff2")});font-style:italic}
body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;color:#f4ede3;background:radial-gradient(circle,#0a081400 34%,#0a081480 76%) 0 0/5px 5px,url(data:image/webp;base64,${b64("public/telao-violeta.webp")}) center/cover}
div{position:absolute;left:52px;right:52px;top:128px;height:360px;display:flex}svg{flex:1 1 0;width:0;overflow:visible;fill:#f4ede3}
i{position:absolute;left:124px;top:30px;font:italic 150px/1 I;letter-spacing:-.03em;color:#ff4b58}
p{position:absolute;inset:auto 0 0;margin:0;padding:14px 52px 20px;font:600 28px/1.2 A;background:#0a0814}</style>
<div>${letters.map((l) => `<svg viewBox="0 0 ${l.w} ${h}" preserveAspectRatio="none" style="flex-grow:${l.w}"><path d="${l.d}"/></svg>`).join("")}</div><i>um lugar de</i><p>Renaissance Church. Marlborough, Massachusetts</p>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/og.png" });
await browser.close();
