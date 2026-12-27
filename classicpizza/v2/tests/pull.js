// pull.js [name filter]: the cheese pull on the homepage. Drag, stretch, snap, back for more, keyboard, Reduce Motion, a phone that takes its
// drawing memory back, a locked frame, no 3D drawing at all, and pictures that do not arrive.
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");
const D = path.join(__dirname, "../dist/"),
  only = process.argv[2] || "",
  TYPES = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".png": "image/png",
  };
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
    r.writeHead(200, {
      "content-type": TYPES[path.extname(file)] || "text/plain",
      "cache-control": "no-store",
      ...(name == "locked" && { "content-security-policy": "sandbox allow-scripts" }),
    });
    r.end(fs.readFileSync(file));
  });
const LOW = -66,
  TOP = 150;
/* What is on the screen. up: how high the slice is, in the photograph's units (0 is the photograph itself).
   threads: how many separate bright strings cross a line just under the slice and one just above the pizza. */
async function look(p) {
  const q = await p.evaluate(() => {
      const { cx, cy, R } = cpHero.at(),
        k = R / 345,
        g = document.getElementById("grab"),
        hint = document.getElementById("hint"),
        h = document.getElementById("hero").getBoundingClientRect();
      return {
        up: +((cy - parseFloat(g.style.top)) / k - 349).toFixed(1),
        x: h.left + cx,
        y: h.top + cy,
        k,
        hint: getComputedStyle(hint).visibility == "visible" ? hint.dataset.t || "hint" : "none",
        can: getComputedStyle(g).visibility == "visible",
        label: [hint.getBoundingClientRect().left, innerWidth - hint.getBoundingClientRect().right].map(Math.round),
        drawn: document.getElementById("cv").className == "on",
      };
    }),
    png = (await p.screenshot()).toString("base64");
  const lines = [350 - q.up, 384].map(y => (y - 545) * q.k + q.y),
    from = (396 - 385) * q.k + q.x,
    wide = 210 * q.k;
  const seen = await p.evaluate(
    async ([png, lines, from, wide]) => {
      const i = new Image();
      i.src = "data:image/png;base64," + png;
      await i.decode();
      const s = i.width / innerWidth,
        c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }).getContext("2d");
      c.drawImage(i, 0, 0);
      const row = y => c.getImageData(from * s, y * s, wide * s, 1).data;
      const light = lines.map(y => {
        if (y < 0 || y >= innerHeight) return -1;
        const d = row(y);
        let n = 0,
          on = false;
        for (let x = 0; x < d.length; x += 4) {
          const v = (d[x] + d[x + 1] + d[x + 2]) / 3,
            was = on;
          on = v > (on ? 95 : 120);
          if (on && !was) n++;
        }
        return n;
      });
      // how light and how colourful the middle of the pizza is
      const m = c.getImageData((from + 40) * s, (lines[1] + wide * 0.76) * s, 60 * s, 30 * s).data;
      let sum = 0;
      for (let x = 0; x < m.length; x += 4) sum += (m[x] + m[x + 1] + m[x + 2]) / 3;
      return { light, pizza: Math.round((4 * sum) / m.length) };
    },
    [png, lines, from, wide],
  );
  return { up: q.up, threads: seen.light, pizza: seen.pizza, hint: q.hint, can: q.can, label: q.label, drawn: q.drawn };
}
const near = (a, b, e = 8) => Math.abs(a - b) <= e,
  wait = (p, ms) => p.waitForTimeout(ms);
/* pulls the slice to a height, and says what it looks like there before letting go */
async function drag(p, to, ms = 900, by = "grab") {
  const q = await p.evaluate(by => {
    const b = document.getElementById(by).getBoundingClientRect(),
      a = cpHero.at();
    return {
      x: b.left + b.width / 2,
      y: b.top + b.height / 2,
      k: a.R / 345,
      up: (a.cy - parseFloat(document.getElementById("grab").style.top)) / (a.R / 345) - 349,
    };
  }, by);
  await p.mouse.move(q.x, q.y);
  await p.mouse.down();
  await p.mouse.move(q.x, q.y - (to - q.up) * q.k, { steps: 8 });
  await wait(p, ms);
  const r = await look(p);
  await p.mouse.up();
  return r;
}
// on the smallest phones the slice is below the first screen, and it only moves while it can be seen
const inView = p =>
  p.evaluate(() => {
    const h = document.getElementById("hero").getBoundingClientRect();
    scrollTo({ top: Math.max(0, scrollY + h.bottom - innerHeight), behavior: "instant" });
  });
const rested = async p => {
  let q;
  for (let i = 0; i < 40; i++) {
    await inView(p);
    q = await look(p);
    if (q.can && near(q.up, 0) && q.hint == "hint") break;
    await wait(p, 500);
  }
  return q;
};
const pulled = async (p, ok) => {
  let q = await rested(p);
  ok(
    "rests a little above the pizza, on strings of cheese",
    near(q.up, 0) && q.threads[0] >= 5 && q.threads[1] >= 5,
    q,
  );
  ok("the pizza is there", q.pizza > 70, q.pizza);
  ok(
    "the label stays on the screen",
    q.label.every(v => v >= 4),
    q.label,
  );
  q = await drag(p, -160);
  ok("pushed down: it stops on top of the pizza", near(q.up, LOW, 3), q);
  q = await drag(p, 60);
  ok("pulled up: the cheese stretches", near(q.up, 60) && q.threads[1] >= 5, q);
  q = await drag(p, 40, 900, "hint");
  ok("the label pulls it too", near(q.up, 40) && q.threads[1] >= 5, q);
  q = await drag(p, 400, 1500);
  ok(
    "pulled all the way: it stops, everything has snapped, and it says so",
    near(q.up, TOP, 4) && q.threads[1] <= 4 && q.hint == "won",
    q,
  );
  ok(
    "that label stays on the screen too",
    q.label.every(v => v >= 4),
    q.label,
  );
  await wait(p, 1300);
  q = await look(p);
  ok("let go: it hangs above the pizza, still torn off", near(q.up, 74, 14) && q.hint == "won", q);
  q = await rested(p);
  ok("a moment later it has been back for more cheese", near(q.up, 0) && q.hint == "hint" && q.threads[1] >= 5, q);
  const how = p.finger ? "tap" : "click";
  for (const [say, act] of [
    [`a ${how} on the slice`, () => p[how]("#grab", { force: true })],
    [`a ${how} on the label`, () => p[how]("#hint", { force: true })],
    ["a screen reader", () => p.evaluate(() => document.getElementById("grab").click())],
    ["Enter", () => p.focus("#grab").then(() => p.keyboard.press("Enter"))],
  ]) {
    await act();
    await wait(p, 2200);
    q = await look(p);
    ok(say + " pulls it off", q.up > 100 && q.hint == "won", q);
    q = await rested(p);
    ok("and it comes back", near(q.up, 0) && q.threads[1] >= 5, q);
  }
  for (let i = 0; i < 3; i++) await p.keyboard.press("ArrowUp");
  await wait(p, 1500);
  q = await look(p);
  ok("the arrow keys pull it up", q.up > 45, q);
  for (let i = 0; i < 8; i++) await p.keyboard.press("ArrowDown");
  // it goes down to the pizza and, if some of the cheese had snapped, comes up again with new strings
  const low = await p.evaluate(async () => {
    let low = 99;
    for (const end = performance.now() + 2500; performance.now() < end; await new Promise(requestAnimationFrame)) {
      const a = cpHero.at();
      low = Math.min(low, (a.cy - parseFloat(document.getElementById("grab").style.top)) / (a.R / 345) - 349);
    }
    return Math.round(low);
  });
  ok("and put it back down", low < -40, low);
};
const CASES = {
  computer: { size: [1440, 900], run: pulled },
  phone: { size: [390, 844], phone: true, run: pulled },
  small: { size: [320, 568], phone: true, run: pulled },
  tablet: { size: [820, 1180], phone: true, run: pulled },
  calm: {
    size: [390, 844],
    calm: true,
    async run(p, ok) {
      let q = await look(p);
      ok("Reduce Motion: stands still on its strings of cheese", q.up == 0 && q.threads[1] >= 5, q);
      const a = (await p.screenshot()).toString("base64");
      await wait(p, 700);
      ok("nothing on the screen moves", a == (await p.screenshot()).toString("base64"));
      await p.click("#grab");
      q = await look(p);
      ok("a tap pulls it off at once", q.up == TOP && q.hint == "won" && q.threads[1] <= 4, q);
      await p.click("#grab");
      q = await look(p);
      ok("a tap puts it back at once", q.up == LOW && q.hint == "hint", q);
      await p.focus("#grab");
      await p.keyboard.press("Enter");
      q = await look(p);
      ok("Enter pulls it off at once", q.up == TOP && q.hint == "won" && q.threads[1] <= 4, q);
      await p.keyboard.press("Enter");
      q = await look(p);
      ok("Enter puts it back at once", q.up == LOW && q.hint == "hint", q);
      q = await drag(p, 40, 200);
      ok("it can still be pulled by hand", near(q.up, 40) && q.threads[1] >= 5, q);
    },
  },
  memory: {
    size: [390, 844],
    async run(p, ok) {
      await rested(p);
      for (let i = 0; i < 3; i++) {
        await p.evaluate(() => {
          window.lost = document.getElementById("cv").getContext("webgl").getExtension("WEBGL_lose_context");
          lost.loseContext();
        });
        await wait(p, 900);
      }
      const q = await rested(p);
      ok(
        "the phone takes the drawing memory back three times: the pizza returns each time",
        near(q.up, 0) && q.threads[1] >= 5 && q.pizza > 70,
        q,
      );
    },
  },
  no3d: {
    size: [390, 844],
    before: () => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
        return /webgl/.test(kind) ? null : real.call(this, kind, ...more);
      };
    },
    async run(p, ok) {
      await inView(p);
      let q = await look(p);
      ok(
        "no 3D drawing on the device: the photograph, nothing to pull, no hint",
        q.drawn && q.threads[1] >= 5 && q.pizza > 70 && !q.can && q.hint == "none",
        q,
      );
      await p.setViewportSize({ width: 844, height: 390 });
      await wait(p, 1200);
      await inView(p);
      q = await look(p);
      ok("turned on its side: still there", q.drawn && q.pizza > 70, q);
    },
  },
  // a demo link shows the page inside a locked frame, where the browser treats every other file as a stranger's
  locked: {
    size: [390, 844],
    async run(p, ok) {
      const q = await rested(p);
      ok(
        "in a locked frame: the pizza is there and the slice can be pulled",
        near(q.up, 0) && q.threads[1] >= 5 && q.can,
        q,
      );
    },
  },
  // scripts refused: the plain picture is used
  noscript: {
    size: [390, 844],
    wrong: f => (/\.js$/.test(f) ? "fail" : ""),
    async run(p, ok) {
      const q = await rested(p);
      ok("its scripts are refused: the plain pictures do", near(q.up, 0) && q.threads[1] >= 5 && q.can, q);
    },
  },
  ...Object.fromEntries(
    [
      ["nocheese", /pull/, "fail"],
      ["nopizza", /hero-tall/, "fail"],
      ["hanging", /pull/, "hang"],
    ].map(([name, file, how]) => [
      name,
      {
        size: [390, 844],
        wrong: f => (file.test(f) ? how : ""),
        async run(p, ok) {
          await inView(p);
          let q = await look(p);
          ok(
            "without the large pictures: the small photograph, nothing to pull, no hint",
            q.threads[1] >= 5 && q.pizza > 70 && !q.can && q.hint == "none",
            q,
          );
          await wait(p, name == "hanging" ? 9500 : 0); // stuck for longer than the first try allows
          broken[name] = null;
          await p.evaluate(() => dispatchEvent(new Event("online")));
          q = await rested(p);
          ok("back online: the slice can be pulled", near(q.up, 0) && q.threads[1] >= 5 && q.can, q);
        },
      },
    ]),
  ),
  // whatever goes wrong in the 3D drawing, there is a pizza
  broken3d: {
    size: [390, 844],
    before: () => {
      WebGLRenderingContext.prototype.texImage2D = () => {
        throw new Error("no");
      };
    },
    async run(p, ok) {
      await inView(p);
      const q = await look(p);
      ok(
        "3D drawing breaks off: the photograph, nothing to pull, no hint",
        q.drawn && q.threads[1] >= 5 && q.pizza > 70 && !q.can && q.hint == "none",
        q,
      );
    },
  },
};
srv.listen(0, async () => {
  const b = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  let bad = 0;
  const jobs = Object.entries(CASES).filter(([n]) => n.includes(only)),
    one = async ([name, c]) => {
      broken[name] = c.wrong;
      const p = await b.newPage({
          viewport: { width: c.size[0], height: c.size[1] },
          deviceScaleFactor: 1,
          hasTouch: !!c.phone,
          reducedMotion: c.calm ? "reduce" : "no-preference",
        }),
        errors = [];
      p.finger = c.phone;
      p.on("pageerror", e => errors.push(e.message));
      if (c.before) await p.addInitScript(c.before);
      const ok = (what, yes, q) => {
        if (!yes) bad++;
        console.log(yes ? "ok  " : "BAD ", name + ":", what, yes ? "" : JSON.stringify(q));
      };
      // a link to a section skips the opening film
      await p.goto(`http://localhost:${srv.address().port}/${name}/index.html#menu`, { waitUntil: "domcontentloaded" });
      await wait(p, 1500);
      await inView(p);
      await wait(p, 2500);
      await c.run(p, ok).catch(e => ok("the test itself ran", false, e.message));
      ok("no errors on the page", !errors.length, errors);
      await p.close();
    };
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (jobs.length) await one(jobs.shift());
    }),
  );
  console.log(bad ? bad + " BAD" : "all ok");
  await b.close();
  process.exit(bad ? 1 : 0);
});
