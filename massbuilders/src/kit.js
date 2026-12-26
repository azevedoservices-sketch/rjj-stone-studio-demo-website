// Parts for the deck drawing: boards and beams collected into a few meshes, wood grain, clean-up.
import * as THREE from 'three';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;

// A Bag collects many small solids into one mesh, written straight into the arrays the graphics chip reads.
export class Bag {
  constructor(seed = 1, rises = false) { this.r = rng(seed); this.n = 0; this.rises = rises; this.col = new THREE.Color(); }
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
    const { r } = this, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let tris = 0;
    for (const f of faces) { tris += f.length - 2; for (const v of f) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; } }
    const size = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], long = size.indexOf(Math.max(...size));
    const G0 = o.grain || [+(long === 0), +(long === 1), +(long === 2)], gl = Math.hypot(...G0), gx = G0[0] / gl, gy = G0[1] / gl, gz = G0[2] / gl;
    this.col.set(o.color ?? 0xffffff); const v = 1 + (r() - 0.5) * (o.vary ?? 0.16), cr = this.col.r * v, cg = this.col.g * v, cb = this.col.b * v;
    const ou = r() * 7, ov = r() * 7, us = o.us ?? 0.8, vs = o.vs ?? 0.4, t0 = o.t ?? 0, t1 = o.d ?? 0.2, fy = o.from?.[1] ?? 0;
    this.room(tris * 3); const { a } = this; let n = this.n;
    for (const f of faces) {
      const [p, q, s] = f, ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = s[0] - p[0], by = s[1] - p[1], bz = s[2] - p[2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // across the grain, and along it; the sawn end of a board has no grain direction, so it gets its own
      let sx = ny * gz - nz * gy, sy = nz * gx - nx * gz, sz = nx * gy - ny * gx, hx = gx, hy = gy, hz = gz; l = Math.hypot(sx, sy, sz);
      if (l < 0.45) { if (Math.abs(nx) > 0.95) { sx = 0; sy = 1; sz = 0; } else { sx = 0; sy = -nz; sz = ny; l = Math.hypot(sy, sz) || 1; sy /= l; sz /= l; } hx = ny * sz - nz * sy; hy = nz * sx - nx * sz; hz = nx * sy - ny * sx; } else { sx /= l; sy /= l; sz /= l; }
      for (let i = 1; i < f.length - 1; i++) for (const c of [p, f[i], f[i + 1]]) {
        const x = c[0], y = c[1], z = c[2], b = n * 3, u = n * 2;
        a.position[b] = x; a.position[b + 1] = y; a.position[b + 2] = z; a.normal[b] = nx; a.normal[b + 1] = ny; a.normal[b + 2] = nz; a.color[b] = cr; a.color[b + 1] = cg; a.color[b + 2] = cb;
        a.uv[u] = (x * sx + y * sy + z * sz) * us + ou; a.uv[u + 1] = (x * hx + y * hy + z * hz) * vs + ov;
        if (a.aRise) { a.aRise[b] = t0; a.aRise[b + 1] = t1; a.aRise[b + 2] = fy; }
        n++;
      }
    }
    this.n = n;
  }
  room(more) {
    if (this.a && this.n + more <= this.cap) return;
    this.cap = Math.max(4096, (this.n + more) * 2); const old = this.a, b = {}; for (const [k, w] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ...(this.rises ? [['aRise', 3]] : [])]) { b[k] = new Float32Array(this.cap * w); if (old) b[k].set(old[k].subarray(0, this.n * w)); }
    this.a = b;
  }
  geometry() {
    const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(this.a)) { const w = k === 'uv' ? 2 : 3; g.setAttribute(k, new THREE.BufferAttribute(a.subarray(0, this.n * w), w)); }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20); return g;
  }
}

// One mesh per layer for as long as the tool is open. Changing a size swaps the shapes and keeps the material,
// because a new material means the graphics chip has to prepare it again, and that is a visible stall.
export function layer(material, { cast = true, receive = true, rises = false } = {}) {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), material); material.vertexColors = true;
  if (rises) { m.up = { value: 1 }; rise(material, m.up); m.customDepthMaterial = rise(new THREE.MeshDepthMaterial(), m.up); }
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.visible = false;
  m.fill = (bag) => { m.geometry.dispose(); m.visible = bag.n > 0; if (m.visible) m.geometry = bag.geometry(); };
  return m;
}

// boards lift off one after another as `up` goes from 1 to 0: aRise holds start, length and height of each lift
function rise(mat, up) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.up = up;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRise;uniform float up;')
      .replace('#include <begin_vertex>', `float e=clamp((up-aRise.x)/aRise.y,0.,1.);float q=1.-pow(1.-e,3.);
        vec3 transformed=e<=0.?vec3(0.):position+vec3(0.,aRise.z*(1.-q),0.);`);
  };
  mat.customProgramCacheKey = () => 'rise-' + mat.type;
  return mat;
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
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) {
      const x = r() * w, a = (0.02 + r() * 0.075) * strong, wd = 0.5 + r() * 2.6, amp = r() * 5, ph = r() * 6.28, k = Math.round(1 + r() * 2);
      g.strokeStyle = r() > 0.3 ? `rgba(40,18,4,${a})` : `rgba(255,255,255,${a * 1.5})`;
      g.lineWidth = wd;
      for (const dx of [-w, 0, w]) {
        g.beginPath();
        for (let y = 0; y <= h; y += 32) g.lineTo(x + dx + Math.sin((y / h) * 6.2832 * k + ph) * amp, y);
        g.stroke();
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = r() * w, y = 40 + r() * (h - 80), s = 3 + r() * 6;
      for (let k = 5; k > 0; k--) { g.strokeStyle = `rgba(60,26,6,${0.09 * strong})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y, s * k * 0.45, s * k * 0.95, 0, 0, 6.3); g.stroke(); }
      g.fillStyle = `rgba(52,22,6,${0.5 * strong})`; g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.8, 0, 0, 6.3); g.fill();
    }
  });
}

export function free(root) {
  root.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material, o.customDepthMaterial].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
}
