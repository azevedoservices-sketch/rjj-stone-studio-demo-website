// The opening: the scroll moves through a rendered film. player.js draws it, this file decides which moment to show.
// `p` is the chapter, 0 to 6. Whole numbers are chapters at rest.
// When the page opens, a shot plays by itself first: the camera comes down from the night sky to where the film starts (intro.js says when).
import { createPlayer, pacing, LEAD, SHAPES, STEP } from './player.js';

export const CHAPTERS = 6;
const HOLD = 0.045, PHOTO = 5.68; // the last bit of scroll keeps the photo still; the film itself ends at PHOTO
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), span = (x, a, b) => clamp((x - a) / (b - a)), abs = Math.abs;
const pictureAt = (p) => (p < 5 ? p * STEP : 5 * STEP + STEP * span(p, 5, PHOTO));

// starts gently, then takes its time to settle
const arrive = (x) => 1 - (1 - x ** 1.6) ** 3;

export function openFilm(film, { media, calm, soft, opening }) {
  const $ = (s) => film.querySelector(s), stage = $('.stage'), beats = [...film.querySelectorAll('.beat')], steps = [...film.querySelectorAll('.line button')], line = $('.line'), fill = $('.line i'), dim = $('.dim'), real = $('.real'), sharp = $('.sharp'), snow = $('.flakes'), poster = $('.poster');
  const touch = matchMedia('(pointer: coarse)').matches, paces = {};
  let canvas = $('canvas'), shape = '', play = null, pace = null, plain = false, begun = false, top = 0, run = 1, on = true, busy = false, last = 0, chapter = -1, ride = 0, painted = false, stillFor = -1, stillOk = false, over = false;
  let p = 0, v = 0, f = 0, goal = 0, seen = -1, heading = 1, idle = 0, held = -1, need = 0;
  let lead = opening ? -LEAD : 0, rollAt = 0, rollFor = 0, hurry = false; // the opening shot: how many pictures before the film we are
  film.classList.replace('still', 'live');

  const chapterAt = (y) => { const u = clamp((y - top) / run) / (1 - HOLD), q = u >= 1 ? CHAPTERS : pace.at(u), i = Math.round(q); return abs(q - i) < 0.004 ? i : q; };
  const go = () => play.run(on && begun);

  function measure() {
    const W = stage.clientWidth, H = stage.clientHeight, s = W / H < 1 ? 'tall' : 'wide', S = SHAPES[s];
    top = film.getBoundingClientRect().top + scrollY; run = Math.max(1, film.offsetHeight - H);
    const k = Math.max(W / S.w, H / S.h); need = S.w * k * Math.min(devicePixelRatio || 1, 3); // how many dots of this screen the whole picture covers
    if (s !== shape) { play?.close(); shape = s; stillFor = -1; pace = paces[s] ??= pacing(s, pictureAt, CHAPTERS, { calm: 0.33, rest: 1.35, first: 0.5, width: 0.11 }); load(); } else play.fit(need);
    // where the photo sits, so it lands exactly on the building in the last picture
    const x = (W - S.w * k) * S.x, y = (H - S.h * k) / 2 + canvas.offsetTop, [a, b, c, d] = S.photo;
    Object.assign(real.style, { left: x + a * k + 'px', top: y + b * k + 'px', width: c * k + 'px', height: d * k + 'px' });
    wake();
  }
  function load() {
    painted = false; canvas.classList.remove('on');
    play = createPlayer(canvas, { shape, media, need, reach: 6, soft, plain, lead: lead < 0, onready: wake, onlost: () => { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; plain = true; load(); wake(); } }); canvas = play.canvas; // a lost graphics chip: carry on without it
    if (!play.lead) lead = 0; // plain pictures have no opening shot
    go();
  }

  // once the picture rests on a chapter, a finer version of the same picture fades in over it
  function settle(i) {
    if (i > 5 || stillFor === i) return;
    stillFor = i; stillOk = false; const src = media(`still-${i}-${shape[0]}.webp`), m = new Image(); m.fetchPriority = 'high'; m.src = src;
    m.decode().then(() => { if (stillFor === i) { sharp.src = src; sharp.decode().catch(() => 0).then(() => { if (stillFor === i) { stillOk = true; wake(); } }); } }, () => 0);
  }

  // Where the film should be. If someone stops just short of a chapter, the film glides on to it by itself,
  // and then waits there until the scroll has caught up.
  function aim() {
    const y = chapterAt(scrollY); if (seen < 0) seen = y; if (y !== seen) { heading = y > seen ? 1 : -1; seen = y; }
    const i = heading > 0 ? Math.ceil(y) : Math.floor(y);
    if (idle && !ride && i < CHAPTERS && abs(i - y) < 0.26) held = i;
    if (held >= 0 && ((held - y) * heading <= 0 || abs(held - y) > 0.3)) held = held === y ? held : -1;
    if (held < 0) return y; if (idle) return held;
    return heading > 0 ? Math.max(y, Math.min(p, held)) : Math.min(y, Math.max(p, held));
  }

  function tick(t) {
    busy = false; if (!on || document.hidden) { last = 0; return; }
    const took = last ? (t - last) / 1000 : 0, dt = last ? Math.min(0.05, took) : 1 / 60; last = t; goal = aim();
    const gap = p - goal;
    if (abs(gap) > 1.6 && !ride) { p = goal; v = 0; } else { // a damped spring: starts and stops without a jerk, never overshoots
      // gliding on to a chapter is slower, but it takes over at the speed the film already has
      const quick = touch ? 26 : 15, w = held >= 0 && idle ? clamp(abs(v) / Math.max(abs(gap), 1e-4), 4.6, quick) : quick, j = v + w * gap, e = Math.exp(-w * dt), x = (gap + j * dt) * e;
      if (x * gap <= 0) { p = goal; v = 0; } else { v = (v - w * j * dt) * e; p = goal + x; }
    }
    if (lead < 0) { // the opening shot runs by the clock. Scrolling away, or any sign of impatience, brings the film in at once
      if (rollAt) lead = -LEAD * (1 - arrive(clamp((t - rollAt) / rollFor)));
      if (hurry || p > 0.03) { rollAt = 0; lead *= Math.exp(-dt / 0.07); }
      if (lead > -0.004) { lead = 0; rollAt = 0; play.opened(); }
    }
    const still = !lead && abs(goal - p) < 0.0012 && abs(v) < 0.02; if (still) { p = goal; v = 0; }
    const aimed = pictureAt(p) + lead, was = f, whole = Math.round(aimed); f = still ? f + (whole - f) * (abs(whole - f) < 0.01 ? 1 : 1 - Math.exp(-dt / 0.09)) : aimed;
    if (!still && took) play.took(took);
    const exact = play.show(f, abs(f - was) < 1.3), i = Math.round(p), rest = still && exact && f === i * STEP;
    if (!painted && exact) { painted = true; canvas.classList.add('on'); }
    if (abs(p - i) < 0.3) settle(i);
    const fine = rest && stillOk && stillFor === i && i < 6; if (fine !== over) { over = fine; sharp.classList.toggle('on', over); }
    const photo = span(p, 5.7, 5.94), eased = photo * photo * (3 - 2 * photo); real.style.opacity = eased; dim.style.opacity = eased; fill.style.transform = `scaleX(${p / CHAPTERS})`;
    beats.forEach((b, n) => b.classList.toggle('on', abs(p - n) < (n ? 0.3 : 0.2)));
    snow.classList.toggle('off', p > 0.7); line.classList.toggle('off', p > 5.7);
    if (i !== chapter) { chapter = i; steps.forEach((b, n) => (n + 1 === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); }
    if (!still || f !== whole || !exact) wake(); else last = 0;
  }
  function wake() { if (!busy && on && play) { busy = true; requestAnimationFrame(tick); } }

  // the timeline: travels through the film to a chapter instead of jumping
  const spot = (i) => top + run * (i >= CHAPTERS ? 1 - HOLD / 2 : pace.of(i) * (1 - HOLD));
  function travel(i) {
    const from = scrollY, to = spot(i), ms = 900 + 520 * Math.min(4, abs(i - p)), t0 = performance.now(); cancelAnimationFrame(ride);
    const step = (t) => { const k = clamp((t - t0) / ms), e = k * k * k * (k * (6 * k - 15) + 10); scrollTo(0, from + (to - from) * e); ride = k < 1 ? requestAnimationFrame(step) : 0; }; ride = requestAnimationFrame(step);
  }
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, () => { cancelAnimationFrame(ride); ride = 0; }, { passive: true });
  steps.forEach((b, n) => { b.onclick = () => travel(n + 1); });
  beats.forEach((b, n) => b.addEventListener('focusin', () => { if (!b.classList.contains('on')) scrollTo(0, spot(n)); }));

  measure(); p = goal = chapterAt(scrollY); f = pictureAt(p);
  // the film starts to load as soon as the first picture is on screen
  const begin = () => { if (!begun) { begun = true; go(); wake(); } }; if (lead < 0) begin(); else { poster.decode().then(begin, begin); setTimeout(begin, 4000); }
  if (document.readyState !== 'complete') addEventListener('load', measure, { once: true });
  let quiet = 0; addEventListener('scroll', () => { idle = 0; clearTimeout(quiet); quiet = setTimeout(() => { idle = 1; wake(); }, 140); wake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { play.again(); wake(); });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; last = 0; film.classList.toggle('away', !on); go(); wake(); }).observe(stage);
  // phone address bars change the height while scrolling: only a real change of size counts
  let w0 = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (innerWidth !== w0 || abs(innerHeight - h0) > 130) { w0 = innerWidth; h0 = innerHeight; measure(); } });
  calm.addEventListener?.('change', (e) => { if (e.matches) { on = false; play.close(); film.classList.replace('live', 'still'); } });
  return {
    get p() { return p; }, get f() { return f; }, get want() { return aim(); }, get play() { return play; }, get sharp() { return over; }, spot,
    // the opening shot: can it play here, is its first picture on screen with the rest at hand, play it over `ms`, or (0) go straight to the film
    get rolls() { return lead < 0 && play.lead; }, get ready() { return lead < 0 && painted && play.mapped && play.has(-LEAD, 0); },
    roll(ms) { if (ms && lead < 0) { rollAt = performance.now(); rollFor = ms; } else if (lead) { lead = 0; rollAt = 0; play.opened(); } wake(); },
    hurry() { hurry = true; wake(); },
  };
}
