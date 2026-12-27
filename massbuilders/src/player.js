// Plays the rendered film at any moment, not only at its pictures.
// Between two pictures it follows small maps of how everything moves (film/flow.py) and draws the moment in between,
// so each pixel of scroll gives its own picture. That also works across gaps of up to four pictures, so the film already
// moves smoothly when only a quarter of it has arrived. The graphics chip draws one flat picture, nothing in 3D.
// Without a graphics chip the same pictures are shown with a short fade between them.
import { MOVES } from './filmdata.js';
import { FINE } from './finedata.js';

export const LAST = 120, STEP = 20, LEAD = 12; // LEAD pictures come before the film: the shot that plays when the page opens
export const SHAPES = { wide: { w: 1600, h: 900, x: 0.65, photo: [776, 82, 588, 784] }, tall: { w: 900, h: 1200, x: 0.42, photo: [0, 0, 900, 1200] } };
// The film comes in two sizes. `small` has every picture: for small panes, and for devices that show plain pictures.
// `fine` is twice as sharp, for phones and large screens. It has every 2nd picture and the opening shot; the graphics chip draws the moments in between.
const SETS = { small: { k: 0.7, every: 1, lead: 0, dir: 'film/' }, fine: { k: 1.4, every: 2, lead: LEAD, dir: 'film/fine/' } };
const REF = 0.7, GAP = 4, MAPS = LAST + LEAD; // the maps count in pixels of the small film
const abs = Math.abs, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Downloaded pictures, shared by everything on the page that plays the film.
const shelves = {}, sheets = {};
const RAW = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
const unpack = (x) => (x instanceof Blob ? createImageBitmap(x, RAW).catch(() => createImageBitmap(x)) : Promise.resolve(x));
async function get(u, priority) {
  try { const r = await fetch(u, { priority }); if (!r.ok) throw new Error(r.status); return await r.blob(); } catch { const m = new Image(); m.src = u; await m.decode(); return m; }
}
const sheet = (shape, media) => (sheets[shape] ??= get(media(`film/move-${shape[0]}.webp`), 'high').then(unpack).catch(() => { sheets[shape] = null; return null; }));
function shelf(shape, set, media) {
  const key = shape + set; if (shelves[key]) return shelves[key];
  const { every, lead, dir } = SETS[set], packed = new Map(), asked = new Set(), users = new Set(), { scale } = MOVES[shape]; let loading = 0;
  const name = (n) => media(`${dir}${shape[0]}${n < 0 ? 'i' + String(-n).padStart(2, '0') : String(n).padStart(3, '0')}.webp`);
  // The opening shot first, when someone waits for it. Then the seven chapters and every 4th picture: enough to move smoothly. Then every 2nd, the fastest moves first, then the rest.
  const worth = (n, at) => (n < 0 ? abs(n - at) * 0.1 : n % GAP === 0 ? abs(n - at) * (n % STEP ? 1 : 0.5) : n % 2 === 0 ? 300 + abs(n - at) - 2 * scale[n] : 700 + abs(n - at));
  const S = shelves[key] = {
    packed, get got() { return packed.size; },
    join(u) { users.add(u); S.more(); }, leave(u) { users.delete(u); },
    more() {
      while (users.size && loading < 8) {
        const L = [...users], at = L[0].at, thin = L.every((u) => u.thin), opens = L.some((u) => u.lead); let best = null, b = Infinity;
        for (let n = opens ? -lead : 0; n <= LAST; n += every) if (!asked.has(n) && !(thin && n % GAP) && worth(n, at) < b) { b = worth(n, at); best = n; }
        if (best === null) return;
        const n = best; asked.add(n); loading++;
        get(name(n), n <= 0 ? 'high' : 'low').then((x) => { packed.set(n, x); }, () => setTimeout(() => asked.delete(n), 4000)).then(() => { loading--; for (const u of users) u.fresh(); S.more(); });
      }
    },
  };
  return S;
}

const VERTEX = `#version 300 es
out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=vec2(p.x+1.,1.-p.y)*.5;gl_Position=vec4(p,0,1);}`;
const PIXEL = `#version 300 es
precision highp float;precision highp int;
in vec2 v;out vec4 o;
uniform sampler2D A,B,M;uniform float t,k,crisp;uniform int a,gap,cols,maps;uniform float s[${GAP}];uniform vec2 cells,all,size,texel;
// how far spot p travels between picture a+i and the next one. The maps of the opening shot, which comes before picture 0, are at the end of the sheet
vec2 move(vec2 p,int i){int n=a+i;if(n<0)n+=maps;vec2 c=clamp(p*cells,vec2(.5),cells-.5);return(texture(M,(vec2(n%cols,n/cols)*cells+c)/all).rg*255.-128.)/127.*s[i]/size;}
vec3 pic(sampler2D T,vec2 p){vec3 c=texture(T,p).rgb;if(crisp<=0.)return c;
  vec3 e=texture(T,p+vec2(texel.x,0)).rgb+texture(T,p-vec2(texel.x,0)).rgb+texture(T,p+vec2(0,texel.y)).rgb+texture(T,p-vec2(0,texel.y)).rgb;return clamp(c+(c*4.-e)*crisp,min(c,e*.25)-.06,max(c,e*.25)+.06);}
// 1 inside the picture, 0 off its edge: what one picture does not show yet is taken from the other
float inside(vec2 p){vec2 d=min(p,1.-p);return clamp(min(d.x,d.y)*40.+.5,0.,1.);}
void main(){
  vec2 p=v,q=v;float w=t;vec3 c;
  if(k>0.){for(int i=${GAP - 1};i>=0;i--){float d=w-float(i);if(d<=0.)continue;vec2 f=move(p,i);f=move(p+(.5-d)*f,i);p-=d*f;w=float(i);}}
  if(k<=0.)c=pic(A,p);else{
    w=t;for(int i=0;i<gap;i++){float d=float(i+1)-w;if(d<=0.)continue;vec2 f=move(q,i);f=move(q+(d-.5)*f,i);q+=d*f;w=float(i+1);}
    float x=(1.-k)*inside(p),y=k*inside(q);c=mix(pic(A,p),pic(B,q),x+y>0.?y/(x+y):k);}
  // noise finer than the eye can see, so the night sky shows no steps
  o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1);
}`;

// draws with the graphics chip. Returns null when there is none worth using
function chip(canvas, S, soft) {
  const g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: !soft });
  if (!g || g.isContextLost()) return null;
  // a graphics chip that is only imitated in software is slower than plain pictures
  if (!soft && /swiftshader|llvmpipe|softpipe|basic render/i.test(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER))) { g.getExtension('WEBGL_lose_context')?.loseContext(); return null; }
  const make = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
  const prog = g.createProgram(); g.attachShader(prog, make(g.VERTEX_SHADER, VERTEX)); g.attachShader(prog, make(g.FRAGMENT_SHADER, PIXEL)); g.linkProgram(prog);
  const { w, h, rw, rh, moves } = S, spare = [], all = new Set(); let U = null, map = null, crisp = 0.22, light = 1, asked = w, mip = false;
  const texture = (far) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, far ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); all.add(t); return t; };
  g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.bindVertexArray(g.createVertexArray()); g.disable(g.DITHER);
  const ready = () => {
    if (U) return true;
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return false;
    g.useProgram(prog); U = Object.fromEntries(['A', 'B', 'M', 't', 'k', 'crisp', 'a', 'gap', 'cols', 'maps', 's', 'cells', 'all', 'size', 'texel'].map((n) => [n, g.getUniformLocation(prog, n)]));
    const [cw, ch] = moves.cells; g.uniform1i(U.A, 0); g.uniform1i(U.B, 1); g.uniform1i(U.M, 2); g.uniform1i(U.cols, moves.cols); g.uniform1i(U.maps, MAPS); g.uniform2f(U.cells, cw, ch); g.uniform2f(U.all, cw * moves.cols, ch * Math.ceil(MAPS / moves.cols)); g.uniform2f(U.size, rw, rh); g.uniform2f(U.texel, 1 / w, 1 / h);
    return true;
  };
  // never more dots than the screen shows, never more than the pictures have
  const fit = (px) => { asked = px; const cw = Math.round(clamp(px, w * 0.5, w) * light), ch = Math.round(cw * h / w); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } g.viewport(0, 0, cw, ch); if (!all.size) mip = cw < w / 1.3; };
  const far = (n) => (n < 0 ? moves.lead[n + LEAD] : moves.scale[n]);
  return {
    kind: 'chip', gap: GAP, fit,
    sheet(b) { map = texture(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, b); b.close?.(); },
    // a picture drawn much smaller than it is gets a half-size copy, so thin lines do not flicker
    put(b) { let t = spare.pop(); if (t) g.bindTexture(g.TEXTURE_2D, t); else { t = texture(mip); g.texStorage2D(g.TEXTURE_2D, mip ? 2 : 1, g.RGBA8, w, h); } g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, b); if (mip) g.generateMipmap(g.TEXTURE_2D); b.close?.(); return t; },
    drop(t) { if (spare.length < 2) spare.push(t); else { g.deleteTexture(t); all.delete(t); } },
    draw(A, B, a, b, f) {
      if (!ready()) return false;
      // up to four pictures apart the maps are followed, a little further a plain fade still looks right
      const far_ = b - a, follows = map && far_ <= GAP, k = far_ ? (f - a) / far_ : 0;
      g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, map); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, B); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, A);
      g.uniform1f(U.t, f - a); g.uniform1f(U.k, follows || far_ <= 12 ? k : k > 0.5 ? 1 : 0); g.uniform1f(U.crisp, mip ? crisp * 0.5 : crisp); g.uniform1i(U.a, a); g.uniform1i(U.gap, follows ? far_ : 0);
      g.uniform1fv(U.s, [0, 1, 2, 3].map((i) => (follows && a + i < b ? far(a + i) : 0)));
      g.drawArrays(g.TRIANGLES, 0, 3); return true;
    },
    lighter() { if (!crisp) return false; crisp = 0; light = 0.7; fit(asked); return true; },
    close() { for (const t of all) g.deleteTexture(t); g.deleteProgram(prog); },
  };
}

function paper(canvas, { w, h }) {
  const g = canvas.getContext('2d', { alpha: false });
  return {
    kind: 'paper', gap: 1, fit() {}, sheet() {}, put: (b) => b, drop: (b) => b.close?.(),
    draw(A, B, a, b, f, slow) {
      const k = a === b ? 0 : (f - a) / (b - a), mix = slow && b - a <= 4 && k > 0.03 && k < 0.97;
      g.globalAlpha = 1; g.drawImage(mix || k <= 0.5 ? A : B, 0, 0, w, h); if (mix) { g.globalAlpha = k; g.drawImage(B, 0, 0, w, h); } return true;
    },
    close() {},
  };
}

// Keeps the pictures around the current moment unpacked, and never more than it needs.
// `need` is how many dots of the screen the whole picture covers, side to side. `lead` asks for the opening shot too.
export function createPlayer(canvas, { shape, media, need = 0, reach = 8, onready, onlost, soft, plain, thin, lead }) {
  const full = SHAPES[shape], moves = MOVES[shape], size = (set) => ({ w: full.w * SETS[set].k, h: full.h * SETS[set].k, rw: full.w * REF, rh: full.h * REF, moves });
  let set = !plain && FINE[shape] && need > full.w * REF * 1.08 ? 'fine' : 'small', art = plain ? null : chip(canvas, size(set), soft);
  if (!art) { if (!plain && canvas.getContext('webgl2')) { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } set = 'small'; const S = size(set); canvas.width = S.w; canvas.height = S.h; art = paper(canvas, S); }
  art.fit(need || full.w * SETS[set].k);
  const books = shelf(shape, set, media), open = new Map(), opening = new Set(), queue = [];
  let late = 0, dir = 1, on = false, dead = false, drawn = '', pump = 0, mapped = 0;
  const me = { at: 0, thin: thin && art.kind === 'chip', lead: !!lead && art.kind === 'chip' && SETS[set].lead > 0, fresh: () => fill() }, step = Math.max(SETS[set].every, me.thin ? GAP : 1);
  if (me.lead) me.at = -LEAD;
  const near = (n) => { const d = (n - me.at) * dir; return on ? d >= -reach && d <= reach * 1.5 : abs(d) <= 1; }, pinned = (n) => n % STEP === 0 && abs(n - me.at) < STEP * 1.25, keep = (n) => near(n) || (on && (pinned(n) || (me.lead && n <= 0)));
  const lost = (e) => { e.preventDefault(); if (dead) return; dead = true; books.leave(me); onlost?.(); }; canvas.addEventListener('webglcontextlost', lost);

  function fill() {
    if (dead) return;
    for (const [n, x] of open) if (!keep(n)) { art.drop(x); open.delete(n); }
    // every 4th picture counts double: with those in place any moment nearby can be drawn
    const cost = (n) => abs(n - me.at) * (n % 4 === 0 ? 0.4 : n % 2 === 0 ? 0.8 : 1), todo = [];
    for (const n of books.packed.keys()) if (!open.has(n) && !opening.has(n) && keep(n)) todo.push(n);
    todo.sort((a, b) => cost(a) - cost(b));
    for (const n of todo.slice(0, Math.max(0, 4 - opening.size))) {
      opening.add(n);
      unpack(books.packed.get(n)).then((b) => { queue.push([n, b]); if (!pump) pump = requestAnimationFrame(hand); }, () => { opening.delete(n); books.packed.delete(n); });
    }
  }
  // hands pictures over one per frame, so a batch that arrives together never holds up the scroll
  function hand() {
    pump = 0; if (dead) return; queue.sort((a, b) => abs(b[0] - me.at) - abs(a[0] - me.at));
    const x = queue.pop(); if (!x) return;
    const [n, b] = x; opening.delete(n); if (keep(n)) { open.set(n, art.put(b)); if (abs(n - me.at) < 6) { drawn = ''; onready?.(); } } else b.close?.();
    if (queue.length) pump = requestAnimationFrame(hand); fill();
  }
  return {
    canvas, get held() { return open.size; }, get got() { return books.got; }, get kind() { return art.kind; }, get set() { return set; }, get drawn() { return drawn; },
    get lead() { return me.lead; }, get mapped() { return mapped === 2; },
    run(v) {
      if (dead) return; on = v; if (!v) { books.leave(me); fill(); return; }
      if (!mapped && art.kind === 'chip') { mapped = 1; sheet(shape, media).then((b) => { if (b && !dead) { art.sheet(b); mapped = 2; drawn = ''; onready?.(); } else mapped = 0; }); }
      books.join(me); fill();
    },
    // shows moment `f`. `slow` allows the plain fade. Says whether this is as good as it gets.
    show(f, slow) {
      if (dead) return true; const lo = me.lead ? -LEAD : 0; f = clamp(f, lo, LAST); if (abs(f - me.at) > 0.02) dir = f > me.at ? 1 : -1;
      me.at = f; fill();
      let a = Math.floor(f), b = Math.ceil(f); while (a >= lo && !open.has(a)) a--; while (b <= LAST && !open.has(b)) b++;
      if (a < lo && b > LAST) return false; if (a < lo) a = b; if (b > LAST) b = a;
      const id = `${a}/${b}/${a === b ? 0 : f.toFixed(3)}/${slow ? 1 : 0}`;
      if (id !== drawn && art.draw(open.get(a), open.get(b), a, b, a === b ? a : f, slow)) drawn = id;
      return drawn === id && (Number.isInteger(f) && f % step === 0 ? a === f && b === f : b - a <= step);
    },
    again() { drawn = ''; },
    // are all the pictures from a to b ready to be drawn
    has(a, b) { for (let n = Math.ceil(a / step) * step; n <= b; n += step) if (!open.has(n)) return false; return true; },
    // the opening shot is over: its pictures can go
    opened() { if (!me.lead) return; me.lead = false; fill(); },
    fit(px) { if (!dead && px) { art.fit(px); drawn = ''; } },
    // told how long each screen took. On a weak graphics chip it first draws smaller, then does without the chip.
    // Screens that were late because a picture was being unpacked do not count.
    took(dt) { if (dead || art.kind !== 'chip' || soft === 'hold' || opening.size || queue.length) return; late = dt > 0.045 ? late + 1 : Math.max(0, late - 0.5); if (late < 10) return; late = 0; drawn = ''; if (!art.lighter()) { this.close(); onlost?.(); } },
    close() { if (dead) return; dead = true; books.leave(me); canvas.removeEventListener('webglcontextlost', lost); for (const x of open.values()) art.drop(x); open.clear(); for (const [, b] of queue) b.close?.(); art.close(); },
  };
}

// Turns "how far along" into a film moment so that the picture always seems to move at about the same speed.
// `calm` is the share that ignores movement, `rest` adds time around each chapter.
export function pacing(shape, moment, end, { calm = 0.4, rest = 0, first = rest, width = 0.09 } = {}) {
  const N = 1200, speed = new Float32Array(N), sum = new Float32Array(N + 1), { pace } = MOVES[shape];
  for (let i = 0; i < N; i++) { const p = ((i + 0.5) / N) * end, f0 = moment((i / N) * end), f1 = moment(((i + 1) / N) * end); speed[i] = f1 > f0 ? pace[Math.min(LAST - 1, Math.floor(moment(p)))] * (f1 - f0) : 0; }
  // smoothed, so the scroll never changes gear suddenly
  const R = Math.round((N / end) * 0.12), soft = speed.map((_, i) => { let a = 0, b = 0; for (let j = -R; j <= R; j++) { const w = 1 + Math.cos((j / R) * Math.PI); a += w * (speed[clamp(i + j, 0, N - 1)]); b += w; } return a / b; }), mean = soft.reduce((a, b) => a + b) / N;
  for (let i = 0; i < N; i++) { const p = ((i + 0.5) / N) * end, c = Math.round(p), d = (p - c) / width; sum[i + 1] = sum[i] + calm + (1 - calm) * (soft[i] / mean) + (c ? rest : first) * Math.exp(-d * d); }
  const total = sum[N];
  return {
    at(u) { const x = clamp(u) * total; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (sum[m] <= x) a = m; else b = m; } return ((a + (x - sum[a]) / (sum[a + 1] - sum[a] || 1)) / N) * end; },
    of(p) { const x = clamp(p / end) * N, i = Math.min(N - 1, Math.floor(x)); return (sum[i] + (sum[i + 1] - sum[i]) * (x - i)) / total; },
  };
}
