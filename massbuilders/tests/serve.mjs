// Small static server for the tests. serve(folder, {headers:true}) also applies _headers, _redirects and /api/quote.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', xml: 'application/xml', txt: 'text/plain' };
export async function serve(dir, { rules = false, api } = {}) {
  const read = (n) => (rules && existsSync(join(dir, n)) ? readFileSync(join(dir, n), 'utf8') : '');
  const head = []; for (const l of read('_headers').split('\n')) if (/^\S/.test(l)) head.push([l.trim(), []]); else if (l.trim()) { const i = l.indexOf(':'); head.at(-1)[1].push([l.slice(0, i).trim(), l.slice(i + 1).trim()]); }
  const moves = Object.fromEntries(read('_redirects').split('\n').filter(Boolean).map((l) => l.split(' ')).map(([a, b]) => [a, b]));
  const s = createServer(async (q, r) => {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (api && path === '/api/quote') { const body = await new Promise((k) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => k(b)); }); const a = await api(new Request(`http://${q.headers.host}${path}`, { method: q.method, headers: q.headers, body: q.method === 'POST' ? body : undefined })); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(await a.text()); return; }
    if (moves[path]) { r.writeHead(301, { location: moves[path] }); r.end(); return; }
    let f = join(dir, normalize(path)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!f.startsWith(dir) || !existsSync(f)) { r.writeHead(404); r.end('not found'); return; }
    for (const [p, h] of head) if (p === '/*' || (p.endsWith('*') && path.startsWith(p.slice(0, -1)))) h.forEach(([k, v]) => r.setHeader(k, v));
    const ext = f.split('.').pop(); let b = readFileSync(f); r.setHeader('content-type', T[ext] || 'application/octet-stream');
    if (/^(html|js|css)$/.test(ext)) { b = gzipSync(b); r.setHeader('content-encoding', 'gzip'); }
    r.end(b);
  });
  await new Promise((k) => s.listen(0, '127.0.0.1', k));
  return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() };
}
