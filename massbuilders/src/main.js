const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const media = (n) => window.__M?.[n] ?? 'media/' + n;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), span = (x, a, b) => clamp((x - a) / (b - a));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = Math.min(innerWidth, innerHeight) < 700;
const maxDpr = small ? 1.75 : 1.5;
const canDraw = (() => { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); const ok = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok && !/[?&]still\b/.test(location.search); } catch { return false; } })();

/* menu */
const nav = $('#nav'), menu = $('.menu');
const setMenu = (v) => { nav.classList.toggle('open', v); menu.setAttribute('aria-expanded', v); menu.firstElementChild.textContent = v ? 'Close' : 'Menu'; };
menu.onclick = () => setMenu(!nav.classList.contains('open'));
nav.onclick = (e) => e.target.closest('a') && setMenu(false);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
document.addEventListener('pointerdown', (e) => { if (nav.classList.contains('open') && !e.target.closest('.bar')) setMenu(false); });

/* The opening. Real scrolling drives it: `p` is the chapter number, whole numbers are chapters at rest. */
const film = $('.film');
function openFilm() {
  const stage = $('.stage', film), canvas = $('canvas', stage), beats = $$('.beat', film), pole = $('.pole', stage), marks = $$('.pole a', stage), plates = $$('.plate', film), photo = $('.real img', stage);
  film.classList.replace('still', 'live');
  marks.forEach((a, i) => a.style.setProperty('--n', i + 1));
  let F = null, keys = [], W = 0, H = 0, p = 0, shown = -1, started = 0, last = 0, on = true, busy = false, dpr = Math.min(devicePixelRatio || 1, maxDpr), slow = 0, seen = 0, upright = false, ready = false;
  const bar = 68;

  function measure() {
    const vh = innerHeight; W = stage.clientWidth; H = stage.clientHeight;
    const tall = W < 900 && innerHeight > innerWidth, y0 = film.offsetTop;
    keys = [[0, 0], [vh * 0.06, 0]];
    beats.forEach((b, i) => { if (!i) return; const T = y0 + b.offsetTop; keys.push([T + vh * (tall ? -0.35 : 0.26), i], [T + vh * (tall ? 0.08 : 0.8), i + (i < 6 ? 0.03 : 0)]); });
    upright = tall; plates.forEach((e) => { e.style.opacity = ''; });
    const s = tall ? Math.min(W * 1.04, H * 0.6) : Math.min(H * 0.94, W * 0.66), from = tall ? [W * 0.5, H * 0.335, s] : [W * 0.655, bar + (H - bar) * 0.47, s];
    const vis = Math.min(H, innerHeight);
    const pw = tall ? Math.min(W - 32, (vis - bar - 250) * 0.75) : Math.min((vis - bar) * 0.88 * 0.75, W * 0.5), ph = pw / 0.75, cx = tall ? W / 2 : W * 0.66, cy = tall ? bar + 16 + ph / 2 : bar + (vis - bar) / 2;
    for (const [k, v] of [['--px', cx - pw / 2], ['--py', cy - ph / 2], ['--pw', pw], ['--ph', ph]]) stage.style.setProperty(k, v);
    F?.resize(W, H, from, [cx, cy, pw], tall); shown = -1; wake();
  }
  const want = () => { const y = scrollY; for (let i = 1; i < keys.length; i++) if (y < keys[i][0]) { const [a, u] = keys[i - 1], [b, v] = keys[i]; return u + (v - u) * span(y, a, b); } return 6; };

  function frame(t) {
    busy = false; if (!F || !on || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(100, t - last) : 16; last = t;
    const w = want(); p += (w - p) * (1 - Math.exp(-dt / 110)); if (Math.abs(w - p) < 0.0006) p = w;
    if (!started) started = t;
    const grow = p > 0.4 ? 1 : clamp((t - started) / 2600), snow = p < 1.25;
    if (p !== shown || grow < 1 || snow || F.settling()) {
      F.intro(grow); F.set(p); F.draw(t / 1000); shown = p;
      const out = span(p, 5.52, 5.7), wipe = ready ? span(p, 5.72, 5.97) : 0;
      stage.style.setProperty('--veil', out); stage.style.setProperty('--wipe', wipe); stage.style.setProperty('--pole', p > 0.55 && p < 5.6 ? 1 : 0); stage.style.setProperty('--up', span(p, 0.6, 6));
      const n = Math.round(p); marks.forEach((a, i) => a.classList.toggle('now', i + 1 === n));
      // on phones the text sits over the scene, so it steps aside while the next layer goes up
      if (upright) plates.forEach((e, i) => { e.style.opacity = Math.min(span(p, i + 0.7, i + 0.85), i < 5 ? 1 - span(p, i + 1.05, i + 1.17) : 1); });
      // drop the sharpness a little on slow machines
      if (++seen > 20) { slow = slow * 0.92 + dt * 0.08; if (slow > 34 && dpr > 0.8 && seen > 60) { dpr = Math.max(0.8, dpr - 0.25); F.dpr(dpr); slow = 20; seen = 21; } }
      wake();
    } else last = 0;
  }
  const wake = () => { if (!busy && F && on) { busy = true; requestAnimationFrame(frame); } };
  function giveUp() { on = false; F?.dispose(); F = null; film.classList.replace('live', 'still'); }

  measure();
  import('./film.js').then(async ({ createFilm }) => {
    await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 900))]);
    F = createFilm(canvas, { dpr, small }); p = want(); measure(); stage.classList.add('on');
    photo.loading = 'eager'; photo.decoding = 'sync';
    photo.decode().catch(() => 0).then(() => { ready = photo.naturalWidth > 0; shown = -1; wake(); }); // the reveal waits until the photo can be painted
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); giveUp(); });
    addEventListener('scroll', wake, { passive: true });
    if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { F?.pointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); if (p < 5) wake(); }, { passive: true });
    new IntersectionObserver(([e]) => { on = e.isIntersecting && !!F; last = 0; wake(); }).observe(stage);
    document.addEventListener('visibilitychange', () => { last = 0; wake(); });
    if (/[?&]lab\b/.test(location.search)) window.__film = { get p() { return p; }, get want() { return want(); }, go: () => { p = want(); shown = -1; wake(); }, keys };
    wake();
  }).catch((e) => { console.warn('3D opening off:', e.message); giveUp(); });
  // phone address bars change the height while scrolling: only a real change of size counts
  let w0 = innerWidth, h0 = innerHeight;
  addEventListener('resize', () => { if (innerWidth !== w0 || Math.abs(innerHeight - h0) > 130) { w0 = innerWidth; h0 = innerHeight; measure(); } });
  addEventListener('load', measure);
  calm.addEventListener?.('change', (e) => e.matches && giveUp());
}
if (canDraw && !calm.matches && !navigator.connection?.saveData) openFilm();

/* checks */
const boxes = $$('.check input');
const tally = () => { $('.tally b').textContent = boxes.filter((b) => b.checked).length; };
boxes.forEach((b) => { b.onchange = tally; }); tally();
async function copy(text, button, done) {
  const was = button.dataset.was ??= button.textContent;
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text }); t.style.cssText = 'position:fixed;opacity:0'; (button.closest('dialog') || document.body).append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* no copy here */ } t.remove(); button.focus({ preventScroll: true });
  }
  button.textContent = ok ? done : 'Couldn’t copy'; setTimeout(() => { button.textContent = was; }, 2200);
}
$('#copy-checks').onclick = (e) => copy('Six checks before hiring a contractor in Colorado\n\n' + $$('.check li').map((li, i) => `${i + 1}. ${$('label', li).textContent.trim()}\n${$('div > p', li).textContent.trim()}${$('div a', li) ? '\n' + $('div a', li).href : ''}`).join('\n\n'), e.currentTarget, 'Copied');

/* work */
const jobs = JSON.parse($('#jobs').textContent), kinds = $$('.kinds button');
kinds.forEach((b) => { b.onclick = () => { kinds.forEach((k) => k.setAttribute('aria-pressed', k === b)); $$('.jobs li').forEach((li) => { li.hidden = b.dataset.k !== 'all' && li.dataset.k !== b.dataset.k; }); }; });
const viewer = $('.viewer'), strip = $('.strip'), count = $('.viewer .nav span');
const at = () => Math.round(strip.scrollLeft / (strip.clientWidth || 1));
const label = () => { const [a, b] = $$('.viewer .nav button'), n = strip.children.length, i = at(); count.textContent = `${i + 1} of ${n}`; a.disabled = i === 0; b.disabled = i === n - 1; a.style.opacity = a.disabled ? 0.4 : 1; b.style.opacity = b.disabled ? 0.4 : 1; };
const step = (d) => strip.scrollTo({ left: clamp(at() + d, 0, strip.children.length - 1) * strip.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
$$('[data-job]').forEach((b) => { b.onclick = () => {
  const j = jobs[b.dataset.job]; $('#v-t').textContent = j.t;
  strip.replaceChildren(...j.p.map((n, i) => { const f = document.createElement('figure'), m = new Image(); m.src = media(`${n}-1200.webp`); m.alt = `${j.t}, photo ${i + 1} of ${j.p.length}${j.n ? ': ' + j.n[i].toLowerCase() : ''}`; f.append(m); if (j.n) f.append(Object.assign(document.createElement('figcaption'), { textContent: j.n[i] })); return f; }));
  viewer.classList.toggle('one', j.p.length < 2); viewer.showModal(); strip.scrollLeft = 0; label();
}; });
strip.addEventListener('scroll', label, { passive: true });
$$('[data-go]').forEach((b) => { b.onclick = () => step(+b.dataset.go); });
viewer.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
$$('dialog').forEach((d) => { $('.x', d).onclick = () => d.close(); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); });

/* deck sketch */
const view = $('.view'), knobs = $('.knobs'), names = { board: { cedar: 'cedar boards', grey: 'grey boards', walnut: 'walnut boards' }, rail: { white: 'white railing with black balusters', black: 'black metal railing', cable: 'cable railing', none: 'no railing' }, stairs: { left: 'stairs on the left', middle: 'stairs in the middle', right: 'stairs on the right', none: 'no stairs' } };
const read = () => { const d = new FormData(knobs); return { width: +d.get('width'), depth: +d.get('depth'), height: +d.get('height'), board: d.get('board'), rail: d.get('rail'), stairs: d.get('stairs') }; };
const feet = (n) => { const f = Math.floor(n / 12), i = n % 12; return n < 24 ? `${n} in.` : `${f} ft${i ? ` ${i} in.` : ''}`; };
let D = null, deckText = '', countDeck = null, deckBusy = false, bare = 0, bareNow = 0, deckOn = false;
function facts(o) {
  const k = countDeck(o), set = (id, t) => { $('#' + id).textContent = t; }, rail = k.guard && o.rail === 'none';
  if (rail) { $('[name=rail][value=white]').checked = true; o.rail = 'white'; }
  $('[name=rail][value=none]').disabled = k.guard; $('[name=rail][value=none]').nextElementSibling.style.opacity = k.guard ? 0.45 : 1;
  set('o-width', `${o.width} ft`); set('o-depth', `${o.depth} ft`); set('o-height', feet(o.height));
  set('f-area', `${k.area} sq ft`); set('f-joists', k.joists); set('f-boards', `about ${k.boards} ft`); set('f-rail', k.rail ? `${k.rail} ft` : 'None'); set('f-stairs', k.risers ? `${k.risers} step${k.risers > 1 ? 's' : ''}, ${k.rise.toFixed(1)} in. each` : 'None'); set('f-permit', k.denver);
  set('f-guard', k.guard ? 'At 30 inches and up a railing is required, so it stays on.' : 'Under 30 inches a railing is your choice.');
  deckText = `${o.width} × ${o.depth} ft deck, ${feet(o.height)} off the ground, ${names.board[o.board]}, ${names.rail[o.rail]}, ${names.stairs[o.stairs]}`;
  $('.dim[data-d=width]').textContent = `${o.width} ft`; $('.dim[data-d=depth]').textContent = `${o.depth} ft`; $('.dim[data-d=height]').textContent = feet(o.height);
}
function deckFrame() {
  deckBusy = false; if (!D || !deckOn || document.hidden) return;
  let go = false;
  if (Math.abs(bare - bareNow) > 0.004) { bareNow += Math.sign(bare - bareNow) * Math.min(calm.matches ? 1 : 0.03, Math.abs(bare - bareNow)); D.reveal(1 - bareNow); go = true; }
  if (calm.matches) D.jump();
  go = D.draw() || go;
  const w = view.clientWidth, h = view.clientHeight;
  $$('.dim').forEach((e) => { const [x, y, ok] = D.at(D.marks[e.dataset.d]), a = e.offsetWidth, b = e.offsetHeight; e.style.visibility = ok && x > a / 2 && x < w - a / 2 && y > b && y < h - b ? 'visible' : 'hidden'; e.style.transform = `translate(${Math.round(x - a / 2)}px,${Math.round(y - b / 2)}px)`; });
  if (go) deckWake();
}
const deckWake = () => { if (!deckBusy && D && deckOn) { deckBusy = true; requestAnimationFrame(deckFrame); } };
let built = 0; const change = () => { if (!countDeck) return; const o = read(); facts(o); if (D && !built) built = requestAnimationFrame(() => { built = 0; D.build(read()); deckWake(); }); };
knobs.addEventListener('input', change); knobs.addEventListener('submit', (e) => e.preventDefault());
new IntersectionObserver(async ([e], io) => {
  if (!e.isIntersecting) return; io.disconnect();
  const no = () => { D = null; $('.nogl').hidden = false; $('.hint').hidden = $('.see').hidden = true; $$('.dim').forEach((d) => d.remove()); };
  try {
    const m = await import('./deck.js'); countDeck = m.count; facts(read());
    if (!canDraw) return no();
    const c = $('canvas', view); D = m.createDeck(c, { dpr: Math.min(devicePixelRatio || 1, maxDpr), small }); D.build(read()); D.resize(view.clientWidth, view.clientHeight); D.jump();
    new ResizeObserver(() => { D?.resize(view.clientWidth, view.clientHeight); deckWake(); }).observe(view);
    new IntersectionObserver(([x]) => { deckOn = x.isIntersecting; deckWake(); }).observe(view);
    document.addEventListener('visibilitychange', deckWake);
    let from = null; const used = () => { $('.hint').hidden = true; };
    c.addEventListener('pointerdown', (ev) => { from = [ev.clientX, ev.clientY, ev.pointerType]; c.setPointerCapture(ev.pointerId); });
    c.addEventListener('pointermove', (ev) => { if (!from) return; D?.turn(-(ev.clientX - from[0]) * 0.007, from[2] === 'mouse' ? (ev.clientY - from[1]) * 0.005 : 0); from[0] = ev.clientX; from[1] = ev.clientY; used(); deckWake(); });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { from = null; });
    c.addEventListener('keydown', (ev) => { const k = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[ev.key]; if (k) { ev.preventDefault(); D?.turn(...k); used(); deckWake(); } });
    c.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); D?.dispose(); no(); });
  } catch (err) { console.warn('deck view off:', err.message); no(); }
}, { rootMargin: '900px 0px' }).observe(view);
$('.see').onclick = (e) => { bare = bare ? 0 : 1; e.currentTarget.setAttribute('aria-pressed', !!bare); deckWake(); };

/* quote */
const ask = $('#ask'), said = $('.said'), sketch = $('.sketch'), pick = (v) => { const b = $$('[name=service]', ask).find((x) => x.value === v); if (b) b.checked = true; };
$('#send-deck').onclick = () => { if (!deckText) return; sketch.hidden = false; sketch.dataset.v = deckText; $('p', sketch).textContent = deckText; pick('Decks and outdoor living'); };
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
ask.addEventListener('input', (e) => { const d = values(); for (const k of e.target.name === 'email' ? ['email', 'phone'] : [e.target.name]) if (rules[k] && ask.elements[k].hasAttribute('aria-invalid')) mark(k, d); });
const say = (h, extra) => { said.replaceChildren(Object.assign(document.createElement('strong'), { textContent: h }), ...(extra || [])); said.focus({ preventScroll: true }); said.scrollIntoView({ block: 'nearest' }); };
const asText = (d) => [`Name: ${d.name}`, d.phone && `Phone: ${d.phone}`, d.email && `Email: ${d.email}`, `Where: ${d.place}`, d.services.length && `About: ${d.services.join(', ')}`, d.deck && `Deck sketch: ${d.deck}`].filter(Boolean).join('\n') + '\n\n' + d.message;
ask.onsubmit = async (e) => {
  e.preventDefault(); const d = values(), bad = Object.keys(rules).filter((k) => !mark(k, d));
  if (bad.length) { ask.elements[bad[0]].focus(); return; }
  if (!ask.dataset.endpoint) { say('Preview only: nothing was sent. The owners would get this:', [Object.assign(document.createElement('pre'), { textContent: asText(d) })]); return; }
  const b = $('[type=submit]', ask); b.disabled = true; b.textContent = 'Sending…';
  try {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    const r = await fetch(ask.dataset.endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d), signal: stop.signal }); clearTimeout(t);
    if (!r.ok) throw new Error(r.status);
    ask.reset(); sketch.hidden = true; delete sketch.dataset.v; say(`Got it, ${d.name.split(' ')[0]}. Your request was sent.`);
  } catch { say('That didn’t send. Your text is still here, so try again in a minute.' + ($('.reach') ? ' Or reach us directly with the details above.' : '')); }
  b.disabled = false; b.textContent = 'Send my request';
};

/* notes for the owners, preview only */
const todo = $('.todo'), notes = $('.notes');
if (todo) {
  todo.onclick = () => notes.showModal();
  new IntersectionObserver(([e]) => todo.classList.toggle('up', !e.isIntersecting && scrollY > innerHeight)).observe(film);
  $$('[data-own]', notes).forEach((a) => { const t = $('#' + CSS.escape('own-' + a.dataset.own)); if (!t) a.removeAttribute('href'); a.onclick = (e) => { e.preventDefault(); if (!t) return; notes.close(); t.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); }; });
}
