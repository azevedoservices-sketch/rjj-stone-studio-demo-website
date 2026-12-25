// The opening: the logo's timber frame, built into the real cedar building layer by layer.
// Every size and the last camera come from cam.json, measured from the photo src/media/p08.
import * as THREE from 'three';
import { Bag, clamp, cutRects, free, makeGround, makeMountains, makePines, makeRenderer, makeSky, mix, osbTexture, rng, skyReflection, smooth, span, woodTexture, wrapTexture } from './kit.js';
import cam from './cam.json';

const { W, D, H, H2, b, yh } = cam, SILL = yh - 2.1;
const top = (z) => H + (H2 - H) * (-z / D);
const roofSlope = (cam.rt - cam.rb) / (D + cam.oz + cam.oz2);
const roofY = (z) => cam.rt + (z - cam.oz) * roofSlope;
const HOLES = [
  [-cam.sx1, SILL, -cam.sx2, yh],
  [-cam.dx1, SILL, -cam.dx2, yh],
  [-cam.ax1, cam.wy1, -cam.ax2, cam.wy2],
  [-cam.bx1, cam.wy1, -cam.bx2, cam.wy2],
];
const pad = (h, k) => [h[0] - k, h[1] - k, h[2] + k, h[3] + k];
const VIEW = cam.ry;

const sideTop = (z0, z1, y0, y1, off = 0) => {
  // outline of a side-wall strip in (z,y), its top cut to the roof slope
  const t0 = Math.min(y1, top(z0) + off), t1 = Math.min(y1, top(z1) + off);
  if (Math.max(t0, t1) <= y0 + 0.01) return null;
  const pts = [[z1, y0], [z0, y0], [z0, Math.max(y0, t0)]];
  if (t0 !== t1 && Math.max(t0, t1) === y1) { const z = mix(z0, z1, (y1 - (top(z0) + off)) / (top(z1) - top(z0))); if (z < z0 && z > z1) pts.push([z, y1]); }
  if (t1 > y0) pts.push([z1, t1]); else pts.push([mix(z0, z1, (y0 - (top(z0) + off)) / (top(z1) - top(z0))), y0]);
  return pts;
};

function frame() {
  const g = new Bag(4), L = 0xd9a45c, S = 0.019, st = 0.406;
  const o = (t, d, from) => ({ t, d, from, color: L, vary: 0.2, us: 1.6, vs: 0.35 });
  const zf = -0.2, zb = -0.06;
  // plates
  g.box(-W + 0.06, -b, zf, -0.06, -b + 0.04, zb, o(0, 0.14, [-4, 0, 0]));
  for (const k of [0, 0.04]) g.box(-W + 0.06, H - 0.08 + k, zf, -0.06, H - 0.04 + k, zb, o(0.42 + k, 0.14, [-5, 1, 0]));
  g.box(zf, 0, -D, zb, 0.04, -0.06, o(0.03, 0.14, [0, 0, -4]));
  g.box(-W + 0.06, 0, -D, -W + 0.2, 0.04, -0.06, o(0.03, 0.14, [0, 0, -4]));
  g.box(-W, 0, -D + 0.06, 0, 0.04, -D + 0.2, o(0.05, 0.14, [4, 0, 0]));
  g.box(-W, H2 - 0.08, -D + 0.06, 0, H2, -D + 0.2, o(0.4, 0.14, [4, 1, 0]));
  for (const x of [-0.13, -W + 0.13]) g.beam([x, H - 0.04, 0], [x, H2 - 0.04, -D], 0.14, 0.08, o(0.44, 0.14, [0, 2, 1]));
  // front studs, cut around the openings
  const holes = HOLES.map((h) => [h[0] - 0.03, h[1] - 0.04, h[2] + 0.03, h[3] + 0.26]);
  for (let x = -0.062 - S; x > -W + 0.06; x -= st) for (const r of cutRects([x - S, -b + 0.04, x + S, H - 0.08], holes)) g.box(r[0], r[1], zf, r[2], r[3], zb, o(0.08 + 0.3 * (-x / W), 0.16, [0, 2.6, 0]));
  HOLES.forEach((h, i) => {
    const t = 0.36 + i * 0.03;
    g.box(h[0] - 0.08, h[3] + 0.02, zf, h[2] + 0.08, h[3] + 0.26, zb, o(t, 0.14, [0, 1.5, 0.6]));
    if (i > 1) g.box(h[0] - 0.04, h[1] - 0.04, zf, h[2] + 0.04, h[1], zb, o(t, 0.14, [0, 1, 0.6]));
    for (const x of [h[0] - 0.05, h[2] + 0.05]) g.box(x - S, -b + 0.04, zf, x + S, H - 0.08, zb, o(t - 0.1, 0.14, [0, 2.2, 0]));
  });
  // side, far side and back studs
  for (let z = -0.062 - S; z > -D + 0.06; z -= st) {
    const y1 = top(z) - 0.08, t = 0.1 + 0.3 * (-z / D);
    g.box(zf, 0.04, z - S, zb, y1, z + S, o(t, 0.16, [0, 2.6, 0]));
    g.box(-W + 0.06, 0.04, z - S, -W + 0.2, y1, z + S, o(t + 0.05, 0.16, [0, 2.6, 0]));
  }
  for (let x = -S; x > -W; x -= st) g.box(x - S, 0.04, -D + 0.06, x + S, H2 - 0.08, -D + 0.2, o(0.14 + 0.3 * (-x / W), 0.16, [0, 2.4, 0]));
  // blocking on the side wall
  for (const f of [0.36, 0.7]) for (let z = -S, i = 0; z - st > -D; z -= st, i++) { const y = top(z) * f + (i % 2) * 0.05; if (y > 0.5) g.box(zf, y, z - st + S, zb, y + 0.038, z - S, o(0.4 + 0.12 * (-z / D), 0.1, [-0.6, 0, 0])); }
  // loft floor, its beam, posts and braces: the inside of the logo's frame
  const ly = 1.62, lz = -4.6;
  for (let x = -0.3; x > -W + 0.2; x -= st) g.box(x - S, ly, lz, x + S, ly + 0.235, zf, o(0.44 + 0.16 * (-x / W), 0.14, [0, 2.4, 0]));
  g.box(-W + 0.2, ly - 0.3, lz - 0.05, -0.2, ly, lz + 0.09, o(0.4, 0.14, [0, 3, 0]));
  for (const x of [-0.35, -3.9, -7.6, -W + 0.35]) {
    g.box(x - 0.07, -0.8, lz - 0.05, x + 0.07, ly - 0.3, lz + 0.09, o(0.3, 0.14, [0, 2.4, 0]));
    g.box(x - 0.07, ly, lz - 0.05, x + 0.07, top(lz) - 0.02, lz + 0.09, o(0.46, 0.14, [0, 2.4, 0]));
  }
  const br = (A, B, t) => g.beam(A, B, 0.09, 0.09, o(t, 0.14, [0, 0.8, 1.4]));
  br([-3.9, 0.55, lz], [-3.1, 1.34, lz], 0.52); br([-3.9, 0.55, lz], [-4.7, 1.34, lz], 0.53); br([-7.6, 0.55, lz], [-6.8, 1.34, lz], 0.54); br([-7.6, 0.55, lz], [-8.4, 1.34, lz], 0.55);
  // let-in braces across the two walls you see first
  g.beam([-0.25, 3.9, -0.13], [-1.9, 1.35, -0.13], 0.05, 0.12, { ...o(0.56, 0.14, [0.8, 0.8, 0.8]), up: [0, 0, 1] });
  g.beam([-0.13, 0.12, -2.4], [-0.13, 3.4, -0.5], 0.05, 0.12, { ...o(0.58, 0.14, [0.8, 0.8, 0]), up: [1, 0, 0] });
  g.beam([-0.13, 0.12, -6.0], [-0.13, 1.95, -7.9], 0.05, 0.12, { ...o(0.6, 0.14, [0.8, 0.8, 0]), up: [1, 0, 0] });
  // rafters
  const h = 0.2, up = -0.07 - h / 2;
  for (let x = -S - 0.02; x > -W; x -= st) g.beam([x, roofY(cam.oz) + up, cam.oz - 0.02], [x, roofY(-D - cam.oz2) + up, -D - cam.oz2], 0.038, h, o(0.56 + 0.26 * (-x / W), 0.16, [0, 2.2, 0.8]));
  return g;
}

function concrete() {
  const g = new Bag(6), c = { color: 0xb4babd, vary: 0.05 };
  g.box(-W, -1.6, -0.25, 0, -b, -0.015, c); g.box(-0.25, -1.6, -D, -0.015, 0, -0.06, c);
  g.box(-W, -1.6, -D, -W + 0.25, 0, -0.06, c); g.box(-W, -1.6, -D, 0, 0, -D + 0.25, c);
  g.box(-W + 0.1, -1.6, -D + 0.1, -0.1, -0.81, -0.1, { color: 0x9aa3a8, vary: 0 });
  return g;
}

// the yard: a lumber pile, sawhorses and a blue level, as in their job photos
function yard(grade) {
  const g = new Bag(30), L = { color: 0xd8a761, vary: 0.2, us: 1.6, vs: 0.35 };
  const X = 3.1, Z = -4.4, y = grade(X, Z) + 0.02;
  for (const z of [-1.5, 0, 1.5]) g.box(X - 0.75, y - 0.15, Z + z - 0.05, X + 0.75, y + 0.09, Z + z + 0.05, L);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 9 - (j > 4 ? j - 3 : 0); i++) g.box(X - 0.7 + i * 0.156, y + 0.09 + j * 0.042, Z - 2.1 - ((i * 7 + j * 3) % 5) * 0.03, X - 0.7 + i * 0.156 + 0.142, y + 0.09 + j * 0.042 + 0.038, Z + 2.1, L);
  const sx = 3.4, sz = 2.0;
  for (const q of [0, 1.7]) {
    const zz = sz + q * 0.2, xx = sx + q, gy = grade(xx, zz), t = gy + 0.78;
    g.beam([xx, t, zz - 0.5], [xx, t, zz + 0.5], 0.05, 0.1, L);
    for (const s of [-1, 1]) for (const e of [-1, 1]) g.beam([xx + s * 0.03, t, zz + e * 0.42], [xx + s * 0.26, gy - 0.1, zz + e * 0.5], 0.09, 0.04, { ...L, up: [1, 0, 0] });
  }
  const py = Math.max(grade(sx, sz), grade(sx + 1.7, sz + 0.34)) + 0.86;
  g.beam([sx - 0.8, py, sz - 0.1], [sx + 2.7, py, sz + 0.5], 0.24, 0.04, L); g.beam([sx - 0.5, py + 0.01, sz + 0.2], [sx + 2.5, py + 0.01, sz + 0.72], 0.14, 0.04, L);
  g.beam([sx + 0.2, py + 0.06, sz + 0.06], [sx + 1.4, py + 0.06, sz + 0.27], 0.03, 0.07, { color: 0x1f73c4, vary: 0 });
  return g;
}

function sheathing() {
  const g = new Bag(8), w = 1.22, holes = HOLES.map((h) => pad(h, 0.02));
  for (let x = -0.044, i = 0; x > -W; x -= w, i++) for (let y = -b, j = 0; y < H; y += 2.44, j++)
    for (const r of cutRects([Math.max(-W, x - w + 0.004), y, x, Math.min(H, y + 2.436)], holes))
      g.box(r[0], r[1], -0.056, r[2], r[3], -0.044, { t: 0.05 + i * 0.07 + j * 0.05, d: 0.18, from: [0, 0.3, 2.2], us: 0.82, vs: 0.82, vary: 0.1 });
  for (let z = -0.044, i = 0; z > -D; z -= w, i++) for (let y = 0, j = 0; y < H; y += 2.44, j++) {
    const p = sideTop(z, Math.max(-D, z - w + 0.004), y, y + 2.436);
    if (p) g.prism(p.map(([a, c]) => [a, c]), 'x', -0.056, 0.012, { t: 0.1 + i * 0.09 + j * 0.05, d: 0.18, from: [2.2, 0.3, 0], us: 0.82, vs: 0.82, vary: 0.1 });
    const l = sideTop(z, Math.max(-D, z - w), y, y + 2.44);
    if (l) g.prism(l, 'x', -W + 0.044, 0.012, { t: 0.1 + i * 0.09, d: 0.18, from: [-2.2, 0.3, 0], us: 0.82, vs: 0.82 });
  }
  g.box(-W + 0.05, 0, -D + 0.044, -0.05, H2, -D + 0.056, { t: 0.5, d: 0.2, from: [0, 0, -2], us: 0.82, vs: 0.82 });
  return g;
}

function wrap() {
  const g = new Bag(10), c = 1.0, sp = 24, holes = HOLES.map((h) => pad(h, 0.01));
  let j = 0;
  for (let y = -b; y < H; y += c, j++) {
    const t0 = j * 0.1;
    for (const r of cutRects([-W, y, -0.036, Math.min(H, y + c + 0.05)], holes))
      g.box(r[0], r[1], -0.043, r[2], r[3], -0.037 + j * 0.0004, { t: t0 + -r[2] / sp, d: Math.max(0.02, (r[2] - r[0]) / sp), s0: [0, 1, 1], pivot: [r[2], r[1], -0.04], uv: (q) => [q[0] / 3.2, q[1] / 1.6], vary: 0 });
  }
  j = 0;
  for (let y = 0; y < H; y += c, j++) for (let z = -0.036; z > -D; z -= 1.2) {
    const p = sideTop(z, Math.max(-D, z - 1.2), y, y + c + 0.05);
    if (p) g.prism(p, 'x', -0.043, 0.006 + j * 0.0004, { t: 0.12 + j * 0.1 + -z / sp, d: 1.2 / sp + 0.01, s0: [1, 1, 0], pivot: [-0.04, y, z], uv: (q) => [-q[2] / 3.2, q[1] / 1.6], vary: 0 });
  }
  return g;
}

function flashing() {
  const g = new Bag(12), w = 0.13, z0 = -0.036, z1 = -0.031, c = 0xe0a64e;
  HOLES.forEach((h, i) => {
    const t = i * 0.1, s = (r, k, piv, s0) => g.box(r[0], r[1], z0, r[2], r[3], z1 + k * 0.002, { t: t + k * 0.13, d: 0.13, color: c, vary: 0.04, pivot: piv, s0 });
    s([h[0] - w, h[1] - w, h[2] + w, h[1]], 0, [h[0], h[1], z0], [0, 1, 1]);
    s([h[0] - w, h[1] - w, h[0], h[3] + w * 0.6], 1, [h[0], h[1], z0], [1, 0, 1]);
    s([h[2], h[1] - w, h[2] + w, h[3] + w * 0.6], 1, [h[2], h[1], z0], [1, 0, 1]);
    s([h[0] - w * 1.4, h[3], h[2] + w * 1.4, h[3] + w], 2, [h[0], h[3], z0], [0, 1, 1]);
  });
  return g;
}

function windows() {
  const f = new Bag(14), g = new Bag(15), blk = { color: 0x15181b, vary: 0.05 };
  HOLES.forEach((h, i) => {
    const e = { t: 0.42 + i * 0.09, d: 0.26, from: [0, 0.15, 2.6] }, k = 0.05, bx = (x0, y0, x1, y1, z0 = -0.13, z1 = 0.015) => f.box(x0, y0, z0, x1, y1, z1, { ...blk, ...e });
    bx(h[0], h[1], h[0] + k, h[3]); bx(h[2] - k, h[1], h[2], h[3]); bx(h[0], h[3] - k, h[2], h[3]); bx(h[0], h[1], h[2], h[1] + (i < 2 ? 0.09 : k));
    if (i === 0) for (let n = 1; n < 4; n++) { const x = mix(h[0], h[2], n / 4); bx(x - 0.045, h[1], x + 0.045, h[3], -0.1, n === 2 ? -0.01 : -0.03); }
    if (i === 1) { bx(h[0], h[1], h[0] + 0.13, h[3], -0.1, -0.02); bx(h[2] - 0.13, h[1], h[2], h[3], -0.1, -0.02); bx(h[0], h[1], h[2], h[1] + 0.2, -0.1, -0.02); }
    g.box(h[0] + 0.02, h[1] + 0.02, -0.075, h[2] - 0.02, h[3] - 0.02, -0.06, { ...e, color: 0xffffff, vary: 0 });
  });
  return [f, g];
}

function roof() {
  const deck = new Bag(16), metal = new Bag(17), trim = new Bag(18);
  const z0 = cam.oz, z1 = -D - cam.oz2, x0 = -W - cam.ox, x1 = cam.ox, n = 4, L = (z0 - z1) / n;
  for (let j = 0; j < n; j++) for (let x = x1, i = 0; x > x0 + 0.01; x -= 2.44, i++) {
    const za = z1 + (j + 1) * L, zb = z1 + j * L + 0.004, a = Math.max(x0, x - 2.436);
    deck.beam([(a + x) / 2, roofY(za) - 0.06, za], [(a + x) / 2, roofY(zb) - 0.06, zb], x - a, 0.018, { t: 0.02 + j * 0.06 + i * 0.03, d: 0.16, from: [0, 2.6, 0], us: 0.82, vs: 0.82, vary: 0.1 });
  }
  for (let j = 0; j < 6; j++) { const l = (z0 - z1) / 6, zb = z1 + j * l, za = zb + l + 0.04; metal.beam([(x0 + x1) / 2, roofY(za) - 0.045, za], [(x0 + x1) / 2, roofY(zb) - 0.045, zb], x1 - x0, 0.008, { t: 0.36 + j * 0.03, d: 0.12, s0: [0, 1, 1], pivot: [x1, roofY(za) - 0.05, za], color: 0x46525d, vary: 0.02 }); }
  const w = 0.41;
  for (let x = x1, i = 0; x > x0 + 0.02; x -= w, i++) {
    const a = Math.max(x0, x - w), e = { t: 0.52 + i * 0.011, d: 0.14, from: [0, 0.25 + 1.2 * roofSlope, 3.4], color: 0x3d464f, vary: 0.05 };
    metal.beam([(a + x) / 2, roofY(z0) - 0.02, z0 + 0.03], [(a + x) / 2, roofY(z1) - 0.02, z1 - 0.03], x - a, 0.03, e);
    metal.beam([a + 0.012, roofY(z0) + 0.008, z0 + 0.03], [a + 0.012, roofY(z1) + 0.008, z1 - 0.03], 0.02, 0.05, e);
  }
  const T = 0xb9bcb8, y = roofY(z0), e = { t: 0.82, d: 0.16, color: T, vary: 0.03 }, th = cam.th;
  trim.box(x0, y - th, z0 - 0.02, x1, y - 0.115, z0, { ...e, from: [-2, 0, 0] });
  trim.box(x0, y - 0.115, z0 - 0.02, x1, y - 0.002, z0 + 0.012, { ...e, color: 0x1f2429, from: [-2, 0, 0] });
  for (const x of [x1 - 0.01, x0 + 0.01]) {
    trim.beam([x, y - (th + 0.115) / 2, z0], [x, roofY(z1) - (th + 0.115) / 2, z1], 0.02, th - 0.115, { ...e, from: [0, 0, -2] });
    trim.beam([x + 0.004, y - 0.06, z0 + 0.012], [x + 0.004, roofY(z1) - 0.06, z1], 0.024, 0.113, { ...e, color: 0x1f2429, from: [0, 0, -2] });
  }
  return [deck, metal, trim];
}

function siding() {
  const g = new Bag(20), dark = new Bag(21), w = 0.142, r = rng(33), holes = HOLES.map((h) => pad(h, 0.004));
  const tone = (k) => k[(r() * k.length) | 0];
  const F = [0x9a6440, 0x8a5838, 0xa46d45, 0x7c4e32, 0x94603c, 0xae774d], Sd = [0xa05f30, 0x93552a, 0xab6a38, 0x864c26, 0x9b5b2d];
  for (let x = -0.026; x > -W; x -= w) {
    const a = Math.max(-W, x - w + 0.004), t = 0.04 + 0.74 * (-x / W), c = tone(F);
    for (const q of cutRects([a, -b - 0.03, x, H], holes)) g.box(q[0], q[1], -0.022, q[2], q[3], 0, { t, d: 0.16, from: [0, 0, 0.5], s0: [1, 0.02, 1], pivot: [(a + x) / 2, q[1], 0], color: c, vary: 0.16, us: 1.3, vs: 0.3, grain: [0, 1, 0] });
    for (const q of cutRects([a - 0.004, -b, x, H], holes)) dark.box(q[0], q[1], -0.031, q[2], q[3], -0.027, { t, d: 0.02, color: 0x24170e, vary: 0 });
  }
  for (let z = 0; z > -D; z -= w) {
    const e = Math.max(-D, z - w + 0.004), t = 0.06 + 0.7 * (-z / D), p = sideTop(z, e, -0.03, 99), q = sideTop(z, e - 0.004, 0, 99);
    g.prism(p, 'x', -0.022, 0.022, { t, d: 0.16, from: [0.5, 0, 0], s0: [1, 0.02, 1], pivot: [0, 0, z], color: tone(Sd), vary: 0.14, us: 1.3, vs: 0.3, grain: [0, 1, 0] });
    dark.prism(q, 'x', -0.031, 0.004, { t, d: 0.02, color: 0x24170e, vary: 0 });
  }
  return [g, dark];
}

/* Light through one morning. Index = chapter. */
const C = (h) => new THREE.Color(h);
const DAY = [
  { top: C(0x031d38), mid: C(0x06264a), low: C(0x123f6b), glow: C(0x2f6ca6), ga: 0.42, sun: C(0x9fc0ea), si: 0.7, hs: C(0x4a78ac), hg: C(0x16324f), hi: 0.8, snow: C(0xf2f6fa), rock: C(0x052443), haze: C(0x0d3560), hz: 0.95, soft: 0, stars: 0.5, lamp: 1, sd: [-0.7, 0.55, 0.4], fog: C(0x0d3560) },
  { top: C(0x0a2f58), mid: C(0x24598f), low: C(0xd9a56a), glow: C(0xffc36b), ga: 0.7, sun: C(0xffc78a), si: 2.0, hs: C(0x7ea6d6), hg: C(0x4b6480), hi: 1.35, snow: C(0xf6e4d2), rock: C(0x1a3f66), haze: C(0xa98a78), hz: 0.85, soft: 0.1, stars: 0.12, lamp: 0.55, sd: [-0.85, 0.42, 0.55], fog: C(0x8a8896) },
  { top: C(0x2766a6), mid: C(0x74a9d6), low: C(0xf3d3a8), glow: C(0xffe0ab), ga: 0.8, sun: C(0xffe0b8), si: 3.2, hs: C(0xa6c8ea), hg: C(0x98a3ae), hi: 1.6, snow: C(0xfaf3ea), rock: C(0x4a6b8c), haze: C(0xe6d2bd), hz: 0.8, soft: 0.45, stars: 0, lamp: 0.1, sd: [-0.8, 0.62, 0.7], fog: C(0xdcd3c8) },
  { top: C(0x1f6fc0), mid: C(0x6fb0e4), low: C(0xd5e8f5), glow: C(0xfff0d0), ga: 0.25, sun: C(0xfff0da), si: 3.4, hs: C(0xb2d2f0), hg: C(0xaeb7bf), hi: 1.3, snow: C(0xfafcfe), rock: C(0x5d7f9f), haze: C(0xd5e6f2), hz: 0.8, soft: 0.7, stars: 0, lamp: 0, sd: [-0.68, 0.8, 0.72], fog: C(0xd8e6f0) },
  { top: C(0x1268c6), mid: C(0x4d9fe4), low: C(0xbfe0f6), glow: C(0xfff6e2), ga: 0, sun: C(0xfff6ea), si: 3.5, hs: C(0xb9d8f4), hg: C(0xb9c0c6), hi: 1.3, snow: C(0xfcfdff), rock: C(0x5a80a5), haze: C(0xc6e0f2), hz: 0.75, soft: 0.8, stars: 0, lamp: 0, sd: [-0.5, 1.0, 0.72], fog: C(0xcfe3f2) },
];
DAY.push(DAY[4], DAY[4]);

const v3 = (a) => new THREE.Vector3(...a);
const view = Math.atan(0.75 * (800 / cam.f)) * 2 * (180 / Math.PI);
// wide: landscape screens, tall: phones held upright. [position, look at, field of view over the framed square]
const SHOTS = {
  wide: [[[12.8, 0.45, 14.6], [-3.6, 4.3, -3.4], 45], [[7.6, 1.5, 11.6], [-4.4, 1.9, -2.6], 47], [[8.6, 2.4, 9.4], [-3.6, 1.8, -2.6], 50], [[-2.2, 1.3, 8.6], [-6.3, 1.35, 0], 54], [[9.4, 9.6, 9.6], [-4.8, 2.0, -4.0], 44], [[7.0, 2.2, 7.4], [-2.9, 1.9, -2.6], 62]],
  tall: [[[14.4, 0.45, 16.4], [-3.6, 3.6, -3.4], 47], [[8.4, 1.6, 12.6], [-4.6, 1.8, -2.8], 47], [[9.0, 2.5, 9.9], [-3.9, 1.7, -2.8], 51], [[-2.0, 1.3, 8.9], [-6.4, 1.3, 0], 55], [[9.8, 10.0, 10.0], [-4.9, 1.8, -4.2], 45], [[7.2, 2.2, 7.6], [-3.1, 1.8, -2.8], 62]],
};

export function createFilm(canvas, { dpr = 1, small = false } = {}) {
  const renderer = makeRenderer(canvas, dpr);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 60, 230);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.15, 1400);
  const sky = makeSky(); scene.add(sky);

  const peaks = makeMountains(-VIEW + 0, [[0.0, 285, 136, 140], [-0.27, 262, 96, 92], [0.3, 262, 100, 96], [-0.52, 285, 74, 92], [0.62, 290, 78, 96], [-0.86, 300, 88, 104], [0.95, 300, 70, 100], [-1.3, 300, 80, 110], [1.35, 300, 80, 110]]);
  peaks.rotation.y = VIEW; scene.add(peaks);

  const grade = (x, z) => {
    const side = smooth(span(x, 0.02, 1.7)) * (1 - 0.35 * span(z, 2, 12)), n = Math.sin(x * 0.55 + 1) * Math.cos(z * 0.48) * 0.13 + Math.sin(x * 0.19 - z * 0.23) * 0.3 * span(Math.hypot(x + 5, z + 4), 9, 26);
    const inside = x < 0.02 && x > -W - 0.02 && z < 0.02 && z > -D - 0.02;
    return inside ? -1.05 : mix(-0.93, -0.3, side) + n * span(Math.hypot(Math.max(x, -W - x, 0), Math.max(z, -D - z, 0)), 0.2, 4) - 0.02;
  };
  const ground = makeGround(420, 150, grade); scene.add(ground);

  // pines either side, as in the logo
  const d = [-Math.sin(VIEW), -Math.cos(VIEW)], rt = [Math.cos(VIEW), -Math.sin(VIEW)], r = rng(12), spots = [];
  const plant = (lat, dist, h) => { const x = d[0] * dist + rt[0] * lat, z = d[1] * dist + rt[1] * lat; spots.push([x, grade(x, z), z, h]); };
  [[-13.2, 9, 8.6], [-16.6, 12, 6.2], [-11.8, 15, 6.4], [-19.5, 7, 9.4], [-22.5, 13, 7], [-15, 20, 8], [-26, 18, 10], [11.2, 10, 8.8], [14.6, 8, 10.4], [9.6, 17, 6.2], [17.8, 13, 7.6], [20.8, 7, 8.4], [13, 21, 8], [24, 16, 10]].forEach((a) => plant(...a));
  for (let i = 0; i < (small ? 46 : 84); i++) { const s = i % 2 ? 1 : -1; plant(s * (13 + r() * 74), 26 + r() * 62, 6 + r() * 7); }
  const pines = makePines(spots); scene.add(pines);

  // the gold ring behind the peaks
  const ringU = { arc: { value: 1 }, a: { value: 1 } };
  const ring = new THREE.Mesh(new THREE.RingGeometry(214, 220, 160, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: ringU,
    vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 q;uniform float arc,a;void main(){float t=atan(q.x,q.y)/3.14159;if(abs(t)>arc)discard;gl_FragColor=vec4(.63,.314,.065,a);
      #include <colorspace_fragment>
      }`,
  }));
  const rd = 520; ring.position.set(d[0] * rd, 34, d[1] * rd); ring.lookAt(15, 0, 17); scene.add(ring);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1536 : 2048, small ? 1536 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -10, near: 1, far: 70 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 2;
  sun.target.position.set(-5, 1, -3); scene.add(sun, sun.target);
  const lamp = new THREE.PointLight(0xffb45e, 0, 22, 1.6); lamp.position.set(-4.4, 0.5, -2.6); scene.add(lamp);
  const lamp2 = new THREE.PointLight(0xffb45e, 0, 16, 1.6); lamp2.position.set(-2.2, 3.0, -2.0); scene.add(lamp2);

  const work = new THREE.PointLight(0xffb866, 0, 30, 1.5); work.position.set(6.2, 2.6, 5.2); scene.add(work);

  const wood = woodTexture(3, 0.8), cedar = woodTexture(8, 1.05), osb = osbTexture();
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  const L = {};
  const add = (k, bag, m, opt) => { const o = bag.mesh(m, opt); scene.add(o); (L[k] ??= []).push(o); return o; };
  add('base', concrete(), std({ roughness: 0.95 }));
  add('base', yard(grade), std({ map: wood }));
  add('frame', frame(), std({ map: wood }));
  add('sheath', sheathing(), std({ map: osb }));
  add('wrap', wrap(), std({ map: wrapTexture(), roughness: 0.6, side: THREE.DoubleSide }));
  add('flash', flashing(), std({ roughness: 0.4 }));
  const [wf, wg] = windows();
  add('win', wf, std({ roughness: 0.45, metalness: 0.2 }));
  const glass = add('win', wg, std({ color: 0x1b2a33, roughness: 0.06, metalness: 0.35, envMapIntensity: 1.1 }), { cast: false });
  const [rdk, rm, rtm] = roof();
  add('roof', rdk, std({ map: osb })); add('roof', rm, std({ roughness: 0.5 })); add('roof', rtm, std({ roughness: 0.7 }));
  const [sd, sk] = siding();
  add('side', sd, std({ map: cedar, roughness: 0.78 })); add('side', sk, std({ roughness: 1 }), { cast: false });
  L.base.forEach((o) => { o.uP.value = 2; });

  // slow snowfall over the opening
  const N = small ? 260 : 520, fp = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) fp[i] = r();
  const fu = { t: { value: 0 }, a: { value: 1 }, px: { value: 1 } };
  const flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fp, 3)), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: fu,
    vertexShader: 'uniform float t,px;varying float o;void main(){vec3 q=position;float s=.5+q.x*.7;q.y=fract(q.y-t*.035*s);q.x=fract(q.x*7.3+.02*sin(t*.5+q.z*20.)+t*.004);vec3 w=vec3(q.x*36.-14.,q.y*16.-1.,q.z*30.-13.);vec4 m=modelViewMatrix*vec4(w,1.);o=smoothstep(1.5,5.,-m.z)*smoothstep(0.,.1,q.y);gl_PointSize=px*s*26./-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform float a;varying float o;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.93,.96,1.,a*o*smoothstep(.5,.1,d)*.8);}',
  })); flakes.frustumCulled = false; scene.add(flakes);

  let size = [1, 1], rect = { from: [0, 0, 1], to: [0, 0, 1] }, tall = false, p = 0, intro = 1, ptr = [0, 0], ptrE = [0, 0], envKey = -1, lastBuild = '', off = false;
  const out = {}, ca = new THREE.Vector3(), cb = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const endQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(cam.rx, cam.ry, cam.rz, 'YXZ')), endP = v3([cam.cx, cam.cy, cam.cz]);

  const layer = (k, v) => L[k].forEach((o) => { o.uP.value = v; o.visible = v > 0; });
  function daylight(x) {
    const i = Math.min(5, Math.floor(x)), t = smooth(x - i), a = DAY[i], c = DAY[i + 1], s = sky.u, k = peaks.u;
    const lerp = (o, n) => o.copy(a[n]).lerp(c[n], t), num = (n) => mix(a[n], c[n], t);
    lerp(s.top.value, 'top'); lerp(s.mid.value, 'mid'); lerp(s.low.value, 'low'); lerp(s.glow.value, 'glow'); s.glowAmt.value = num('ga'); s.stars.value = num('stars');
    s.sun.value.set(d[0] * 0.95 - rt[0] * 0.2, 0.12 + 0.1 * x, d[1] * 0.95 - rt[1] * 0.2);
    lerp(k.snow.value, 'snow'); lerp(k.rock.value, 'rock'); lerp(k.haze.value, 'haze'); k.hazeAmt.value = num('hz'); k.soft.value = num('soft');
    lerp(sun.color, 'sun'); sun.intensity = num('si'); lerp(hemi.color, 'hs'); lerp(hemi.groundColor, 'hg'); hemi.intensity = num('hi');
    sun.position.set(...[0, 1, 2].map((n) => mix(a.sd[n], c.sd[n], t))).normalize().multiplyScalar(34).add(sun.target.position);
    lerp(scene.fog.color, 'fog'); lamp.intensity = num('lamp') * 60 * intro; lamp2.intensity = num('lamp') * 26 * intro; work.intensity = num('lamp') * 15 * intro;
    ringU.a.value = clamp(1 - x * 0.75); ring.position.y = 34 + x * 40; ring.visible = ringU.a.value > 0; ringU.arc.value = intro;
    const key = Math.round(x * 2); if (key !== envKey && x > 1.8) { envKey = key; glass.material.envMap?.dispose(); glass.material.envMap = skyReflection(renderer, sky); glass.material.needsUpdate = true; }
  }

  function place() {
    const S = SHOTS[tall ? 'tall' : 'wide'], x = clamp(p, 0, 6), go = smooth(span(x, 5.02, 5.66));
    // hold near each chapter, travel between them
    const i = Math.min(4, Math.floor(Math.min(x, 5))), f = x >= 5 ? 1 : smooth(span(x - i, 0.12, 0.9)), A = S[i], B = S[i + 1];
    ca.set(...A[0]).lerp(cb.set(...B[0]), f);
    const arc = Math.sin(f * Math.PI) * 0.06; ca.multiplyScalar(1 + arc);
    const la = v3(A[1]).lerp(v3(B[1]), f);
    let fov = mix(A[2], B[2], f);
    ca.x += ptrE[0] * 0.5 * (1 - go); ca.y += ptrE[1] * -0.22 * (1 - go);
    if (intro < 1) { ca.y += (1 - intro) * 1.1; ca.multiplyScalar(1 + (1 - intro) * 0.1); }
    q.setFromRotationMatrix(m4.lookAt(ca, la, UP));
    if (go > 0) { ca.lerp(endP, go); q.slerp(endQ, go); fov = mix(fov, view, go); }
    camera.position.copy(ca); camera.quaternion.copy(q);
    const a = rect.from, c = rect.to, sx = mix(a[0], c[0], go), sy = mix(a[1], c[1], go), s = mix(a[2], c[2], go);
    camera.fov = fov; camera.aspect = 1; camera.setViewOffset(s, s, s / 2 - sx, s / 2 - sy, size[0], size[1]);
  }

  function draw(time = 0) {
    if (off) return;
    const x = clamp(p, 0, 6);
    ptrE[0] += (ptr[0] - ptrE[0]) * 0.06; ptrE[1] += (ptr[1] - ptrE[1]) * 0.06;
    daylight(x); place();
    layer('frame', intro);
    layer('sheath', span(x, 1.12, 1.58)); layer('wrap', span(x, 1.5, 1.98) * 1.05); layer('flash', span(x, 2.16, 2.62)); layer('win', span(x, 2.4, 2.98)); layer('roof', span(x, 3.1, 3.98) * 1.02); layer('side', span(x, 4.1, 4.94));
    L.frame[0].visible = x < 4.99;
    const build = [x.toFixed(3), intro.toFixed(3)].join(); if (build !== lastBuild) { renderer.shadowMap.needsUpdate = true; lastBuild = build; }
    fu.t.value = time; fu.a.value = clamp(1.3 - x) * intro; flakes.visible = fu.a.value > 0; fu.px.value = renderer.getPixelRatio() * size[1] / 420;
    renderer.render(scene, camera);
  }

  return Object.assign(out, {
    draw,
    set: (v) => { p = v; },
    intro: (v) => { intro = clamp(v, 0.0001, 1); },
    pointer: (x, y) => { ptr = [x, y]; },
    settling: () => Math.abs(ptr[0] - ptrE[0]) + Math.abs(ptr[1] - ptrE[1]) > 0.004,
    // from/to: centre x, centre y and side of the framed square, in page pixels
    resize(w, h, from, to, isTall) { size = [w, h]; rect = { from, to }; tall = isTall; renderer.setSize(w, h, false); },
    dpr: (v) => { renderer.setPixelRatio(v); renderer.setSize(size[0], size[1], false); },
    dispose() { off = true; free(scene); glass.material.envMap?.dispose(); renderer.dispose(); },
    info: () => renderer.info.render,
  });
}
