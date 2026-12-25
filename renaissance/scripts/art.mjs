// node scripts/art.mjs: draws the poster letters once, as small files.
// The site only shows them. Nothing is drawn while someone scrolls.
import { readFileSync, writeFileSync } from "node:fs";

const F = JSON.parse(readFileSync("src/art/glyphs.json", "utf8"));
const TRACK = -14, EDGE = 35;

/* Letters that stretch like the church's posters: only the stems grow, so the strokes keep their weight. */
const zone = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const soft = (t) => { t = zone(t, 0.13, 0.87); return t * t * (3 - 2 * t); };
const lift = (t, ch) => ("MNVYJ".includes(ch) ? t : "SCÇO".includes(ch) ? soft(t) : (zone(t, 0.22, 0.42) + zone(t, 0.6, 0.8)) / 2);
// Curves are cut into short pieces first, so that they stay smooth when they stretch.
for (const g of Object.values(F.g)) {
  let x = 0, y = 0;
  g.c = g.c.flatMap((c) => {
    const n = c.length, out = [];
    if (c[0] === "Q") {
      const [, a, b, e, f] = c, N = 4, at = (p, q, r, t) => (1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r;
      for (let i = 0; i < N; i++) {
        const t = i / N, u = (i + 1) / N;
        out.push(["Q", (1 - t) * ((1 - u) * x + u * a) + t * ((1 - u) * a + u * e), (1 - t) * ((1 - u) * y + u * b) + t * ((1 - u) * b + u * f), at(x, a, e, u), at(y, b, f, u)]);
      }
    } else out.push(c);
    if (n > 1) { x = c[n - 2]; y = c[n - 1]; }
    return out;
  });
}
const measure = (t) => [...t].reduce((s, c) => s + F.g[c].w + TRACK, -TRACK - 2 * EDGE);
/** One letter, in font units, starting at x and standing on H. */
function letter(ch, x, H) {
  const extra = H - F.cap, Y = (y) => Math.round(H - (extra >= 0 ? y + extra * lift(y / F.cap, ch) : (y * H) / F.cap)), X = (v) => Math.round(x + v);
  return F.g[ch].c.map(([op, ...p]) => (op === "Z" ? "z" : op + p.map((v, i) => (i % 2 ? Y(v) : X(v))).join(" "))).join("");
}
/** ratio is width divided by height. */
function word(text, ratio, color) {
  const W = measure(text), H = Math.round(W / ratio);
  let x = -EDGE, d = "";
  for (const ch of text) { d += letter(ch, x, H); x += F.g[ch].w + TRACK; }
  // Without a color: the gold foil of the church's own Domingo poster.
  const foil = `<linearGradient id="o" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#c8923a"/><stop offset=".3" stop-color="#ecca7d"/><stop offset=".55" stop-color="#bd852c"/><stop offset=".8" stop-color="#e3b75c"/><stop offset="1" stop-color="#b27a24"/></linearGradient>`;
  const paint = `${color ? "" : foil}<path fill="${color ?? "url(#o)"}" d="${d}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" overflow="visible">${paint}</svg>`;
}

const CREAM = "#f3eee4";
const save = (name, text, wide, tall, color) => { writeFileSync(`public/letras/${name}-l.svg`, word(text, wide, color)); writeFileSync(`public/letras/${name}-a.svg`, word(text, tall, color)); };
for (const text of ["DOMINGO", "SUNDAY"]) save(text.toLowerCase(), text, 2.4, 0.95, null);
for (const text of ["MENSAGENS", "MESSAGES", "MENSAJES"]) save(text.toLowerCase(), text, 5.6, 2.1, CREAM);

/* The title keeps its letters apart, because each one moves by itself. */
const T = "RECOMEÇOS", full = measure(T);
const title = (ratio) => { const H = Math.round(full / ratio); return { h: H, letters: [...T].map((ch, i) => ({ w: F.g[ch].w + TRACK - (i === 0 || i === T.length - 1 ? EDGE : 0) + (i === T.length - 1 ? -TRACK : 0), d: letter(ch, i === 0 ? -EDGE : 0, H) })) }; };
writeFileSync("src/art/title.json", JSON.stringify({ wide: title(2.8), tall: title(1.08) }));
console.log("letters drawn");
