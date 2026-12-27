// launch.js: serves v2/launch with its own _headers rules, like the real host, and checks it is ready for the public
const ROOT = require("path").resolve(__dirname, "../..");
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");
const D = ROOT + "/v2/launch/";
const TYPE = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".png": "image/png",
  ".txt": "text/plain",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
};
const rules = [];
let cur;
for (const l of fs.readFileSync(D + "_headers", "utf8").split("\n"))
  if (/^\S/.test(l))
    rules.push(
      (cur = [
        new RegExp(
          "^" +
            l
              .trim()
              .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
              .replace(/\*/g, ".*") +
            "$",
        ),
        {},
      ]),
    );
  else if (l.trim()) {
    const i = l.indexOf(":");
    cur[1][l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
const srv = http.createServer((q, r) => {
  const u = q.url.split(/[?#]/)[0],
    f = D + (u === "/" ? "index.html" : u.slice(1)),
    h = {};
  for (const [re, o] of rules) if (re.test(u)) Object.assign(h, o);
  const ok = fs.existsSync(f) && fs.statSync(f).isFile() && !u.startsWith("/_"),
    b = fs.readFileSync(ok ? f : D + "404.html");
  h["content-type"] = ok ? TYPE[path.extname(f)] || "text/plain" : "text/html";
  const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || "");
  if (ok && m) {
    const a = +m[1],
      z = m[2] ? +m[2] : b.length - 1;
    r.writeHead(206, {
      ...h,
      "accept-ranges": "bytes",
      "content-range": `bytes ${a}-${z}/${b.length}`,
      "content-length": z - a + 1,
    });
    return r.end(b.subarray(a, z + 1));
  }
  r.writeHead(ok ? 200 : 404, { ...h, "content-length": b.length });
  r.end(b);
});
let n = 0,
  bad = 0;
const T = (k, ok, x = "") => {
  n++;
  if (!ok) bad++;
  console.log((ok ? "ok    " : "WRONG ") + k + (ok || x === "" ? "" : "  " + x));
};
srv.listen(0, async () => {
  const U = `http://localhost:${srv.address().port}/`,
    b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  for (const ios of [false, true]) {
    const c = await b.newContext({
      viewport: { width: 390, height: 780 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      locale: ios ? "pt-BR" : "en-US",
    });
    if (ios)
      await c.addInitScript(() => {
        HTMLVideoElement.prototype.webkitPresentationMode = "inline";
      });
    const p = await c.newPage(),
      err = [],
      far = new Set();
    p.on("pageerror", e => err.push(e.message));
    p.on("console", m => m.type() === "error" && err.push(m.text()));
    p.on("request", q => {
      if (/^http/.test(q.url()) && !q.url().startsWith(U)) far.add(new URL(q.url()).host);
    });
    p.on("response", r => {
      if (r.status() >= 400) err.push(r.status() + " " + r.url());
    });
    await p.goto(U);
    const played = await p
      .waitForFunction(
        () => {
          const v = document.querySelector("#cpi video");
          return v && v.currentTime > 1;
        },
        null,
        { timeout: 9000 },
      )
      .then(
        () => true,
        () => false,
      );
    const who = ios ? "iPhone way: " : "";
    T(who + "the film plays with the security rules on", played);
    await p.evaluate(() => document.getElementById("cpiSkip")?.click());
    await p.waitForFunction(() => !document.getElementById("cpi"));
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 500) {
      await p.evaluate(y => scrollTo({ top: y, behavior: "instant" }), y);
      await p.waitForTimeout(90);
    }
    await p.waitForTimeout(700);
    T(
      who + "every picture arrives",
      await p.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth)),
    );
    T(who + "no errors and nothing blocked", !err.length, err.slice(0, 3).join(" | "));
    T(who + "nothing is loaded from other companies", !far.size, [...far].join());
    if (!ios) {
      const words = await p.evaluate(() => document.documentElement.innerHTML.replace(/data:[^"')]+/g, ""));
      T(
        "no demo or preview wording",
        !/\b(demo|concept|simulat\w*|noindex|artifact|claude|lorem)\b/i.test(words),
        (words.match(/.{40}\b(demo|concept|simulat\w*|noindex|artifact|claude|lorem)\b.{30}/i) || [""])[0],
      );
      T("footer is the live one", /^© 20\d\d Classic Pizza Restaurant/.test(await p.textContent("#foot")));
      const m = await p.evaluate(() => ({
        can: document.querySelector("link[rel=canonical]")?.href,
        img: document.querySelector('meta[property="og:image"]')?.content,
        ld: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),
      }));
      T(
        "search engines get both restaurants",
        m.ld["@graph"].length === 2 &&
          m.ld["@graph"].every(x => x.telephone && x.address.postalCode && x.openingHoursSpecification.length === 3),
      );
      T(
        "one official address",
        /^https:\/\/[^/]+\/$/.test(m.can) && m.img === m.can + "share.jpg",
        m.can + " " + m.img,
      );
      const L = await p.evaluate(() => {
        document.querySelector("#mouseAdd").click();
        return [...document.querySelectorAll("a[href]")].map(a => a.href);
      });
      T(
        "ordering goes to the restaurant’s own system",
        L.some(h => /order\.foodtecsolutions\.com\/ordering\/classicpizza1\/intro$/.test(h)),
      );
      T(
        "every link is secure or a phone number",
        L.every(h => /^(https:|tel:|http:\/\/localhost)/.test(h)),
        L.filter(h => !/^(https:|tel:|http:\/\/localhost)/.test(h)).join(),
      );
      const r = await p.request.get(U + "nothing-here");
      T("wrong addresses get a proper page", r.status() === 404 && /menu/.test(await r.text()));
      for (const f of ["robots.txt", "sitemap.xml", "share.jpg", "site.webmanifest", "icon-180.png"])
        T(f + " is served", (await p.request.get(U + f)).ok());
    }
    await c.close();
  }
  console.log(`${n - bad}/${n} passed`);
  await b.close();
  srv.closeAllConnections?.();
  srv.close();
});
