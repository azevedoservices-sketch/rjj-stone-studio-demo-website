/* Classic Pizza opening film. Plays each time the site is opened, then removes itself.
   It never asks: the screen fades up from black on the first picture and the film runs as soon as enough has arrived to play to the end.
   If the phone refuses to start a video by itself (Low Power Mode, some in-app browsers), the page draws the film itself (reel.js).
   With Reduce Motion on, a calmer cut plays: steady shots that dissolve into each other, no flying camera.
   Skip, scroll, Escape, a hopelessly slow connection or an error all lead to the ordinary homepage. */
(() => {
  const root = document.documentElement,
    box = document.getElementById("cpi");
  // watch it again: the link at the bottom of the page, or three quick taps on the logo
  const again = () => {
    history.replaceState(null, "", location.pathname + location.search);
    scrollTo({ top: 0, behavior: "instant" });
    location.reload();
  };
  let taps = [];
  document.addEventListener("click", e => {
    if (!e.target.closest) return;
    if (e.target.closest("[data-intro]")) return again();
    if (!e.target.closest("header a[href='#top']")) return;
    const n = performance.now();
    taps = taps.filter(q => n - q < 1100).concat(n);
    if (taps.length > 2) {
      taps = [];
      again();
    }
  });
  if (!root.classList.contains("cpi")) {
    box.remove();
    return;
  }
  __REEL__;
  __SOUND__;
  const FILMS = __FILMS__;
  const film = box.querySelector(".film"),
    video = box.querySelector("video"),
    skipButton = document.getElementById("cpiSkip"),
    soundButton = document.getElementById("cpiSound"),
    progress = box.querySelector(".ld");
  let lang = navigator.language;
  try {
    lang = JSON.parse(localStorage.getItem(__STORAGE_KEY__)).lang || lang;
  } catch {}
  const portuguese = /^pt/i.test(lang);
  skipButton.textContent = portuguese ? "Pular abertura" : "Skip intro";
  const soundText = soundButton.querySelector("span");
  const label = () => {
    soundText.textContent = portuguese ? "Som" : "Sound";
    soundButton.setAttribute(
      "aria-label",
      portuguese ? (video.muted ? "Ligar o som" : "Desligar o som") : video.muted ? "Turn sound on" : "Turn sound off",
    );
    soundButton.setAttribute("aria-pressed", String(!video.muted));
  };
  label();
  // the film is composed twice: once for wide screens, once for upright ones
  const shape = window.cpFilm ? cpFilm.k : innerWidth >= innerHeight ? "wide" : "tall",
    info = FILMS[shape];
  video.width = info.w;
  video.height = info.h;
  video.poster = info.poster;
  // Two ways to end. If the film's last picture is the homepage's own photograph (same), the film glides until both lie exactly on top of
  // each other and fades. Otherwise everything but the pizza dissolves first and the pizza glides onto the site's own.
  // In film time, in seconds: the surroundings dissolve (M), the glide (G), the site's words come in (ARRIVE), the film fades (E)
  const same = info.same,
    still = matchMedia("(prefers-reduced-motion:reduce)").matches,
    WALL = "#120a08", // the wall where it is darkest: what lies around the film while it glides
    M0 = 5.5,
    M1 = 6.25,
    G0 = same ? 5.1 : 5.85,
    G1 = same ? 6.2 : 6.72,
    ARRIVE = same ? 6.1 : 5.74,
    E0 = same ? 6.2 : 6.68,
    END = same ? 6.95 : 7.02;
  const veil = film.appendChild(document.createElement("i"));
  if (same) film.style.background = WALL;
  const clamp = x => Math.min(1, Math.max(0, x)),
    ease = (a, b, t) => {
      t = clamp((t - a) / (b - a));
      return t * t * t * (t * (6 * t - 15) + 10);
    };
  let clock = 0,
    last = 0,
    raf = 0,
    state = "wait",
    ended = false,
    shown = false,
    stall = 0,
    finished = false,
    filmUrl = "",
    watch = 0,
    ready = false,
    picture = video,
    playing = null,
    ownPlayer = false,
    ownPlayerFailed = false,
    was = -1;
  const others = () => [...document.body.children].filter(e => e !== box && !/^(SCRIPT|STYLE|DIALOG)$/.test(e.tagName));
  let held = [];
  const hold = () => {
    for (const e of others())
      if (!e.inert) {
        e.inert = true;
        held.push(e);
      }
  };
  const soundTime = () => (playing ? track.time() : video.paused ? null : video.currentTime);
  window.cpiAt = () => ({
    t: clock,
    by: playing ? "page" : "video",
    film: source.u,
    sound: video.muted ? null : soundTime(),
  });
  hold();
  document.addEventListener("DOMContentLoaded", () => {
    if (!finished) hold();
  });
  const target = () => {
    const h = document.getElementById("hero"),
      g = window.cpHero && cpHero.at();
    if (!h || !g || !g.R) return null;
    const r = h.getBoundingClientRect();
    return { x: r.left + g.cx, y: r.top + g.cy, r: g.R };
  };
  let plan = null;
  // geometry of one moment: glide a (0 film framing, 1 site framing), dissolve m (0 full picture, 1 pizza only)
  function geometry(p, a, m) {
    const s = p.s0 * Math.pow(p.s1 / p.s0, a),
      px = p.px + (p.g.x - p.px) * a,
      py = p.py + (p.g.y - p.py) * a,
      x = px - info.x * info.w * s,
      y = py - info.y * info.h * s,
      R = info.r * info.w * s,
      far = Math.hypot(Math.max(px, p.W - px), Math.max(py, p.H - py)) * 2;
    let rad = far * Math.pow((R * p.fm) / far, m),
      lim = 1e9;
    for (const [d, v] of [
      [px - x, x > 0.5],
      [x + info.w * s - px, x + info.w * s < p.W - 0.5],
      [py - y, y > 0.5],
      [y + info.h * s - py, y + info.h * s < p.H - 0.5],
    ])
      if (v && d < lim) lim = d;
    return { s, x, y, px, py, R, rad: Math.min(rad, lim), clean: rad <= lim };
  }
  function layout(t) {
    const W = box.clientWidth,
      H = box.clientHeight,
      g = target(),
      k = [W, H, g && [g.x, g.y, g.r]].join();
    if (!plan || plan.k != k) {
      const s0 = Math.max(W / info.w, H / info.h);
      // fill the screen, favouring the sign when the top or bottom must be trimmed
      plan = p = {
        k,
        W,
        H,
        g,
        s0,
        px: (W - info.w * s0) / 2 + info.x * info.w * s0,
        py: (H - info.h * s0) * info.focus + info.y * info.h * s0,
        near: !!g && !(same && still), // with Reduce Motion on the film just dissolves into the page
        g0: G0,
        fm: Math.min(
          1.45,
          Math.min(info.x * info.w, (1 - info.x) * info.w, info.y * info.h, (1 - info.y) * info.h) / (info.r * info.w) -
            0.02,
        ),
      };
      // start the glide only once the dissolve has passed every edge of the picture that the glide would uncover
      if (p.near) {
        p.s1 = g.r / (info.r * info.w);
        const ok = () => {
          for (let q = 5.4; q < END; q += 0.02) if (!geometry(p, ease(p.g0, G1, q), ease(M0, M1, q)).clean) return 0;
          return 1;
        };
        while (!same && p.g0 < 6.3 && !ok()) p.g0 += 0.03;
      } else {
        p.s1 = s0;
        p.g = { x: p.px, y: p.py };
      }
    }
    var p = plan;
    const m = p.near && !same ? ease(M0, M1, t) : 0,
      q = geometry(p, p.near ? ease(p.g0, G1, t) : 0, m);
    picture.style.transform = `translate(${q.x}px,${q.y}px) scale(${q.s})`;
    if (m > 0) {
      const i = `radial-gradient(circle ${q.rad.toFixed(1)}px at ${q.px.toFixed(1)}px ${q.py.toFixed(1)}px,#000 ${(52 + (111 / p.fm - 52) * m).toFixed(1)}%,#0000 100%)`;
      film.style.webkitMaskImage = i;
      film.style.maskImage = i;
      film.style.background = "none";
    } else if (same) {
      // where the glide uncovers an edge of the picture, it runs out softly into the dark; at the foot only a little, to keep the pan clear
      const edge = (to, d, soft) =>
        d > 0.5 && `linear-gradient(to ${to},${WALL} ${d}px,${WALL}00 ${d + Math.min(d * 1.5, soft)}px)`;
      veil.style.background = [
        edge("bottom", q.y, 160),
        edge("right", q.x, 160),
        edge("left", p.W - q.x - info.w * q.s, 160),
        edge("top", p.H - q.y - info.h * q.s, 24),
      ]
        .filter(Boolean)
        .join();
    } else {
      film.style.webkitMaskImage = film.style.maskImage = film.style.background = "";
    }
    // only one pizza is ever on screen: the site's own appears once the film's is exactly on top of it
    const cv = document.getElementById("cv");
    if (cv && !same) cv.style.opacity = p.near ? ease(G1 - 0.14, E0, t) : 1;
    film.style.opacity = 1 - (p.near ? ease(E0, END - 0.02, t) : ease(5.7, 6.6, t));
  }
  const showPizza = () => {
    const cv = document.getElementById("cv");
    if (cv) cv.style.opacity = "";
  };
  function arrive() {
    if (shown) return;
    shown = true;
    root.classList.add("cpi-in");
    box.querySelector(".ctl").style.opacity = 0;
    box.style.pointerEvents = "none";
  }
  function release() {
    for (const e of held) e.inert = false;
    held = [];
  }
  function done() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    clearInterval(pace);
    clearTimeout(watch);
    player && player.close();
    track.close();
    window.cpFilm && cpFilm.a && cpFilm.a.abort();
    const had = box.contains(document.activeElement);
    release();
    showPizza();
    video.pause();
    video.removeAttribute("poster");
    video.removeAttribute("src");
    video.load();
    if (filmUrl) URL.revokeObjectURL(filmUrl);
    box.remove();
    root.classList.remove("cpi");
    window.cpi = false;
    if (window.cpHero) cpHero.go();
    setTimeout(() => root.classList.remove("cpi-in"), 1300);
    removeEventListener("keydown", onKey, true);
    removeEventListener("wheel", onWheel);
    removeEventListener("touchstart", onTouchStart);
    removeEventListener("touchmove", onTouchMove);
    removeEventListener("resize", onResize);
    if (had) {
      const a = document.querySelector("header a");
      a && a.focus({ preventScroll: true });
    }
  }
  function leave() {
    if (state == "leave" || finished) return;
    state = "leave";
    cancelAnimationFrame(raf);
    showPizza();
    arrive();
    release();
    film.style.transition = "opacity .38s ease";
    film.style.opacity = 0;
    fadeSound();
    setTimeout(done, 400);
  }
  function fadeSound() {
    track.fade();
    const a = video.volume,
      t0 = performance.now(),
      q = () => {
        const u = clamp((performance.now() - t0) / 350);
        try {
          video.volume = a * (1 - u);
        } catch {}
        if (u < 1 && !finished) requestAnimationFrame(q);
      };
    q();
  }
  // Sound while the page draws the film itself. If there will be none, the button says so again.
  function soundOn() {
    track
      .play(() => clock)
      .catch(() => {
        track.stop();
        video.muted = true;
        label();
      });
  }
  // Keeps picture and sound together. A small difference: the picture follows the sound, too gently to be seen. A big one: the sound starts again where the picture is.
  function followSound() {
    const time = track.time();
    if (time == null || ended) return 0;
    if (Math.abs(time - clock) < 0.4) return (time - clock) * 0.12;
    track.startAt(clock);
    return 0;
  }
  function tick(now) {
    if (finished || state == "leave") return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (ended || (!playing && video.ended)) {
      ended = true;
      clock += dt;
    } else if (playing) {
      const s = playing.draw(clock + dt);
      if (s < 0) {
        stall += dt;
        if (stall > 4 || playing.bad) return leave();
      } else {
        stall = 0;
        clock += Math.max(dt * 0.5, dt + followSound());
        ended = s > 0;
      }
    } else {
      const c = video.currentTime;
      if (c > clock + 0.25 || c < clock - 0.25) clock = c;
      else clock += dt + (c - clock) * 0.12;
      // a film that has stopped moving is not worth waiting for: the page draws the rest of it, or else the visit goes on
      stall = c == was ? stall + dt : 0;
      was = c;
      if (stall > 0.5 && video.readyState > 2 && player && !ownPlayer && !ownPlayerFailed) carryOn();
      if (stall > (video.readyState < 3 ? 4 : 2.5)) return leave();
    }
    if (!window.cpiGot && buffered() > 0.98) window.cpiGot = true;
    if (clock >= ARRIVE) arrive();
    layout(clock);
    if (clock >= END) return done();
    raf = requestAnimationFrame(tick);
  }
  const begin = () => {
    if (state != "wait") return;
    state = "play";
    clearInterval(pace);
    clearTimeout(watch);
    fadeUp();
    progress.hidden = true;
    last = performance.now();
    raf = requestAnimationFrame(tick);
    if (playing && !video.muted) soundOn();
  };
  video.addEventListener("playing", begin, { once: true });
  video.addEventListener("ended", () => {
    ended = true;
  });
  const buffered = () => {
    try {
      return video.buffered.end(video.buffered.length - 1) / video.duration || 0;
    } catch {
      return 0;
    }
  };
  const notWaiting = () => finished || state != "wait";
  /* ---- getting the film ---- */
  let bytesIn = 0,
    waited = 0,
    seen = [[0, 0]];
  const type = u => (/mp4$/.test(u) ? "video/mp4" : "video/webm"),
    size = u => (/-calm/.test(u) ? info.calm : info.size)[/mp4$/.test(u) ? 0 : 1];
  async function load(q) {
    const r = await q.r;
    if (!r.ok) throw 0;
    let b;
    if (r.body && r.body.getReader) {
      const d = r.body.getReader(),
        L = [];
      for (;;) {
        const { done: z, value } = await d.read();
        if (z) break;
        L.push(value);
        player && player.push(value);
        bytesIn += value.length;
        progress.style.setProperty("--p", Math.min(1, bytesIn / size(q.u)));
      }
      b = new Blob(L, { type: type(q.u) });
    } else b = new Blob([await r.blob()], { type: type(q.u) });
    bytesIn = size(q.u);
    return b;
  }
  let source = window.cpFilm || null;
  if (!source) {
    const u = (info.src.find(z => video.canPlayType(z[1])) || info.src[0])[0];
    source = { u, r: fetch(u) };
    source.r.catch(() => {});
  }
  // our own player, for the moments a video will not do
  const playerCanvas = document.createElement("canvas");
  playerCanvas.width = info.w;
  playerCanvas.height = info.h;
  playerCanvas.setAttribute("aria-hidden", "true");
  const player =
    window.VideoDecoder && window.EncodedVideoChunk && /mp4$/.test(source.u)
      ? reel(size(source.u), playerCanvas)
      : null;
  const track = soundtrack(/-calm/.test(source.u) ? "intro-sound-calm.mp3" : "intro-sound.mp3");
  // fade up from black as soon as the first picture is there, and let it be seen for a beat before it moves
  let fadeUp;
  const fadedUp = new Promise(k => {
    fadeUp = () => {
      if (!box.classList.contains("up")) {
        box.classList.add("up");
        setTimeout(k, 350);
      }
    };
  });
  {
    const i = new Image();
    i.src = info.poster;
    (i.decode ? i.decode() : new Promise(k => (i.onload = k))).catch(() => {}).then(fadeUp);
    setTimeout(fadeUp, 1500);
  }
  // a dead or hopeless connection should not hold anyone up: judged on the speed of the last few seconds, never while the page is out of sight
  let speed = 0,
    startEarly = () => {};
  const pace = setInterval(() => {
    if (notWaiting() || document.hidden || (ready && !ownPlayer)) return;
    waited += 0.25;
    if (source.stream && !source.r) {
      bytesIn = buffered() * size(source.u);
      progress.style.setProperty("--p", bytesIn / size(source.u));
    }
    progress.hidden = waited < 3;
    if (!bytesIn) seen = [];
    seen.push([waited, bytesIn]);
    const [a, b] = seen[Math.max(0, seen.length - 13)],
      left = size(source.u) - bytesIn;
    speed = (bytesIn - b) / (waited - a || 1);
    if (left > 0 && ((waited >= 5.5 && waited + (speed > 0 ? left / speed : 99) > 16) || waited > 17)) return leave();
    // start while the rest is still on its way, if it will all be here in time
    if (source.stream && !source.r) {
      if (waited >= 0.5 && video.readyState > 2 && speed > 0 && (left / speed) * 1.25 < 5.4) startEarly(1);
    } else if (waited >= 1 && player && !ownPlayer && !ready && player.enough(speed)) draw();
  }, 250);
  const visible = () =>
    new Promise(k => {
      if (!document.hidden) return k();
      const f = () => {
        if (!document.hidden) {
          document.removeEventListener("visibilitychange", f);
          k();
        }
      };
      document.addEventListener("visibilitychange", f);
    });
  const fetchAll = async () => {
    const b = await load(source);
    if (finished) return;
    filmUrl = URL.createObjectURL(b);
    video.src = filmUrl;
    ready = window.cpiGot = true;
  };
  async function start() {
    if (source.stream && !source.r) {
      video.src = source.u;
      video.load();
      const ok = await new Promise(k => {
        startEarly = k;
        video.addEventListener("canplaythrough", () => k(1), { once: true });
        video.addEventListener("error", () => k(0), { once: true });
      });
      if (notWaiting() || ownPlayer || ownPlayerFailed) return;
      if (ok) {
        ready = true;
        return play();
      }
      source.r = source.get();
    }
    try {
      await fetchAll();
      if (finished) return;
    } catch (e) {
      if (finished) return;
      ownPlayerFailed = true;
      video.src = source.u; /* last resort: let the browser fetch it its own way */
    }
    ready = true;
    play();
  }
  let retriesLeft = 1;
  async function play() {
    await visible();
    await fadedUp;
    if (notWaiting() || ownPlayer) return;
    clearTimeout(watch);
    watch = setTimeout(refuse, ownPlayerFailed || !player ? 4500 : 1600);
    try {
      await video.play();
    } catch (e) {
      if (notWaiting() || ownPlayer) return;
      // a finished film is now and then turned down on the first try: offer it once more before anything else
      if (e.name != "NotAllowedError" && filmUrl && retriesLeft) {
        retriesLeft = 0;
        video.src = filmUrl;
        return play();
      }
      refuse();
    }
  }
  // the phone will not start a video by itself. Nobody is asked to tap: the page draws the film instead
  function refuse() {
    if (notWaiting() || ownPlayer) return;
    clearTimeout(watch);
    if (ownPlayerFailed || !player) return leave();
    video.pause();
    draw();
  }
  async function draw() {
    if (notWaiting() || ownPlayer || ownPlayerFailed) return;
    ownPlayer = true;
    const nap = () => new Promise(k => setTimeout(k, 60));
    let ok = 0;
    try {
      if (!filmUrl && !source.r) {
        video.removeAttribute("src");
        video.load();
        source.r = source.get();
        bytesIn = 0;
        seen = [];
        fetchAll().then(() => {
          if (!ownPlayer) play();
        }, leave);
      }
      while (!notWaiting() && !player.bad && !player.enough(speed)) await nap();
      if (!notWaiting()) {
        ok = await player.open();
        await visible();
        await fadedUp;
      }
    } catch {}
    if (notWaiting()) return player.close();
    if (ok) {
      showOwnPlayer();
      return begin();
    }
    ownPlayer = false;
    ownPlayerFailed = true;
    if (ready) play();
  }
  function showOwnPlayer() {
    playing = player;
    picture = playerCanvas;
    film.append(playerCanvas);
    video.style.opacity = 0;
    layout(clock);
  }
  // the video froze in the middle of the film, or the phone paused it: the page goes on from the same picture
  async function carryOn() {
    const waiting = () => state == "play" && stall && !player.bad;
    ownPlayer = true;
    const nap = () => new Promise(k => setTimeout(k, 5));
    let ok = 0;
    try {
      if (!source.r) {
        source.r = source.get();
        load(source).catch(() => {});
      }
      while (waiting() && !player.enough(0)) await nap();
      ok = waiting() && (await player.open());
      while (ok && waiting() && player.draw(clock) < 0) await nap();
    } catch {}
    if (finished) return;
    if (!ok || !waiting()) {
      ownPlayerFailed = true;
      return player.close();
    }
    video.pause();
    stall = 0;
    showOwnPlayer();
    if (!video.muted) soundOn();
  }
  video.addEventListener("error", () => {
    if (!notWaiting() && ready && !(filmUrl && retriesLeft)) refuse();
  });
  start();
  // find out now, silently, whether a video may start by itself, so that no time is lost on one that may not
  try {
    const t = document.createElement("video"),
      no = f => e => {
        if (e.name == "NotAllowedError") f();
      };
    t.muted = true;
    t.playsInline = true;
    t.play().catch(no(() => (player ? refuse() : video.play().catch(no(refuse)))));
  } catch {}
  const onResize = () => {
    if (!finished && state != "leave") layout(clock);
  };
  addEventListener("resize", onResize);
  layout(0);
  skipButton.onclick = leave;
  soundButton.onclick = () => {
    video.muted = !video.muted;
    video.volume = 1;
    label();
    if (video.muted) track.stop();
    else if (playing) soundOn();
    else if (state == "wait") track.wake().catch(() => {});
  };
  const onKey = e => {
    if (e.key == "Escape") {
      e.preventDefault();
      leave();
    } else if (state != "leave" && (/^(Arrow|Page|Home|End)/.test(e.key) || (e.key == " " && !box.contains(e.target))))
      e.preventDefault();
  };
  addEventListener("keydown", onKey, true);
  // The page keeps its own scrollbar, so nothing shifts when the film ends; scrolling is caught here instead.
  // a deliberate scroll means "take me to the site"
  let wy = 0,
    ty = null;
  const onWheel = e => {
      if (state != "leave") e.preventDefault();
      wy += Math.abs(e.deltaY);
      if (wy > 80) leave();
    },
    onTouchStart = e => {
      ty = e.touches[0].clientY;
    },
    onTouchMove = e => {
      if (ty != null && Math.abs(e.touches[0].clientY - ty) > 90) leave();
    };
  addEventListener("wheel", onWheel, { passive: false });
  addEventListener("touchstart", onTouchStart, { passive: true });
  addEventListener("touchmove", onTouchMove, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (finished) return;
    if (document.hidden) {
      video.pause();
      track.pause();
    } else {
      last = performance.now();
      track.resume();
      if (!ended && state == "play" && !playing) video.play().catch(leave);
    }
  });
})();
