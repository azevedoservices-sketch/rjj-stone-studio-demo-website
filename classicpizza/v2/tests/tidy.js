// tidy.js [folder]: scrolls the finished page on 8 screens in both languages and looks for things a careful eye would catch:
// falling toppings touching words or cut by an edge, words cut off, words over words, things off the side, anything still see-through at rest
const ROOT = require("path").resolve(__dirname, "../..");
const { chromium } = require("playwright"),
  path = require("path");
const U = "file://" + path.resolve(process.argv[2] || ROOT + "/v2/site") + "/index.html";
(async () => {
  const b = await chromium.launch();
  let bad = 0,
    n = 0;
  const look = async (w, h, locale) => {
    const m = w < 900,
      c = await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m, locale }),
      p = await c.newPage(),
      er = [];
    p.on("pageerror", e => er.push(e.message));
    await p.goto(U);
    await p.waitForTimeout(300);
    await p.evaluate(() => {
      document.getElementById("cpiSkip")?.click();
    });
    const H = await p.evaluate(() => document.documentElement.scrollHeight),
      out = new Set();
    for (let y = 0; y < H - h; y += Math.round(h * 0.45)) {
      await p.evaluate(y => scrollTo({ top: y, behavior: "instant" }), y);
      await p.waitForTimeout(750);
      // on a busy machine a fade takes longer: up to 3 seconds for it to finish
      await p
        .waitForFunction(() => !document.getAnimations().some(a => a.effect.target.classList.contains("rise")), null, {
          timeout: 3000,
        })
        .catch(() => {});
      for (const x of await p.evaluate(() => {
        const R = [],
          V = r => r.width > 1 && r.bottom > 72 && r.top < innerHeight,
          hit = (a, b, g = 0) =>
            a.left < b.right - g && a.right > b.left + g && a.top < b.bottom - g && a.bottom > b.top + g;
        const lines = [...document.querySelectorAll("main h2,main h3,main p,main li b,main .btn,main legend")]
          .filter(e => e.offsetParent && !e.closest("[hidden]"))
          .flatMap(e => {
            const r = document.createRange();
            r.selectNodeContents(e);
            return [...r.getClientRects()].filter(V).map(q => ({ q, e, t: e.textContent.trim().slice(0, 24) }));
          });
        const sec = document.querySelector("#build").getBoundingClientRect(),
          pan = document.querySelector(".pan").getBoundingClientRect();
        for (const f of document.querySelectorAll(".fallers .ic")) {
          const o = +getComputedStyle(f).opacity,
            r = f.getBoundingClientRect(),
            z = f.offsetWidth,
            cx = (r.left + r.right) / 2,
            cy = (r.top + r.bottom) / 2,
            k = { left: cx - z * 0.42, right: cx + z * 0.42, top: cy - z * 0.42, bottom: cy + z * 0.42 };
          if (o < 0.05 || !V(r)) continue;
          for (const l of lines)
            if (l.e.closest("#build") && !l.e.closest(".sheet") && hit(k, l.q, 1))
              R.push('topping touches "' + l.t + '"');
          if (k.top < sec.top - 1) R.push("topping cut by the section edge");
          if (innerWidth < 861 && pan.top > 76 && hit(k, pan, 1)) R.push("topping cut by the pan");
        }
        for (const e of document.querySelectorAll(
          "main h2,main h3,main p,main .btn,main .opt,.fav li,.story figure,.slip,.place,.board",
        )) {
          if (!e.offsetParent) continue;
          const r = e.getBoundingClientRect();
          if (r.bottom < 120 || r.top > innerHeight * 0.8 || r.left > innerWidth) continue;
          let o = 1;
          for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity;
          if (o < 0.97)
            R.push(
              "see-through " +
                (e.className || e.tagName) +
                " " +
                e.textContent.trim().slice(0, 18) +
                " " +
                o.toFixed(2),
            );
          const s = getComputedStyle(e);
          if (e.scrollWidth > e.clientWidth + 2 && s.overflowX === "hidden")
            R.push("words cut in " + e.textContent.trim().slice(0, 24));
          if (/^(H2|H3|P)$/.test(e.tagName) && !e.closest(".fav,.story,.quotes,.row")) {
            const q = document.createRange();
            q.selectNodeContents(e);
            for (const l of q.getClientRects())
              if (l.right > innerWidth + 1 || l.left < -1) R.push("off the side: " + e.textContent.trim().slice(0, 24));
          }
        }
        if (document.documentElement.scrollWidth > innerWidth) R.push("page wider than the screen");
        return R;
      }))
        out.add(x);
    }
    er.forEach(e => out.add("error " + e));
    n++;
    if (out.size) bad++;
    console.log((out.size ? "LOOK  " : "ok    ") + `${w}x${h} ${locale}`, [...out].slice(0, 5).join(" | "));
    await c.close();
  };
  const J = [];
  for (const [w, h] of [
    [320, 568],
    [360, 740],
    [375, 667],
    [393, 760],
    [430, 860],
    [820, 1100],
    [1280, 720],
    [1440, 900],
  ])
    for (const l of ["en-US", "pt-BR"])
      if (!process.argv[3] || (w + "x" + h).match(process.argv[3])) J.push(() => look(w, h, l));
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (J.length) await J.shift()();
    }),
  );
  console.log(bad ? bad + " screens need a look" : n + "/" + n + " tidy");
  await b.close();
})();
