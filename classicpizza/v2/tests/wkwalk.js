// drives WebKitGTK through WebDriver: node wk.js name w h times...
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
    await go("#build", 40);
    await ex(() => {
      document.querySelector('[data-top="bacon"]').click();
    });
    await W(1600);
    await shot();
    await ex(() => {
      document.querySelector('[data-b="size,0"]').click();
      document.querySelector('[data-b="sauce,pesto"]').click();
    });
    await W(1600);
    await shot();
    for (const q of ["#menu", "#brasil", ".dir", "#story", "#mouse"]) (await go(q), await shot());
    await ex(() => document.querySelector("#bAdd").click());
    await go("#track");
    for (let k = 0; k < 5; k++) {
      await W(900);
      if (k == 1 || k == 2 || k == 3 || k == 4) await shot();
      await ex(() => document.querySelector("#tNext").click());
    }
    await go("#places", 60);
    await shot();
    console.log(
      await ex(() =>
        JSON.stringify({
          w: [document.documentElement.scrollWidth, innerWidth],
          errors: EE,
          bag: document.querySelector("#count").textContent,
          step: document.querySelector("#stage").dataset.s,
        }),
      ),
    );
  } catch (e) {
    console.log("ERR", e.message, log.slice(-600));
  } finally {
    if (S) await call("DELETE", S).catch(() => {});
    d.kill("SIGTERM");
    srv.close();
    setTimeout(() => process.exit(), 500);
  }
});
