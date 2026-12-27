const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch", { recursive: true });
const { chromium } = require("playwright"),
  { srv } = require("./ci_v2.js");
const V = process.argv[2]
  ? process.argv[2].split(",").map(q => q.split("x").map(Number))
  : [
      [320, 568],
      [360, 640],
      [375, 667],
      [390, 844],
      [430, 932],
      [600, 960],
      [768, 1024],
      [820, 1180],
      [844, 390],
      [1024, 768],
      [1180, 820],
      [1280, 720],
      [1440, 900],
      [1920, 1080],
      [2560, 1440],
      [3440, 1440],
    ];
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  let bad = 0;
  const one = async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.addInitScript(() => {
      window.R = [];
      const f = () => {
        const v = document.querySelector("#cpi video"),
          F = document.querySelector("#cpi .film");
        if (v && v.style.transform && window.cpHero) {
          const m = v.style.transform.match(/-?[\d.]+(e-?\d+)?/g).map(Number),
            g = cpHero.at(),
            r = document.getElementById("hero").getBoundingClientRect(),
            mask = F.style.maskImage || F.style.webkitMaskImage || "",
            q = mask.match(/(?:circle )?([\d.]+)px at (-?[\d.]+)px (-?[\d.]+)px/),
            veil = {};
          // the dark that covers whatever the picture leaves free: from which side, and how far in it is solid
          const dark = F.querySelector("i").style.background;
          for (const [, to, d] of dark.matchAll(/gradient\((?:to (\w+), ?)?rgb\(18, 10, 8\) ([\d.]+)px/g))
            veil[to || "bottom"] = +d;
          R.push({
            x: m[0],
            y: m[1],
            s: m[2],
            fw: v.width,
            fh: v.height,
            g: [r.left + g.cx, r.top + g.cy, g.R],
            q: q && q.slice(1).map(Number),
            veil,
            o: +F.style.opacity,
            t: v.currentTime,
          });
        }
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await p.goto(`http://localhost:${srv.address().port}/`);
    await p.waitForFunction(() => !document.getElementById("cpi"), null, { timeout: 25000 });
    const r = await p.evaluate(() => R),
      C = w >= h ? FILMS.wide : FILMS.tall,
      l = r.at(-1);
    let ex = 0;
    for (const a of r) {
      const e = [a.x, a.y, w - (a.x + a.fw * a.s), h - (a.y + a.fh * a.s)];
      const px = a.x + C.x * a.fw * a.s,
        py = a.y + C.y * a.fh * a.s,
        d = [px - a.x, py - a.y, a.x + a.fw * a.s - px, a.y + a.fh * a.s - py];
      e.forEach((v, i) => {
        if (v < 0.6 || a.o < 0.02 || (a.q && a.q[0] <= d[i] + 0.6)) return;
        if (C.same && a.veil[["right", "bottom", "left", "top"][i]] > v - 0.6) return;
        ex++;
      });
    }
    const X = l.x + C.x * l.fw * l.s,
      Y = l.y + C.y * l.fh * l.s,
      Z = C.r * l.fw * l.s,
      near = true,
      e = [X - l.g[0], Y - l.g[1], Z - l.g[2]].map(v => +v.toFixed(2)),
      ok = ex == 0 && (!near || e.every(v => Math.abs(v) < 0.5));
    if (!ok) bad++;
    console.log(
      ok ? "ok   " : "FAIL ",
      `${w}x${h}`.padEnd(10),
      w >= h ? "wide" : "tall",
      near ? "offset x,y,radius px " + e.join(", ") : "pizza is below the fold: plain dissolve",
      "frames with an edge showing",
      ex,
    );
    await p.close();
  };
  global.FILMS = JSON.parse(
    require("fs").readFileSync(ROOT + (/intro/.test(process.env.DIST || "") ? "/intro/films.json" : "/v2/films.json")),
  );
  for (let i = 0; i < V.length; i += 1) await Promise.all(V.slice(i, i + 1).map(one));
  console.log(bad ? "FAILED " + bad : "all sizes ok");
  await b.close();
  srv.close();
});
