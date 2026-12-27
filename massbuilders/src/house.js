// The house next to the quote form. It uses the same film as the opening: each answer puts the next layer on.
import { createPlayer, pacing, SHAPES, STEP } from './player.js';

const SAYS = ['Fill this in and the house goes up.', 'Weather layer on.', 'Windows and doors in.', 'Roof on.', 'Siding up. Ready to send.', 'And this one is real. We built it.'];

export function openHouse(box, { media, moving, soft }) {
  const $ = (s) => box.querySelector(s), first = $('.first'), sharp = $('.sharp'), says = $('figcaption');
  let canvas = $('canvas'), layer = 0, sent = false, play = null, near = false, plain = false, busy = false, last = 0, s = 0, v = 0, rest = -1, painted = false, f = STEP;
  const road = pacing('wide', (p) => p * STEP, 5, { calm: 0.35 }), goal = () => road.of(layer + 1);
  const tell = () => { says.textContent = SAYS[sent ? 5 : layer]; box.classList.toggle('sent', sent); };

  function show(i) {
    if (!moving) { first.src = media(`still-${i}-w.webp`); return; }
    if (rest === i) return; rest = i; const src = media(`still-${i}-w.webp`), m = new Image(); m.src = src;
    m.decode().then(() => { if (rest === i) { sharp.src = src; return sharp.decode().catch(() => 0).then(() => { if (rest === i) sharp.classList.add('on'); }); } }, () => 0);
  }
  function load() {
    const pane = canvas.parentElement, need = Math.max(pane.clientWidth / SHAPES.wide.w, pane.clientHeight / SHAPES.wide.h) * SHAPES.wide.w * Math.min(devicePixelRatio || 1, 3); // dots of the screen the whole picture covers
    play = createPlayer(canvas, { shape: 'wide', media, need, reach: 6, soft, plain, thin: true, onready: wake, onlost: () => { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; plain = true; load(); wake(); } }); canvas = play.canvas; play.run(near);
  }
  function tick(t) {
    busy = false; if (!near || document.hidden) { last = 0; return; }
    const took = last ? (t - last) / 1000 : 0, dt = last ? Math.min(0.05, took) : 1 / 60, w = 3.4, gap = s - goal(), j = v + w * gap, e = Math.exp(-w * dt); last = t; s = goal() + (gap + j * dt) * e; v = (v - w * j * dt) * e;
    const still = Math.abs(s - goal()) < 0.0006 && Math.abs(v) < 0.004; if (still) { s = goal(); v = 0; }
    if (!still && took) play.took(took);
    f = still ? (layer + 1) * STEP : road.at(s) * STEP; const exact = play.show(f, true);
    if (exact && !painted) { painted = true; canvas.classList.add('on'); }
    if (still && exact) { last = 0; show(layer + 1); } else { if (!still && rest >= 0) { rest = -1; sharp.classList.remove('on'); } wake(); }
  }
  function wake() { if (!busy && near && play) { busy = true; requestAnimationFrame(tick); } }

  s = goal(); tell();
  if (moving) new IntersectionObserver(([e]) => { near = e.isIntersecting; last = 0; if (near && !play) load(); else play?.run(near); wake(); }, { rootMargin: '300px 0px' }).observe(box);
  document.addEventListener('visibilitychange', () => { play?.again(); wake(); });
  return {
    set(n) { if (n === layer && !sent) return; layer = n; sent = false; tell(); if (moving) wake(); else show(n + 1); },
    done() { sent = true; tell(); },
    get layer() { return layer; }, get f() { return f; }, get play() { return play; },
  };
}
