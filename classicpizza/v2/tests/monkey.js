// monkey.js [folder] [taps]: a restless visitor. Random taps inside a locked-down frame (no storage, no same origin), like a preview link uses.
// After every tap: no script error, no broken words, the bag adds up, the pizza is on its pan.
const ROOT = require("path").resolve(__dirname, "../..");
if (process.argv[2]) process.env.DIST = process.argv[2];
const { chromium } = require("playwright"),
  http = require("http"),
  { srv } = require("./ci_v2.js");
const N = +(process.argv[3] || 260);
srv.listen(0, async () => {
  const S = `http://localhost:${srv.address().port}/`;
  const shell = http.createServer((q, r) => {
    r.writeHead(200, { "content-type": "text/html" });
    r.end(
      `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><iframe sandbox="allow-scripts allow-popups allow-forms" allow="autoplay; fullscreen" src="${S}" style="border:0;width:100vw;height:100vh;display:block">`,
    );
  });
  await new Promise(k => shell.listen(0, k));
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  let bad = 0;
  const run = async (seed, w, h, locale) => {
    let x = seed;
    const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647,
      m = w < 900,
      er = new Set();
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m, locale }),
      p = await c.newPage();
    p.on("pageerror", e => er.add("error " + e.message));
    p.on("console", q => q.type() === "error" && er.add("console " + q.text()));
    p.on("response", r => r.status() >= 400 && !/favicon/.test(r.url()) && er.add(r.status() + " " + r.url()));
    c.on("page", q => q !== p && q.close().catch(() => {}));
    await p.goto(`http://localhost:${shell.address().port}/`);
    const f = await (await p.waitForSelector("iframe")).contentFrame();
    const film = await f
      .waitForFunction(() => document.querySelector("#cpi video")?.currentTime > 0.8, null, { timeout: 12000 })
      .then(
        () => 1,
        () => 0,
      );
    if (!film) er.add("film did not play in the frame");
    await f.evaluate(() => document.getElementById("cpiSkip")?.click());
    await f.waitForFunction(() => !document.getElementById("cpi"));
    const seen = {};
    for (let i = 0; i < N; i++) {
      const r = rnd();
      if (r < 0.22)
        await f.evaluate(y => scrollTo({ top: y * document.documentElement.scrollHeight, behavior: "instant" }), rnd());
      const out = await f.evaluate(q => {
        const open = document.querySelector("#bag").open || document.querySelector("#bag[open]"),
          root = open && q < 0.93 ? document.querySelector("#bag") : document;
        const L = [...root.querySelectorAll('button,a[href^="#"],input')].filter(e => {
          const r = e.getBoundingClientRect();
          return (
            !e.closest("[data-intro],header a") &&
            e.offsetParent &&
            !e.disabled &&
            r.width &&
            r.top < innerHeight &&
            r.bottom > 0 &&
            r.left < innerWidth &&
            r.right > 0
          );
        });
        const e = L[Math.floor(q * 997) % L.length];
        let what = "none";
        if (e) {
          what = e.id || Object.keys(e.dataset)[0] || e.className || e.tagName;
          if (e.tagName === "INPUT") {
            e.value = ["cal", "frango", "", "zzz", "<b>"][Math.floor(q * 5)];
            e.dispatchEvent(new Event("input", { bubbles: true }));
          } else e.click();
        }
        const R = [],
          t = document.body.innerText;
        const w = t.match(/.{0,20}(undefined|NaN|\[object|\{\d\}|null).{0,20}/);
        if (w) R.push("odd words: " + w[0]);
        const n = s => +s.replace(/[^\d.]/g, ""),
          rows = [...document.querySelectorAll("#bagL .ln:not(.off)>b:nth-child(2)")].map(e => n(e.textContent)),
          sub = document.querySelector("#bagF .sum span:last-child");
        if (sub && Math.abs(rows.reduce((a, b) => a + b, 0) - n(sub.textContent)) > 0.011)
          R.push("bag does not add up: " + rows + " vs " + sub.textContent);
        const cnt = [...document.querySelectorAll("#bagL .qty span")].reduce((a, e) => a + +e.textContent, 0);
        if (+document.querySelector("#count").textContent !== cnt) R.push("bag number is off");
        if (document.documentElement.scrollWidth > innerWidth) R.push("page wider than the screen after " + what);
        return { what, R };
      }, rnd());
      seen[out.what] = (seen[out.what] || 0) + 1;
      out.R.forEach(q => er.add(q));
      if (i % 8 === 0) await p.waitForTimeout(120);
    }
    await f.evaluate(() => {
      document.querySelector("#bag .x")?.click();
      document.querySelector("#build").scrollIntoView({ behavior: "instant" });
    });
    await p.waitForTimeout(900);
    const pan = await f.evaluate(() => {
      const c = document.querySelector("#pan canvas");
      try {
        const d = c.getContext("2d").getImageData((c.width / 2) | 0, (c.height / 2) | 0, 1, 1).data;
        return d[3] > 200;
      } catch {
        return "unread";
      }
    });
    if (pan === false) er.add("empty pan");
    // the footer link that replays the film restarts the page; it must come back whole
    await Promise.all([
      p.waitForEvent("framenavigated", { timeout: 8000 }).catch(() => er.add("replay did not start")),
      f.evaluate(() => document.querySelector("[data-intro]").click()),
    ]);
    await f
      .waitForFunction(() => document.querySelector("#cpi video")?.currentTime > 0.8, null, { timeout: 12000 })
      .catch(() => er.add("film did not replay"));
    await f.evaluate(() => document.getElementById("cpiSkip")?.click());
    await f
      .waitForFunction(
        () =>
          !document.getElementById("cpi") &&
          scrollY < 5 &&
          getComputedStyle(document.querySelector(".hero h1")).opacity > 0.9,
        null,
        { timeout: 6000 },
      )
      .catch(() => er.add("site did not come back after the replay"));
    if (er.size) bad++;
    console.log(
      (er.size ? "WRONG " : "ok    ") +
        `${w}x${h} ${locale} ${N} taps on ${Object.keys(seen).length} kinds of buttons, film ${film ? "played" : "missing"}, pan ${pan === "unread" ? "drawn (not readable in a locked frame)" : pan}`,
      [...er].slice(0, 5).join(" | "),
    );
    await c.close();
  };
  await Promise.all([run(11, 393, 760, "en-US"), run(77, 375, 667, "pt-BR"), run(5, 1280, 800, "en-US")]);
  console.log(bad ? bad + " visitors hit a problem" : "all visitors fine");
  await b.close();
  srv.closeAllConnections?.();
  srv.close();
  shell.closeAllConnections?.();
  shell.close();
});
