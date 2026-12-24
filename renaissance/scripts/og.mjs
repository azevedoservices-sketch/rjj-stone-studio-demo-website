// Renders public/og.png (the WhatsApp preview) from the site's own font and light.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const font = readFileSync("src/fonts/archivo.woff2").toString("base64");
const logo = readFileSync("public/logo.webp").toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face{font-family:A;src:url(data:font/woff2;base64,${font});font-weight:400 700;font-stretch:100% 115%}
body{margin:0;width:1200px;height:630px;background:#0b0b0b;color:#f7f5f0;font-family:A;position:relative;overflow:hidden}
i{position:absolute;border-radius:50%;width:440px;height:440px;right:48px;top:60px}
.l{background:#f7f5f0;box-shadow:6px 8px 70px 2px rgb(255 226 186/.4),2px 3px 14px rgb(255 226 186/.5)}
.d{background:url(data:image/webp;base64,${logo}) center/cover;transform:translate(-4px,-4px) scale(.98)}
h1{position:absolute;left:64px;bottom:128px;margin:0;font:600 102px/.98 A;font-stretch:108%;letter-spacing:-.035em}
p{position:absolute;left:68px;bottom:60px;margin:0;font-size:32px}</style>
<i class=l></i><i class=d></i><h1>Um Lugar de<br>Recomeços</h1><p>Renaissance Church. Marlborough, MA</p>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/og.png" });
await browser.close();
