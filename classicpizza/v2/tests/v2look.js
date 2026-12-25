// v2look.js w h touch lang name selector[:offset] ... : pictures of chosen parts
const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch", { recursive: true });
const { chromium } = require("playwright");
(async () => {
  const [, , w, h, m, l, n, ...S] = process.argv,
    b = await chromium.launch(),
    c = await b.newContext({
      viewport: { width: +w, height: +h },
      hasTouch: m == "1",
      isMobile: m == "1",
      deviceScaleFactor: m == "1" ? 2 : 1,
      locale: l,
    }),
    p = await c.newPage();
  p.on("pageerror", e => console.log("ERR", e.message));
  await p.goto("file://" + ROOT + "/v2/site/index.html");
  let i = 0;
  for (const s of S) {
    const [q, o] = s.split("@");
    await p.evaluate(
      ([q, o]) => {
        const e = document.querySelector(q);
        scrollTo({ top: e.getBoundingClientRect().top + scrollY - 80 + (+o || 0), behavior: "instant" });
      },
      [q, o],
    );
    await p.waitForTimeout(1700);
    await p.screenshot({ path: __dirname + `/bl/t/v/${n}${String(i++).padStart(2, "0")}.png` });
  }
  await b.close();
})();
