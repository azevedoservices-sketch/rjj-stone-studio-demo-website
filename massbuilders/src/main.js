import { openFilm } from './film.js';
import { openIntro } from './intro.js';
import { openHouse } from './house.js';
import { rows } from './rows.js';
import { count, feet } from './deckfacts.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const media = (n) => 'media/' + n;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = Math.min(innerWidth, innerHeight) < 700;
const film = $('.film'), bar = $('.bar');

/* menu */
const nav = $('#nav'), menu = $('.menu');
const setMenu = (v) => { nav.classList.toggle('open', v); menu.setAttribute('aria-expanded', v); menu.firstElementChild.textContent = v ? 'Close' : 'Menu'; };
menu.onclick = () => setMenu(!nav.classList.contains('open'));
nav.onclick = (e) => e.target.closest('a') && setMenu(false);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
new IntersectionObserver(([e]) => bar.classList.toggle('clear', e.isIntersecting), { rootMargin: '-72% 0px 0px 0px' }).observe($('.hero')); // see-through over the opening, solid as soon as it starts to move up
const links = $$('a', nav), spots = links.map((a) => $(a.hash));
const here = new IntersectionObserver((l) => l.forEach((e) => { const a = links[spots.indexOf(e.target)]; if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }), { rootMargin: '-45% 0px -54% 0px' });
spots.forEach((x) => here.observe(x));

/* Moving around. Links inside the page cross-fade to their target instead of racing past everything in between. */
function morph(act, before, after) {
  if (!document.startViewTransition || calm.matches || document.hidden) { act(); return Promise.resolve(); }
  before?.();
  const t = document.startViewTransition(act); t.ready.catch(() => 0);
  return t.finished.catch(() => 0).then(() => after?.());
}
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.hash.length < 2) return;
  const to = document.getElementById(a.hash.slice(1)); if (!to) return;
  e.preventDefault();
  morph(() => {
    if (location.hash === a.hash) to.scrollIntoView(); else location.hash = a.hash;
    if (a.classList.contains('skip')) { to.tabIndex = -1; to.focus({ preventScroll: true }); }
  });
});
if (!calm.matches) {
  document.documentElement.classList.add('moves');
  // things that arrive together follow each other in, a beat apart
  const seen = new IntersectionObserver((l) => { let i = 0; l.forEach((e) => { if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.style.setProperty('--d', e.isIntersecting ? Math.min(i++, 5) * 0.09 + 's' : '0s'); e.target.classList.add('in'); seen.unobserve(e.target); } }); }, { rootMargin: '0px 0px -9% 0px' });
  $$('[data-in]').forEach((e) => seen.observe(e));
}

/* the opening */
const moving = !calm.matches && !navigator.connection?.saveData && 'createImageBitmap' in window && !/[?&]still\b/.test(location.search), lab = /[?&]lab\b/.test(location.search), soft = /[?&]chip=(\w+)/.exec(location.search)?.[1]; // lab and chip are for the tests
const root = document.documentElement, titled = root.classList.contains('opening'); let opening = null; // first.js put the title card up
if (moving) { opening = openFilm(film, { media, calm, soft, opening: titled && scrollY < 6 }); if (lab) window.__film = opening; }
if (titled) { const i = openIntro(root, opening); if (lab) window.__intro = i; }
const house = openHouse($('.house'), { media, moving, soft }); if (lab) window.__house = house;

/* checks */
const boxes = $$('.check input');
const tally = () => { const n = boxes.filter((b) => b.checked).length; $('.tally b').textContent = n; $('.tally i').style.transform = `scaleX(${n / boxes.length})`; };
boxes.forEach((b) => { b.onchange = tally; }); tally();
async function copy(text, button, done) {
  const was = button.dataset.was ??= button.textContent;
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text }); t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    try { ok = document.execCommand('copy'); } catch { /* no copy here */ }
    t.remove(); button.focus({ preventScroll: true });
  }
  button.textContent = ok ? done : 'Couldn’t copy'; setTimeout(() => { button.textContent = was; }, 2200);
}
$('#copy-checks').onclick = (e) => copy('Six checks before hiring a contractor in Colorado\n\n' + $$('.check li').map((li, i) => `${i + 1}. ${$('label', li).textContent.trim()}\n${$('div > p', li).textContent.trim()}${$('div a', li) ? '\n' + $('div a', li).href : ''}`).join('\n\n'), e.currentTarget, 'Copied');

/* work */
const jobs = JSON.parse($('#jobs').textContent), kinds = $$('.kinds button'), walls = $$('.jobs li');
kinds.forEach((b) => { b.onclick = () => {
  kinds.forEach((k) => k.setAttribute('aria-pressed', k === b));
  morph(() => {
    walls.forEach((li) => li.classList.add('in'));
    const show = walls.filter((li) => b.dataset.k === 'all' || li.dataset.k === b.dataset.k), wall = rows(show.length);
    walls.forEach((li) => { const i = show.indexOf(li); li.hidden = i < 0; if (i >= 0) li.className = wall[i] + ' in'; });
  });
}; });
const viewer = $('.viewer'), strip = $('.strip'), tell = $('.viewer .nav span');
let thumb = null;
const at = () => Math.round(strip.scrollLeft / (strip.clientWidth || 1));
const label = () => { const [a, b] = $$('.viewer .nav button'), n = strip.children.length, i = at(); tell.textContent = `${i + 1} of ${n}`; a.disabled = i === 0; b.disabled = i === n - 1; a.style.opacity = a.disabled ? 0.4 : 1; b.style.opacity = b.disabled ? 0.4 : 1; };
const step = (d) => strip.scrollTo({ left: clamp(at() + d, 0, strip.children.length - 1) * strip.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
const tag = (e, v) => { if (e) e.style.viewTransitionName = v; };
// a photo grows out of its place in the wall, and goes back there when closed
$$('[data-job]').forEach((b) => { b.onclick = async () => {
  const j = jobs[b.dataset.job]; $('#v-t').textContent = j.t; thumb = $('img', b);
  const figures = j.p.map((n, i) => {
    const f = document.createElement('figure'), m = new Image(); m.src = media(`${n}-1200.webp`); m.alt = `${j.t}, photo ${i + 1} of ${j.p.length}${j.n ? ': ' + j.n[i].toLowerCase() : ''}`; f.append(m);
    if (j.n) f.append(Object.assign(document.createElement('figcaption'), { textContent: j.n[i] })); return f;
  });
  const big = $('img', figures[0]); await Promise.race([big.decode().catch(() => 0), new Promise((k) => setTimeout(k, 600))]);
  if (viewer.open) return;
  morph(() => { tag(thumb, ''); strip.replaceChildren(...figures); viewer.classList.toggle('one', j.p.length < 2); viewer.showModal(); strip.scrollLeft = 0; label(); tag(big, 'photo'); }, () => tag(thumb, 'photo'), () => tag(big, ''));
}; });
function shut() {
  if (!viewer.open) return;
  const big = at() === 0 ? $('img', strip) : null;
  morph(() => { tag(big, ''); viewer.close(); if (big) tag(thumb, 'photo'); }, () => tag(big, 'photo'), () => tag(thumb, ''));
}
strip.addEventListener('scroll', label, { passive: true });
$$('[data-go]').forEach((b) => { b.onclick = () => step(+b.dataset.go); });
viewer.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
viewer.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
$$('dialog').forEach((d) => { const end = d === viewer ? shut : () => d.close(); $('.x', d).onclick = end; d.addEventListener('click', (e) => { if (e.target === d) end(); }); });

/* deck sketch */
const view = $('.view'), knobs = $('.knobs'), dims = $$('.dim', view), names = { board: { cedar: 'cedar boards', grey: 'grey boards', walnut: 'walnut boards' }, rail: { white: 'white railing with black balusters', black: 'black metal railing', cable: 'cable railing', none: 'no railing' }, stairs: { left: 'stairs on the left', middle: 'stairs in the middle', right: 'stairs on the right', none: 'no stairs' } };
const read = () => { const d = new FormData(knobs); return { width: +d.get('width'), depth: +d.get('depth'), height: +d.get('height'), board: d.get('board'), rail: d.get('rail'), stairs: d.get('stairs') }; };
let D = null, deckText = '', deckBusy = false, bare = 0, bareNow = 0, deckOn = false, opened = false, built = 0;
function facts(o) {
  const k = count(o), set = (id, t) => { $('#' + id).textContent = t; }, none = $('[name=rail][value=none]');
  if (k.guard && o.rail === 'none') { $('[name=rail][value=white]').checked = true; o.rail = 'white'; }
  none.disabled = k.guard; none.nextElementSibling.style.opacity = k.guard ? 0.45 : 1;
  set('o-width', `${o.width} ft`); set('o-depth', `${o.depth} ft`); set('o-height', feet(o.height));
  set('f-area', `${k.area} sq ft`); set('f-joists', k.joists); set('f-boards', `about ${k.boards} ft`); set('f-rail', k.rail ? `${k.rail} ft` : 'None'); set('f-stairs', k.risers ? `${k.risers} step${k.risers > 1 ? 's' : ''}, ${k.rise.toFixed(1)} in. each` : 'None'); set('f-permit', k.denver);
  set('f-guard', k.guard ? 'At 30 inches and up a railing is required, so it stays on.' : 'Under 30 inches a railing is your choice.');
  deckText = `${o.width} × ${o.depth} ft deck, ${feet(o.height)} off the ground, ${names.board[o.board]}, ${names.rail[o.rail]}, ${names.stairs[o.stairs]}`;
  const size = { width: `${o.width} ft`, depth: `${o.depth} ft`, height: feet(o.height) }; dims.forEach((e) => { e.textContent = size[e.dataset.d]; });
}
function deckFrame() {
  deckBusy = false; if (!D || !deckOn || document.hidden) return;
  let go = false;
  if (Math.abs(bare - bareNow) > 0.004) { bareNow += Math.sign(bare - bareNow) * Math.min(calm.matches ? 1 : 0.03, Math.abs(bare - bareNow)); D.reveal(1 - bareNow); go = true; }
  if (calm.matches) D.jump();
  go = D.draw() || go;
  const w = view.clientWidth, h = view.clientHeight, put = dims.map((e) => { const [x, y, ok] = D.at(D.marks[e.dataset.d]), a = e.offsetWidth, b = e.offsetHeight; return [e, ok && x > a / 2 && x < w - a / 2 && y > b && y < h - b, Math.round(x - a / 2), Math.round(y - b / 2)]; });
  put.forEach(([e, ok, x, y]) => { e.style.visibility = ok ? 'visible' : 'hidden'; e.style.transform = `translate(${x}px,${y}px)`; });
  if (go) deckWake();
}
const deckWake = () => { if (!deckBusy && D && deckOn) { deckBusy = true; requestAnimationFrame(deckFrame); } };
knobs.addEventListener('input', () => { facts(read()); openDeck(); if (D && !built) built = requestAnimationFrame(() => { built = 0; D.build(read()); deckWake(); }); });
knobs.addEventListener('submit', (e) => e.preventDefault());
$('.see').onclick = (e) => { openDeck(); bare = bare ? 0 : 1; e.currentTarget.setAttribute('aria-pressed', !!bare); deckWake(); };
facts(read());
async function openDeck() {
  if (opened) return; opened = true;
  const c = $('canvas', view), no = () => { D = null; view.classList.replace('on', 'no') || view.classList.add('no'); $('.nogl').hidden = false; $('.hint').hidden = $('.see').hidden = true; dims.forEach((d) => { d.style.visibility = 'hidden'; }); };
  if (!document.createElement('canvas').getContext('webgl2')) return no();
  try {
    const { createDeck } = await import('./deck.js');
    const next = () => new Promise((k) => setTimeout(k, 30)); // short steps with room for the page in between
    D = createDeck(c, { dpr: Math.min(devicePixelRatio || 1, small ? 2 : 1.75), small }); await next(); D.resize(view.clientWidth, view.clientHeight); D.build(read()); D.jump(); await next(); await D.warm(); await next();
    c.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); D?.dispose(); no(); });
    new ResizeObserver(() => { D?.resize(view.clientWidth, view.clientHeight); if (D) { D.build(read()); D.jump(); } deckWake(); }).observe(view);
    new IntersectionObserver(([x]) => { deckOn = x.isIntersecting; deckWake(); }).observe(view);
    document.addEventListener('visibilitychange', deckWake);
    let from = null; const used = () => { $('.hint').hidden = true; };
    c.addEventListener('pointerdown', (ev) => { from = [ev.clientX, ev.clientY, ev.pointerType]; c.setPointerCapture(ev.pointerId); });
    c.addEventListener('pointermove', (ev) => { if (!from) return; D?.turn(-(ev.clientX - from[0]) * 0.007, from[2] === 'mouse' ? (ev.clientY - from[1]) * 0.005 : 0); from[0] = ev.clientX; from[1] = ev.clientY; used(); deckWake(); });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { from = null; });
    c.addEventListener('keydown', (ev) => { const k = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[ev.key]; if (k) { ev.preventDefault(); D?.turn(...k); used(); deckWake(); } });
    D.draw(); view.classList.add('on');
  } catch (err) { console.warn('deck view off:', err.message); no(); }
}
// The 3D tool loads once the drawing is close and the page has stopped moving, so it never interrupts scrolling.
let pause = 0, near = false;
const settle = () => { clearTimeout(pause); if (near && !opened) pause = setTimeout(openDeck, 280); };
new IntersectionObserver(([e]) => { near = e.isIntersecting; settle(); }, { rootMargin: '400px 0px' }).observe(view);
addEventListener('scroll', settle, { passive: true });

/* quote */
const ask = $('#ask'), said = $('.said'), sketch = $('.sketch'), pick = (v) => { const b = $$('[name=service]', ask).find((x) => x.value === v); if (b) b.checked = true; };
$('#send-deck').onclick = () => { sketch.hidden = false; sketch.dataset.v = deckText; $('p', sketch).textContent = deckText; pick('Decks and outdoor living'); };
$('button', sketch).onclick = () => { sketch.hidden = true; delete sketch.dataset.v; $('#q-msg').focus(); };
$$('[data-service]').forEach((a) => a.addEventListener('click', () => pick(a.dataset.service)));
const rules = {
  message: (v) => (v.length < 3 ? 'Tell us a little about the project.' : ''),
  name: (v) => (v ? '' : 'Add your name so we know who to ask for.'),
  place: (v) => (v ? '' : 'Add the town or ZIP code so we know where it is.'),
  phone: (v, d) => (!v && !d.email ? 'Add a phone number or an email.' : v && (v.replace(/\D/g, '').length < 10 || v.replace(/\D/g, '').length > 15) ? 'That number looks too short or too long. Include the area code.' : ''),
  email: (v) => (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'That email doesn’t look right. Check it for typos.' : ''),
};
const values = () => { const f = new FormData(ask), d = Object.fromEntries(['message', 'name', 'place', 'phone', 'email', 'website'].map((k) => [k, (f.get(k) || '').trim()])); d.services = f.getAll('service'); d.deck = sketch.dataset.v || ''; return d; };
const mark = (k, d) => { const i = ask.elements[k], t = rules[k](d[k], d), e = $('#e-' + (k === 'message' ? 'msg' : k)); e.textContent = t; if (t) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', e.id); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } return !t; };
// every answer that is good enough puts a layer on the house
const raise = () => { const d = values(), good = (k) => !rules[k](d[k], d); house.set(['message', 'name', 'place'].filter(good).length + (good('phone') && good('email') ? 1 : 0)); };
ask.addEventListener('input', (e) => { const d = values(); raise(); for (const k of e.target.name === 'email' ? ['email', 'phone'] : [e.target.name]) if (rules[k] && ask.elements[k].hasAttribute('aria-invalid')) mark(k, d); });
const say = (h, extra) => { said.replaceChildren(Object.assign(document.createElement('strong'), { textContent: h }), ...(extra || [])); said.focus({ preventScroll: true }); said.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); };
const asText = (d) => [`Name: ${d.name}`, d.phone && `Phone: ${d.phone}`, d.email && `Email: ${d.email}`, `Where: ${d.place}`, d.services.length && `About: ${d.services.join(', ')}`, d.deck && `Deck sketch: ${d.deck}`].filter(Boolean).join('\n') + '\n\n' + d.message;
ask.onsubmit = async (e) => {
  e.preventDefault(); const d = values(), bad = Object.keys(rules).filter((k) => !mark(k, d));
  if (bad.length) { ask.elements[bad[0]].focus(); return; }
  if (!ask.dataset.endpoint) { house.done(); say('Preview only: nothing was sent. The owners would get this:', [Object.assign(document.createElement('pre'), { textContent: asText(d) })]); return; }
  const b = $('[type=submit]', ask); b.disabled = true; b.textContent = 'Sending…';
  try {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    const r = await fetch(ask.dataset.endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d), signal: stop.signal }); clearTimeout(t);
    if (!r.ok) throw new Error(r.status);
    ask.reset(); sketch.hidden = true; delete sketch.dataset.v; house.done(); say(`Got it, ${d.name.split(' ')[0]}. Your request was sent.`);
  } catch { say('That didn’t send. Your text is still here, so try again in a minute.' + ($('.reach') ? ' Or reach us directly with the details above.' : '')); }
  b.disabled = false; b.textContent = 'Send my request';
};

raise(); addEventListener('pageshow', raise); // the browser may have kept earlier answers

/* list for the owners, preview only */
$('.todo')?.addEventListener('click', () => $('.notes').showModal());
