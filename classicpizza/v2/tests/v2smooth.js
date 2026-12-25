// v2smooth.js url rate [css to switch things off]
const { chromium } = require("playwright");
(async () => {
  const [, , U, rate, css] = process.argv,
    b = await chromium.launch(),
    c = await b.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    }),
    p = await c.newPage();
  let n = 0;
  p.on("requestfinished", () => n++);
  await p.goto(U);
  if (css) await p.addStyleTag({ content: css });
  const run = () =>
    p.evaluate(async () => {
      const f = [],
        w = [];
      let on = 1,
        l = performance.now();
      const g = n => {
        f.push(n - l);
        w.push([Math.round(scrollY), Math.round(n - l)]);
        l = n;
        on && requestAnimationFrame(g);
      };
      requestAnimationFrame(g);
      const H = document.documentElement.scrollHeight - innerHeight,
        t0 = performance.now(),
        D = 8000;
      await new Promise(r => {
        const s = () => {
          const t = (performance.now() - t0) / D;
          scrollTo({ top: H * Math.min(1, t), behavior: "instant" });
          t < 1 ? requestAnimationFrame(s) : r();
        };
        s();
      });
      on = 0;
      const by = {};
      for (const [y, d] of w) {
        const e = [...document.querySelectorAll("section")].find(e => e.offsetTop + e.offsetHeight > y + 400);
        const k = e?.id || e?.className || "end";
        (by[k] ??= []).push(d);
      }
      f.sort((a, b) => a - b);
      return {
        frames: f.length,
        median: +f[f.length >> 1].toFixed(1),
        p95: +f[(f.length * 0.95) | 0].toFixed(1),
        worst: +f.at(-1).toFixed(0),
        by: Object.entries(by)
          .map(([k, v]) => k + ":" + Math.round(v.reduce((a, b) => a + b) / v.length))
          .join(" "),
      };
    });
  await run();
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await p.waitForTimeout(800);
  const s = await c.newCDPSession(p);
  await s.send("Emulation.setCPUThrottlingRate", { rate: +rate });
  await s.send("Performance.enable");
  const M = async () =>
    Object.fromEntries((await s.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value]));
  const a = await M(),
    r = await run(),
    z = await M();
  console.log(
    U.split("/").slice(-2).join("/"),
    "x" + rate,
    JSON.stringify(r),
    "script s",
    (z.ScriptDuration - a.ScriptDuration).toFixed(2),
    "layout s",
    (z.LayoutDuration - a.LayoutDuration).toFixed(2),
    "style s",
    (z.RecalcStyleDuration - a.RecalcStyleDuration).toFixed(2),
    "files",
    n,
  );
  await b.close();
})();
