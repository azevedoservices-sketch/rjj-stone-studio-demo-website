// small.js [folder] [name filter]: tap Small in the pizza builder. Is a small pizza on screen, how fast, in the situations a real phone meets?
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");
const D = path.resolve(process.argv[2] || path.join(__dirname, "../dist")) + "/",
  only = process.argv[3] || "";
const T = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".png": "image/png",
};
let rule = () => 0;
const srv = http.createServer((q, r) => {
    const u = q.url.split(/[?#]/)[0],
      f = D + (u == "/" ? "index.html" : u.slice(1)),
      k = (new URL(q.url, "http://x").searchParams, q.headers["x-case"] || "0");
    const m = (R[k] || (() => 0))(u);
    if (m == "hang") return;
    if (m == "fail" || !fs.existsSync(f)) {
      r.writeHead(m == "fail" ? 503 : 404);
      return r.end();
    }
    const b = fs.readFileSync(f);
    r.writeHead(200, {
      "content-type": T[path.extname(f)] || "text/plain",
      "content-length": b.length,
      "cache-control": "no-store",
    });
    r.end(b);
  }),
  R = {};
// what the pan shows: size from where the pan ends, pizza from how much of it is not dark pan
const look = () => {
  const c = document.querySelector("#pan canvas:last-child");
  if (!c || !c.width) return "nothing";
  const x = c.getContext("2d"),
    w = c.width,
    u = w / 480,
    a = (dx, dy) => x.getImageData(Math.round(w / 2 + dx * u), Math.round(w / 2 + dy * u), 1, 1).data;
  let lit = 0,
    n = 0,
    big = 0;
  for (let i = 0; i < 48; i++) {
    const t = (i * Math.PI) / 24;
    for (const r of [30, 60, 90, 120]) {
      const p = a(r * Math.cos(t), r * Math.sin(t));
      n++;
      if (p[0] > 95 && p[3] > 200) lit++;
    }
    const p = a(196 * Math.cos(t), 196 * Math.sin(t));
    if (p[3] > 200 && p[0] > 95) big++;
  }
  return lit / n < 0.5 ? "empty pan" : big > 24 ? "large pizza" : "small pizza";
};
(async () => {
  await new Promise(k => srv.listen(0, k));
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }),
    U = `http://localhost:${srv.address().port}/`;
  let id = 0,
    bad = 0;
  const go = async (name, { mbps, rtt = 70, rule, act, quick, taps = ["0"], ms = 9000 } = {}) => {
    if (only && !name.includes(only)) return;
    const k = String(++id),
      c = await b.newContext({
        viewport: { width: 390, height: 664 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        extraHTTPHeaders: { "x-case": k },
      });
    let phase = 0;
    R[k] = u => (rule ? rule(u, phase) : 0);
    const p = await c.newPage(),
      d = await c.newCDPSession(p);
    await d.send("Network.enable");
    const net = o =>
      d.send("Network.emulateNetworkConditions", {
        offline: !!o,
        latency: mbps ? rtt : 0,
        downloadThroughput: mbps ? mbps * 125000 : -1,
        uploadThroughput: -1,
      });
    if (mbps) await net();
    await p.goto(U, { waitUntil: "commit" });
    await p
      .waitForSelector("#cpiSkip", { timeout: 20000 })
      .then(() => p.waitForTimeout(400))
      .then(() => p.evaluate(() => document.getElementById("cpiSkip")?.click()))
      .catch(() => {});
    await p.waitForFunction(
      () => document.querySelector('[data-b="size,0"]') && !document.getElementById("cpi"),
      null,
      { timeout: 40000 },
    );
    await p.evaluate(() => document.querySelector("#build").scrollIntoView({ behavior: "instant" }));
    if (!quick) await p.waitForTimeout(2500);
    phase = 1;
    if (act == "offline") await net(1);
    const t0 = Date.now();
    for (const z of taps) {
      await p.evaluate(z => document.querySelector(`[data-b="${z}"],[data-b="size,${z}"]`).click(), z);
      await p.waitForTimeout(120);
    }
    const want = taps.filter(z => /^\d$/.test(z)).pop() == "1" ? "large pizza" : "small pizza";
    let v,
      t = null,
      saw = new Set();
    while (Date.now() - t0 < ms) {
      v = await p.evaluate(look);
      saw.add(v);
      if (v == want && t == null) t = Date.now() - t0;
      if (v != want) t = null;
      if (t != null && Date.now() - t0 - t > 1500) break;
      await p.waitForTimeout(60);
    }
    const ok = v == want && t < 1200 && !saw.has("empty pan");
    if (!ok) bad++;
    console.log(
      (ok ? "ok    " : "WRONG ") + name.padEnd(50),
      v == want ? `right after ${t} ms` : `still showing: ${v}`,
      saw.has("empty pan") ? "(empty pan seen)" : "",
    );
    await c.close();
  };
  const isS = u => /\/s_/.test(u);
  const J = [
    () => go("good wifi"),
    () => go("good wifi, tapped straight away", { quick: 1 }),
    () => go("phone data 5 Mbps, tapped straight away", { mbps: 5, quick: 1 }),
    () => go("weak signal 1.5 Mbps, tapped straight away", { mbps: 1.5, rtt: 150, quick: 1, ms: 14000 }),
    () => go("small picture fails to download", { rule: u => (isS(u) ? "fail" : 0) }),
    () => go("small picture never arrives", { rule: u => (isS(u) ? "hang" : 0) }),
    () => go("page left open, then signal lost, new sauce too", { act: "offline", taps: ["sauce,pesto", "0"] }),
    () =>
      go("page left open, then files refused", {
        rule: (u, f) => (f && /media/.test(u) ? "fail" : 0),
        taps: ["cheese,extra", "0"],
      }),
    () => go("toppings picture never arrives", { rule: u => (/tops/.test(u) ? "hang" : 0) }),
    () => go("every builder picture fails", { rule: u => (/\/(s|l)_|tops/.test(u) ? "fail" : 0) }),
    () => go("small, large, small quickly", { taps: ["0", "1", "0"] }),
    () => go("small then back to large", { taps: ["0", "1"] }),
  ];
  for (let i = 0; i < J.length; i += 4)
    await Promise.all(
      J.slice(i, i + 4).map(f =>
        f().catch(e => {
          bad++;
          console.log("WRONG ", e.message.split("\n")[0]);
        }),
      ),
    );
  console.log(bad ? bad + " wrong" : "all right");
  await b.close();
  srv.closeAllConnections?.();
  srv.close();
})();
