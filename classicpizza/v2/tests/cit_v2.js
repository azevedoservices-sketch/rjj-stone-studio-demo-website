// behaviour tests for the opening film. node cit.js [group]
const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch", { recursive: true });
const { chromium } = require("playwright"),
  { srv } = require("./ci_v2.js"),
  fs = require("fs"),
  crypto = require("crypto");
const AX = require.resolve("axe-core/axe.min.js");
let U,
  b,
  n = 0,
  bad = 0;
const T = (k, ok, x = "") => {
  n++;
  if (!ok) bad++;
  console.log((ok ? "ok   " : "FAIL ") + k + (x !== "" ? "  " + x : ""));
};
const pg = async (o = {}, init) => {
  const c = await b.newContext({
    viewport: { width: 390, height: 844 },
    locale: "en-US",
    hasTouch: true,
    isMobile: true,
    ...o,
  });
  if (init) await c.addInitScript(init);
  const p = await c.newPage();
  p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  return p;
};
const on = p =>
    p.evaluate(() => document.documentElement.classList.contains("cpi") && !!document.getElementById("cpi")),
  gone = (p, t = 12000) =>
    p
      .waitForFunction(
        () => !document.documentElement.classList.contains("cpi") && !document.getElementById("cpi"),
        null,
        { timeout: t },
      )
      .then(
        () => 1,
        () => 0,
      ),
  playing = p =>
    p
      .waitForFunction(() => document.querySelector("#cpi video")?.currentTime > 0.1, null, { timeout: 12000 })
      .then(
        () => 1,
        () => 0,
      );
const usable = p =>
  p.evaluate(() => {
    const e = [...document.body.children].filter(x => x.inert).length,
      s = getComputedStyle(document.querySelector("header")).opacity,
      h = getComputedStyle(document.querySelector(".hero h1")).opacity;
    return e == 0 && s == "1" && h == "1";
  });
const G = {
  async skip() {
    for (const [k, f] of [
      ["skip button", p => p.click("#cpiSkip")],
      ["Escape key", p => p.keyboard.press("Escape")],
      ["scroll", p => p.mouse.wheel(0, 200)],
    ]) {
      const p = await pg(
        k == "scroll" ? { hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } } : {},
      );
      await p.goto(U);
      const pl = await playing(p),
        t = Date.now();
      await f(p);
      const g = await gone(p, 3000);
      await p.waitForTimeout(1200);
      T(k + " leaves the film", pl && g && (await usable(p)), Date.now() - t - 1200 + " ms");
      T(k + " no script errors", !p.errs.length, p.errs.join());
      if (k == "skip button") {
        await p.click(".cta a.w");
        await p.waitForTimeout(900);
        T("ordering reachable after skip", await p.evaluate(() => scrollY > 300));
        const V2 = await p.evaluate(() => !!document.querySelector("[data-intro]"));
        if (V2) T("section links leave the address clean", await p.evaluate(() => location.hash == ""));
        await p.reload();
        T("refreshing plays it again", await playing(p));
        await p.click("#cpiSkip");
        await gone(p);
        await p.waitForTimeout(1300);
        if (V2) {
          await p.evaluate(() => document.querySelector("[data-intro]").scrollIntoView({ behavior: "instant" }));
          await p.waitForTimeout(300);
          const nv = p.waitForEvent("load");
          await p.click("[data-intro]");
          await nv;
          T(
            "Watch the intro link at the bottom replays it",
            (await playing(p)) && (await p.evaluate(() => scrollY == 0)),
          );
          await p.click("#cpiSkip");
          await gone(p);
          await p.waitForTimeout(1300);
        }
        await p.evaluate(() => scrollTo(0, 0));
        await p.waitForTimeout(700);
        const nav = p.waitForEvent("load");
        for (let i = 0; i < 3; i++) await p.click('header a[href="#top"]', { force: true });
        await nav;
        T("three quick taps on the logo replay it", await playing(p));
      }
      await p.context().close();
    }
  },
  async gates() {
    let p = await pg({ reducedMotion: "reduce" });
    await p.goto(U);
    T(
      "reduced motion: the calm cut plays by itself",
      (await playing(p)) && /-calm/.test(await p.evaluate(() => cpiAt().film)),
    );
    T(
      "and nothing asks to be tapped first",
      (await p.evaluate(() => [...document.querySelectorAll("#cpi button:not([hidden])")].map(b => b.id).join())) ==
        "cpiSound,cpiSkip",
    );
    await p.click("#cpiSkip");
    await gone(p);
    await p.waitForTimeout(600);
    T("reduced motion: skip leads to the site", await usable(p));
    await p.context().close();
    p = await pg({}, () => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
    await p.goto(U);
    T("data saver: no film", !(await on(p)));
    await p.context().close();
    p = await pg({}, () => Object.defineProperty(navigator, "connection", { value: { effectiveType: "2g" } }));
    await p.goto(U);
    T("slow connection: no film", !(await on(p)));
    await p.context().close();
    p = await pg();
    await p.goto(U + "#menu");
    T("link straight to the menu: no film", !(await on(p)));
    await p.context().close();
    p = await pg({ javaScriptEnabled: false });
    await p.goto(U);
    T("scripts off: film stays hidden", !(await p.locator("#cpi").isVisible()));
    await p.context().close();
    p = await pg({}, () =>
      Object.defineProperty(window, "sessionStorage", {
        get() {
          throw new Error("blocked");
        },
      }),
    );
    await p.goto(U);
    T("storage blocked: still plays, no errors", (await playing(p)) && !p.errs.length, p.errs.join());
    await p.context().close();
  },
  async fail() {
    let p = await pg();
    await p.route(/\.(mp4|webm)$/, r => r.abort());
    let t = Date.now();
    await p.goto(U);
    let g = await gone(p, 6000);
    T("film fails to load: homepage within 2.5 s", g && Date.now() - t < 2500, Date.now() - t + " ms");
    await p.waitForTimeout(1300);
    T("homepage usable after failure", (await usable(p)) && !p.errs.length, p.errs.join());
    await p.context().close();
    p = await pg();
    await p.route(/\.(mp4|webm)$/, () => {});
    t = Date.now();
    await p.goto(U, { waitUntil: "commit" });
    g = await gone(p, 12000);
    const d = Date.now() - t;
    T("film never arrives: homepage within 8 s", g && d < 8000, d + " ms");
    await p.context().close();
    p = await pg({}, () => {
      window.VideoDecoder = undefined;
      HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("x", "NotAllowedError"));
    });
    t = Date.now();
    await p.goto(U);
    g = await gone(p, 9000);
    T(
      "no video allowed and no way to draw it: the homepage at once, without a question",
      g && Date.now() - t < 2500,
      Date.now() - t + " ms",
    );
    await p.waitForTimeout(1300);
    T("homepage usable after that", (await usable(p)) && !p.errs.length, p.errs.join());
    await p.context().close();
  },
  async a11y() {
    const p = await pg({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
    await p.goto(U);
    await playing(p);
    // the film stands still during the scan
    await p.evaluate(() => {
      const next = requestAnimationFrame,
        held = [];
      window.requestAnimationFrame = f => held.push(f);
      document.querySelector("#cpi video").pause();
      window.goOn = () => {
        window.requestAnimationFrame = next;
        held.forEach(f => next(f));
      };
    });
    const seq = [];
    for (let i = 0; i < 5; i++) {
      await p.keyboard.press("Tab");
      seq.push(await p.evaluate(() => document.activeElement.id || document.activeElement.tagName));
    }
    T(
      "keyboard reaches only Sound and Skip during the film",
      seq.every(x => ["cpiSound", "cpiSkip", "BODY", "HTML"].includes(x)) &&
        seq.includes("cpiSkip") &&
        seq.includes("cpiSound"),
      seq.join(" "),
    );
    await p.addScriptTag({ path: AX });
    let r = await p.evaluate(() => axe.run("#cpi", { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] }));
    T("accessibility scan of the film controls", !r.violations.length, r.violations.map(v => v.id).join());
    const z = await p.evaluate(() =>
      [...document.querySelectorAll("#cpi button:not([hidden])")].map(b => {
        const q = b.getBoundingClientRect();
        return [Math.round(q.width), Math.round(q.height)];
      }),
    );
    T(
      "control size at least 44 px",
      z.every(q => q[0] >= 44 && q[1] >= 44),
      JSON.stringify(z),
    );
    await p.click("#cpiSound");
    T(
      "sound button turns sound on",
      await p.evaluate(
        () =>
          !document.querySelector("#cpi video").muted &&
          document.getElementById("cpiSound").getAttribute("aria-pressed") == "true",
      ),
      await p.getAttribute("#cpiSound", "aria-label"),
    );
    await p.click("#cpiSound");
    T("and off again", await p.evaluate(() => document.querySelector("#cpi video").muted));
    await p.evaluate(() => goOn());
    await p.focus("#cpiSkip");
    await p.keyboard.press("Enter");
    await gone(p);
    await p.waitForTimeout(1300);
    T(
      "focus moves to the site after skipping",
      await p.evaluate(() => document.activeElement.closest("header") != null),
    );
    await p.addScriptTag({ path: AX });
    r = await p.evaluate(() => axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] }));
    T("accessibility scan of the site afterwards", !r.violations.length, r.violations.map(v => v.id).join());
    await p.context().close();
    const q = await pg({ locale: "pt-BR" });
    await q.goto(U);
    await playing(q);
    T("Portuguese controls", (await q.textContent("#cpiSkip")) == "Pular abertura");
    await q.context().close();
  },
  async same() {
    const D = ROOT + "/",
      h = fs.readFileSync(D + "intro/dist/index.html", "utf8");
    let s = h
      .replace(/<\/title><script>\/\* Runs first[\s\S]*?<\/script>/, "</title>")
      .replace(
        /\n<style>\/\* opening film[\s\S]*?<\/style><\/head><body><div id="cpi"[\s\S]*?<\/div><\/div><script>[\s\S]*?<\/script>/,
        "</head><body>",
      )
      .replace("window.cpHero={at:()=>({cx,cy,R}),go(){last=performance.now();kick()}};", "")
      .replace("if(window.cpi)return;", "")
      .replace(", opening with a short film. Drag", ". Drag");
    const H = x => crypto.createHash("sha256").update(x).digest("hex");
    T(
      "page minus the intro is byte-identical to the approved site",
      H(s) == H(fs.readFileSync(D + "classic-pizza-demo.html")),
      H(s).slice(0, 12),
    );
  },
  async shift() {
    for (const [w, h] of [
      [1440, 900],
      [390, 844],
    ]) {
      const p = await pg({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 }, () => {
        window.__cls = 0;
        new PerformanceObserver(l => {
          for (const e of l.getEntries()) if (!e.hadRecentInput) __cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await p.goto(U);
      await playing(p);
      const q = () =>
        p.evaluate(() => {
          const r = document.getElementById("hero").getBoundingClientRect(),
            m = document.getElementById("menu").getBoundingClientRect();
          return [r.left, r.top, r.width, r.height, m.top].map(v => v.toFixed(2)).join();
        });
      await p.evaluate(() => document.fonts.ready);
      const a = await q();
      const g = await gone(p);
      await p.waitForTimeout(1500);
      const c = await q();
      T(
        `${w}: film ends by itself, layout never moves`,
        g && a == c,
        "CLS " + (await p.evaluate(() => __cls)).toFixed(4),
      );
      T(`${w}: usable and slice pulled`, (await usable(p)) && !p.errs.length);
      await p.context().close();
    }
  },
};
srv.listen(0, async () => {
  U = `http://localhost:${srv.address().port}/`;
  b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const g = process.argv[2] ? process.argv[2].split(",") : Object.keys(G);
  for (const k of g)
    try {
      await G[k]();
    } catch (e) {
      T(k, 0, e.message.split("\n")[0]);
    }
  console.log(`${n - bad}/${n} passed`);
  await b.close();
  srv.close();
});
