// Renders public/og.png (the WhatsApp preview) from the site's own font, light and photo.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const b64 = (f) => readFileSync(f).toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face{font-family:A;src:url(data:font/woff2;base64,${b64("src/fonts/archivo.woff2")});font-weight:400 800;font-stretch:75% 112%}
body{margin:0;width:1200px;height:630px;background:radial-gradient(circle at 50% 42%,#3a1603 0,#120803 45%,#070605 70%);color:#fff6ea;font-family:A;position:relative;overflow:hidden}
i{position:absolute;left:50%;top:36px;width:520px;height:520px;margin-left:-260px;border-radius:50%;background:#070605;box-shadow:0 0 0 3px #ffb163,0 0 70px 14px rgb(255 140 50/.55),0 0 180px 40px rgb(255 110 30/.35)}
img{position:absolute;left:50%;top:74px;width:960px;margin-left:-480px;-webkit-mask:linear-gradient(#000 60%,transparent 96%)}
b{position:absolute;inset:auto 0 0;height:330px;background:linear-gradient(transparent,#070605 62%)}
h1{position:absolute;left:0;right:0;text-align:center;bottom:86px;margin:0;font:800 93px/1 A;letter-spacing:-.05em;word-spacing:.08em}
p{position:absolute;left:0;right:0;text-align:center;bottom:38px;margin:0;font-size:29px}</style>
<i></i><img src="data:image/webp;base64,${b64("public/pastor-1575.webp")}"><b></b><h1>Um Lugar de Recomeços</h1><p>Renaissance Church. Marlborough, Massachusetts</p>`);
await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
await page.screenshot({ path: "public/og.png" });
await browser.close();
