// Renders the six still pictures used where 3D or motion is off. Run after changing film.js:  node tests/stills.mjs
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const root = new URL('..', import.meta.url).pathname;
const js = (await build({ stdin: { contents: `import{createFilm}from'./src/film.js';window.go=(p)=>{const c=document.querySelector('canvas');c.style.width='1200px';c.style.height='800px';window.F??=createFilm(c,{dpr:1});F.resize(1200,800,[600,400,p?800:860],[600,400,600],false);F.set(p);F.intro(1);F.draw(3);F.draw(3)}`, resolveDir: root }, bundle: true, minify: true, format: 'iife', write: false })).outputFiles[0].text;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1200, height: 800 } });
await p.setContent('<body style="margin:0"><canvas style="display:block"></canvas>'); await p.addScriptTag({ content: js });
for (let i = 0; i < 6; i++) {
  await p.evaluate((i) => go(i), i); const png = (await p.screenshot()).toString('base64');
  const webp = await p.evaluate(async (s) => { const m = new Image(); m.src = 'data:image/png;base64,' + s; await m.decode(); const c = document.createElement('canvas'); c.width = 1200; c.height = 800; c.getContext('2d').drawImage(m, 0, 0); return c.toDataURL('image/webp', 0.8).split(',')[1]; }, png);
  writeFileSync(`${root}src/media/still-${i}.webp`, Buffer.from(webp, 'base64')); console.log(`still-${i}.webp`, Math.round(webp.length * 0.75 / 1024) + ' KB');
}
await b.close();
