// intro playback contact sheet: node ci.js name width height scale touch times...
const ROOT = require("path").resolve(__dirname, "../..");
require("fs").mkdirSync(ROOT + "/scratch/i", { recursive: true });
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");
const D = process.env.DIST ? require("path").resolve(process.env.DIST) + "/" : ROOT + "/v2/dist/",
  T = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".jpg": "image/jpeg",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".webp": "image/webp",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
    ".json": "application/json",
  };
const srv = http.createServer((q, r) => {
  const u = q.url.split("?")[0],
    f = D + (u == "/" ? "index.html" : u.slice(1));
  if (!fs.existsSync(f)) {
    r.writeHead(404, { "content-type": "text/plain" });
    return r.end();
  }
  const b = fs.readFileSync(f),
    h = { "content-type": T[path.extname(f)], "accept-ranges": "bytes" },
    m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || "");
  if (m) {
    const a = +m[1],
      z = m[2] ? +m[2] : b.length - 1;
    r.writeHead(206, { ...h, "content-range": `bytes ${a}-${z}/${b.length}`, "content-length": z - a + 1 });
    r.end(b.subarray(a, z + 1));
  } else {
    r.writeHead(200, { ...h, "content-length": b.length });
    r.end(b);
  }
});
module.exports = { srv, D };
if (require.main === module)
  srv.listen(0, async () => {
    const [, , n, w, h, s, touch, ...ts] = process.argv,
      O = ROOT + "/scratch/i/";
    fs.mkdirSync(O, { recursive: true });
    const b = await chromium.launch(),
      p = await b.newPage({
        viewport: { width: +w, height: +h },
        deviceScaleFactor: +s,
        hasTouch: touch == "1",
        isMobile: touch == "1",
      }),
      err = [];
    p.on("pageerror", e => err.push(e.message));
    p.on("console", m => m.type() == "error" && err.push(m.text()));
    await p.goto(`http://localhost:${srv.address().port}/`, { waitUntil: "commit" });
    await p
      .waitForFunction(() => document.querySelector("#cpi video")?.currentTime > 0, { timeout: 15000 })
      .catch(() => err.push("never played"));
    const t0 = await p.evaluate(() => performance.now() - document.querySelector("#cpi video").currentTime * 1000);
    let i = 0;
    for (const t of ts) {
      await p.waitForFunction(([t0, t]) => performance.now() - t0 >= t * 1000, [t0, +t], {
        polling: "raf",
        timeout: 20000,
      });
      const st = await p.evaluate(() => {
        const v = document.querySelector("#cpi video");
        return v ? v.currentTime.toFixed(2) : "gone";
      });
      await p.screenshot({ path: `${O}${n}_${i++}.png` });
      process.stdout.write(`${t}:${st} `);
    }
    console.log(n, "errors", err.length, err.slice(0, 3).join("|"));
    await b.close();
    srv.close();
  });
