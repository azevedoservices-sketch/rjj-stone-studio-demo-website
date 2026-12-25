// node build.mjs            -> dist/ (preview site) and massbuilders-preview.html (the same in one file)
// node build.mjs --launch   -> launch/ (live site). Stops if something customers need is missing.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from './src/page.mjs';

const root = dirname(fileURLToPath(import.meta.url)), src = join(root, 'src'), at = (...p) => join(root, ...p);
const content = JSON.parse(readFileSync(process.env.CONTENT || at('content.json'), 'utf8'));
const launch = process.argv.includes('--launch'), out = process.env.OUT || at(launch ? 'launch' : 'dist');

if (launch) {
  const miss = [];
  if (!content.phone && !content.email) miss.push('phone or email: customers have no way to reach the company');
  if (content.phone && content.phone.replace(/\D/g, '').replace(/^1/, '').length !== 10) miss.push('phone: needs 10 digits');
  if (!content.quoteEndpoint) miss.push('quoteEndpoint: the quote form has nowhere to send');
  if (!/^https:\/\/[^/]+$/.test(content.site)) miss.push('site: must look like https://example.com');
  if (miss.length) { console.error('Not ready to launch. Fill these in content.json:\n- ' + miss.join('\n- ')); process.exit(1); }
}

mkdirSync(join(out, 'media'), { recursive: true }); mkdirSync(join(out, 'assets'), { recursive: true });
const hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10);
const common = { bundle: true, minify: true, target: 'es2021', legalComments: 'none', logLevel: 'error', absWorkingDir: root };

// site: split so the 3D code only downloads when it will be used
const made = Object.keys((await build({ ...common, entryPoints: [join(src, 'main.js')], outdir: join(out, 'assets'), format: 'esm', splitting: true, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true })).metafile.outputs).map((f) => f.split('/').pop());
const mainFile = made.find((f) => /^main-/.test(f));
const css = (await build({ ...common, entryPoints: [join(src, 'style.css')], write: false, external: ['*.woff2'] })).outputFiles[0].text;
const font = readFileSync(join(src, 'fonts/archivo.woff2')), fontName = `archivo-${hash(font)}.woff2`;
writeFileSync(join(out, 'assets', fontName), font);
const siteCss = css.replace(/url\([^)]*archivo\.woff2["']?\)/, `url(${fontName})`), cssName = `style-${hash(siteCss)}.css`;
writeFileSync(join(out, 'assets', cssName), siteCss);
cpSync(join(src, 'media'), join(out, 'media'), { recursive: true });

writeFileSync(join(out, 'index.html'), page(content, {
  mode: launch ? 'launch' : 'preview', srcset: true, media: (n) => 'media/' + n,
  css: `<link rel="preload" href="assets/${fontName}" as="font" type="font/woff2" crossorigin>\n<link rel="stylesheet" href="assets/${cssName}">`,
  js: `<script type="module" src="assets/${mainFile}"></script>`,
}));

if (launch) {
  writeFileSync(join(out, '_headers'), `/*
  Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Strict-Transport-Security: max-age=31536000
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/media/*
  Cache-Control: public, max-age=604800
`);
  // addresses of the old site keep working
  writeFileSync(join(out, '_redirects'), '/home / 301\n/about-us /#about 301\n/services /#services 301\n/projects /#work 301\n/get-a-quote-2 /#quote 301\n');
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${content.site}/sitemap.xml\n`);
  writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${content.site}/</loc></url></urlset>\n`);
} else if (!process.env.OUT) {
  const js = (await build({ ...common, entryPoints: [join(src, 'main.js')], write: false, format: 'iife' })).outputFiles[0].text;
  const type = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
  const data = (n) => `data:${type[n.split('.').pop()]};base64,${readFileSync(join(src, 'media', n)).toString('base64')}`;
  const big = Object.fromEntries(content.projects.flatMap((j) => j.p).map((n) => [`${n}-1200.webp`, data(`${n}-1200.webp`)]));
  writeFileSync(at('massbuilders-preview.html'), page(content, {
    mode: 'preview', srcset: false, media: (n) => (existsSync(join(src, 'media', n)) ? data(n === 'p08-600.webp' ? 'p08-1200.webp' : n) : ''),
    css: `<style>${css.replace(/url\([^)]*archivo\.woff2["']?\)/, `url(data:font/woff2;base64,${font.toString('base64')})`)}</style>`,
    js: `<script>window.__M=${JSON.stringify(big)}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script>`,
  }));
}
// nothing is ever deleted: files from earlier builds stay until someone empties the folder
const old = readdirSync(join(out, 'assets')).filter((f) => ![...made, fontName, cssName].includes(f));
if (old.length) console.log(`${old.length} unused files from earlier builds are still in ${out}/assets`);
console.log(`${launch ? 'launch/' : 'dist/ and massbuilders-preview.html'} built`);
