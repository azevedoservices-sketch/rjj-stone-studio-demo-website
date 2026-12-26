// The opening. It plays a rendered film, one picture per step of the scroll. The visitor's device draws nothing in 3D:
// pictures are fetched ahead, unpacked off the main thread, and the scroll only picks which one to show.
// `p` is the chapter, 0 to 6. Whole numbers are chapters at rest.
export const LAST = 120, STEP = 20, CHAPTERS = 6;
// the moving pictures are 70% of these sizes. Whenever the film rests, a finer one (still-*) fades in on top
const MOVING = 0.7, SHAPES = { wide: { w: 1600, h: 900, x: 0.65, photo: [776, 82, 588, 784] }, tall: { w: 900, h: 1200, x: 0.42, photo: [0, 0, 900, 1200] } };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), span = (x, a, b) => clamp((x - a) / (b - a));
const abs = Math.abs;

// Keeps a window of unpacked pictures around the current one and never holds more than it needs.
export function createPlayer(canvas, { url, w, h, reach = 8, onready }) {
  const g = canvas.getContext('2d', { alpha: false }), packed = new Array(LAST + 1), asked = new Set(), open = new Map(), opening = new Set();
  canvas.width = w; canvas.height = h;
  let at = 0, dir = 1, on = false, dead = false, drawn = '', loading = 0;
  const pinned = (n) => n % STEP === 0, near = (n) => { const d = (n - at) * dir; return d >= -reach && d <= reach * 1.5; };

  // a thin version of the whole film first (every 4th picture), then the pictures around the reader
  const worth = (n) => (pinned(n) ? abs(n - at) * 0.1 : n % 4 === 0 ? 20 + abs(n - at) * 0.5 : abs(n - at) < 34 ? 40 + abs(n - at) : Infinity);
  function fetchMore() {
    while (on && !dead && loading < 6) {
      let best = -1, b = Infinity; for (let n = 0; n <= LAST; n++) if (!asked.has(n) && worth(n) < b) { b = worth(n); best = n; }
      if (best < 0) return;
      const n = best; asked.add(n); loading++;
      get(url(n)).then((x) => { packed[n] = x; }, () => setTimeout(() => asked.delete(n), 4000)).then(() => { loading--; unpack(); fetchMore(); });
    }
  }
  async function get(u) {
    try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return await r.blob(); } catch { const m = new Image(); m.src = u; await m.decode(); return m; }
  }
  function unpack() {
    if (dead) return;
    for (const [n, b] of open) if (!pinned(n) && !near(n)) { b.close?.(); open.delete(n); }
    const todo = []; for (let n = 0; n <= LAST; n++) if (packed[n] && !open.has(n) && !opening.has(n) && (near(n) || pinned(n))) todo.push(n);
    todo.sort((a, b) => abs(a - at) - abs(b - at));
    for (const n of todo.slice(0, Math.max(0, 3 - opening.size))) {
      opening.add(n);
      Promise.resolve(packed[n] instanceof Blob ? createImageBitmap(packed[n]) : packed[n]).then((b) => {
        opening.delete(n); if (dead || !(near(n) || pinned(n))) { b.close?.(); return; }
        open.set(n, b); if (abs(n - at) < 5) onready?.(); unpack();
      }, () => { opening.delete(n); packed[n] = null; });
    }
  }
  return {
    get held() { return open.size; }, get got() { return packed.filter(Boolean).length; },
    run(v) { on = v; fetchMore(); },
    // shows moment `f`. `soft` blends the two nearest pictures. Says whether it had the exact picture.
    show(f, soft) {
      if (abs(f - at) > 0.02) dir = f > at ? 1 : -1;
      at = f; fetchMore(); unpack();
      let a = Math.floor(f), b = Math.ceil(f); while (a >= 0 && !open.has(a)) a--; while (b <= LAST && !open.has(b)) b++;
      const A = open.get(a), B = open.get(b); if (!A && !B) return false;
      const k = !A ? 1 : !B || a === b ? 0 : (f - a) / (b - a), mix = soft && A && B && b - a <= 4 && k > 0.03 && k < 0.97, id = mix ? `${a}/${b}/${k.toFixed(2)}` : `${k > 0.5 ? b : a}`;
      if (id !== drawn) { g.globalAlpha = 1; g.drawImage(mix || k <= 0.5 ? A : B, 0, 0, w, h); if (mix) { g.globalAlpha = k; g.drawImage(B, 0, 0, w, h); } drawn = id; }
      return Number.isInteger(f) ? open.has(f) : b - a === 1;
    },
    close() { dead = true; for (const b of open.values()) b.close?.(); open.clear(); },
  };
}

export function openFilm(film, { media, calm }) {
  const $ = (s) => film.querySelector(s), stage = $('.stage'), canvas = $('canvas'), beats = [...film.querySelectorAll('.beat')], steps = [...film.querySelectorAll('.line button')], line = $('.line'), fill = $('.line i'), dim = $('.dim'), real = $('.real'), sharp = $('.sharp'), snow = $('.flakes');
  const touch = matchMedia('(pointer: coarse)').matches, END = CHAPTERS + 0.3;
  let shape = '', play = null, top = 0, run = 1, p = 0, f = 0, on = true, busy = false, last = 0, chapter = -1, ride = 0, painted = false, stillFor = -1, stillOk = false, over = false;
  film.classList.replace('still', 'live');

  const chapterAt = (y) => { const u = clamp((y - top) / run) * END; if (u >= CHAPTERS) return CHAPTERS; const i = Math.floor(u), q = span(u - i, i ? 0.15 : 0.03, 0.85); return i + q * (1 - (1 - q) * (1 - 2 * q) * 0.55); };
  const pictureAt = (p) => (p < 5 ? p * STEP : 5 * STEP + STEP * span(p, 5, 5.68));
  const name = (n) => media(`film/${shape[0]}${String(n).padStart(3, '0')}.webp`);

  function measure() {
    const W = stage.clientWidth, H = stage.clientHeight, s = W / H < 1 ? 'tall' : 'wide', S = SHAPES[s];
    top = film.getBoundingClientRect().top + scrollY; run = Math.max(1, film.offsetHeight - H);
    if (s !== shape) { play?.close(); shape = s; stillFor = -1; painted = false; canvas.classList.remove('on'); play = createPlayer(canvas, { url: name, w: S.w * MOVING, h: S.h * MOVING, reach: s === 'tall' ? 6 : 8, onready: wake }); play.run(on && document.readyState === 'complete'); }
    // where the photo sits, so it lands exactly on the building in the last picture
    const k = Math.max(W / S.w, H / S.h), x = (W - S.w * k) * S.x, y = (H - S.h * k) / 2 + canvas.offsetTop, [a, b, c, d] = S.photo;
    Object.assign(real.style, { left: x + a * k + 'px', top: y + b * k + 'px', width: c * k + 'px', height: d * k + 'px' });
    wake();
  }

  // once the picture rests on a chapter, a finer version of the same picture fades in over it
  function settle(i) {
    if (i > 5) return;
    if (stillFor !== i) { stillFor = i; stillOk = false; const src = media(`still-${i}-${shape[0]}.webp`), m = new Image(); m.src = src; m.decode().then(() => { if (stillFor === i) { sharp.src = src; sharp.decode().catch(() => 0).then(() => { if (stillFor === i) { stillOk = true; wake(); } }); } }, () => 0); }
  }

  function tick(t) {
    busy = false; if (!on || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(50, t - last) : 16; last = t;
    const want = chapterAt(scrollY), gap = want - p;
    if (abs(gap) > 1.6 && !ride) p = want; else p += gap * (1 - Math.exp(-dt / (touch ? 55 : 90)));
    const still = abs(want - p) < 0.0012; if (still) p = want;
    const goal = pictureAt(p), was = f; f = still ? f + (Math.round(goal) - f) * (abs(Math.round(goal) - f) < 0.01 ? 1 : 1 - Math.exp(-dt / 60)) : goal;
    const exact = play.show(f, abs(f - was) < 1.3), i = Math.round(p), rest = still && exact && f === i * STEP;
    if (!painted && exact) { painted = true; canvas.classList.add('on'); }
    if (abs(p - i) < 0.3) settle(i);
    const top_ = rest && stillOk && stillFor === i && i < 6; if (top_ !== over) { over = top_; sharp.classList.toggle('on', over); }
    const photo = span(p, 5.7, 5.94); real.style.opacity = photo; dim.style.opacity = photo; fill.style.transform = `scaleX(${p / CHAPTERS})`;
    beats.forEach((b, n) => b.classList.toggle('on', abs(p - n) < (n ? 0.3 : 0.2)));
    snow.classList.toggle('off', p > 0.7); line.classList.toggle('off', p > 5.7);
    if (i !== chapter) { chapter = i; steps.forEach((b, n) => (n + 1 === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); }
    if (!still || f !== Math.round(goal) || !exact) wake(); else last = 0;
  }
  function wake() { if (!busy && on && play) { busy = true; requestAnimationFrame(tick); } }

  // the timeline: travels through the film to a chapter instead of jumping
  const spot = (i) => top + (run * (i === CHAPTERS ? CHAPTERS + 0.12 : i)) / END;
  function travel(i) {
    const from = scrollY, to = spot(i), ms = 700 + 420 * Math.min(4, abs(i - p)), t0 = performance.now(); cancelAnimationFrame(ride);
    const go = (t) => { const k = clamp((t - t0) / ms), e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; scrollTo(0, from + (to - from) * e); ride = k < 1 ? requestAnimationFrame(go) : 0; }; ride = requestAnimationFrame(go);
  }
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, () => { cancelAnimationFrame(ride); ride = 0; }, { passive: true });
  steps.forEach((b, n) => { b.onclick = () => travel(n + 1); });
  beats.forEach((b, n) => b.addEventListener('focusin', () => { if (!b.classList.contains('on')) scrollTo(0, spot(n)); }));

  measure(); p = chapterAt(scrollY); f = pictureAt(p);
  if (document.readyState !== 'complete') addEventListener('load', () => { measure(); play.run(on); }, { once: true });
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; last = 0; film.classList.toggle('away', !on); play.run(on && document.readyState === 'complete'); wake(); }).observe(stage);
  // phone address bars change the height while scrolling: only a real change of size counts
  let w0 = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (innerWidth !== w0 || abs(innerHeight - h0) > 130) { w0 = innerWidth; h0 = innerHeight; measure(); } });
  calm.addEventListener?.('change', (e) => { if (e.matches) { on = false; play.close(); film.classList.replace('live', 'still'); } });
  return { get p() { return p; }, get f() { return f; }, get want() { return chapterAt(scrollY); }, get play() { return play; }, get sharp() { return over; }, spot };
}
