// Pictures of the page for a person to look at:  node tests/look.mjs outDir 1440x900 film|rest [scale]
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out, size, part, scale = '1'] = process.argv, [w, h] = size.split('x').map(Number), root = new URL('..', import.meta.url).pathname;
const s = await serve(root + 'dist'), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +scale, hasTouch: w < 900, isMobile: w < 900, reducedMotion: part === 'rest' ? 'reduce' : 'no-preference' });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { const t = m.text(); if (!/GL Driver/.test(t)) console.log(m.type(), t.slice(0, 300)); });
await p.goto(s.url + '?lab'); await p.waitForTimeout(900);
if (part === 'film') {
  await p.waitForFunction(() => window.__film, null, { timeout: 30000 }); await p.waitForTimeout(3200);
  const keys = await p.evaluate(() => __film.keys.map((k) => k[0])), stops = [0, ...[1, 2, 3, 4, 5, 6].map((i) => (keys[i * 2] + keys[i * 2 + 1]) / 2)];
  for (const [i, y] of stops.entries()) { await p.evaluate((y) => { scrollTo({ top: y, behavior: 'instant' }); __film.go(); }, y); await p.waitForTimeout(700); if (i === 6) { await p.waitForFunction(() => +getComputedStyle(document.querySelector('.stage')).getPropertyValue('--wipe') === 1, null, { timeout: 20000 }); await p.waitForTimeout(500); } await p.screenshot({ path: `${out}/f${w}_${i}.png` }); }
} else {
  for (const id of ['about', 'check', 'promise', 'work', 'deck', 'services', 'quote']) { const e = p.locator('#' + id); await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(id === 'deck' ? 2200 : 250); }
  await p.evaluate(async () => { document.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; }); await Promise.all([...document.images].map((i) => i.decode().catch(() => 0))); });
  await p.addStyleTag({ content: '.bar,.todo{position:absolute!important}.check .intro{position:static!important}' });
  for (const id of ['about', 'check', 'promise', 'work', 'deck', 'services', 'quote']) await p.locator('#' + id).screenshot({ path: `${out}/r${w}_${id}.png` });
}
await b.close(); s.close();
