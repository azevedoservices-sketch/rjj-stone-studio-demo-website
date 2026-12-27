// Plays the rendered film at any moment, not only at its 121 pictures.
// Between two pictures it follows small maps of how everything moves (film/flow.py) and draws the moment in between,
// so each pixel of scroll gives its own picture. That also works across gaps of up to four pictures, so the film already
// moves smoothly when only a quarter of it has arrived. The graphics chip draws one flat picture, nothing in 3D.
// Without a graphics chip the same pictures are shown with a short fade between them.
import { MOVES } from './filmdata.js';

export const LAST = 120, STEP = 20;
export const SHAPES = { wide: { w: 1600, h: 900, x: 0.65, photo: [776, 82, 588, 784] }, tall: { w: 900, h: 1200, x: 0.42, photo: [0, 0, 900, 1200] } };
const MOVING = 0.7, GAP = 4; // the film's pictures are 70% of the sizes above
const abs = Math.abs, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Downloaded pictures, shared by everything on the page that plays the film.
const shelves = {};
function shelf(shape, media) {
  if (shelves[shape]) return shelves[shape];
  const packed = new Array(LAST + 1), asked = new Set(), users = new Set(); let loading = 0, sheet = null;
  async function get(u) {
    try { const r = await fetch(u, { priority: 'low' }); if (!r.ok) throw new Error(r.status); return await r.blob(); } catch { const m = new Image(); m.src = u; await m.decode(); return m; }
  }
  // the seven chapters and every 4th picture first: enough to move smoothly. Then every 2nd, the fastest moves first, then the rest.
  const worth = (n, at) => (n % GAP === 0 ? abs(n - at) * (n % STEP ? 1 : 0.5) : n % 2 === 0 ? 300 + abs(n - at) - 2 * MOVES[shape].scale[n] : 700 + abs(n - at));
  const S = shelves[shape] = {
    packed, get got() { return packed.filter(Boolean).length; },
    sheet: () => (sheet ??= get(media(`film/move-${shape[0]}.webp`)).then((b) => (b instanceof Blob ? createImageBitmap(b, RAW) : b), () => { sheet = null; return null; })),
    join(u) { users.add(u); S.more(); }, leave(u) { users.delete(u); },
    more() {
      while (users.size && loading < 8) {
        const L = [...users], at = L[0].at, thin = L.every((u) => u.thin); let best = -1, b = Infinity;
        for (let n = 0; n <= LAST; n++) if (!asked.has(n) && !(thin && n % GAP) && worth(n, at) < b) { b = worth(n, at); best = n; }
        if (best < 0) return;
        const n = best; asked.add(n); loading++;
        get(media(`film/${shape[0]}${String(n).padStart(3, '0')}.webp`)).then((x) => { packed[n] = x; }, () => setTimeout(() => asked.delete(n), 4000)).then(() => { loading--; for (const u of users) u.fresh(); S.more(); });
      }
    },
  };
  return S;
}
const RAW = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
const unpack = (x) => (x instanceof Blob ? createImageBitmap(x, RAW).catch(() => createImageBitmap(x)) : Promise.resolve(x));

const VERTEX = `#version 300 es
out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=vec2(p.x+1.,1.-p.y)*.5;gl_Position=vec4(p,0,1);}`;
const PIXEL = `#version 300 es
precision highp float;precision highp int;
in vec2 v;out vec4 o;
uniform sampler2D A,B,M;uniform float t,k,crisp;uniform int a,gap,cols;uniform float s[${GAP}];uniform vec2 cells,all,size;
// how far spot p travels between picture a+i and the next one
vec2 move(vec2 p,int i){int n=a+i;vec2 c=clamp(p*cells,vec2(.5),cells-.5);return(texture(M,(vec2(n%cols,n/cols)*cells+c)/all).rg*255.-128.)/127.*s[i]/size;}
vec3 pic(sampler2D T,vec2 p){vec2 d=1./size;vec3 c=texture(T,p).rgb;if(crisp<=0.)return c;
  vec3 e=texture(T,p+vec2(d.x,0)).rgb+texture(T,p-vec2(d.x,0)).rgb+texture(T,p+vec2(0,d.y)).rgb+texture(T,p-vec2(0,d.y)).rgb;return clamp(c+(c*4.-e)*crisp,min(c,e*.25)-.06,max(c,e*.25)+.06);}
void main(){
  vec2 p=v,q=v;float w=t;
  if(k>0.){for(int i=${GAP - 1};i>=0;i--){float d=w-float(i);if(d<=0.)continue;vec2 f=move(p,i);f=move(p+(.5-d)*f,i);p-=d*f;w=float(i);}}
  if(k<=0.){o=vec4(pic(A,p),1);return;}
  w=t;for(int i=0;i<gap;i++){float d=float(i+1)-w;if(d<=0.)continue;vec2 f=move(q,i);f=move(q+(d-.5)*f,i);q+=d*f;w=float(i+1);}
  o=vec4(mix(pic(A,p),pic(B,q),k),1);
}`;

// draws with the graphics chip. Returns null when there is none worth using
function chip(canvas, S, soft) {
  const g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: !soft });
  if (!g || g.isContextLost()) return null;
  // a graphics chip that is only imitated in software is slower than plain pictures
  if (!soft && /swiftshader|llvmpipe|softpipe|basic render/i.test(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER))) { g.getExtension('WEBGL_lose_context')?.loseContext(); return null; }
  const make = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
  const prog = g.createProgram(); g.attachShader(prog, make(g.VERTEX_SHADER, VERTEX)); g.attachShader(prog, make(g.FRAGMENT_SHADER, PIXEL)); g.linkProgram(prog);
  const { w, h, moves } = S, spare = [], all = []; let U = null, map = null, crisp = 0.22;
  const texture = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); all.push(t); return t; };
  g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.bindVertexArray(g.createVertexArray()); g.disable(g.DITHER);
  const ready = () => {
    if (U) return true;
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return false;
    g.useProgram(prog); U = Object.fromEntries(['A', 'B', 'M', 't', 'k', 'crisp', 'a', 'gap', 'cols', 's', 'cells', 'all', 'size'].map((n) => [n, g.getUniformLocation(prog, n)]));
    const [cw, ch] = moves.cells; g.uniform1i(U.A, 0); g.uniform1i(U.B, 1); g.uniform1i(U.M, 2); g.uniform1i(U.cols, moves.cols); g.uniform2f(U.cells, cw, ch); g.uniform2f(U.all, cw * moves.cols, ch * Math.ceil(LAST / moves.cols)); g.uniform2f(U.size, w, h);
    g.viewport(0, 0, canvas.width, canvas.height); return true;
  };
  return {
    kind: 'chip', gap: GAP,
    sheet(b) { map = texture(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, b); b.close?.(); },
    put(b) { let t = spare.pop(); if (t) g.bindTexture(g.TEXTURE_2D, t); else { t = texture(); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h); } g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, b); b.close?.(); return t; },
    drop(t) { spare.push(t); },
    draw(A, B, a, b, f) {
      if (!ready()) return false;
      const follows = map && b - a <= GAP, k = b === a ? 0 : (f - a) / (b - a);
      g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, map); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, B); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, A);
      g.uniform1f(U.t, f - a); g.uniform1f(U.k, follows ? k : k > 0.5 ? 1 : 0); g.uniform1f(U.crisp, crisp); g.uniform1i(U.a, a); g.uniform1i(U.gap, follows ? b - a : 0);
      g.uniform1fv(U.s, [0, 1, 2, 3].map((i) => (follows && a + i < b ? moves.scale[a + i] : 0)));
      g.drawArrays(g.TRIANGLES, 0, 3); return true;
    },
    lighter() { if (!crisp) return false; crisp = 0; canvas.width = w; canvas.height = h; g.viewport(0, 0, w, h); return true; },
    close() { for (const t of all) g.deleteTexture(t); g.deleteProgram(prog); },
  };
}

function paper(canvas, { w, h }) {
  const g = canvas.getContext('2d', { alpha: false });
  return {
    kind: 'paper', gap: 1, sheet() {}, put: (b) => b, drop: (b) => b.close?.(),
    draw(A, B, a, b, f, slow) {
      const k = a === b ? 0 : (f - a) / (b - a), mix = slow && b - a <= 4 && k > 0.03 && k < 0.97;
      g.globalAlpha = 1; g.drawImage(mix || k <= 0.5 ? A : B, 0, 0, w, h); if (mix) { g.globalAlpha = k; g.drawImage(B, 0, 0, w, h); } return true;
    },
    close() {},
  };
}

// Keeps the pictures around the current moment unpacked, and never more than it needs.
export function createPlayer(canvas, { shape, media, reach = 8, onready, onlost, soft, plain, thin }) {
  const full = SHAPES[shape], S = { w: full.w * MOVING, h: full.h * MOVING, moves: MOVES[shape] }, books = shelf(shape, media), open = new Map(), opening = new Set(), queue = [];
  canvas.width = full.w; canvas.height = full.h;
  let art = plain ? null : chip(canvas, S, soft); if (!art) { if (!plain && canvas.getContext('webgl2')) { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } canvas.width = S.w; canvas.height = S.h; art = paper(canvas, S); }
  let late = 0, dir = 1, on = false, dead = false, drawn = '', pump = 0, mapped = false;
  const me = { at: 0, thin: thin && art.kind === 'chip', fresh: () => fill() }, fine = me.thin ? GAP : 1;
  const near = (n) => { const d = (n - me.at) * dir; return on ? d >= -reach && d <= reach * 1.5 : abs(d) <= 1; }, pinned = (n) => n % STEP === 0, keep = (n) => near(n) || (on && pinned(n));
  const lost = (e) => { e.preventDefault(); if (dead) return; dead = true; books.leave(me); onlost?.(); }; canvas.addEventListener('webglcontextlost', lost);

  function fill() {
    if (dead) return;
    for (const [n, x] of open) if (!keep(n)) { art.drop(x); open.delete(n); }
    // every 4th picture counts double: with those in place any moment nearby can be drawn
    const cost = (n) => abs(n - me.at) * (n % 4 === 0 ? 0.4 : n % 2 === 0 ? 0.8 : 1), todo = [];
    for (let n = 0; n <= LAST; n++) if (books.packed[n] && !open.has(n) && !opening.has(n) && keep(n)) todo.push(n);
    todo.sort((a, b) => cost(a) - cost(b));
    for (const n of todo.slice(0, Math.max(0, 4 - opening.size))) {
      opening.add(n);
      unpack(books.packed[n]).then((b) => { queue.push([n, b]); if (!pump) pump = requestAnimationFrame(hand); }, () => { opening.delete(n); books.packed[n] = null; });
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
    canvas, get held() { return open.size; }, get got() { return books.got; }, get kind() { return art.kind; }, get drawn() { return drawn; },
    run(v) {
      if (dead) return; on = v; if (!v) { books.leave(me); fill(); return; }
      if (!mapped && art.kind === 'chip') { mapped = true; books.sheet().then((b) => { if (b && !dead) { art.sheet(b); drawn = ''; onready?.(); } }); }
      books.join(me); fill();
    },
    // shows moment `f`. `slow` allows the plain fade. Says whether this is as good as it gets.
    show(f, slow) {
      if (dead) return true; if (abs(f - me.at) > 0.02) dir = f > me.at ? 1 : -1;
      me.at = f; fill();
      let a = Math.floor(f), b = Math.ceil(f); while (a >= 0 && !open.has(a)) a--; while (b <= LAST && !open.has(b)) b++;
      if (a < 0 && b > LAST) return false; if (a < 0) a = b; if (b > LAST) b = a;
      const id = `${a}/${b}/${a === b ? 0 : f.toFixed(3)}/${slow ? 1 : 0}`;
      if (id !== drawn && art.draw(open.get(a), open.get(b), a, b, a === b ? a : f, slow)) drawn = id;
      return drawn === id && (Number.isInteger(f) && fine === 1 ? a === f && b === f : b - a <= fine);
    },
    again() { drawn = ''; },
    // told how long each screen took. On a weak graphics chip it first draws smaller, then does without the chip
    took(dt) { if (dead || art.kind !== 'chip' || soft === 'hold') return; late = dt > 0.045 ? late + 1 : Math.max(0, late - 0.5); if (late < 10) return; late = 0; drawn = ''; if (!art.lighter()) { this.close(); onlost?.(); } },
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
