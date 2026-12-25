// wkbag.js name w h : Safari's engine. Does the page keep its place when a window opens and closes, and do the phone layouts hold?
const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch/i", { recursive: true });
const { spawn } = require("child_process"),
  { srv } = require("./ci_v2.js"),
  fs = require("fs");
const [, , name, w, h, ...ts] = process.argv,
  O = ROOT + "/scratch/i/";
srv.listen(0, async () => {
  const port = 4400 + Math.floor(Math.random() * 400),
    env = {
      ...process.env,
      WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: "1",
      WEBKIT_DISABLE_DMABUF_RENDERER: "1",
      LIBGL_ALWAYS_SOFTWARE: "1",
      HTTPS_PROXY: "",
      HTTP_PROXY: "",
      http_proxy: "",
      https_proxy: "",
      XDG_RUNTIME_DIR: ROOT + "/scratch/xdg",
    };
  fs.mkdirSync(env.XDG_RUNTIME_DIR, { recursive: true, mode: 0o700 });
  const d = spawn("xvfb-run", ["-a", "-s", "-screen 0 2600x1500x24", "WebKitWebDriver", "--port=" + port], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  d.stderr.on("data", x => (log += x));
  d.stdout.on("data", x => (log += x));
  await new Promise(r => setTimeout(r, 2500));
  const call = async (m, p, b) => {
    const r = await fetch(`http://127.0.0.1:${port}${p}`, {
      method: m,
      body: b ? JSON.stringify(b) : undefined,
      headers: { "content-type": "application/json" },
    });
    const j = await r.json();
    if (j.value && j.value.error) throw new Error(j.value.error + " " + j.value.message);
    return j.value;
  };
  let S;
  try {
    const s = await call("POST", "/session", {
      capabilities: {
        alwaysMatch: {
          "webkitgtk:browserOptions": {
            binary: "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser",
            args: ["--automation"],
          },
        },
      },
    });
    S = "/session/" + s.sessionId;
    console.log(s.capabilities.browserName, s.capabilities.browserVersion);
    const ex = (f, ...a) =>
      call("POST", S + "/execute/sync", { script: `return (${f}).apply(null,arguments)`, args: a });
    await call("POST", S + "/window/rect", { width: +w, height: +h });
    await call("POST", S + "/timeouts", { pageLoad: 20000 });
    await call("POST", S + "/url", { url: `http://localhost:${srv.address().port}/#build` }).catch(e =>
      console.log("nav", e.message),
    );
    const W = ms => new Promise(r => setTimeout(r, ms));
    await W(1500);
    await ex(() => {
      window.EE = [];
      addEventListener("error", e => EE.push(e.message || (e.target && e.target.src)), true);
    });
    let i = 0;
    const shot = async () =>
        fs.writeFileSync(
          `${O}${name}_${String(i++).padStart(2, "0")}.png`,
          Buffer.from(await call("GET", S + "/screenshot"), "base64"),
        ),
      go = async (q, o) => {
        await ex(
          (q, o) => {
            const e = document.querySelector(q);
            scrollTo({ top: e.getBoundingClientRect().top + scrollY - 80 + o, behavior: "instant" });
          },
          q,
          o || 0,
        );
        await W(1500);
      };
    let ok = 0,
      all = 0;
    const T = (n, c, x = "") => {
      all++;
      ok += !!c;
      console.log(c ? "ok  " : "BAD ", n, x);
    };
    await ex(() => {
      document.querySelector("#cpiSkip")?.click();
      const s = document.createElement("style");
      s.textContent = "html:has(dialog[open]){overflow:hidden}";
      document.head.append(s); /* this engine reports a mouse, so the phone rule is switched on by hand */
    });
    await W(1200);
    for (const [q, b] of [
      ["#brasil", "#openBag"],
      ["#story", "#openBag"],
      [".favs", ".fav button"],
    ]) {
      await go(q);
      const a = await ex(() => Math.round(scrollY));
      await ex(b => document.querySelector(b).click(), b);
      await W(500);
      const o = await ex(() => [Math.round(scrollY), document.querySelectorAll("dialog[open]").length]);
      if (q != "#story") await shot();
      await ex(() => document.querySelector("dialog[open] [data-close]").click());
      await W(400);
      const c = await ex(() => Math.round(scrollY));
      T("keeps its place " + q + " " + b, a == o[0] && a == c && o[1] == 1, [a, o[0], c].join(" "));
    }
    await ex(() => {
      document.querySelector("#bAdd").click();
      document.querySelector("#mouseAdd").click();
    });
    await W(300);
    await ex(() => document.querySelector("#openBag").click());
    await W(700);
    await shot();
    const B = await ex(() => {
      const l = document.querySelector("#bagL"),
        f = document.querySelector("#bagF");
      return [
        l.scrollHeight - l.clientHeight > 12,
        f.classList.contains("under"),
        f.getBoundingClientRect().bottom <= innerHeight + 1,
      ];
    });
    T("bag: buttons on screen, soft edge only when there is more", B[0] == B[1] && B[2], B.join(" "));
    await ex(() => document.querySelector("dialog[open] [data-close]").click());
    const E0 = await ex(() => document.querySelector("#build .line").getBoundingClientRect().bottom + scrollY);
    let worst = -1e9;
    for (let y = E0 - 900; y < E0 - 60; y += 60) {
      await ex(y => scrollTo({ top: y, behavior: "instant" }), y);
      worst = Math.max(
        worst,
        await ex(() =>
          innerWidth > 860
            ? -99
            : document.querySelector(".pan").getBoundingClientRect().bottom -
              document.querySelector("#build .total").getBoundingClientRect().top,
        ),
      );
    }
    T("pizza never slides under the price bar", worst < 0, Math.round(worst) + " px");
    await ex(y => scrollTo({ top: y, behavior: "instant" }), E0 - 480);
    await W(900);
    await shot();
    await ex(() => document.querySelector("[data-lang=pt]").click());
    await go(".slips", -20);
    await shot();
    const r = await ex(() =>
      [...document.querySelectorAll(".slip")].map(e =>
        [...e.querySelectorAll("b")].map(b => Math.round(b.getBoundingClientRect().top)).join(),
      ),
    );
    T("receipt prices line up", r[0] == r[1], r.join(" | "));
    await go("#pl", -20);
    await shot();
    const z = await ex(() => [
      document.documentElement.scrollWidth,
      innerWidth,
      EE.length,
      getComputedStyle(document.documentElement).webkitTextSizeAdjust || "",
    ]);
    T("nothing wider than the screen, no errors", z[0] <= z[1] && !z[2], z.join(" "));
    console.log(ok + " of " + all + " right");
  } catch (e) {
    console.log("ERR", e.message, log.slice(-600));
  } finally {
    if (S) await call("DELETE", S).catch(() => {});
    d.kill("SIGTERM");
    srv.close();
    setTimeout(() => process.exit(), 500);
  }
});
