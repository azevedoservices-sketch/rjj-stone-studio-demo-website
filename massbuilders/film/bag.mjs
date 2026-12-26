// Collects many small solids. Each has a start time, a duration, a place it comes from and a size it grows from.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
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
