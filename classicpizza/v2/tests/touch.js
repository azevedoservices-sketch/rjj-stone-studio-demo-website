// touch.js [folder]: the little things a real finger notices. Uses real touch gestures, on three phones and in both languages.
const path = require("path"),
  fs = require("fs");
if (process.argv[2]) process.env.DIST = process.argv[2];
const { chromium } = require("playwright"),
  { srv } = require("./ci_v2.js");
srv.listen(0, async () => {
  const U = `http://localhost:${srv.address().port}/`,
    b = await chromium.launch();
  let bad = 0,
    n = 0;
  const run = async (w, h, locale) => {
    const c = await b.newContext({
        viewport: { width: w, height: h },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        locale,
      }),
      p = await c.newPage(),
      cdp = await c.newCDPSession(p),
      L = [];
    const say = (ok, m) => {
      n++;
      if (!ok) bad++;
      L.push((ok ? "ok    " : "WRONG ") + `${w} ${m}`);
    };
    const err = [];
    p.on("pageerror", e => err.push(e.message));
    // iPhones do not focus a button when it is tapped. Do the same here, so focus rings show up exactly where they would there.
    await p.addInitScript(() =>
      addEventListener(
        "mousedown",
        e => {
          if (e.target.closest("button,a")) e.preventDefault();
        },
        true,
      ),
    );
    await p.goto(U + "#skip");
    await p.evaluate(() => document.getElementById("cpiSkip")?.click());
    await p.waitForFunction(() => !document.getElementById("cpi"));
    await p.waitForTimeout(500);
    const swipe = async (x, y, dx, dy) => {
      await drag(x, y, dx, dy);
      await lift();
      await p.waitForTimeout(200);
    };
    const drag = async (x, y, dx, dy) => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let i = 1; i <= 12; i++) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }],
        });
        await p.waitForTimeout(16);
      }
    };
    const lift = () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const at = s =>
        p.evaluate(s => {
          const r = document.querySelector(s).getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }, s),
      top = () => p.evaluate(() => scrollY),
      show = async s => {
        await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), s);
        await p.waitForTimeout(250);
      };
    const ring = () =>
      p.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return "";
        const s = getComputedStyle(e);
        return e.matches(":focus-visible") && s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0
          ? e.id || e.textContent.trim().slice(0, 20) || e.className
          : "";
      });
    // 1. a pull pulls the slice, and a thumb that goes on past the end of the pull scrolls the page
    let g = await at("#grab");
    if (process.env.OLD) await p.addStyleTag({ content: "#grab{touch-action:none!important}" });
    await swipe(g.x, Math.min(g.y, h - 30), 0, -260);
    await p.waitForTimeout(350);
    say((await top()) > 120, `swiping up from the pizza slice scrolls the page (moved ${Math.round(await top())})`);
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForTimeout(500);
    g = await at("#grab");
    await p.evaluate(() => {
      const r = document.querySelector("#grab").getBoundingClientRect();
      scrollBy({ top: r.top + r.height / 2 - innerHeight * 0.45, behavior: "instant" });
    });
    // it hangs free for a moment, then goes back to the pizza for more cheese
    const back = () =>
      p.evaluate(async () => {
        const up = () => {
          const a = cpHero.at();
          return (a.cy - parseFloat(document.getElementById("grab").style.top)) / (a.R / 345) - 349;
        };
        for (
          let calm = 0, end = performance.now() + 20000;
          calm < 20 && performance.now() < end;
          await new Promise(requestAnimationFrame)
        )
          calm = Math.abs(up()) < 8 && document.getElementById("hint").dataset.t != "won" ? calm + 1 : 0;
      });
    await back();
    const s0 = await top();
    for (const [dx, dy, what] of [
      [0, -60, "up"],
      [-40, -60, "up and to the left"],
      [6, 30, "back down"],
    ]) {
      const a = await at("#grab");
      await drag(a.x, a.y, dx, dy);
      await p.waitForTimeout(120);
      const z = await at("#grab"),
        m = Math.hypot(z.x - a.x, z.y - a.y);
      say(m > 12 && Math.abs((await top()) - s0) < 4, `pulling the slice ${what} pulls it (moved ${Math.round(m)})`);
      await lift();
      await back();
    }
    // 2. nothing keeps a focus ring or a hover look after a tap
    for (const s of [
      '[data-b="size,0"]',
      '[data-top="onion"]',
      '[data-half="onion,l"]',
      '[data-tab="Subs"]',
      '[data-loc="mil"]',
      '[data-loc="mar"]',
    ]) {
      await show(s);
      await p.tap(s);
      await p.waitForTimeout(120);
      const r = await ring();
      say(!r, `no focus ring after tapping ${s}${r ? " (it is on: " + r + ")" : ""}`);
    }
    const hov = await p.evaluate(() => {
      const out = [];
      const walk = (L, ok) => {
        for (const r of L) {
          if (r.selectorText && /:hover/.test(r.selectorText) && !ok) out.push(r.selectorText);
          if (r.cssRules) walk(r.cssRules, ok || /hover/.test(r.conditionText || ""));
        }
      };
      for (const s of document.styleSheets) walk(s.cssRules, false);
      return out;
    });
    say(
      !hov.length,
      `no button keeps its hover look after a tap${hov.length ? " (" + hov.length + " do, like " + hov.slice(0, 3).join(" ") + ")" : ""}`,
    );
    const ta = await p.evaluate(
      () =>
        [...document.querySelectorAll("button,a,label")].filter(
          e => e.id !== "grab" && !/manipulation|none/.test(getComputedStyle(e).touchAction),
        ).length,
    );
    say(!ta, `quick double taps do not zoom the page${ta ? " (" + ta + " buttons can)" : ""}`);
    const us = await p.evaluate(
      () => [...document.querySelectorAll("button")].filter(e => getComputedStyle(e).userSelect !== "none").length,
    );
    say(!us, `holding a button does not select its words${us ? " (" + us + " do)" : ""}`);
    const flash = await p.evaluate(() => {
      const s = getComputedStyle(document.querySelector(".btn")).webkitTapHighlightColor;
      return s && !/, 0\)$/.test(s) ? s : "";
    });
    say(!flash, `no grey flash on tap${flash ? " (" + flash + ")" : ""}`);
    const infl = await p.evaluate(
      () =>
        getComputedStyle(document.documentElement).webkitTextSizeAdjust ||
        getComputedStyle(document.documentElement).textSizeAdjust,
    );
    say(infl === "100%", `text keeps its size when the phone is turned (${infl})`);
    // 3. the page stays put behind the bag and behind a dish
    for (const [open, box] of [
      ["#openBag", "#bag"],
      [".add", "#pick"],
    ]) {
      if (box === "#pick") await show("#items .add");
      const s = box === "#pick" ? "#items .add" : open;
      await p.tap(s);
      await p.waitForTimeout(250);
      const y0 = await top(),
        r = await ring();
      say(!r, `no focus ring when ${box} opens${r ? " (on " + r + ")" : ""}`);
      await swipe(w / 2, h * 0.5, 0, -300);
      await swipe(w / 2, h - 12, 0, -200);
      await p.waitForTimeout(250);
      const y1 = await top();
      say(Math.abs(y1 - y0) < 3, `the page does not scroll behind ${box} (moved ${Math.round(y1 - y0)})`);
      await p.evaluate(b => document.querySelector(b).close(), box);
      await p.waitForTimeout(150);
      say(Math.abs((await top()) - y0) < 3, `the page is where it was after ${box} closes`);
    }
    // 4. picking another category from far down a long list lands on that category, not in another part of the site
    await p.evaluate(() => document.querySelector('[data-tab="Subs"]').click());
    await p.waitForTimeout(150);
    await p.evaluate(() => document.querySelector("#more")?.click());
    await p.waitForTimeout(200);
    await p.evaluate(() => {
      const L = document.querySelectorAll("#items .item");
      L[L.length - 3].scrollIntoView({ block: "center", behavior: "instant" });
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-tab="Drinks"]').click());
    await p.waitForTimeout(900);
    const see = await p.evaluate(() => {
      const i = document.querySelector("#items .item").getBoundingClientRect(),
        t = document.querySelector(".tools").getBoundingClientRect();
      return { first: Math.round(i.top), bar: Math.round(t.bottom) };
    });
    say(
      see.first >= see.bar - 4 && see.first < h * 0.75,
      `after switching category the first dish is in view (at ${see.first}, under the bar at ${see.bar})`,
    );
    // 5. the "added" message never covers the price bar that was just tapped
    await show("#oTops");
    await p.tap("#bAdd");
    await p.waitForTimeout(350);
    const ov = await p.evaluate(() => {
      const a = document.querySelector("#toast").getBoundingClientRect(),
        b = document.querySelector(".total").getBoundingClientRect();
      return { hit: a.bottom > b.top && a.top < b.bottom, l: a.left, r: a.right, w: innerWidth };
    });
    say(!ov.hit, 'the "in your bag" message does not cover the price bar');
    say(ov.l >= 8 && ov.r <= ov.w - 8, "the message fits the screen");
    if (err.length) say(0, "script error " + err[0]);
    console.log(L.join("\n"));
    await c.close();
  };
  await Promise.all([run(393, 760, "en-US"), run(375, 667, "pt-BR"), run(430, 830, "pt-BR")]);
  console.log(`${n - bad} of ${n} right`);
  await b.close();
  srv.closeAllConnections?.();
  srv.close();
  process.exitCode = bad ? 1 : 0;
});
