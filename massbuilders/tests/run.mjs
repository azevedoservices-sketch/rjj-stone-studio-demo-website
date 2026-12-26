// npm test            runs the groups side by side, then the smoothness check by itself
// node tests/run.mjs page | sizes | film | smooth | off | launch | mail | access    runs one
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url), root = new URL('..', import.meta.url).pathname;
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let bad = 0, good = 0;
const ok = (v, what) => { if (v) good++; else { bad++; console.log('  FAIL', what); } };
const is = (a, b, what) => ok(a === b, `${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

async function open(site, { w = 1280, h = 800, args = GL, path = '', watch = true, ...o } = {}) {
  const { chromium } = require('playwright'), b = await chromium.launch({ args });
  const c = await b.newContext({ viewport: { width: w, height: h }, ...o }), p = await c.newPage(), said = [];
  if (watch) { p.on('pageerror', (e) => said.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall|Automatic fallback to software WebGL/.test(m.text())) said.push(m.text()); }); p.on('response', (r) => { if (r.status() >= 400) said.push(r.status() + ' ' + r.url()); }); }
  await p.goto(site.url + path);
  return { p, c, said, end: () => b.close() };
}

const groups = {
  // every control on the page, without the opening running
  async page() {
    const s = await serve(root + 'dist'), { p, said, end } = await open(s, { reducedMotion: 'reduce' });
    is(await p.locator('h1').count(), 1, 'one h1');
    for (const id of ['about', 'check', 'promise', 'work', 'deck', 'services', 'quote']) is(await p.locator('#' + id).count(), 1, '#' + id);
    const dead = await p.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter((a) => a.hash.length > 1 && !document.getElementById(a.hash.slice(1)) && !a.dataset.own).map((a) => a.hash));
    is(dead.length, 0, 'links inside the page: ' + dead);
    is(await p.evaluate(() => [...document.querySelectorAll('a[target=_blank]')].filter((a) => !a.rel.includes('noopener')).length), 0, 'outside links are safe');
    for (const a of ['about', 'check', 'work', 'deck', 'services']) { await p.click(`.bar nav a[href="#${a}"]`); await p.waitForTimeout(150); const y = await p.evaluate((i) => document.getElementById(i).getBoundingClientRect().top, a); ok(y > -4 && y < 90, `menu goes to ${a} (${y})`); is(await p.evaluate(() => location.hash), '#' + a, `address shows ${a}`); }
    // checklist
    await p.click('.check li:nth-child(1) label'); await p.click('.check li:nth-child(4) label'); is(await p.textContent('.tally'), '2 of 6 checked', 'tally');
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); await p.click('#copy-checks'); await p.waitForTimeout(150); is(await p.textContent('#copy-checks'), 'Copied', 'copy says so');
    const clip = await p.evaluate(() => navigator.clipboard.readText()); ok(/^Six checks/.test(clip) && /6\. Read the roofing contract/.test(clip) && /https:\/\/colorado\.public\.law/.test(clip), 'copied text is complete');
    // work
    for (const [k, n] of [['decks', 2], ['doors', 2], ['interior', 2], ['new', 1], ['siding', 6], ['all', 13]]) { await p.click(`.kinds [data-k=${k}]`); is(await p.locator('.jobs li:visible').count(), n, `filter ${k}`); }
    await p.click('[data-job="0"]'); ok(await p.locator('.viewer').isVisible(), 'viewer opens'); is(await p.textContent('.viewer .nav span'), '1 of 4', 'viewer count');
    await p.click('[data-go="1"]'); await p.waitForTimeout(250); is(await p.textContent('.viewer .nav span'), '2 of 4', 'viewer next'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); is(await p.textContent('.viewer .nav span'), '3 of 4', 'viewer keyboard');
    await p.keyboard.press('Escape'); ok(!(await p.locator('.viewer').isVisible()), 'viewer closes'); is(await p.evaluate(() => document.activeElement.dataset.job), '0', 'focus returns to the photo');
    // deck
    is(await p.textContent('#f-area'), '192 sq ft', 'deck area before any 3D loads'); await p.locator('.view').scrollIntoViewIfNeeded(); await p.waitForSelector('.view.on', { timeout: 30000 }); await p.waitForTimeout(600);
    is(await p.textContent('#f-joists'), '13', 'joists'); is(await p.textContent('#f-permit'), 'Zoning permit and building permit', 'permit at 36 in.');
    const set = (id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
    await set('d-height', 10); is(await p.textContent('#f-permit'), 'Under both permit heights', 'permit at 10 in.'); await p.click('.knobs label:has([name=rail][value=none])'); is(await p.textContent('#f-rail'), 'None', 'no railing on a low deck');
    await set('d-height', 28); is(await p.textContent('#f-permit'), 'Zoning permit', 'permit at 28 in.');
    await set('d-height', 30); is(await p.textContent('#f-permit'), 'Zoning permit and building permit', 'permit at 30 in.'); ok(await p.isChecked('[name=rail][value=white]'), 'railing comes back at 30 in.'); ok(await p.isDisabled('[name=rail][value=none]'), 'railing cannot be removed at 30 in.');
    await set('d-width', 20); await set('d-depth', 14); await p.click('.knobs label:has([value=cable])'); await p.click('.knobs label:has([name=stairs][value=none])'); is(await p.textContent('#f-area'), '280 sq ft', 'area follows'); is(await p.textContent('#f-rail'), '48 ft', 'railing without stairs'); is(await p.textContent('#f-stairs'), 'None', 'no stairs');
    ok(await p.locator('.dim[data-d=width]').isVisible(), 'size labels show'); is(await p.textContent('.dim[data-d=width]'), '20 ft', 'width label');
    const shot = async () => (await p.locator('.view canvas').screenshot()).toString('base64'); const a = await shot(); await p.locator('.view canvas').focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500); ok((await shot()) !== a, 'arrow keys turn the deck');
    await p.click('.see'); is(await p.getAttribute('.see', 'aria-pressed'), 'true', 'framing button'); await p.waitForTimeout(500);
    await p.click('#send-deck'); await p.waitForTimeout(200); ok(/20 × 14 ft deck, 2 ft 6 in\. off the ground, cedar boards, cable railing, no stairs/.test(await p.textContent('.sketch p')), 'deck goes to the form'); ok(await p.isChecked('[name=service][value="Decks and outdoor living"]'), 'deck service ticked');
    // form
    await p.click('#ask [type=submit]'); is(await p.evaluate(() => document.activeElement.name), 'message', 'first problem gets focus'); is(await p.locator('.err:not(:empty)').count(), 4, 'four problems shown');
    await p.fill('#q-msg', 'New deck <b>please</b>'); await p.fill('#q-name', 'Test Person'); await p.fill('#q-place', '80202'); await p.fill('#q-phone', '12'); await p.click('#ask [type=submit]'); ok(/too short/.test(await p.textContent('#e-phone')), 'short number refused');
    await p.fill('#q-phone', ''); await p.fill('#q-email', 'nope@'); await p.click('#ask [type=submit]'); ok(/look right/.test(await p.textContent('#e-email')), 'bad email refused');
    await p.fill('#q-email', 'a@example.com'); is(await p.locator('.err:not(:empty)').count(), 0, 'problems clear while typing'); await p.click('#ask [type=submit]');
    const said1 = await p.textContent('.said'); ok(!/\n\n.*\n\n/s.test(said1.trim()) && !/Phone:/.test(said1), 'empty answers leave no gaps'); ok(/nothing was sent/.test(said1) && /Deck sketch: 20 × 14/.test(said1) && /<b>please<\/b>/.test(said1), 'preview shows the message as plain text');
    await p.click('.sketch button'); ok(!(await p.locator('.sketch').isVisible()), 'deck can be removed'); await p.click('.services a[data-service="Kitchens"]'); ok(await p.isChecked('[name=service][value="Kitchens"]'), 'service link ticks the box');
    // list for the owners
    ok(!/Owners:/.test(await p.textContent('main')), 'no notes on the page itself'); await p.click('.todo'); const n = await p.locator('.notes li').count(); ok((await p.textContent('.todo')).includes(`${n} things`), 'list count matches'); await p.click('.notes .x'); ok(!(await p.locator('.notes').isVisible()), 'list closes');
    await p.evaluate(() => { document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }); }); await p.waitForTimeout(800);
    is(await p.evaluate(() => [...document.images].filter((i) => i.offsetWidth && i.getAttribute('src') && !i.naturalWidth).length), 0, 'every picture loads');
    is(said.length, 0, 'no errors: ' + said.slice(0, 3)); await end(); s.close();
  },

  // nothing sticks out sideways, nothing is cut, buttons are big enough
  async sizes() {
    const s = await serve(root + 'dist');
    await Promise.all([[320, 568], [360, 740], [390, 844], [768, 1024], [844, 390], [1024, 768], [1440, 900], [1920, 1080]].map(async ([w, h]) => {
      const { p, end } = await open(s, { w, h, reducedMotion: 'reduce', isMobile: w < 900, hasTouch: w < 900, args: [], path: '?still' });
      const r = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, seen = (e) => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden', out = [], cut = [], tiny = [];
        for (const e of document.querySelectorAll('main *, header *, footer *')) { if (!seen(e) || e.closest('.pot, .screen, svg, .kinds')) continue; const b = e.getBoundingClientRect(); if (b.right > W + 1 || b.left < -1) out.push(e.tagName + '.' + e.className); if (/^(H1|H2|H3|P|SPAN|A|BUTTON|DT|DD|LABEL)$/.test(e.tagName) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') cut.push(e.tagName + ' ' + e.textContent.slice(0, 30)); if (/^(BUTTON|INPUT|TEXTAREA)$/.test(e.tagName) && e.type !== 'checkbox' && e.type !== 'radio' && b.height < 40) tiny.push(e.className || e.name); }
        return { over: document.documentElement.scrollWidth - W, out: out.slice(0, 4), cut: cut.slice(0, 4), tiny: tiny.slice(0, 4) };
      });
      is(r.over, 0, `${w}: page width`); is(r.out.length, 0, `${w}: sticks out ${r.out}`); is(r.cut.length, 0, `${w}: cut text ${r.cut}`); is(r.tiny.length, 0, `${w}: small targets ${r.tiny}`);
      if (w <= 1040) { await p.click('.menu'); ok(await p.locator('.bar nav').isVisible(), `${w}: menu opens`); await p.click('.bar nav a[href="#work"]'); ok(!(await p.locator('.bar nav').isVisible()), `${w}: menu closes after a choice`); }
      await end();
    })); s.close();
  },

  // the opening, driven by real scrolling
  async film() {
    const s = await serve(root + 'dist');
    await Promise.all([[1280, 720], [390, 700], [1024, 768], [844, 390], [320, 568]].map(async ([w, h]) => {
      const phone = w < 500, { p, said, end } = await open(s, { w, h, path: '?lab', isMobile: phone, hasTouch: phone, args: [] });
      const at = (sel) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, sel);
      await p.waitForSelector('.film.live canvas.on'); await p.waitForTimeout(1400);
      const [h1, go, line] = [await at('h1'), await at('.go'), await at('.line')]; ok(h1[1] > 60 && go[3] <= line[1] && line[3] <= h, `${w}: first screen fits, nothing overlaps (${h1[1] | 0} ${go[3] | 0} ${line[1] | 0} ${line[3] | 0})`);
      const colour = (box) => p.screenshot({ clip: box }).then((b) => p.evaluate(async (d) => { const m = new Image(); m.src = 'data:image/png;base64,' + d; await m.decode(); const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }), x = c.getContext('2d'); x.drawImage(m, 0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); }, b.toString('base64')));
      for (const i of [1, 4, 6, 2]) {
        await p.evaluate((i) => scrollTo(0, __film.spot(i)), i); await p.waitForFunction((i) => Math.abs(__film.p - i) < 0.001 && __film.f === i * 20, i, { timeout: 20000 }); await p.waitForTimeout(900);
        const b = await at(`.beat:nth-child(${i + 1}) .words`), on = await p.evaluate(() => [...document.querySelectorAll('.beat')].map((e, n) => (+getComputedStyle(e).opacity > 0.5 ? n : '')).join('')); is(on, String(i), `${w}: only the text of chapter ${i} shows`); ok(b[1] >= 60 && b[3] <= h - 40 && b[2] <= w, `${w}: text of chapter ${i} is fully on screen`);
        if (i < 6) ok(await p.evaluate(() => __film.sharp), `${w}: the fine picture is on at chapter ${i}`);
        else { const r = await at('.real'), [x, y, z] = await colour({ x: Math.max(0, r[0]) + (h < 600 && phone ? 0 : 60), y: Math.max(80, r[1] + (r[3] - r[1]) * (phone ? 0.02 : 0.05) + (phone ? 90 : 60)), width: h < 600 && phone ? 24 : 60, height: 20 }); ok(z > x + 60, `${w}: the real photo is what you see (${x},${y},${z})`); ok(await p.evaluate(() => getComputedStyle(document.querySelector('.real')).opacity === '1'), `${w}: photo fully shown`); }
      }
      // the timeline travels, the skip link jumps over the film
      if (!phone) { await p.click('.steps button:nth-of-type(3)'); await p.waitForFunction(() => Math.abs(__film.p - 3) < 0.001, null, { timeout: 15000 }); is(await p.getAttribute('.steps button:nth-of-type(3)', 'aria-current'), 'step', `${w}: timeline marks the chapter`); }
      await p.click('.line .quiet'); await p.waitForTimeout(900); const y = (await at('#about'))[1]; ok(y > -4 && y < 90, `${w}: skip goes to about (${y})`);
      is(said.length, 0, `${w}: no errors: ` + said.slice(0, 3)); await end();
    })); s.close();
  },

  // scrolls the whole page like a person would and watches the browser work
  async smooth() {
    const s = await serve(root + 'dist');
    const run = async ([w, h, slower]) => {
      const phone = w < 500, { p, c, said, end } = await open(s, { w, h, path: '?lab', isMobile: phone, hasTouch: phone, args: [] });
      await p.waitForSelector('.film.live canvas.on'); await p.waitForFunction(() => __film.play.got >= 31, null, { timeout: 20000 });
      await p.evaluate(() => {
        const M = window.M = { long: [], gaps: [], held: 0, gl: 0, shift: 0, back: 0, miss: 0, n: 0 }; new PerformanceObserver((l) => l.getEntries().forEach((e) => M.long.push(Math.round(e.duration)))).observe({ type: 'longtask' }); new PerformanceObserver((l) => l.getEntries().forEach((e) => { M.shift += e.value; })).observe({ type: 'layout-shift' });
        const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/.test(t)) M.gl++; return g.call(this, t, ...a); };
        let last = 0, p0 = 0; const f = (t) => { if (last) M.gaps.push(t - last); last = t; M.held = Math.max(M.held, __film.play.held); if (__film.p < p0 - 0.002) M.back++; p0 = __film.p; M.n++; requestAnimationFrame(f); }; requestAnimationFrame(f);
      });
      if (slower) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slower });
      const end6 = await p.evaluate(() => __film.spot(6)); let y = 0;
      while (y < end6) { const d = Math.min(130, end6 - y + 1); if (phone) await p.evaluate((d) => scrollBy(0, d), d); else await p.mouse.wheel(0, d); y += d; await p.waitForTimeout(24); }
      await p.waitForFunction(() => Math.abs(__film.p - 6) < 0.001, null, { timeout: 20000 });
      const m = await p.evaluate(() => { const g = M.gaps.slice().sort((a, b) => a - b); return { ...M, gaps: 0, p50: g[g.length >> 1], p95: g[Math.floor(g.length * 0.95)] }; });
      console.log(`  ${w}${slower ? `, ${slower} times slower` : ''}: ${m.n} screens drawn, middle gap ${m.p50.toFixed(1)} ms, slow end ${m.p95.toFixed(1)} ms, tasks over 50 ms: ${m.long.length} ${m.long.join(' ')}, pictures held ${m.held}, 3D contexts ${m.gl}, layout shift ${m.shift.toFixed(3)}`);
      is(m.gl, 0, `${w}: the opening uses no 3D on the device`); is(m.back, 0, `${w}: the film never runs backwards while scrolling down`); ok(m.held <= 30, `${w}: memory stays bounded (${m.held} pictures)`); ok(m.shift < 0.02, `${w}: nothing jumps (${m.shift})`); ok(m.long.length <= 2 && Math.max(0, ...m.long) < 120, `${w}: no stalls while scrolling (${m.long})`); ok(m.p95 < 40, `${w}: steady screens (${m.p95.toFixed(1)} ms)`);
      is(said.length, 0, `${w}: no errors: ` + said.slice(0, 3)); await end();
    };
    await Promise.all([[1280, 720], [390, 800]].map(run)); await run([390, 800, 4]); s.close(); // the slow phone has the machine to itself
  },

  // no 3D, no motion, no JavaScript
  async off() {
    const s = await serve(root + 'dist');
    for (const [name, o] of [['reduced motion', { reducedMotion: 'reduce' }], ['no 3D', { args: ['--disable-gpu', '--disable-3d-apis'] }], ['no JavaScript', { javaScriptEnabled: false, args: [] }]]) {
      const { p, said, end } = await open(s, o); await p.waitForTimeout(500);
      const flat = name !== 'no 3D'; is(await p.locator('.film.still').count(), flat ? 1 : 0, `${name}: ${flat ? 'plain pictures' : 'the film still plays, it needs no 3D'}`);
      if (flat) { ok(await p.locator('#siding .shot').isVisible() && await p.locator('#real .words').isVisible() && await p.locator('.line').isHidden(), `${name}: pictures and text there`); ok(await p.locator('h1').isVisible(), `${name}: headline there`); is(await p.evaluate(() => [...document.querySelectorAll('[data-in], .beat')].filter((e) => +getComputedStyle(e).opacity < 1).length), 0, `${name}: nothing stays hidden`); }
      if (name === 'no 3D') { await p.evaluate(() => document.querySelector('.view').scrollIntoView({ block: 'center' })); await p.waitForSelector('.view.no'); ok(await p.locator('.nogl').isVisible() && await p.locator('.stand').isVisible(), 'deck shows a picture and says why'); is(await p.textContent('#f-area'), '192 sq ft', 'deck still counts'); }
      is(said.length, 0, `${name}: no errors: ` + said.slice(0, 3)); await end();
    }
    s.close();
  },

  // the live build: refuses gaps, carries no notes, obeys its own security rules, sends the form
  async launch() {
    const dir = mkdtempSync(join(tmpdir(), 'mb-')), run = (c) => { const f = join(dir, 'c.json'); writeFileSync(f, JSON.stringify(c)); try { execFileSync('node', [root + 'build.mjs', '--launch'], { env: { ...process.env, CONTENT: f, OUT: join(dir, 'site') }, stdio: 'pipe' }); return ''; } catch (e) { return String(e.stderr); } };
    const c = JSON.parse(readFileSync(root + 'content.json', 'utf8')); ok(/no way to reach/.test(run({ ...c, phone: '', email: '' })), 'refuses to launch without phone or email'); ok(/10 digits/.test(run({ ...c, phone: '555' })), 'refuses a short number');
    is(run({ ...c, phone: '(303) 555-0100', email: 'test@example.com', partners: [{ name: 'Test One', role: 'Runs the decks' }, { name: '', role: '' }], towns: ['Denver'], registration: '' }), '', 'builds when filled in');
    const html = readFileSync(join(dir, 'site/index.html'), 'utf8'); ok(!/class="todo"|class="notes"|noindex/.test(html), 'no list for the owners'); ok(!/id="promise"/.test(html), 'unapproved promises stay out'); ok(/tel:\+13035550100/.test(html) && /"telephone":"\+13035550100"/.test(html), 'phone works'); ok(/Test One/.test(html), 'names show');
    const { onRequestPost } = await import('../functions/api/quote.js'), real = globalThis.fetch; let mail = null, up = true; globalThis.fetch = async (u, o) => (String(u).includes('api.resend.com') ? (up ? (mail = JSON.parse(o.body), new Response('{}')) : new Response('', { status: 500 })) : real(u, o));
    const s = await serve(join(dir, 'site'), { rules: true, api: (request) => onRequestPost({ request, env: { RESEND_API_KEY: 'x', QUOTE_TO: 'owners@example.com', QUOTE_FROM: 'Site <s@example.com>' } }) });
    const { p, said, end } = await open(s, { path: '?lab' }); const block = []; await p.exposeFunction('__csp', (x) => block.push(x)); await p.evaluate(() => document.addEventListener('securitypolicyviolation', (e) => __csp(e.violatedDirective + ' ' + e.blockedURI)));
    await p.waitForSelector('canvas.on'); await p.evaluate(() => scrollTo(0, __film.spot(2))); await p.waitForFunction(() => __film.f === 40 && __film.sharp, null, { timeout: 20000 }); await p.evaluate(() => document.querySelector('.view').scrollIntoView()); await p.waitForSelector('.view.on', { timeout: 30000 });
    const fill = async () => { await p.fill('#q-msg', 'Deck'); await p.fill('#q-name', 'Ana Test'); await p.fill('#q-place', 'Denver'); await p.fill('#q-email', 'ana@example.com'); await p.click('#ask [type=submit]'); };
    is(said.length, 0, 'no errors before sending: ' + said.slice(0, 3));
    await fill(); await p.waitForFunction(() => /was sent/.test(document.querySelector('.said').textContent)); ok(mail?.to[0] === 'owners@example.com' && mail.reply_to === 'ana@example.com' && /Where: Denver/.test(mail.text), 'email is addressed to the owners'); is(await p.inputValue('#q-msg'), '', 'form clears after sending');
    up = false; console.error = () => {}; await fill(); await p.waitForFunction(() => /didn’t send/.test(document.querySelector('.said').textContent)); is(await p.inputValue('#q-msg'), 'Deck', 'text is kept when sending fails');
    is(block.length, 0, 'security rules block nothing: ' + block.slice(0, 3)); await end();
    for (const [a, b] of [['about-us', '#about'], ['services', '#services'], ['projects', '#work'], ['get-a-quote-2', '#quote']]) { const r = await real(s.url + a, { redirect: 'manual' }); is(r.headers.get('location'), '/' + b, 'old address ' + a); }
    globalThis.fetch = real; s.close();
  },

  // the form's server side
  async mail() {
    const { onRequestPost, onRequest } = await import('../functions/api/quote.js'), real = globalThis.fetch, env = { RESEND_API_KEY: 'k', QUOTE_TO: 'o@example.com', QUOTE_FROM: 'S <s@example.com>' }, sent = []; let status = 200; console.error = () => {};
    globalThis.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return new Response('{}', { status }); };
    const base = { name: 'Ana', place: 'Denver', message: 'New deck', email: 'a@example.com', phone: '', services: ['Siding'], deck: '', website: '' };
    const post = async (d, { e = env, head = {}, raw } = {}) => (await onRequestPost({ request: new Request('https://x.com/api/quote', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://x.com', ...head }, body: raw ?? JSON.stringify(d) }), env: e })).status;
    is(await post(base), 200, 'good request'); is(sent.length, 1, 'one email');
    is(await post({ ...base, website: 'http://spam' }), 200, 'robot gets a quiet yes'); is(sent.length, 1, 'robot sends nothing');
    for (const [d, w] of [[{ name: '' }, 'name'], [{ place: ' ' }, 'place'], [{ message: 'x' }, 'message'], [{ email: '', phone: '' }, 'no contact'], [{ email: 'bad' }, 'email'], [{ email: 'a@b.co,c@d.co' }, 'two emails'], [{ phone: '123' }, 'phone'], [{ message: 'x'.repeat(3001) }, 'long'], [{ services: 'Siding' }, 'services'], [{ name: { a: 1 } }, 'object']]) is(await post({ ...base, ...d }), 422, 'refuses ' + w);
    is(sent.length, 1, 'refused requests send nothing');
    is(await post({ ...base, name: 'Ana\r\nBcc: x@example.com' }), 200, 'line breaks in a name'); ok(!/[\r\n]/.test(sent[1].subject), 'cannot add email headers');
    is(await post(null, { raw: '{oops' }), 400, 'broken data'); is(await post(null, { raw: 'null' }), 422, 'empty data'); is(await post(null, { raw: JSON.stringify({ a: 'x'.repeat(13000) }) }), 413, 'huge data');
    is(await post(base, { head: { origin: 'https://evil.com' } }), 403, 'other websites'); is(await post(base, { head: { origin: 'null' } }), 403, 'hidden origin'); is(await post(base, { head: { 'content-type': 'text/plain' } }), 415, 'wrong type');
    is(await post(base, { e: {} }), 503, 'missing settings'); is(await post(base, { e: { ...env, LIMIT: { limit: async () => ({ success: false }) } } }), 429, 'too many'); status = 500; is(await post(base), 502, 'mail service down'); is(onRequest().status, 405, 'other methods'); globalThis.fetch = real;
  },

  // automatic accessibility check, page and dialogs
  async access() {
    const s = await serve(root + 'dist'), axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
    await Promise.all([[1280, 800], [390, 844]].map(async ([w, h]) => {
      const { p, end } = await open(s, { w, h, reducedMotion: 'reduce', args: [] }); await p.addScriptTag({ content: axe });
      const run = async (what) => { const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.target + ' ' + (n.any[0]?.message || '')).join(' | ')}`)); is(v.length, 0, `${w} ${what}: ${v.join('\n      ')}`); };
      await run('page'); await p.click('#ask [type=submit]'); await run('form with problems'); await p.click('[data-job="0"]'); await run('photo viewer'); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('.notes').showModal()); await run('owner list'); await end();
      const live = await open(s, { w, h, path: '?lab', args: [] }); await live.p.waitForSelector('canvas.on'); await live.p.addScriptTag({ content: axe }); await live.p.waitForTimeout(1500); const v = await live.p.evaluate(async () => (await axe.run('.film', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.target).join(' | ')}`)); is(v.length, 0, `${w} moving film: ${v.join(' ')}`); await live.end();
    })); s.close();
  },
};

const pick = process.argv[2];
if (pick) {
  const t = Date.now();
  try { await groups[pick](); } catch (e) { bad++; console.log('  STOPPED', e.message.split('\n').slice(0, 4).join(' ')); }
  console.log(`${pick}: ${good} passed, ${bad} failed (${Math.round((Date.now() - t) / 1000)} s)`); process.exit(bad ? 1 : 0);
} else {
  const start = (g) => new Promise((k) => { let o = ''; const c = spawn('node', [new URL(import.meta.url).pathname, g]); c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { o += d; }); c.on('close', (x) => { process.stdout.write(o); k(x); }); });
  const r = await Promise.all(Object.keys(groups).filter((g) => g !== 'smooth').map(start)); r.push(await start('smooth')); // timing needs a quiet machine
  process.exit(r.some(Boolean) ? 1 : 0);
}
