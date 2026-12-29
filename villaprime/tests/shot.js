// Takes a picture of the page for a quick look: node tests/shot.js <name> [width height] [scrollY|#id] [lang]
const { chromium } = require("playwright");
(async () => {
const [name = "home", w = "1440", h = "900", where = "0", lang = "pt", wait = "3600"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push("PAGE " + e.message));
page.on("requestfailed", (r) => errors.push("REQ " + r.url()));
await page.goto(`http://localhost:8765/index.html?lang=${lang}`);
await page.waitForTimeout(+wait);
if (where.startsWith("#")) await page.evaluate((id) => document.querySelector(id).scrollIntoView({ behavior: "instant", block: "center" }), where);
else if (+where) await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), +where);
await page.waitForTimeout(where === "0" ? 100 : 1600);
await page.screenshot({ path: `${process.env.SHOTS || "/tmp"}/${name}.png` });
console.log(JSON.stringify({ errors, live: await page.evaluate(() => document.getElementById("live").className) }));
await browser.close();
})();
