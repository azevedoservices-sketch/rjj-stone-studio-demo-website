// Takes the picture shown where a browser can't draw the deck in 3D. Run after changing src/deck.js:  node build.mjs && node tests/deckpic.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('..', import.meta.url).pathname;
const s = await serve(root + 'dist'), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
await p.goto(s.url); await p.addStyleTag({ content: '.view{width:1200px!important;height:900px!important;min-height:0!important}.view>:not(canvas),.view~*,.bar{visibility:hidden!important}' });
await p.locator('.view').scrollIntoViewIfNeeded(); await p.waitForSelector('.view.on', { timeout: 30000 }); await p.waitForTimeout(1200);
const png = (await p.locator('.view canvas').screenshot()).toString('base64');
const webp = await p.evaluate(async (d) => { const m = new Image(); m.src = 'data:image/png;base64,' + d; await m.decode(); const c = Object.assign(document.createElement('canvas'), { width: m.width, height: m.height }); c.getContext('2d').drawImage(m, 0, 0); return c.toDataURL('image/webp', 0.86).split(',')[1]; }, png);
writeFileSync(`${root}src/media/deck.webp`, Buffer.from(webp, 'base64')); console.log(`deck.webp ${Math.round(webp.length * 0.75 / 1024)} KB`); await b.close(); s.close();
