// npm test            runs the groups four at a time, then the opening and the smoothness check by themselves
// node tests/run.mjs page | sizes | film | intro | motion | house | photos | smooth | off | launch | mail | access    runs one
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

// the title card and the opening shot have their own group (`intro`); everywhere else the page starts without them
async function open(site, { w = 1280, h = 800, args = GL, path = '', watch = true, intro = false, waitUntil = 'load', ...o } = {}) {
  if (!intro && !/\.txt$/.test(path)) path += (path.includes('?') ? '&' : '?') + 'nointro';
  const { chromium } = require('playwright'), b = await chromium.launch({ args });
  const c = await b.newContext({ viewport: { width: w, height: h }, ...o }), p = await c.newPage(), said = [];
  if (watch) { p.on('pageerror', (e) => said.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall|Automatic fallback to software WebGL/.test(m.text())) said.push(m.text()); }); p.on('response', (r) => { if (r.status() >= 400) said.push(r.status() + ' ' + r.url()); }); }
  await p.goto(site.url + path, { waitUntil });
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
      const clear = () => p.evaluate(() => document.querySelector('.bar').classList.contains('clear')), leave = (k) => p.evaluate((k) => scrollTo(0, document.querySelector('.film').offsetHeight - innerHeight * k), k); await leave(1); await p.waitForTimeout(250); ok(await clear(), `${w}: the bar is see-through over the film`); await leave(0.7); await p.waitForTimeout(250); ok(!(await clear()), `${w}: and solid before the film's words reach it`);
      is(said.length, 0, `${w}: no errors: ` + said.slice(0, 3)); await end();
    })); s.close();
  },

  // the title card and the shot that plays when the page opens
  async intro() {
    const s = await serve(root + 'dist'), state = (p) => p.evaluate(() => ({ cls: document.documentElement.className, cover: getComputedStyle(document.querySelector('.cover')).display, h1: getComputedStyle(document.querySelector('.hero h1 b')).transform, text: +getComputedStyle(document.querySelector('.hero > p')).opacity, nav: +getComputedStyle(document.querySelector('.act')).opacity, mark: (() => { const r = document.querySelector('.brand img').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.height]; })() }));
    const flat = (m) => m === 'none' || m === 'matrix(1, 0, 0, 1, 0, 0)';
    await Promise.all([
      (async () => { // a phone with three dots per point: the fine film, and the camera coming down
        const { p, said, end } = await open(s, { w: 390, h: 664, path: '?lab&chip=hold', intro: true, isMobile: true, hasTouch: true, deviceScaleFactor: 3, waitUntil: 'commit' });
        await p.waitForSelector('.cover', { state: 'attached' }); const a = await state(p); ok(/\bopening\b/.test(a.cls) && a.cover === 'block', 'phone: the title card is up first'); ok(Math.abs(a.mark[0] - 195) < 2 && Math.abs(a.mark[1] - 295) < 24 && a.mark[2] > 60, `phone: with the logo large in the middle (${a.mark.map(Math.round)})`); ok(!flat(a.h1) && a.text === 0 && a.nav === 0, 'phone: and nothing else yet');
        await p.waitForFunction(() => window.__intro?.state === 'go', null, { timeout: 8000 }); const b = await p.evaluate(() => [__film.play.kind, __film.play.set, document.querySelector('.screen canvas').width, __film.f < -6, document.documentElement.classList.contains('opening-flat')].join()); is(b, 'chip,fine,1260,true,false', 'phone: the camera shot starts, from fine pictures');
        await p.evaluate(() => { window.F = []; window.D = new Set(); const f = () => { F.push(__film.f); D.add(__film.play.drawn.split('/').slice(0, 2).join()); if (__intro.state !== 'done') requestAnimationFrame(f); }; f(); });
        await p.waitForFunction(() => __intro.state === 'done', null, { timeout: 15000 }); await p.waitForTimeout(400);
        const r = await p.evaluate(() => ({ back: Math.max(0, ...F.slice(1).map((x, i) => F[i] - x)), first: F[0], last: __film.f, pairs: D.size, held: __film.play.held, n: F.length })); ok(r.back < 0.001 && r.first < -6 && r.last === 0, `phone: it comes down without stepping back and ends where the film starts (${r.first.toFixed(1)} to ${r.last}, ${r.n} screens)`); ok(r.pairs >= 5, `phone: drawn from its own pictures (${r.pairs} pairs)`); ok(r.held <= 12, `phone: its pictures are let go afterwards (${r.held} held)`);
        const c = await state(p); ok(/opening-past/.test(c.cls) && !/opening-go|opening-skip/.test(c.cls) && c.cover === 'none', 'phone: the card is gone'); ok(flat(c.h1) && c.text === 1 && c.nav === 1, 'phone: headline, words and buttons are there'); ok(Math.abs(c.mark[1] - 32) < 1.5 && Math.abs(c.mark[2] - 30) < 1 && c.mark[0] < 70, `phone: the logo sits in the bar (${c.mark.map(Math.round)})`);
        await p.evaluate(() => scrollTo(0, __film.spot(1))); await p.waitForFunction(() => __film.f === 20 && __film.sharp, null, { timeout: 20000 }).catch(() => ok(false, 'phone: the film plays on after the opening')); is(said.length, 0, 'phone: no errors: ' + said.slice(0, 3)); await end();
      })(),
      (async () => { // no usable graphics chip: the card clears and the house comes closer, without the camera
        const { p, said, end } = await open(s, { w: 1280, h: 720, path: '?lab', intro: true, args: [] }); await p.waitForFunction(() => window.__intro?.state !== 'title', null, { timeout: 8000 });
        ok(await p.evaluate(() => document.documentElement.classList.contains('opening-flat') && __film.play.kind === 'paper' && __film.f === 0), 'plain pictures: the card clears without the camera shot'); await p.waitForFunction(() => __intro.state === 'done', null, { timeout: 9000 }); await p.waitForTimeout(300);
        const c = await state(p); ok(c.cover === 'none' && flat(c.h1) && c.text === 1 && c.nav === 1 && Math.abs(c.mark[1] - 38) < 1.5 && Math.abs(c.mark[2] - 42) < 1, `plain pictures: the page is all there (${c.mark.map(Math.round)})`); is(said.length, 0, 'plain pictures: no errors: ' + said.slice(0, 3)); await end();
      })(),
      (async () => { // impatient: one turn of the wheel ends it
        const { p, said, end } = await open(s, { w: 1280, h: 720, path: '?lab&chip=hold', intro: true }); await p.waitForFunction(() => window.__intro?.state === 'go', null, { timeout: 8000 }); await p.waitForTimeout(300);
        const t = Date.now(); await p.mouse.move(600, 400); await p.mouse.wheel(0, 240); await p.waitForFunction(() => __intro.state === 'done' && __film.f >= 0, null, { timeout: 5000 }).catch(() => ok(false, 'skip: scrolling ends the opening')); ok(Date.now() - t < 2500, `skip: at once (${Date.now() - t} ms)`); await p.waitForTimeout(400);
        const c = await state(p); ok(c.cover === 'none' && c.nav === 1 && Math.abs(c.mark[1] - 38) < 1.5, 'skip: the page is all there'); ok(await p.evaluate(() => scrollY > 100), 'skip: and the scroll went through'); is(said.length, 0, 'skip: no errors: ' + said.slice(0, 3)); await end();
      })(),
      (async () => { // no title card where it would be in the way
        for (const [name, o] of [['a link into the page', { path: '#work' }], ['reduced motion', { reducedMotion: 'reduce' }]]) { const { p, end } = await open(s, { intro: true, args: [], ...o }); await p.waitForTimeout(300); const c = await state(p); ok(!/opening/.test(c.cls) && c.cover === 'none' && c.nav === 1, `${name}: no title card`); await end(); }
        const { p, end } = await open(s, { intro: true, args: [], path: '?lab' }); await p.waitForFunction(() => window.__intro?.state === 'done', null, { timeout: 9000 }); await p.goto(s.url + 'blank.txt'); await p.goBack(); await p.waitForTimeout(500); const c = await state(p); ok(c.cover === 'none' && c.nav === 1, 'the back button: no title card again'); await end();
      })(),
      (async () => { // the rest of the page never arrives: the card must still clear
        const { p, end } = await open(s, { path: 'blank.txt', args: [], watch: false }); await p.route(/assets\/main-.*\.js$/, (r) => r.abort()); await p.goto(s.url); await p.waitForTimeout(600); is((await state(p)).cover, 'block', 'stuck page: the title card is up');
        await p.waitForFunction(() => getComputedStyle(document.querySelector('.cover')).opacity === '0' && getComputedStyle(document.querySelector('.hero > p')).opacity === '1', null, { timeout: 9000 }).then(() => ok(true), () => ok(false, 'stuck page: the card clears by itself')); await end();
      })(),
      (async () => { // the rest of the page arrives very late: the card has cleared by itself, and the page then settles without a second opening
        const { p, said, end } = await open(s, { path: 'blank.txt', watch: true }); await p.route(/assets\/main-.*\.js$/, async (r) => { await new Promise((f) => setTimeout(f, 5200)); r.continue(); }); await p.goto(s.url + '?lab&chip=hold', { waitUntil: 'commit' });
        await p.waitForFunction(() => window.__intro?.state === 'done', null, { timeout: 20000 }).catch(() => ok(false, 'late page: the opening ends')); await p.waitForTimeout(300); const c = await state(p);
        ok(/opening-past/.test(c.cls) && c.cover === 'none' && flat(c.h1) && c.nav === 1 && await p.evaluate(() => __film.f === 0), 'late page: all there, at the start of the film'); is(said.filter((x) => !/blank\.txt|404/.test(x)).length, 0, 'late page: no errors: ' + said.slice(0, 3)); await end();
      })(),
      (async () => { // each screen gets pictures to match its dots
        for (const [w, h, d, want] of [[1280, 720, 1, 'fine 1280'], [1440, 810, 2, 'fine 2240'], [320, 568, 1, 'small 426']]) { const { p, end } = await open(s, { w, h, path: '?lab&chip=hold', deviceScaleFactor: d, isMobile: w < 500, hasTouch: w < 500 }); await p.waitForSelector('canvas.on'); is(await p.evaluate(() => __film.play.set + ' ' + document.querySelector('.screen canvas').width), want, `${w} at ${d} dots per point`); await end(); }
      })(),
    ]); s.close();
  },

  // the parts that make the film move without steps: drawing between pictures, even pace, coming to rest, weak and lost graphics
  async motion() {
    const { pacing } = await import('../src/player.js'), { MOVES } = await import('../src/filmdata.js');
    for (const s of ['wide', 'tall']) {
      const film = (p) => (p < 5 ? p * 20 : 100 + 20 * Math.min(1, (p - 5) / 0.68)), P = pacing(s, film, 6, { calm: 0.33, rest: 1.35, first: 0.5, width: 0.11 }), v = [];
      for (let i = 0; i < 1000; i++) { const f = film(P.at(i / 1000)); v.push((film(P.at((i + 1) / 1000)) - f) * MOVES[s].pace[Math.min(119, Math.floor(f))]); } v.sort((a, b) => a - b);
      ok(v[999] < 2.6 * v[500], `${s}: steady scrolling gives steady movement (top speed is ${(v[999] / v[500]).toFixed(1)} times the middle)`); ok(v[0] >= 0, `${s}: never runs backwards`); for (const i of [0, 1, 2.5, 4, 6]) ok(Math.abs(P.at(P.of(i)) - i) < 0.002, `${s}: chapter ${i} is where the timeline says`);
    }
    const s = await serve(root + 'dist'), W = { w: 1280, h: 720 }, roll = (p, a, b, ms) => p.evaluate(([a, b, ms]) => new Promise((k) => { const A = __film.spot(a), B = __film.spot(b), t0 = performance.now(), g = (t) => { const q = Math.min(1, Math.max(0, (t - t0) / ms)); scrollTo(0, A + (B - A) * q); if (q < 1) requestAnimationFrame(g); else k(); }; requestAnimationFrame(g); }), [a, b, ms]);
    await Promise.all([
      (async () => { // only every 4th picture arrives: the ones in between must still come out right
        const { p, said, end } = await open(s, { ...W, path: 'blank.txt', args: GL, watch: false }); await p.route(/film\/(fine\/)?w(\d+)\.webp$/, (r) => (/w(\d+)\.webp$/.exec(r.request().url())[1] % 4 ? r.abort() : r.continue()));
        await p.goto(s.url + '?lab&chip=hold&nointro'); await p.waitForSelector('canvas.on'); is(await p.evaluate(() => __film.play.kind + ' ' + __film.play.set), 'chip fine', 'the graphics chip draws the film, from the fine pictures'); await p.waitForFunction(() => __film.play.got >= 31, null, { timeout: 20000 });
        const r = [];
        for (const n of [30, 54, 70, 90]) {
          await p.evaluate((n) => scrollTo(0, __film.spot(n / 20)), n); await p.waitForFunction((n) => Math.abs(__film.f - n) < 0.01 && __film.play.drawn.startsWith(`${Math.floor(n / 4) * 4}/${Math.floor(n / 4) * 4 + 4}/`), n, { timeout: 15000 });
          r.push(await p.evaluate(async (n) => {
            const pic = async (k) => { const m = new Image(); m.src = `media/film/fine/w${String(k).padStart(3, '0')}.webp?real`; await m.decode(); return m; }, data = (d) => { const c = Object.assign(document.createElement('canvas'), { width: 560, height: 315 }), g = c.getContext('2d'); d(g); return g.getImageData(0, 0, 560, 315).data; };
            const a = Math.floor(n / 4) * 4, [A, B, T] = await Promise.all([pic(a), pic(a + 4), pic(n)]), drawn = data((g) => { __film.play.again(); __film.play.show(n); g.drawImage(document.querySelector('.screen canvas'), 0, 0, 560, 315); }), truth = data((g) => g.drawImage(T, 0, 0, 560, 315)), fade = data((g) => { g.drawImage(A, 0, 0, 560, 315); g.globalAlpha = (n - a) / 4; g.drawImage(B, 0, 0, 560, 315); });
            const off = (x) => { let e = 0; for (let i = 0; i < x.length; i += 4) e += (x[i] - truth[i]) ** 2 + (x[i + 1] - truth[i + 1]) ** 2 + (x[i + 2] - truth[i + 2]) ** 2; return Math.sqrt(e / (x.length * 0.75)); }; return [off(drawn), off(fade)];
          }, n));
        }
        ok(r.every(([a, b]) => a < b * 0.62), `pictures worked out between others are close to the real ones (off by ${r.map((x) => x[0].toFixed(1))}, a fade is off by ${r.map((x) => x[1].toFixed(1))})`); await end();
      })(),
      (async () => { // stop just short of a chapter
        const { p, said, end } = await open(s, { ...W, path: '?lab', args: [] }); await p.waitForSelector('canvas.on'); is(await p.evaluate(() => __film.play.kind), 'paper', 'without a real graphics chip plain pictures are used'); await p.waitForTimeout(500);
        await p.evaluate(() => { window.P = []; const f = () => { P.push(__film.p); requestAnimationFrame(f); }; f(); }); await roll(p, 0, 1.86, 1300); await p.waitForFunction(() => __film.p === 2 && __film.sharp, null, { timeout: 9000 }).catch(() => ok(false, 'the film glides on to the chapter')); await roll(p, 1.86, 2.5, 700); await p.waitForTimeout(500);
        const [back, end2] = await p.evaluate(() => [Math.max(...P.slice(1).map((x, i) => P[i] - x)), __film.p]); ok(back < 0.001, `and never steps back (${back.toFixed(4)})`); ok(Math.abs(end2 - 2.5) < 0.02, `then follows the scroll again (${end2.toFixed(2)})`);
        await roll(p, 2.5, 2.1, 500); await p.waitForFunction(() => __film.p === 2, null, { timeout: 9000 }).catch(() => ok(false, 'the same going up')); is(said.length, 0, 'no errors: ' + said); await end();
      })(),
      (async () => { // a graphics chip that is too slow, and one that gives up
        const { p, said, end } = await open(s, { ...W, path: '?lab&chip=hold', args: GL }); await p.waitForSelector('canvas.on'); await p.waitForTimeout(400); await p.evaluate(() => { for (let i = 0; i < 30; i++) __film.play.took(0.08); }); is(await p.evaluate(() => __film.play.kind), 'chip', 'held for the tests');
        await p.evaluate(() => document.querySelector('.screen canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await p.waitForFunction(() => __film.play.kind === 'paper', null, { timeout: 5000 }).catch(() => ok(false, 'a lost chip is replaced')); await p.waitForSelector('.screen canvas.on'); await roll(p, 0, 1, 700); await p.waitForFunction(() => __film.p === 1 && __film.sharp, null, { timeout: 9000 }).catch(() => ok(false, 'the film goes on after losing the chip'));
        await p.goto(s.url + '?lab&chip=guard&nointro'); await p.waitForSelector('canvas.on'); await p.waitForFunction(() => { const h = __film.play.held, same = h === window.__h && h > 3; window.__h = h; return same; }, null, { polling: 350, timeout: 15000 }); await p.evaluate(() => { for (let i = 0; i < 11; i++) __film.play.took(0.08); }); is(await p.evaluate(() => document.querySelector('.screen canvas').width + __film.play.kind), '896chip', 'a slow chip first draws smaller'); await p.evaluate(() => { for (let i = 0; i < 11; i++) __film.play.took(0.08); }); is(await p.evaluate(() => __film.play.kind), 'paper', 'and is then left out'); await p.waitForSelector('.screen canvas.on'); ok(true); is(said.length, 0, 'no errors: ' + said); await end();
      })(),
    ]); s.close();
  },

  // the house next to the quote form
  async house() {
    const s = await serve(root + 'dist'), fill = [['#q-msg', 'A 16 by 12 deck off the kitchen.'], ['#q-name', 'Test Person'], ['#q-place', '80202'], ['#q-phone', '303 555 0100']];
    await Promise.all([[1280, 800, 'paper'], [390, 844, 'chip'], [390, 844, 'still'], [320, 568, 'paper']].map(async ([w, h, kind]) => {
      const phone = w < 500, tag = `${w} ${kind}`, still = kind === 'still', { p, said, end } = await open(s, { w, h, path: '?lab' + (kind === 'chip' ? '&chip=hold' : ''), args: kind === 'chip' ? GL : [], isMobile: phone, hasTouch: phone, ...(still && { reducedMotion: 'reduce' }) });
      const says = () => p.textContent('.house figcaption'), rest = async (n) => { if (still) { is(await p.getAttribute('.house .first', 'src'), `media/still-${n + 1}-w.webp`, `${tag}: picture ${n}`); return; } await p.waitForFunction((n) => __house.f === (n + 1) * 20 && document.querySelector('.house .sharp.on')?.src.includes(`still-${n + 1}-w`), n, { timeout: 12000 }).catch(async () => ok(false, `${tag}: layer ${n} is on (${await p.evaluate(() => [__house.layer, __house.f, __house.play?.held, document.querySelector('.house .sharp').src])})`)); };
      await p.evaluate(() => document.querySelector('.house').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await rest(0); is(await says(), 'Fill this in and the house goes up.', `${tag}: says what it does`);
      await p.fill('#q-msg', 'a'); is(await p.evaluate(() => __house.layer), 0, `${tag}: an answer that is too short adds nothing`);
      for (const [i, [q, v]] of fill.entries()) {
        await p.locator(q).tap?.().catch(() => 0); await p.locator(q).focus(); const [a, b] = await p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(), k = document.querySelector('.house').getBoundingClientRect(), side = r.left > k.right; return [r.top - (side ? 60 : Math.max(60, k.top < r.top ? k.bottom : 60)), innerHeight - r.top]; }, q);
        ok(a > -1 && b > 0, `${tag}: ${q} is in sight while typing (${a | 0}, ${b | 0})`); await p.fill(q, v); is(await p.evaluate(() => __house.layer), i + 1, `${tag}: ${q} adds a layer`);
      }
      await p.evaluate(() => document.querySelector('.house').scrollIntoView({ block: 'center' })); await rest(4); is(await says(), 'Siding up. Ready to send.', `${tag}: complete`); await p.fill('#q-place', ''); is(await p.evaluate(() => __house.layer), 3, `${tag}: a missing answer takes one off`); await p.fill('#q-place', '80202');
      await p.click('#ask [type=submit]'); await p.waitForTimeout(1500); is(await p.evaluate(() => getComputedStyle(document.querySelector('.house .photo')).opacity), '1', `${tag}: sending shows the real building`); ok((await p.textContent('.said')).startsWith('Preview only: nothing was sent'), `${tag}: and says nothing was sent`); is(await p.getAttribute('.house', 'aria-hidden'), 'true', `${tag}: screen readers are not bothered with it`);
      is(said.length, 0, `${tag}: no errors: ` + said.slice(0, 3)); await end();
    })); s.close();
  },

  // every photo on the page is really painted, wherever the scroll stops
  async photos() {
    const s = await serve(root + 'dist');
    { // printing before anything was scrolled into sight still shows all of it
      const { p, end } = await open(s, { args: [] }); await p.waitForSelector('.moves'); await p.emulateMedia({ media: 'print' });
      const hidden = await p.evaluate(() => [...document.querySelectorAll('main h2 b, main p, main li > *, main dd, .us, .ride, .jobs button')].filter((e) => !e.closest('.film, .deck, dialog')).filter((e) => { for (let x = e; x && x.tagName !== 'MAIN'; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none') return false; if (+c.opacity < 1 || (c.transform !== 'none' && c.transform !== 'matrix(1, 0, 0, 1, 0, 0)')) return true; } const k = getComputedStyle(e, '::after'); return e.matches('.unveil, .jobs button') && k.content !== 'none' && k.display !== 'none'; }).map((e) => e.tagName + ' ' + e.className + ' ' + e.textContent.trim().slice(0, 24)));
      is(hidden.slice(0, 4).join(), '', 'print: nothing stays hidden'); await end();
    }
    await Promise.all([[1440, 900, 520], [390, 844, 560]].map(async ([w, h, step]) => {
      const { p, end } = await open(s, { w, h, path: '?lab', isMobile: w < 500, hasTouch: w < 500, args: [] }); let seen = 0; const blank = new Set();
      const [y0, y1] = await p.evaluate(() => [document.querySelector('.about').getBoundingClientRect().top + scrollY - 200, document.querySelector('.jobs').getBoundingClientRect().bottom + scrollY]);
      for (let y = y0; y < y1; y += step) {
        await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(1750);
        const look = async () => { const shot = (await p.screenshot()).toString('base64'); return p.evaluate(async (d) => { const m = new Image(); m.src = 'data:image/png;base64,' + d; await m.decode(); const c = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight }), g = c.getContext('2d'); g.drawImage(m, 0, 0, innerWidth, innerHeight); return [...document.querySelectorAll('.jobs button, .us, .ride')].map((e) => { const r = e.getBoundingClientRect(), t = Math.max(90, r.top + 10), k = Math.min(innerHeight, r.bottom) - t; if (k < 60) return null; const a = g.getImageData(Math.max(0, r.left + 10), t, r.width - 20, k).data; let most = 0; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (let i = c; i < a.length; i += 404) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } most = Math.max(most, hi - lo); } return [e.querySelector('img').currentSrc.split('/').pop(), most]; }).filter(Boolean); }, shot); };
        let r = await look(); if (r.some((x) => x[1] < 4)) { await p.waitForTimeout(2500); r = await look(); } // a busy machine may still be uncovering it: only one that stays empty counts
        for (const [n, v] of r) { seen++; if (v < 4) blank.add(n); } // an empty frame is one even colour, even the darkest photo is not
      }
      ok(seen > 15, `${w}: photos looked at (${seen})`); is([...blank].join(), '', `${w}: no blank photos`); await end();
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
  // four at a time, as many as this machine has cores: more and the graphics chip imitated in software falls behind. Timing needs a quiet machine
  const quiet = ['intro', 'smooth'], rest = Object.keys(groups).filter((g) => !quiet.includes(g)), r = [];
  await Promise.all([0, 1, 2, 3].map(async () => { while (rest.length) r.push(await start(rest.shift())); }));
  for (const g of quiet) r.push(await start(g));
  process.exit(r.some(Boolean) ? 1 : 0);
}
