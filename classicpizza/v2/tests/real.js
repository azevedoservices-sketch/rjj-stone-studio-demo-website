// real.js [dist folder]: does the film play in the situations a real phone meets?
const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch", { recursive: true });
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");
const D = path.resolve(process.argv[2]) + "/",
  only = process.argv[3] || "",
  IOS = process.argv[4] == "ios";
const T = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
const serve = ranges =>
  new Promise(k => {
    const s = http.createServer((q, r) => {
      const u = q.url.split(/[?#]/)[0],
        f = D + (u == "/" ? "index.html" : u.slice(1));
      if (!fs.existsSync(f)) {
        r.writeHead(404, { "content-type": "text/plain" });
        return r.end();
      }
      const b = fs.readFileSync(f),
        h = { "content-type": T[path.extname(f)] || "text/plain" },
        m = ranges && /bytes=(\d+)-(\d*)/.exec(q.headers.range || "");
      if (m) {
        const a = +m[1],
          z = m[2] ? +m[2] : b.length - 1;
        r.writeHead(206, {
          ...h,
          "accept-ranges": "bytes",
          "content-range": `bytes ${a}-${z}/${b.length}`,
          "content-length": z - a + 1,
        });
        r.end(b.subarray(a, z + 1));
      } else {
        r.writeHead(200, { ...h, "content-length": b.length });
        r.end(b);
      }
    });
    s.listen(0, () => k(s));
  });
(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }),
    s1 = await serve(true),
    s2 = await serve(false);
  const watch = () => {
    window.W = { max: 0, start: 0 };
    const f = () => {
      const v = document.getElementById("cpi") && window.cpiAt && cpiAt();
      if (v) {
        if (v.t > 0.05 && !W.start) {
          W.start = Math.round(performance.now());
          W.by = v.by;
        }
        W.max = Math.max(W.max, v.t);
      }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  };
  const go = async (name, { mbps, rtt = 60, ranges = true, ctx = {}, init, hash = "", twice, ms = 26000 } = {}) => {
    if (only && !name.includes(only)) return;
    const c = await b.newContext({
      viewport: { width: 390, height: 664 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      locale: "en-US",
      ...ctx,
    });
    await c.addInitScript(watch);
    if (IOS)
      await c.addInitScript(() => {
        HTMLVideoElement.prototype.webkitPresentationMode = "inline";
      });
    if (init) await c.addInitScript(init);
    const p = await c.newPage();
    if (mbps) {
      const s = await c.newCDPSession(p);
      await s.send("Network.enable");
      await s.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: rtt,
        downloadThroughput: mbps * 125000,
        uploadThroughput: mbps * 60000,
      });
    }
    const U = `http://localhost:${(ranges ? s1 : s2).address().port}/`;
    const t0 = Date.now();
    await p.goto(U + hash, { waitUntil: "commit", timeout: 60000 });
    const end = () =>
      p
        .waitForFunction(
          () => window.W && document.body && document.querySelector("header") && !document.getElementById("cpi"),
          null,
          { timeout: ms },
        )
        .catch(() => {});
    if (twice) {
      await end();
      if (twice == "link") {
        await p.evaluate(() => document.querySelector(".cta a.o, .cta a:nth-child(2)").click());
        await p.waitForTimeout(900);
      }
      await p.reload({ waitUntil: "commit" });
    }
    let seenTap = "";
    if (await p.evaluate(() => !!document.getElementById("cpiPlay"))) seenTap = "ASKED TO PLAY, ";
    await end();
    const w = await p.evaluate(() => window.W);
    console.log(
      (w.max > 6 ? "PLAYS  " : "MISSED ") + name.padEnd(46),
      seenTap +
        `film ran ${w.max.toFixed(1)} s, started at ${(w.start / 1000).toFixed(1)} s, shown by the ${w.by || "site"}`,
    );
    await c.close();
  };
  const J = [
    () => go("good wifi"),
    () => go("phone data 10 Mbps", { mbps: 10 }),
    () => go("phone data 5 Mbps", { mbps: 5 }),
    () => go("weak signal 3 Mbps", { mbps: 3, rtt: 120 }),
    () => go("very weak 1 Mbps (going to the site is right)", { mbps: 1, rtt: 200, ms: 40000 }),
    () => go("5 Mbps, server cannot send pieces", { mbps: 5, ranges: false }),
    () => go("page opened a second time in the same tab", { twice: 1 }),
    () => go("used the site, then refreshed", { twice: "link" }),
    () =>
      go("Low Power Mode (autoplay refused)", {
        init: () => {
          const P = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            return window.OKPLAY ? P.call(this) : Promise.reject(new DOMException("x", "NotAllowedError"));
          };
        },
      }),
    () => go("Reduce Motion is on", { ctx: { reducedMotion: "reduce" } }),
    () =>
      go("opened in the background, looked at 8 s later", {
        init: () => {
          let h = true;
          const P = HTMLMediaElement.prototype.play;
          Object.defineProperty(document, "hidden", { get: () => h });
          Object.defineProperty(document, "visibilityState", { get: () => (h ? "hidden" : "visible") });
          setTimeout(() => {
            h = false;
            document.dispatchEvent(new Event("visibilitychange"));
          }, 8000);
        },
      }),
  ];
  for (let i = 0; i < J.length; i += 3) await Promise.all(J.slice(i, i + 3).map(f => f()));
  await b.close();
  s1.close();
  s2.close();
})();
