// own.js safari|chrome [scenario]: the film must start by itself even where the phone refuses to start a video, and nobody is ever asked to tap.
// safari = WebKitGTK (Safari's engine), chrome = Electron (Chrome's engine with the same MP4 decoder a phone has; ELECTRON=path to its folder).
// The page is served with small changes that imitate the phone, and at the speed of the connection.
const path = require("path"),
  fs = require("fs"),
  http = require("http"),
  { spawn } = require("child_process");
const ROOT = path.resolve(__dirname, "../.."),
  D = ROOT + "/v2/dist/",
  OUT = ROOT + "/scratch/own/";
fs.mkdirSync(OUT, { recursive: true });
const [, , engine = "safari", only = ""] = process.argv,
  W = +(process.env.W || 430),
  H = +(process.env.H || 850);
const REFUSE = `for(const e of['mousedown','pointerdown','touchend'])addEventListener(e,()=>{window.TAP=1},true);HTMLMediaElement.prototype._p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){return window.TAP?this._p():Promise.reject(new DOMException('x','NotAllowedError'))};`;
const IPHONE = `HTMLVideoElement.prototype.webkitPresentationMode='inline';`; // how the page recognises an iPhone
const CALM = `{const m=matchMedia;window.matchMedia=q=>/reduced-motion/.test(q)?{matches:true,addEventListener(){},addListener(){}}:m.call(window,q)};`;
const HANG = `HTMLMediaElement.prototype.play=function(){return new Promise(()=>{})};`;
const NODEC = `delete window.VideoDecoder;window.VideoDecoder=undefined;`;
const BADDEC = `if(window.VideoDecoder)VideoDecoder.isConfigSupported=async()=>({supported:false});`;
const SC = {
  normal: { say: "a phone that allows it", by: "video" },
  refused: { say: "Low Power Mode, autoplay refused", js: REFUSE, by: "page" },
  hangs: { say: "the phone never answers", js: HANG, by: "page" },
  slow: { say: "phone data 5 Mbps", mbps: 5, by: engine == "safari" ? "page" : "video" },
  weak: { say: "weak signal 3 Mbps", mbps: 3, by: engine == "safari" ? "page" : "video" },
  refusedslow: { say: "Low Power Mode on 5 Mbps", js: REFUSE, mbps: 5, by: "page" },
  calm: { say: "Reduce Motion", js: CALM, by: "video", any: 1, film: "-calm" },
  calmrefused: { say: "Reduce Motion and Low Power Mode", js: CALM + REFUSE, by: "page", film: "-calm" },
  freezes: {
    say: "the video starts, then freezes",
    js: `{const g=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime');Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{get(){return Math.min(g.get.call(this),1.4)},set(x){g.set.call(this,x)}})}`,
    by: "freeze",
  },
  freezesearly: {
    say: "the video starts, then freezes at once",
    js: `{const g=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime');Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{get(){return Math.min(g.get.call(this),0.2)},set(x){g.set.call(this,x)}})}`,
    by: "freeze",
  },
  interrupted: {
    say: "the phone pauses the video in the middle",
    js: `addEventListener('DOMContentLoaded',()=>{const i=setInterval(()=>{const v=document.querySelector('#cpi video');if(!v||v.currentTime>4){clearInterval(i);v&&v.pause()}},50)});`,
    by: "freeze",
  },
  oldphone: { say: "older phone in Low Power Mode, cannot draw it either", js: REFUSE + NODEC, by: "site" },
  baddecoder: { say: "slow data and a decoder that refuses", js: BADDEC, mbps: 5, by: "video" },
  soundnormal: { say: "a phone that allows it, Sound tapped", by: "video", tap: 1 },
  sound: { say: "Low Power Mode, Sound tapped", js: REFUSE, by: "page", tap: 1 },
  soundagain: { say: "Low Power Mode, Sound on, off and on", js: REFUSE, by: "page", tap: 3 },
  soundcalm: { say: "Reduce Motion, Low Power, Sound tapped", js: CALM + REFUSE, by: "page", film: "-calm", tap: 1 },
  soundlost: { say: "Sound tapped, the sound file is missing", js: REFUSE, by: "page", tap: 1, lost: /mp3$/ },
};
const T = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
// runs in the page: notes the film time, who shows it, and small copies of the picture
const SPY = `{window.L={start:0,max:0,by:'site',film:'',asked:0,err:[],gap:0,pics:[],snd:0};addEventListener('error',e=>L.err.push(e.message));addEventListener('unhandledrejection',e=>L.err.push('promise '+(e.reason&&e.reason.message)));let l=0,ln=0;const s=document.createElement('canvas');s.width=54;s.height=96;const want=[.5,1.5,2.5,3.5,4.5,5.3];
const f=n=>{const b=document.getElementById('cpi');if(b&&window.cpiAt){if([...b.querySelectorAll('button')].some(q=>/play|ver a/i.test(q.textContent)))L.asked++;const a=cpiAt();if(a.t>.02){if(!L.start){L.start=Math.round(n);L.by=a.by;L.film=a.film}else L.gap=Math.max(L.gap,Math.abs((a.t-l)-(n-ln)/1000));L.max=Math.max(L.max,a.t);L.still=(n-L.start)/1000-L.max;const v=b.querySelector('video');if(a.t>3.5&&a.t<6.6){const on=document.getElementById('cpiSound').getAttribute('aria-pressed')=='true';L.snd=on?1:2;if(on)L.lag=Math.max(L.lag||0,a.sound==null||a.by=='video'&&(v.error||v.readyState<3)?99:Math.abs(a.sound-a.t))}
if(want.length&&a.t>=want[0]){const g=s.getContext('2d',{willReadFrequently:true}),c=a.by=='page'?b.querySelector('canvas'):v;try{g.drawImage(c,0,0,54,96);L.pics.push([a.by=='page'?a.t:v.currentTime,[...g.getImageData(0,0,54,96).data].filter((_,i)=>i%4<3)])}catch(e){}want.shift()}}l=a.t;ln=n}requestAnimationFrame(f)};requestAnimationFrame(f)}`;
const later = ms => new Promise(r => setTimeout(r, ms));
function serve(sc) {
  let wait = Promise.resolve(); // one line for everything, like a phone's connection
  const send = (r, b) => {
    if (!sc.mbps) return r.end(b);
    const n = 16384;
    for (let i = 0; i < b.length; i += n) {
      const c = b.subarray(i, i + n);
      wait = wait
        .then(() => later(c.length / (sc.mbps * 125)))
        .then(() => {
          r.destroyed || r.write(c);
          if (i + n >= b.length) r.end();
        });
    }
  };
  return new Promise(k => {
    const s = http.createServer((q, r) => {
      const u = q.url.split("?")[0],
        f = D + (u == "/" ? "index.html" : u.slice(1));
      if (!fs.existsSync(f) || (sc.lost && sc.lost.test(f))) {
        r.writeHead(404);
        return r.end();
      }
      let b = fs.readFileSync(f);
      if (u == "/")
        b = Buffer.from(
          b
            .toString()
            .replace(
              "<head>",
              "<head><script>" + (engine == "safari" ? IPHONE : "") + (sc.js || "") + SPY + "</script>",
            ),
        );
      const m = engine == "chrome" && /bytes=(\d+)-(\d*)/.exec(q.headers.range || ""),
        h = { "content-type": T[path.extname(f)] || "text/plain" };
      if (m) {
        const a = +m[1],
          z = m[2] ? +m[2] : b.length - 1;
        r.writeHead(206, {
          ...h,
          "accept-ranges": "bytes",
          "content-range": `bytes ${a}-${z}/${b.length}`,
          "content-length": z - a + 1,
        });
        send(r, b.subarray(a, z + 1));
      } else {
        r.writeHead(200, { ...h, "content-length": b.length });
        send(r, b);
      }
    });
    s.listen(0, () => k(s));
  });
}
const quiet = { HTTPS_PROXY: "", HTTP_PROXY: "", http_proxy: "", https_proxy: "" };
async function safari(url, sc, name) {
  const port = 4200 + Math.floor(Math.random() * 700),
    X = OUT + "xdg" + port;
  fs.mkdirSync(X, { recursive: true, mode: 0o700 });
  const d = spawn("xvfb-run", ["-a", "-s", "-screen 0 1700x1100x24", "WebKitWebDriver", "--port=" + port], {
    env: {
      ...process.env,
      ...quiet,
      WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: "1",
      WEBKIT_DISABLE_DMABUF_RENDERER: "1",
      LIBGL_ALWAYS_SOFTWARE: "1",
      XDG_RUNTIME_DIR: X,
    },
    stdio: "ignore",
    detached: true,
  });
  await later(2500);
  const call = async (m, p, b) => {
    const j = await (
      await fetch(`http://127.0.0.1:${port}${p}`, { method: m, body: b ? JSON.stringify(b) : undefined })
    ).json();
    if (j.value && j.value.error) throw Error(j.value.message);
    return j.value;
  };
  let S;
  try {
    const q = await call("POST", "/session", {
      capabilities: {
        alwaysMatch: {
          "webkitgtk:browserOptions": {
            binary: "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser",
            args: ["--automation"],
          },
          pageLoadStrategy: "none",
        },
      },
    });
    S = "/session/" + q.sessionId;
    await call("POST", S + "/window/rect", { width: W, height: H });
    await call("POST", S + "/url", { url });
    return await follow(
      f => call("POST", S + "/execute/sync", { script: f, args: [] }),
      async n =>
        fs.writeFileSync(
          `${OUT}${engine}_${name}_${n}.png`,
          Buffer.from(await call("GET", S + "/screenshot"), "base64"),
        ),
      sc,
      async () => {
        const e = await call("POST", S + "/element", { using: "css selector", value: "#cpiSound" });
        await call("POST", S + `/element/${Object.values(e)[0]}/click`, {});
      },
    );
  } finally {
    if (S) await call("DELETE", S).catch(() => {});
    try {
      process.kill(-d.pid);
    } catch {}
  }
}
async function chrome(url, sc, name) {
  const { _electron } = require("playwright"),
    app = await _electron.launch({
      executablePath: process.env.ELECTRON + "/dist/electron",
      args: [
        "--no-sandbox",
        "--disable-gpu",
        "--autoplay-policy=no-user-gesture-required",
        path.join(__dirname, "own_window.js"),
      ],
      env: { ...process.env, ...quiet, DISPLAY: process.env.DISPLAY, OWN_URL: url, OWN_W: String(W), OWN_H: String(H) },
    });
  try {
    const p = await app.firstWindow();
    return await follow(
      f => p.evaluate(`(()=>{${f}})()`),
      n => p.screenshot({ path: `${OUT}${engine}_${name}_${n}.png` }),
      sc,
      () => p.click("#cpiSound"),
    );
  } finally {
    await app.close();
  }
}
async function follow(ex, shot, sc, tap) {
  const t0 = Date.now();
  let shots = [1, 3, 5.6],
    n = 0,
    r;
  while (Date.now() - t0 < 30000) {
    await later(90);
    r = JSON.parse(
      await ex(
        `return JSON.stringify({on:!!document.getElementById('cpi'),ready:!!document.querySelector('header'),t:window.cpiAt?cpiAt().t:0,s:!!document.querySelector('#cpiSound:not([hidden])')})`,
      ).catch(() => '{"on":true,"t":0}'),
    );
    if (r.ready && !r.on) break;
    if (shots.length && r.t >= shots[0] && !sc.tap) {
      shots.shift();
      await shot(n++);
    }
    if (sc.tap && r.t > 1.2 && r.s) {
      sc.tap--;
      await tap();
    }
  }
  await later(1500);
  await shot("site");
  return JSON.parse(
    await ex(
      `const o={...L,end:getComputedStyle(document.querySelector('.hero h1')).opacity,left:!!document.getElementById('cpi'),inert:document.querySelectorAll('[inert]').length};return JSON.stringify(o)`,
    ),
  );
}
(async () => {
  let bad = 0;
  for (const [name, sc] of Object.entries(SC)) {
    if (only && !only.split(",").includes(name)) continue;
    const s = await serve(sc),
      tapped = sc.tap;
    let r;
    try {
      r = await (engine == "safari" ? safari : chrome)(`http://localhost:${s.address().port}/`, sc, name);
    } catch (e) {
      r = { err: [e.message], pics: [] };
    }
    s.closeAllConnections();
    s.close();
    const plays = r.max > 6.8,
      ok =
        !r.asked &&
        !r.err.length &&
        !r.left &&
        r.end == 1 &&
        !r.inert &&
        (sc.by == "site"
          ? !r.start
          : sc.by == "freeze"
            ? plays && r.still < 1.6 // the page takes over within a moment and shows the rest
            : plays &&
              (r.by == sc.by || (!/refused/i.test(sc.say) && (!sc.js || sc.any))) &&
              /* where a video is allowed, whichever is ready first may show it */ (!sc.film ||
                r.film.includes(sc.film)) &&
              (!tapped || (sc.lost ? r.snd == 2 : r.snd == 1 && r.lag < 0.25)));
    if (!ok) bad++;
    fs.writeFileSync(`${OUT}${engine}_${name}.json`, JSON.stringify(r.pics));
    console.log(
      ok ? "ok   " : "FAIL ",
      sc.say.padEnd(52),
      sc.by == "site" && !r.start
        ? "goes straight to the site"
        : `shown by the ${r.by}, starts at ${(r.start / 1000).toFixed(1)} s, runs ${(r.max || 0).toFixed(1)} s, largest hiccup ${Math.round(r.gap * 1000)} ms`,
      sc.by == "freeze" ? `stood still for ${r.still.toFixed(1)} s` : "",
      r.asked ? "ASKED TO PLAY" : "",
      tapped
        ? r.snd == 1
          ? r.lag < 90
            ? `sound on, never more than ${Math.round(r.lag * 1000)} ms from the picture`
            : "THE BUTTON SAYS ON BUT IT IS SILENT"
          : r.snd == 2
            ? "sound would not play, and the button says so"
            : "sound button missing"
        : "",
      r.err.join(" | "),
    );
  }
  console.log(bad ? bad + " wrong" : "all right");
  process.exit(bad ? 1 : 0);
})();
