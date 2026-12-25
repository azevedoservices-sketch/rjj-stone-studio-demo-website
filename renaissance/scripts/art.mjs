// node scripts/art.mjs: draws the poster letters and the two stage walls once, as small files.
// The site only shows them. Nothing is drawn while someone scrolls.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const F = JSON.parse(readFileSync("src/art/glyphs.json", "utf8"));
const TRACK = -14, EDGE = 35;

/* Letters that stretch like the church's posters: only the stems grow, so the strokes keep their weight. */
const zone = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const soft = (t) => { t = zone(t, 0.13, 0.87); return t * t * (3 - 2 * t); };
const lift = (t, ch) => ("MNVYJ17".includes(ch) ? t : "SCÇO02345689".includes(ch) ? soft(t) : (zone(t, 0.22, 0.42) + zone(t, 0.6, 0.8)) / 2);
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
function word(text, ratio, color, image) {
  const W = measure(text), H = Math.round(W / ratio);
  let x = -EDGE, d = "";
  for (const ch of text) { d += letter(ch, x, H); x += F.g[ch].w + TRACK; }
  const low = /Ç/.test(text) ? 170 : 12;
  const paint = image ? `<clipPath id="a"><path d="${d}"/></clipPath><image href="${image}" width="${W}" height="${H + low}" preserveAspectRatio="xMidYMid slice" clip-path="url(#a)"/>` : `<path fill="${color}" d="${d}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" overflow="visible">${paint}</svg>`;
}

/* The stage wall: painted marble, violet and turquoise. */
const shader = `precision highp float;uniform vec2 r;uniform float t,m,d,c;uniform vec2 q;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float b(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec2 k=gl_FragCoord.xy;vec2 u=(k-.5*r)/min(r.x,r.y);u+=q*.05;u.y*=1.7;
vec2 w=vec2(b(u*1.3+t*.05),b(u*1.3+vec2(5.2,1.3)-t*.04));vec2 v=vec2(b(u*1.5+2.6*w+t*.03),b(u*1.5+2.6*w+vec2(8.3,2.8)));float f=b(u*1.2+2.8*v);
vec3 A=mix(vec3(.055,.035,.17),vec3(.33,.10,.78),smoothstep(.25,.62,f));A=mix(A,vec3(.12,.36,.86),smoothstep(.42,.75,v.x));A=mix(A,vec3(.07,.05,.22),smoothstep(.52,.72,w.y));
vec3 B=mix(vec3(.10,.60,.70),vec3(.36,.85,.86),smoothstep(.25,.62,f));B=mix(B,vec3(.07,.54,.84),smoothstep(.45,.72,v.x));B=mix(B,vec3(.62,.93,.90),smoothstep(.55,.75,w.y));
vec3 o=mix(A,B,smoothstep(m*1.6-.55,m*1.6-.75,1.-(f*.5+k.y/r.y*.5)));
float vein=smoothstep(.022,.0,abs(f-.5))+.55*smoothstep(.014,.0,abs(v.x-.47));o+=vein*mix(vec3(.55,.58,.95),vec3(.5,.35,.95)*-.35,m);
gl_FragColor=vec4(o*1.12*(1.-d)*step(0.,c),1.);}`;
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
const walls = await page.evaluate((fs) => [0, 1].map((m) => {
  const cv = Object.assign(document.createElement("canvas"), { width: 960, height: 640 }), gl = cv.getContext("webgl", { preserveDrawingBuffer: true, alpha: false });
  const pr = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(pr, s); }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(pr, n);
  gl.uniform2f(u("r"), 960, 640); gl.uniform1f(u("t"), 20); gl.uniform1f(u("m"), m); gl.uniform1f(u("d"), 0); gl.uniform1f(u("c"), 1); gl.uniform2f(u("q"), 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return cv.toDataURL("image/png").split(",")[1];
}), shader);
await browser.close();
const violet = Buffer.from(walls[0], "base64");
await sharp(violet).webp({ quality: 62 }).toFile("public/telao-violeta.webp");
await sharp(Buffer.from(walls[1], "base64")).webp({ quality: 58 }).toFile("public/telao-agua.webp");
const inside = `data:image/webp;base64,${(await sharp(violet).resize(600).webp({ quality: 55 }).toBuffer()).toString("base64")}`;

const CREAM = "#f4ede3";
const verbs = { AMAR: "#2a0410", CONECTAR: "#0b1b4d", DISCIPULAR: CREAM, SERVIR: "#0a0814", ADORAR: "#06123a" };
const save = (name, text, wide, tall, color, image) => { writeFileSync(`public/letras/${name}-l.svg`, word(text, wide, color, image)); writeFileSync(`public/letras/${name}-a.svg`, word(text, tall, color, image)); };
for (const [text, color] of Object.entries(verbs)) save(text.toLowerCase(), text, 2.9, 1.05, color);
for (const text of ["DOMINGO", "SUNDAY"]) save(text.toLowerCase(), text, 2, 0.78, null, inside);
for (const text of ["MENSAGENS", "MESSAGES", "MENSAJES"]) save(text.toLowerCase(), text, 4.4, 1.7, CREAM);

/* The title keeps its letters apart, because each one moves by itself. */
const T = "RECOMEÇOS", full = measure(T);
const title = (ratio) => { const H = Math.round(full / ratio); return { h: H, letters: [...T].map((ch, i) => ({ w: F.g[ch].w + TRACK - (i === 0 || i === T.length - 1 ? EDGE : 0) + (i === T.length - 1 ? -TRACK : 0), d: letter(ch, i === 0 ? -EDGE : 0, H) })) }; };
writeFileSync("src/art/title.json", JSON.stringify({ wide: title(2.8), tall: title(1.08) }));
/* The ten digits, one under the other, for the amount in giving. Every digit has the same width, so nothing jumps when they roll. */
const slot = 500, tall = 1180;
writeFileSync("src/art/digits.json", JSON.stringify({ w: slot, h: tall, d: [..."0123456789"].map((ch) => letter(ch, (slot - F.g[ch].w) / 2, tall)) }));
console.log("letters and walls drawn");
