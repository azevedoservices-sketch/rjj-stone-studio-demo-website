// pull.js [name filter]: the cheese pull on the homepage. Drag, snap, push back, keyboard, Reduce Motion, and pictures that do not arrive.
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");
const D = path.join(__dirname, "../dist/"),
  only = process.argv[2] || "",
  TYPES = { ".html": "text/html", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png" };
// each case has its own address (/case/...), so all of them can run at the same time
const broken = {},
  srv = http.createServer((q, r) => {
    const [, name, ...rest] = q.url.split(/[?#]/)[0].split("/"),
      file = D + (rest.join("/") || "index.html"),
      wrong = broken[name] && broken[name](rest.join("/"));
    if (wrong == "hang") return;
    if (wrong || !fs.existsSync(file)) {
      r.writeHead(wrong ? 503 : 404);
      return r.end();
    }
    r.writeHead(200, { "content-type": TYPES[path.extname(file)] || "text/plain", "cache-control": "no-store" });
    r.end(fs.readFileSync(file));
  });
// how far the slice is out, and how much of the gap beside it is bright (cheese) near both cuts and halfway
const look = () => {
  const cv = document.getElementById("cv"),
    k = cv.getContext("2d"),
    { cx, cy, R } = cpHero.at(),
    g = document.getElementById("grab"),
    b = g.getBoundingClientRect(),
    h = document.getElementById("hero").getBoundingClientRect(),
    ux = Math.cos(2.62),
    uy = Math.sin(2.62),
    out = ((b.left + b.width / 2 - h.left - cx) * ux + (b.top + b.height / 2 - h.top - cy) * uy) / R - 0.62,
    s = cv.width / cv.clientWidth,
    cheese = [0, 0, 0],
    seen = [0, 0, 0];
  for (const side of [-1, 1])
    for (let v = 0.08; v < 0.34; v += 0.01)
      for (let i = 0; i < 24; i++) {
        const t = (i + 0.5) / 24,
          u = v / Math.tan(0.4) + 0.03 + t * (out - 0.06),
          p = k.getImageData(
            (cx + (u * ux - side * v * uy) * R) * s,
            (cy + (u * uy + side * v * ux) * R) * s,
            1,
            1,
          ).data,
          z = t < 0.25 ? 0 : t > 0.75 ? 2 : 1;
        seen[z]++;
        if (Math.max(p[0], p[1], p[2]) > 120 && p[3] > 200) cheese[z]++;
      }
  const hint = document.getElementById("hint");
  return {
    out: +out.toFixed(2),
    cheese: cheese.map((n, i) => Math.round((100 * n) / seen[i])),
    hint: getComputedStyle(hint).visibility == "visible" ? hint.dataset.t || "drag" : "none",
    can: getComputedStyle(g).visibility == "visible",
    edge: Math.round(hint.getBoundingClientRect().left),
  };
};
const near = (a, b, e = 0.06) => Math.abs(a - b) <= e,
  attached = q => q.cheese.every(n => n > 12 && n < 97),
  wait = (p, ms) => p.waitForTimeout(ms);
async function drag(p, to, ms = 900) {
  const q = await p.evaluate(() => {
    const b = document.getElementById("grab").getBoundingClientRect(),
      h = document.getElementById("hero").getBoundingClientRect(),
      a = cpHero.at();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, cx: h.left + a.cx, cy: h.top + a.cy, R: a.R };
  });
  const ux = Math.cos(2.62),
    uy = Math.sin(2.62),
    now = ((q.x - q.cx) * ux + (q.y - q.cy) * uy) / q.R - 0.62;
  await p.mouse.move(q.x, q.y);
  await p.mouse.down();
  await p.mouse.move(q.x + (to - now) * q.R * ux, q.y + (to - now) * q.R * uy, { steps: 8 });
  await wait(p, ms);
  const r = await p.evaluate(look);
  await p.mouse.up();
  return r;
}
// The slice only moves while it can be seen. The page glides to the menu first (#menu), and on the smallest phones the slice is below the first screen.
const inView = p =>
  p.evaluate(() => {
    const h = document.getElementById("hero").getBoundingClientRect();
    scrollTo({ top: Math.max(0, scrollY + h.bottom - innerHeight), behavior: "instant" });
  });
// on a busy machine the slice comes out later: up to 15 seconds for it
const rested = async p => {
  let q;
  for (let i = 0; i < 30; i++) {
    await inView(p);
    q = await p.evaluate(look);
    if (q.can && near(q.out, 0.56)) break;
    await wait(p, 500);
  }
  return q;
};
const pulled = async (p, ok, far) => {
  let q = await rested(p);
  ok("rests half pulled, cheese attached", near(q.out, 0.56) && attached(q), q);
  q = await drag(p, 0.28);
  ok("pushed in: still attached", near(q.out, 0.28) && attached(q), q);
  q = await drag(p, far * 0.82);
  ok("pulled far: still attached", near(q.out, far * 0.82) && q.cheese.every(n => n > 5), q);
  q = await drag(p, far + 0.5, 1300);
  ok("pulled out: it snaps and says so", near(q.out, far) && q.cheese[1] < 4 && q.hint == "won", q);
  ok("the label stays on the screen", q.edge >= 4, q);
  ok("torn ends are left on both sides", q.cheese[0] > 4 && q.cheese[2] > 4, q);
  await wait(p, 1500);
  q = await p.evaluate(look);
  ok("let go: back to half way, still torn", near(q.out, 0.56) && q.cheese[1] < 25, q);
  await drag(p, -0.2);
  await wait(p, 900);
  q = await p.evaluate(look);
  ok("pushed home: the pizza is whole", near(q.out, 0, 0.03), q);
  await p.focus("#grab");
  await p.keyboard.press("Enter");
  await wait(p, 2200);
  q = await p.evaluate(look);
  ok("Enter pulls it out again, cheese attached", near(q.out, 0.56) && attached(q), q);
  for (let i = 0; i < 5; i++) await p.keyboard.press("ArrowLeft");
  await wait(p, 1800);
  q = await p.evaluate(look);
  ok("arrow keys pull it all the way", near(q.out, far, 0.08) && q.cheese[1] < 4, q);
};
const CASES = {
  computer: { size: [1440, 900], run: (p, ok) => pulled(p, ok, 1.05) },
  phone: { size: [390, 844], phone: true, run: (p, ok) => pulled(p, ok, 0.8) },
  small: { size: [320, 568], phone: true, run: (p, ok) => pulled(p, ok, 0.8) },
  calm: {
    size: [390, 844],
    calm: true,
    async run(p, ok) {
      let q = await p.evaluate(look);
      ok("Reduce Motion: stands still, half pulled", near(q.out, 0.56, 0.01) && attached(q), q);
      await p.focus("#grab");
      await p.keyboard.press("Enter");
      q = await p.evaluate(look);
      ok("Enter puts it back at once", near(q.out, 0, 0.01), q);
      await p.keyboard.press("Enter");
      q = await p.evaluate(look);
      ok("Enter pulls it out at once", near(q.out, 0.56, 0.01) && attached(q), q);
    },
  },
  ...Object.fromEntries(
    [
      ["nocheese", "pull.webp", "fail"],
      ["nopizza", "hero.webp", "fail"],
      ["hanging", "pull.webp", "hang"],
    ].map(([name, file, how]) => [
      name,
      {
        size: [390, 844],
        wrong: f => (f.endsWith(file) ? how : ""),
        async run(p, ok) {
          let q = await p.evaluate(look);
          ok(
            "without the pictures: a whole pizza, nothing to pull, no hint",
            near(q.out, 0, 0.01) && !q.can && q.hint == "none",
            q,
          );
          const c = await p.evaluate(() => {
            const { cx, cy } = cpHero.at(),
              cv = document.getElementById("cv"),
              s = cv.width / cv.clientWidth;
            return [...cv.getContext("2d").getImageData((cx - 40) * s, (cy - 40) * s, 80 * s, 80 * s).data]
              .filter((_, i) => i % 4 == 0)
              .reduce((a, v, _, l) => a + v / l.length, 0);
          });
          ok("the pizza is there", c > 90, Math.round(c));
          await wait(p, name == "hanging" ? 9500 : 0); // stuck for longer than the first try allows
          broken[name] = null;
          await p.evaluate(() => dispatchEvent(new Event("online")));
          q = await rested(p);
          ok("back online: the slice and its cheese appear", near(q.out, 0.56) && attached(q) && q.can, q);
        },
      },
    ]),
  ),
};
srv.listen(0, async () => {
  const b = await chromium.launch();
  let bad = 0;
  await Promise.all(
    Object.entries(CASES)
      .filter(([n]) => n.includes(only))
      .map(async ([name, c]) => {
        broken[name] = c.wrong;
        const p = await b.newPage({
            viewport: { width: c.size[0], height: c.size[1] },
            deviceScaleFactor: c.phone ? 2 : 1,
            reducedMotion: c.calm ? "reduce" : "no-preference",
          }),
          errors = [];
        p.on("pageerror", e => errors.push(e.message));
        const ok = (what, yes, q) => {
          if (!yes) bad++;
          console.log(yes ? "ok  " : "BAD ", name + ":", what, yes ? "" : JSON.stringify(q));
        };
        // a link to a section skips the opening film
        await p.goto(`http://localhost:${srv.address().port}/${name}/index.html#menu`, {
          waitUntil: "domcontentloaded",
        });
        await wait(p, 1500);
        await inView(p);
        await wait(p, 2000);
        await c.run(p, ok);
        ok("no errors on the page", !errors.length, errors);
        await p.close();
      }),
  );
  console.log(bad ? bad + " BAD" : "all ok");
  await b.close();
  process.exit(bad ? 1 : 0);
});
