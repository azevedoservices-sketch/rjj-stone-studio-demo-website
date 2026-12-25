// Receives the quote form and emails it to the owners. Runs on Cloudflare Pages at /api/quote.
// Settings (Pages > Settings > Variables and secrets):
//   RESEND_API_KEY  secret from resend.com
//   QUOTE_TO        where requests go, e.g. the owners' inbox
//   QUOTE_FROM      a sender on a domain verified in Resend, e.g. "Website <quotes@example.com>"
//   LIMIT           optional Cloudflare rate limiting binding
const LIMITS = { name: 100, place: 120, phone: 30, email: 160, message: 3000, deck: 300 };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const clean = (s, keepLines) => [...s].map((c) => (c === '\n' && keepLines ? c : c < ' ' || c === '\u007f' ? ' ' : c)).join('').trim();

export function check(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { error: 'bad request' };
  const v = {};
  for (const [k, max] of Object.entries(LIMITS)) {
    const s = d[k] ?? '';
    if (typeof s !== 'string' || s.length > max) return { error: k };
    v[k] = clean(s, k === 'message');
  }
  const list = d.services ?? [];
  if (!Array.isArray(list) || list.length > 12 || list.some((s) => typeof s !== 'string' || s.length > 60)) return { error: 'services' };
  v.services = list.map((s) => clean(s)).filter(Boolean);
  if (!v.name) return { error: 'name' };
  if (!v.place) return { error: 'place' };
  if (v.message.length < 3) return { error: 'message' };
  if (!v.phone && !v.email) return { error: 'phone' };
  if (v.phone && !/^\d{10,15}$/.test(v.phone.replace(/\D/g, ''))) return { error: 'phone' };
  if (v.email && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(v.email)) return { error: 'email' };
  return { v };
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('origin');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch { /* not an address */ }
    if (host !== new URL(request.url).host) return reply(403, { error: 'origin' });
  }
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return reply(415, { error: 'type' });
  if (env.LIMIT) {
    const { success } = await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' });
    if (!success) return reply(429, { error: 'too many requests' });
  }
  const raw = await request.text();
  if (raw.length > 12000) return reply(413, { error: 'too long' });
  let d;
  try { d = JSON.parse(raw); } catch { return reply(400, { error: 'bad request' }); }
  if (d?.website) return reply(200, { ok: true }); // the hidden field is only filled in by robots
  const { v, error } = check(d);
  if (error) return reply(422, { error });
  if (!env.RESEND_API_KEY || !env.QUOTE_TO || !env.QUOTE_FROM) {
    console.error('quote form: email settings are missing');
    return reply(503, { error: 'not set up' });
  }
  const text = [
    `Name: ${v.name}`, v.phone && `Phone: ${v.phone}`, v.email && `Email: ${v.email}`, `Where: ${v.place}`,
    v.services.length && `About: ${v.services.join(', ')}`, v.deck && `Deck sketch: ${v.deck}`,
  ].filter(Boolean).join('\n') + `\n\n${v.message}\n`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.QUOTE_FROM, to: [env.QUOTE_TO], subject: `Quote request: ${v.name}, ${v.place}`.slice(0, 180), text, ...(v.email && { reply_to: v.email }) }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) { console.error('quote form: mail service said', r.status); return reply(502, { error: 'mail' }); }
  } catch (e) {
    console.error('quote form: mail service unreachable', e.name);
    return reply(502, { error: 'mail' });
  }
  return reply(200, { ok: true });
}

export const onRequest = () => new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
