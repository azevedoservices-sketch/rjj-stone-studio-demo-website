// Shared 3D parts: building pieces that assemble on the graphics chip, wood, snow, sky, trees, mountains.
import * as THREE from 'three';

export const NAVY = 0x031d38, GOLD = 0xd09848;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const span = (x, a, b) => clamp((x - a) / (b - a));
export const smooth = (x) => x * x * (3 - 2 * x);
export const mix = (a, b, t) => a + (b - a) * t;

/* A Bag collects many small solids into one mesh. Every solid has a start time, a duration, a place it
   comes from and a size it grows from, so one number (uP, 0 to 1) assembles the whole layer. */
export class Bag {
  constructor(seed = 1) {
    this.r = rng(seed);
    this.p = []; this.n = []; this.u = []; this.c = []; this.pv = []; this.fr = []; this.s0 = []; this.t = [];
    this.col = new THREE.Color();
  }
  // convex outline `pts` [[a,b],...] on a plane, pushed `depth` along the third axis
  prism(pts, axis, at, depth, o = {}) {
    const { r } = this;
    const put = axis === 'x' ? (a, b, d) => [at + d, b, a] : axis === 'y' ? (a, b, d) => [a, at + d, b] : (a, b, d) => [a, b, at + d];
    const front = pts.map(([a, b]) => put(a, b, depth)), back = pts.map(([a, b]) => put(a, b, 0));
    const faces = [front, back.slice().reverse()];
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      faces.push([back[i], back[j], front[j], front[i]]);
    }
    this.solid(faces, o);
    return r;
  }
  box(x0, y0, z0, x1, y1, z1, o = {}) {
    const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y1, z0], d = [x0, y1, z0];
    const e = [x0, y0, z1], f = [x1, y0, z1], g = [x1, y1, z1], h = [x0, y1, z1];
    this.solid([[e, f, g, h], [b, a, d, c], [f, b, c, g], [a, e, h, d], [h, g, c, d], [a, b, f, e]], o);
  }
  // a beam between two points, `w` wide and `h` deep, `up` says which way deep is
  beam(A, B, w, h, o = {}) {
    const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B);
    const dir = b.clone().sub(a).normalize();
    const up = new THREE.Vector3(...(o.up || [0, 1, 0]));
    const side = new THREE.Vector3().crossVectors(dir, up).normalize().multiplyScalar(w / 2);
    const top = new THREE.Vector3().crossVectors(side, dir).normalize().multiplyScalar(h / 2);
    const q = (p, s, t) => p.clone().addScaledVector(side, s).addScaledVector(top, t).toArray();
    const c = [q(a, -1, -1), q(a, 1, -1), q(a, 1, 1), q(a, -1, 1), q(b, -1, -1), q(b, 1, -1), q(b, 1, 1), q(b, -1, 1)];
    this.solid([[c[4], c[5], c[6], c[7]], [c[1], c[0], c[3], c[2]], [c[5], c[1], c[2], c[6]], [c[0], c[4], c[7], c[3]], [c[7], c[6], c[2], c[3]], [c[0], c[1], c[5], c[4]]], { grain: dir.toArray(), ...o });
  }
  solid(faces, o) {
    const { r } = this;
    const all = faces.flat();
    const lo = [0, 1, 2].map((k) => Math.min(...all.map((v) => v[k])));
    const hi = [0, 1, 2].map((k) => Math.max(...all.map((v) => v[k])));
    const mid = lo.map((v, k) => (v + hi[k]) / 2);
    const g = new THREE.Vector3(...(o.grain || [0, 1, 2].map((k) => (hi[k] - lo[k] === Math.max(...hi.map((h, i) => h - lo[i])) ? 1 : 0)))).normalize();
    const pv = o.pivot || mid, fr = o.from || [0, 0, 0], s0 = o.s0 || [1, 1, 1], t = [o.t ?? 0, o.d ?? 0.2];
    this.col.set(o.color ?? 0xffffff);
    const v = 1 + (r() - 0.5) * (o.vary ?? 0.16);
    const col = [this.col.r * v, this.col.g * v, this.col.b * v];
    const ou = r() * 7, ov = r() * 7, us = o.us ?? 0.8, vs = o.vs ?? 0.4;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3();
    for (const f of faces) {
      A.set(...f[1]).sub(P.set(...f[0])); B.set(...f[2]).sub(P);
      N.crossVectors(A, B).normalize();
      S.crossVectors(N, g);
      const end = S.lengthSq() < 0.2;
      if (end) S.set(1, 0, 0).cross(N).lengthSq() < 0.1 ? S.set(0, 1, 0) : S.normalize(); else S.normalize();
      const G = end ? new THREE.Vector3().crossVectors(N, S) : g;
      for (let i = 1; i < f.length - 1; i++) {
        for (const q of [f[0], f[i], f[i + 1]]) {
          P.set(...q);
          this.p.push(...q); this.n.push(N.x, N.y, N.z);
          if (o.uv) this.u.push(...o.uv(q)); else this.u.push(P.dot(S) * us + ou, P.dot(G) * vs + ov);
          this.c.push(...col); this.pv.push(...pv); this.fr.push(...fr); this.s0.push(...s0); this.t.push(...t);
        }
      }
    }
  }
  mesh(material, { cast = true, receive = true } = {}) {
    const g = new THREE.BufferGeometry();
    const set = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.u, 2); set('color', this.c, 3);
    set('aPivot', this.pv, 3); set('aFrom', this.fr, 3); set('aS0', this.s0, 3); set('aT', this.t, 2);
    const uP = { value: 1 };
    const mat = assemble(material.clone(), uP);
    mat.vertexColors = true;
    const m = new THREE.Mesh(g, mat);
    m.customDepthMaterial = assemble(new THREE.MeshDepthMaterial(), uP);
    m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false;
    m.uP = uP;
    return m;
  }
}

function assemble(mat, uP) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uP = uP;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aPivot,aFrom,aS0;attribute vec2 aT;uniform float uP;')
      .replace('#include <begin_vertex>', `float e0=clamp((uP-aT.x)/aT.y,0.,1.);float e1=1.-pow(1.-e0,3.);
        vec3 transformed=uP<=aT.x?aPivot:aPivot+(position-aPivot)*mix(aS0,vec3(1.),e1)+aFrom*(1.-e1);`);
  };
  mat.customProgramCacheKey = () => 'assemble-' + mat.type;
  return mat;
}

// cuts a wall rectangle around its openings. cuts/openings: [x0,y0,x1,y1]
export function cutRects(rect, holes) {
  let out = [rect];
  for (const h of holes) {
    const next = [];
    for (const [a, b, c, d] of out) {
      if (h[0] >= c || h[2] <= a || h[1] >= d || h[3] <= b) { next.push([a, b, c, d]); continue; }
      if (h[1] > b) next.push([a, b, c, h[1]]);
      if (h[3] < d) next.push([a, h[3], c, d]);
      const y0 = Math.max(b, h[1]), y1 = Math.min(d, h[3]);
      if (h[0] > a) next.push([a, y0, h[0], y1]);
      if (h[2] < c) next.push([h[2], y0, c, y1]);
    }
    out = next;
  }
  return out;
}

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// light wood grain, tinted by each board's own colour
export function woodTexture(seed = 3, strong = 1) {
  const r = rng(seed);
  return canvasTexture(512, 1024, (g, w, h) => {
    g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, a = (0.02 + r() * 0.075) * strong, wd = 0.5 + r() * 2.6, amp = r() * 5, ph = r() * 6.28, k = Math.round(1 + r() * 2);
      g.strokeStyle = r() > 0.3 ? `rgba(40,18,4,${a})` : `rgba(255,255,255,${a * 1.5})`;
      g.lineWidth = wd;
      for (const dx of [-w, 0, w]) {
        g.beginPath();
        for (let y = 0; y <= h; y += 32) g.lineTo(x + dx + Math.sin((y / h) * 6.2832 * k + ph) * amp, y);
        g.stroke();
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * w, y = 40 + r() * (h - 80), s = 3 + r() * 6;
      for (let k = 5; k > 0; k--) { g.strokeStyle = `rgba(60,26,6,${0.09 * strong})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y, s * k * 0.45, s * k * 0.95, 0, 0, 6.3); g.stroke(); }
      g.fillStyle = `rgba(52,22,6,${0.5 * strong})`; g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.8, 0, 0, 6.3); g.fill();
    }
  });
}

export function osbTexture() {
  const r = rng(9);
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#d8bf92'; g.fillRect(0, 0, w, h);
    const tones = ['#e6d0a6', '#cdae7b', '#bf9c66', '#dfc595', '#b38f5a'];
    for (let i = 0; i < 2600; i++) {
      g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6.3); g.globalAlpha = 0.35 + r() * 0.3;
      g.fillStyle = tones[(r() * 5) | 0]; g.fillRect(0, 0, 10 + r() * 34, 2 + r() * 6); g.restore();
    }
  });
}

// housewrap printed with their own name
export function wrapTexture() {
  return canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = '#f2f5f7'; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(120,140,160,${r() * 0.06})`; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 160, y + (r() - 0.5) * 160); g.stroke(); }
    const word = (x, y) => {
      g.textAlign = 'center'; g.fillStyle = '#123a63'; g.font = '800 74px Archivo, Arial, sans-serif'; if ('fontStretch' in g) g.fontStretch = 'expanded';
      g.fillText('MASS', x, y); g.fillStyle = '#b87f30'; g.font = '700 30px Archivo, Arial, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '7px';
      g.fillText('BUILDERS', x + 3, y + 36); if ('letterSpacing' in g) g.letterSpacing = '0px';
    };
    word(256, 126); word(768, 382);
    g.strokeStyle = 'rgba(18,58,99,.35)'; g.lineWidth = 2; g.setLineDash([14, 12]);
    for (const y of [250, 506]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
}

export function makeRenderer(canvas, dpr) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  r.setPixelRatio(dpr);
  r.toneMapping = THREE.NeutralToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.shadowMap.autoUpdate = false;
  return r;
}

export function makeSky() {
  const u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, glowAmt: { value: 0 }, sun: { value: new THREE.Vector3(0, 0, -1) }, stars: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,glow,sun;uniform float glowAmt,stars;
      float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
      vec3 c=mix(low,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.16,.72,y));
      float a=max(dot(v,normalize(sun)),0.);c=mix(c,glow,glowAmt*(.55*pow(a,7.)*(1.-y*.8)+.45*pow(a,60.)));
      vec3 q=v*210.;vec3 i=floor(q);float s=h31(i);vec3 f=fract(q)-.5;c+=stars*step(.9965,s)*smoothstep(.32,.0,length(f))*smoothstep(.12,.5,y)*(.35+.65*fract(s*917.));
      c+=(h31(vec3(gl_FragCoord.xy,1.))-.5)/160.;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false; m.u = u;
  return m;
}

// peaks: [angle from view direction in radians, distance, height, radius]
export function makeMountains(viewAngle, peaks) {
  const r = rng(21), nA = 300, nR = 60, a0 = -1.75, a1 = 1.75, r0 = 120, r1 = 460;
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  const ridge = (x, y) => { let s = 0, a = 0.5, t = 0; for (let k = 0; k < 4; k++) { s += a * (1 - Math.abs(2 * noise(x, y) - 1)); t += a; x *= 2.07; y *= 2.07; a *= 0.5; } return s / t; };
  const pk = peaks.map(([a, d, h, w]) => [Math.sin(a) * d, -Math.cos(a) * d, h, w]);
  const pos = [], idx = [];
  for (let j = 0; j <= nR; j++) for (let i = 0; i <= nA; i++) {
    const a = mix(a0, a1, i / nA) + (r() - 0.5) * 0.006, d = mix(r0, r1, j / nR) + (r() - 0.5) * 4;
    const x = Math.sin(a) * d, z = -Math.cos(a) * d;
    let h = 0;
    const rd = ridge(x * 0.018 + 4, z * 0.018 + 9), fine = ridge(x * 0.06, z * 0.06);
    pk.forEach(([px, pz, ph, pw], n) => {
      const an = Math.atan2(z - pz, x - px) + n * 1.7 + (rd - 0.5) * 0.9, folds = Math.abs(Math.sin(an * 2.5)) * 0.6 + Math.abs(Math.sin(an * 5.5 + n)) * 0.22;
      const q = (Math.hypot(x - px, z - pz) / pw) * (0.86 + 0.5 * folds);
      h = Math.max(h, ph * Math.pow(Math.max(0, 1 - q), 1.22) + (rd - 0.55) * 26 * Math.min(1, q * 2) * Math.max(0, 1 - q));
    });
    h += (rd * 7 + fine * 4) * smooth(span(d, r0, r0 + 90)) * (1 - 0.4 * span(d, 380, 460));
    pos.push(x, h - 5, z);
  }
  for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) { const a = j * (nA + 1) + i, b = a + 1, c = a + nA + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const u = { snow: { value: new THREE.Color() }, rock: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, hazeAmt: { value: 0 }, L: { value: new THREE.Vector3(-0.8, 0.5, 0.35) }, soft: { value: 0 }, top: { value: Math.max(...peaks.map((p) => p[2])) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: 'varying vec3 n,p;void main(){n=normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 n,p;uniform vec3 snow,rock,haze,L;uniform float hazeAmt,soft,top;
      void main(){vec3 N=normalize(n);if(N.y<0.)N=-N;float l=dot(N,normalize(L));
      float hard=smoothstep(.20,.24,l+.12*clamp(p.y/top,0.,1.));float day=clamp(l*.75+.42,0.,1.);
      float bare=smoothstep(.62,.5,N.y);
      vec3 two=mix(rock,snow,hard);vec3 lit=mix(rock,snow,mix(day,day*.45,bare));
      vec3 c=mix(two,lit,soft);c=mix(c,haze,hazeAmt*(1.-smoothstep(0.,top*.75,p.y)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  }));
  m.rotation.y = viewAngle; m.u = u;
  return m;
}

// pine with snow on its shoulders; spots: [x,y,z,height]
export function makePines(spots) {
  const r = rng(77), P = [], C = [], I = [];
  const green = new THREE.Color(0x17392f), dark = new THREE.Color(0x0c2320), snow = new THREE.Color(0xf4f8fb);
  const tiers = 10, seg = 9, n = seg * 2;
  for (let t = 0; t < tiers; t++) {
    const y0 = 0.08 + Math.pow(t / tiers, 0.94) * 0.82, y1 = Math.min(1, y0 + 0.2 - t * 0.008), rad = 0.205 * (1 - t / tiers) + 0.022, base = P.length / 3, tw = t * 0.9;
    P.push(0, y1, 0); C.push(...(t === tiers - 1 ? snow : green).toArray());
    for (const [q0, dy, tip] of [[0.6, 0.052, 0], [1, 0, 1]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + tw, q = rad * q0 * (tip && i % 2 ? 0.7 : 1) * (0.88 + r() * 0.24);
      P.push(Math.cos(a) * q, y0 + dy * (1 - t * 0.05) + (tip ? (i % 2 ? 0.012 : -0.012) : 0), Math.sin(a) * q);
      const c = tip ? green.clone().lerp(snow, r() * 0.25) : snow; C.push(c.r, c.g, c.b);
    }
    const under = P.length / 3; P.push(0, y0 + 0.045, 0); C.push(...dark.toArray());
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = base + 1 + i, b = base + 1 + j, c = a + n, d = b + n; I.push(base, b, a, a, b, c, b, d, c, under, c, d); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), spots.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  spots.forEach(([x, y, z, h], i) => { const f = 0.9 + r() * 0.35; M.compose(new THREE.Vector3(x, y - h * 0.09, z), q.setFromEuler(e.set((r() - 0.5) * 0.05, r() * 6.3, (r() - 0.5) * 0.05)), new THREE.Vector3(h * f, h, h * f)); m.setMatrixAt(i, M); });
  m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
  return m;
}

export function makeGround(size, seg, height, color = 0xf3f7fb) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  // finer near the middle, where the camera is
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = size / 2, f = (v) => Math.sign(v) * k * Math.pow(Math.abs(v) / k, 2); const x = f(p.getX(i)), z = f(p.getZ(i)); p.setXYZ(i, x, height(x, z), z); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.96 }));
  m.receiveShadow = true;
  return m;
}

// a small sky picture for windows to reflect
export function skyReflection(renderer, sky) {
  const s = new THREE.Scene(), k = sky.clone(); s.add(k);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc7d6e2 })); floor.position.y = -3; s.add(floor);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0, 1, 2000);
  g.dispose(); return t.texture;
}

export function free(root) {
  root.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material, o.customDepthMaterial].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
}

