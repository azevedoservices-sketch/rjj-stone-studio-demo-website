// Pictures of the page for a person to look at:  node tests/look.mjs outDir 1440x900 film|rest|deck [scale]
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out, size, part, scale = '1'] = process.argv, [w, h] = size.split('x').map(Number), root = new URL('..', import.meta.url).pathname;
const s = await serve(root + 'dist'), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +scale, hasTouch: w < 900, isMobile: w < 900, reducedMotion: part === 'film' ? 'no-preference' : 'reduce' });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { const t = m.text(); if (!/GL Driver/.test(t)) console.log(m.type(), t.slice(0, 300)); });
await p.goto(s.url + (part === 'film' ? '?lab' : ''));
if (part === 'film') {
  await p.waitForTimeout(1800);
  for (let i = 0; i <= 6; i++) {
    await p.evaluate((i) => scrollTo(0, __film.spot(i)), i);
    await p.waitForFunction((i) => Math.abs(__film.p - i) < 0.001 && (i === 6 || __film.sharp), i, { timeout: 20000 }).catch(() => console.log('chapter', i, 'did not settle'));
    await p.waitForTimeout(900); await p.screenshot({ path: `${out}/f${w}_${i}.png` });
  }
} else {
  await p.evaluate(async () => { document.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; }); await Promise.all([...document.images].filter((i) => i.src).map((i) => i.decode().catch(() => 0))); });
  const ids = part === 'deck' ? ['deck'] : ['about', 'check', 'promise', 'work', 'services', 'quote'];
  if (part === 'deck') { await p.locator('.view').scrollIntoViewIfNeeded(); await p.waitForSelector('.view.on', { timeout: 30000 }); await p.waitForTimeout(700); }
  await p.addStyleTag({ content: '.bar{display:none!important}.check .intro{position:static!important}' });
  for (const id of ids) await p.locator('#' + id).screenshot({ path: `${out}/r${w}_${id}.png` });
  if (part !== 'deck') await p.locator('footer').screenshot({ path: `${out}/r${w}_footer.png` });
}
await b.close(); s.close();
