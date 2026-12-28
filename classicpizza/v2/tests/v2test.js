// v2test.js part[,part] : order price menu track lang still broken sizes a11y
const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch", { recursive: true });
const { chromium } = require("playwright");
const fs = require("fs");
const U = "file://" + ROOT + "/v2/site/index.html",
  S = process.argv[2].split(",");
let ok = 0,
  bad = 0;
const T = (n, c, x = "") => {
  c ? ok++ : bad++;
  if (!c) console.log("FAIL", n, x);
};
(async () => {
  const b = await chromium.launch();
  const open = async (o = {}, url = U, pre) => {
    const c = await b.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
        locale: "en-US",
        ...o,
      }),
      p = await c.newPage();
    p.er = [];
    p.on("pageerror", e => p.er.push(e.message));
    p.on("requestfailed", r => p.er.push("missing " + r.url().split("/").pop()));
    if (pre) await pre(p, c);
    await p.goto(url);
    await p.waitForTimeout(500);
    p.see = async (s, o = -110) => {
      await p.evaluate(
        ([s, o]) => {
          const e = document.querySelector(s);
          scrollTo({ top: e.getBoundingClientRect().top + scrollY + o, behavior: "instant" });
        },
        [s, o],
      );
      await p.waitForTimeout(350);
    };
    p.txt = s => p.textContent(s);
    return p;
  };
  const hash = p =>
    p.evaluate(() => {
      const c = document.querySelector("#pan canvas"),
        d = c.getContext("2d");
      try {
        const a = d.getImageData(0, 0, c.width, c.height).data;
        let h = 0;
        for (let i = 0; i < a.length; i += 97) h = (h * 31 + a[i]) | 0;
        return h;
      } catch (e) {
        return c.width + ":" + performance.now();
      }
    });
  if (S.includes("order")) {
    for (const o of [
      {},
      { viewport: { width: 1366, height: 768 }, hasTouch: false, isMobile: false, deviceScaleFactor: 1 },
    ]) {
      const n = o.viewport ? "computer" : "phone",
        p = await open(o);
      const hit = s => (o.viewport ? p.click(s) : p.tap(s));
      await p.see("#pan", -90);
      await p.waitForTimeout(700);
      T(n + " start price", (await p.txt("#bPrice")) == "$14.49", await p.txt("#bPrice"));
      T(
        n + " starts large and plain",
        (await p.getAttribute("#pan canvas", "aria-label")) == "Large" &&
          (await p.getAttribute('[data-b="size,1"]', "aria-pressed")) == "true" &&
          (await p.evaluate(() => document.querySelectorAll(".top.on").length)) == 0,
        await p.getAttribute("#pan canvas", "aria-label"),
      );
      await hit('[data-b="size,0"]');
      await p.waitForTimeout(900);
      T(n + " small price", (await p.txt("#bPrice")) == "$10.99", await p.txt("#bPrice"));
      T(n + " small pressed", (await p.getAttribute('[data-b="size,0"]', "aria-pressed")) == "true");
      T(n + " small described", /^Small/.test(await p.getAttribute("#pan canvas", "aria-label")));
      T(n + " focus stays", await p.evaluate(() => document.activeElement.dataset.b == "size,0"));
      await hit('[data-b="size,1"]');
      await p.waitForTimeout(1900);
      T(n + " large again", (await p.txt("#bPrice")) == "$14.49");
      const k = await p.evaluate(() => [...document.querySelectorAll("[data-top]")].map(e => e.dataset.top));
      T(n + " 18 toppings", k.length == 18);
      await p.see("#oTops", -370);
      for (const x of k) {
        const on = (await p.getAttribute(`[data-top="${x}"]`, "aria-pressed")) == "true";
        await p.evaluate(x => document.querySelector(`[data-top="${x}"]`).click(), x);
        await p.waitForTimeout(60);
        T(n + " toggles " + x, ((await p.getAttribute(`[data-top="${x}"]`, "aria-pressed")) == "true") != on);
        if (on) await p.evaluate(x => document.querySelector(`[data-top="${x}"]`).click(), x);
      }
      T(
        n + " all 18 price",
        (await p.txt("#bPrice")) == "$" + (14.49 + 1.5 + 1 + 1 + 16 * 2.49).toFixed(2),
        await p.txt("#bPrice"),
      );
      await p.waitForTimeout(1700);
      T(n + " no stray flying pieces", (await p.evaluate(() => document.querySelectorAll(".fly").length)) == 0);
      for (const x of k.slice(2)) await p.evaluate(x => document.querySelector(`[data-top="${x}"]`).click(), x);
      await p.evaluate(() => document.querySelector('[data-half="sausage,r"]').click());
      T(
        n + " half",
        /Sausage \(right half\)/.test(await p.getAttribute("#pan canvas", "aria-label")),
        await p.getAttribute("#pan canvas", "aria-label"),
      );
      for (const s of ["tomato", "alfredo", "pesto", "bbq", "garlic"])
        for (const c of ["light", "regular", "extra"]) {
          await p.evaluate(
            ([s, c]) => {
              document.querySelector(`[data-b="sauce,${s}"]`).click();
              document.querySelector(`[data-b="cheese,${c}"]`).click();
            },
            [s, c],
          );
          await p.waitForTimeout(90);
        }
      T(
        n + " garlic, extra cheese, one and a half toppings",
        (await p.txt("#bPrice")) == "$22.47",
        await p.txt("#bPrice"),
      );
      await hit("#bAdd");
      T(n + " bag 1", (await p.txt("#count")) == "1");
      await hit("#openBag");
      await p.waitForTimeout(300);
      T(n + " bag line", /Olive oil & garlic/.test(await p.txt("#bagL")), await p.txt("#bagL"));
      await p.evaluate(() => document.querySelector('[data-q="0,1"]').click());
      T(n + " two of them", (await p.txt("#count")) == "2");
      await p.evaluate(() => document.querySelector("[data-quick]").click());
      T(n + " upsell", (await p.txt("#count")) == "3");
      const go = await p.evaluate(() => {
        const a = document.querySelector("#place"),
          c = a.nextElementSibling;
        return [a.href, a.target, a.rel, c.href, a.offsetHeight];
      });
      T(
        n + " order goes to the real system",
        go[0] == "https://order.foodtecsolutions.com/ordering/classicpizza1/intro" &&
          go[1] == "_blank" &&
          /noopener/.test(go[2]) &&
          go[4] >= 44,
        go,
      );
      T(n + " phone order", go[3] == "tel:+15084856999", go[3]);
      await p.evaluate(() => {
        document.querySelector("#bag .x").click();
        document.querySelector('[data-loc="mil"]').click();
      });
      T(n + " bag is kept", (await p.txt("#count")) == "3");
      T(
        n + " other kitchen, other links",
        await p.evaluate(
          () =>
            document.querySelector("#place").href.includes("classicpizza1-milford") &&
            document.querySelector("#place").nextElementSibling.href == "tel:+15084731119" &&
            document.querySelector("#mine").href.endsWith("classicpizza1-milford/account/my-orders"),
        ),
      );
      await p.see("#stage");
      await p.evaluate(() => document.querySelector("#tRun").click());
      await p.waitForTimeout(1200);
      T(
        n + " making-of has my pizza",
        /garlic.*Sausage \(right half\)/i.test(await p.getAttribute("#stage", "aria-label")),
        await p.getAttribute("#stage", "aria-label"),
      );
      T(n + " errors", !p.er.length, [...new Set(p.er)].join("|"));
      await p.context().close();
    }
  }
  // every price below was read from the restaurant's own ordering page on December 24, 2026
  if (S.includes("price")) {
    const p = await open();
    const tap = s => p.evaluate(s => document.querySelector(s).click(), s),
      $ = () => p.txt("#bPrice");
    for (const [z, base, stack, ch, sau, gar] of [
      [1, 14.49, [15.99, 16.99, 17.99, 20.48, 22.97], 16.99, 16.48, 0],
      [0, 10.99, [11.99, 12.99, 13.99, 15.48, 16.97], 12.99, 11.99, 12.99],
    ]) {
      const n = z ? "large" : "small",
        eq = async (k, v) => T(`${n} ${k} $${v}`, (await $()) == "$" + v.toFixed(2), await $());
      await tap(`[data-b="size,${z}"]`);
      await tap('[data-b="sauce,tomato"]');
      await tap('[data-b="cheese,regular"]');
      await p.evaluate(() =>
        document
          .querySelectorAll("[data-top][aria-pressed=true]")
          .forEach(e => document.querySelector(`[data-top="${e.dataset.top}"]`).click()),
      );
      await eq("plain", base);
      for (const [i, k] of ["pepperoni", "mushroom", "olive", "onion", "bacon"].entries()) {
        await tap(`[data-top="${k}"]`);
        await eq(i + 1 + " toppings", stack[i]);
      }
      for (const k of ["onion", "bacon"]) await tap(`[data-top="${k}"]`);
      if (z) {
        await tap('[data-half="mushroom,l"]');
        await tap('[data-half="olive,r"]');
        await eq("two halves count as one", 16.99);
      }
      for (const k of ["pepperoni", "mushroom", "olive"]) await tap(`[data-top="${k}"]`);
      await tap('[data-top="chicken"]');
      await eq("chicken", ch);
      if (z) {
        await tap('[data-top="pepperoni"]');
        await eq("chicken + 1", 17.99);
        await tap('[data-top="mushroom"]');
        await eq("chicken + 2", 20.48);
        for (const k of ["pepperoni", "mushroom"]) await tap(`[data-top="${k}"]`);
        await tap('[data-half="chicken,l"]');
        await eq("half chicken", 15.99);
      }
      await tap('[data-top="chicken"]');
      for (const k of ["alfredo", "pesto", "bbq"]) {
        await tap(`[data-b="sauce,${k}"]`);
        await eq(k, sau);
      }
      if (gar) {
        await tap('[data-b="sauce,garlic"]');
        await eq("oil and garlic", gar);
      }
      await tap('[data-b="sauce,tomato"]');
      await tap('[data-b="cheese,extra"]');
      await eq("extra cheese", sau);
      if (z) {
        await tap('[data-top="pepperoni"]');
        await eq("extra cheese + 1", 17.98);
        await tap('[data-top="mushroom"]');
        await eq("extra cheese + 2", 18.98);
        await tap('[data-b="cheese,regular"]');
        await tap('[data-half="mushroom,l"]');
        await eq("one and a half", 16.99);
        await tap('[data-top="pepperoni"]');
        await eq("one half", 15.99);
        await tap('[data-top="mushroom"]');
        await tap('[data-b="sauce,garlic"]');
        await eq("large oil and garlic", 16.99);
        await tap('[data-top="pepperoni"]');
        await eq("oil and garlic + 1", 17.99);
        await tap('[data-top="mushroom"]');
        await eq("oil and garlic + 2", 20.48);
        for (const k of ["pepperoni", "mushroom"]) await tap(`[data-top="${k}"]`);
      }
    }
    await p.context().close();
  }
  if (S.includes("menu")) {
    const p = await open();
    await p.see("#menu");
    const tabs = await p.evaluate(() => [...document.querySelectorAll("[data-tab]")].map(e => e.dataset.tab));
    T("ten tabs", tabs.length == 10, tabs);
    for (const t of tabs) {
      await p.evaluate(t => document.querySelector(`[data-tab="${t}"]`).click(), t);
      const n = await p.evaluate(() => document.querySelectorAll(".item").length);
      T("tab " + t, n > 0, n);
      if (await p.$("#more")) {
        await p.evaluate(() => document.querySelector("#more").click());
        T("show all " + t, (await p.evaluate(() => document.querySelectorAll(".item").length)) > n);
      }
    }
    await p.fill("#q", "steak");
    T("search", (await p.evaluate(() => document.querySelectorAll(".item").length)) > 5);
    await p.fill("#q", "catupiry");
    T("search one", (await p.evaluate(() => document.querySelectorAll(".item").length)) == 1);
    await p.fill("#q", "zzzz");
    T("no match message", /Nothing matches/.test(await p.txt("#items")));
    await p.fill("#q", "");
    for (let i = 0; i < 4; i++) {
      await p.evaluate(i => document.querySelectorAll(".fav button")[i].click(), i);
      T("favourite opens " + i, await p.evaluate(() => document.querySelector("#pick").open));
      await p.fill("#nt", "no onions <b>");
      await p.evaluate(() => document.querySelector("#go").click());
    }
    T("four favourites in bag", (await p.txt("#count")) == "4");
    T("note is plain text", await p.evaluate(() => !document.querySelector("#bagL p b")));
    for (let i = 0; i < 6; i++) {
      await p.evaluate(i => document.querySelectorAll("#brList .add")[i].click(), i);
      T("brazilian opens " + i, await p.evaluate(() => document.querySelector("#pick").open));
      await p.keyboard.press("Escape");
    }
    await p.evaluate(() => document.querySelector("#mouseAdd").click());
    T("mouse cake added", (await p.txt("#count")) == "5");
    await p.evaluate(() => document.querySelector('[data-loc="mil"]').click());
    T("address changes", /179 Main/.test(await p.txt("#status")));
    T(
      "all menu buttons named",
      await p.evaluate(() =>
        [...document.querySelectorAll("button,a")].every(e =>
          (e.getAttribute("aria-label") || e.textContent || e.querySelector("img")?.alt || "").trim(),
        ),
      ),
    );
    const L = await p.evaluate(() => [...document.querySelectorAll("a")].map(a => a.getAttribute("href")));
    T(
      "links go somewhere",
      L.every(h => h && h != "#" && (!h.startsWith("#") || h == "#top" || h.length > 1)),
      L.join(" "),
    );
    T(
      "inner links exist",
      await p.evaluate(() =>
        [...document.querySelectorAll('a[href^="#"]')].every(a => document.querySelector(a.getAttribute("href"))),
      ),
    );
    await p.reload();
    await p.waitForTimeout(400);
    T("bag survives reload", (await p.txt("#count")) == "5");
    T("menu errors", !p.er.filter(e => !/ERR_ABORTED/.test(e)).length, p.er.join("|"));
    await p.context().close();
  }
  if (S.includes("track")) {
    const p = await open();
    await p.see("#stage");
    await p.tap("#tRun");
    const t0 = Date.now();
    let seen = [];
    while (Date.now() - t0 < 29000) {
      const s = await p.getAttribute("#stage", "data-s");
      if (seen.at(-1) != s) seen.push(s);
      if (s == "4") break;
      await p.waitForTimeout(300);
    }
    T("runs all five steps by itself", seen.join("") == "01234", seen);
    T("next is off at the end", await p.isDisabled("#tNext"));
    T("pickup words", /Ready for pickup/.test(await p.txt("#now")));
    await p.evaluate(() => document.querySelector('[data-mode="delivery"]').click());
    T("delivery words", /Out the door/.test(await p.txt("#now")));
    T("one scene showing", (await p.evaluate(() => document.querySelectorAll(".sc.on").length)) == 1);
    T(
      "all scenes loaded",
      await p.evaluate(() => [...document.querySelectorAll(".sc img")].every(i => i.naturalWidth > 0)),
    );
    T("tracker errors", !p.er.length, p.er.join("|"));
    await p.context().close();
  }
  if (S.includes("lang")) {
    const p = await open({ locale: "pt-BR" });
    T("starts in Portuguese", (await p.evaluate(() => document.documentElement.lang)) == "pt-BR");
    const left = await p.evaluate(() =>
      [...document.querySelectorAll("[data-t]")].filter(e => !e.textContent.trim()).map(e => e.dataset.t),
    );
    T("no empty words", !left.length, left);
    T(
      "no English left",
      !/(Order direct|Toppings|Get directions|Both dishes)/.test(
        await p.evaluate(() => document.querySelector("main").innerText),
      ),
    );
    for (const w of [320, 360, 390, 430, 1024]) {
      await p.setViewportSize({ width: w, height: 800 });
      await p.waitForTimeout(250);
      const o = await p.evaluate(() => [
        document.documentElement.scrollWidth,
        [...document.querySelectorAll("h2,h3,.btn,.opt,.top>button,.big,.seg")]
          .filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX != "auto")
          .map(e => e.className + ":" + e.textContent.slice(0, 18)),
      ]);
      T("PT fits " + w, o[0] <= w && !o[1].length, JSON.stringify(o));
    }
    await p.context().close();
  }
  if (S.includes("still")) {
    const p = await open({ reducedMotion: "reduce" });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 700) {
      await p.evaluate(y => scrollTo(0, y), y);
      await p.waitForTimeout(120);
    }
    T("nothing hidden", (await p.evaluate(() => document.querySelectorAll(".wait").length)) == 0);
    T(
      "no drifting layers",
      await p.evaluate(() =>
        [...document.querySelectorAll("[data-y],[data-r],.fav img")].every(e => !e.style.transform),
      ),
    );
    await p.see("#oTops", -370);
    await p.evaluate(() => document.querySelector('[data-top="ham"]').click());
    T("no flying pieces", (await p.evaluate(() => document.querySelectorAll(".fly").length)) == 0);
    await p.evaluate(() => document.querySelector('[data-b="size,0"]').click());
    await p.waitForTimeout(100);
    await p.see("#mouse");
    T("mouse is shown", await p.evaluate(() => document.querySelector("#mcv").width > 400));
    T("still errors", !p.er.length, p.er.join("|"));
    await p.context().close();
  }
  if (S.includes("broken")) {
    const p = await open({}, U, async p => p.route("**/media/**", r => r.abort()));
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 700) {
      await p.evaluate(y => scrollTo(0, y), y);
      await p.waitForTimeout(80);
    }
    await p.evaluate(() => {
      document.querySelector('[data-top="ham"]').click();
      document.querySelector('[data-b="size,0"]').click();
      document.querySelector("#bAdd").click();
    });
    T("orders work with no pictures", (await p.txt("#count")) == "1");
    T(
      "no script errors with no pictures",
      !p.er.filter(e => !/missing/.test(e)).length,
      p.er.filter(e => !/missing/.test(e)).join("|"),
    );
    await p.context().close();
    const c = await b.newContext({ javaScriptEnabled: true });
    const q = await c.newPage();
    let e2 = [];
    q.on("pageerror", e => e2.push(e.message));
    await q.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("blocked");
        },
      });
    });
    await q.goto(U);
    await q.waitForTimeout(400);
    T("works with storage blocked", !e2.length, e2.join("|"));
    await c.close();
  }
  if (S.includes("sizes")) {
    for (const [w, h] of [
      [320, 568],
      [360, 740],
      [375, 667],
      [390, 664],
      [390, 844],
      [430, 932],
      [844, 390],
      [600, 960],
      [768, 1024],
      [820, 1180],
      [1024, 768],
      [1180, 820],
      [1280, 720],
      [1440, 900],
      [1920, 1080],
      [2560, 1300],
    ]) {
      const m = w < 1100,
        p = await open({ viewport: { width: w, height: h }, hasTouch: m, isMobile: m, deviceScaleFactor: 1 });
      const o = await p.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
        [...document.querySelectorAll("h2,h3,.btn,.opt,.top>button,.big,.seg")]
          .filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX != "auto")
          .map(e => e.className + ":" + e.textContent.slice(0, 18)),
      ]);
      T(`fits ${w}x${h}`, o[0] <= w && !o[2].length, JSON.stringify(o));
      const s = await p.evaluate(() =>
        [...document.querySelectorAll("button,a.btn,.half button,input")]
          .filter(e => e.offsetParent && !e.closest("dialog") && e.id != "grab")
          .map(e => [e.getBoundingClientRect(), e])
          .filter(([r]) => r.width < 24 || r.height < 24)
          .map(([r, e]) => e.className + e.id + Math.round(r.width) + "x" + Math.round(r.height)),
      );
      T(`buttons big enough ${w}`, !s.length, s.slice(0, 4).join(" "));
      if (process.argv[3]) console.log(w, h, "screens", (o[1] / h).toFixed(1));
      await p.context().close();
    }
  }
  if (S.includes("a11y")) {
    const ax = fs.readFileSync(process.env.AXE, "utf8");
    for (const l of ["en-US", "pt-BR"]) {
      const p = await open({ locale: l });
      const H = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += 700) {
        await p.evaluate(y => scrollTo(0, y), y);
        await p.waitForTimeout(150);
      }
      await p.waitForTimeout(900);
      await p.addScriptTag({ content: ax });
      const r = await p.evaluate(() =>
        axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }),
      );
      T(
        "axe " + l,
        !r.violations.length,
        r.violations
          .map(
            v =>
              v.id +
              " x" +
              v.nodes.length +
              " " +
              v.nodes[0].target +
              " " +
              (v.nodes[0].any[0]?.message || "").slice(0, 120),
          )
          .join("\n   "),
      );
      await p.context().close();
    }
  }
  console.log(S.join(","), "passed", ok, "failed", bad);
  await b.close();
})();
