// v2shot.js w h touch name [lang] : walks the page like a visitor and saves each screen
const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch", { recursive: true });
const { chromium } = require("playwright");
const [, , w, h, touch, name, lang] = process.argv;
(async () => {
  const b = await chromium.launch(),
    c = await b.newContext({
      viewport: { width: +w, height: +h },
      hasTouch: touch == "1",
      isMobile: touch == "1",
      deviceScaleFactor: 1,
      locale: lang || "en-US",
    }),
    p = await c.newPage();
  const er = [];
  p.on("pageerror", e => er.push(e.message));
  p.on("requestfailed", r => er.push("missing " + r.url().split("/").pop()));
  await p.goto("file://" + ROOT + "/v2/site/index.html");
  await p.waitForTimeout(700);
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  const secs = await p.evaluate(() =>
    [...document.querySelectorAll("header,.hero,.check,.where,.sec,footer")].map(
      e => (e.id || e.className || e.tagName) + ":" + Math.round(e.getBoundingClientRect().height),
    ),
  );
  console.log("height", H, "=", (H / h).toFixed(1), "screens", secs.join(" "));
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  if (sw > +w) console.log("SIDEWAYS", sw);
  let n = 0;
  for (let y = 0; y < H; y += h - 72) {
    for (let k = 6; k--;) {
      await p.evaluate(v => scrollTo({ top: v, behavior: "instant" }), y - k * 30);
      await p.waitForTimeout(40);
    }
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${ROOT}/scratch/v/${name}${n++}.png` });
  }
  console.log(n, "shots", [...new Set(er)].join(" | ") || "no errors");
  await b.close();
})();
