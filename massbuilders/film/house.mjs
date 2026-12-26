// The building, piece by piece, for the film renderer:  node film/house.mjs out.bin
// Every size comes from cam.json, measured from the photo src/media/p08.
import { readFileSync, writeFileSync } from 'node:fs';
import { Bag, cutRects, mix, rng } from './bag.mjs';
const cam = JSON.parse(readFileSync(new URL('cam.json', import.meta.url)));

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
  const g = new Bag(4), L = 0xe3c091, S = 0.019, st = 0.406;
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
  const g = new Bag(30), L = { color: 0xe0bb8a, vary: 0.2, us: 1.6, vs: 0.35 };
  const X = 3.1, Z = -4.4, y = grade(X, Z) + 0.02;
  for (const z of [-1.5, 0, 1.5]) g.box(X - 0.75, y - 0.15, Z + z - 0.05, X + 0.75, y + 0.09, Z + z + 0.05, L);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 9 - (j > 4 ? j - 3 : 0); i++) g.box(X - 0.7 + i * 0.156, y + 0.09 + j * 0.042, Z - 2.1 - ((i * 7 + j * 3) % 5) * 0.03, X - 0.7 + i * 0.156 + 0.142, y + 0.09 + j * 0.042 + 0.038, Z + 2.1, L);
  const sx = 4.7, sz = -1.5;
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
      g.box(r[0], r[1], -0.056, r[2], r[3], -0.044, { t: 0.05 + i * 0.07 + j * 0.05, d: 0.18, from: [0, 0, 0.35], s0: [0, 0, 1], us: 0.82, vs: 0.82, vary: 0.1 });
  for (let z = -0.044, i = 0; z > -D; z -= w, i++) for (let y = 0, j = 0; y < H; y += 2.44, j++) {
    const p = sideTop(z, Math.max(-D, z - w + 0.004), y, y + 2.436);
    if (p) g.prism(p.map(([a, c]) => [a, c]), 'x', -0.056, 0.012, { t: 0.1 + i * 0.09 + j * 0.05, d: 0.18, from: [0.35, 0, 0], s0: [1, 0, 0], us: 0.82, vs: 0.82, vary: 0.1 });
    const l = sideTop(z, Math.max(-D, z - w), y, y + 2.44);
    if (l) g.prism(l, 'x', -W + 0.044, 0.012, { t: 0.1 + i * 0.09, d: 0.18, from: [-0.35, 0, 0], s0: [1, 0, 0], us: 0.82, vs: 0.82 });
  }
  g.box(-W + 0.05, 0, -D + 0.044, -0.05, H2, -D + 0.056, { t: 0.5, d: 0.2, s0: [0, 1, 1], us: 0.82, vs: 0.82 });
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
    const e = { t: 0.42 + i * 0.09, d: 0.26, from: [0, 0, 0.3], s0: [0, 0, 1], pivot: [(h[0] + h[2]) / 2, (h[1] + h[3]) / 2, -0.06] }, k = 0.05, bx = (x0, y0, x1, y1, z0 = -0.13, z1 = 0.015) => f.box(x0, y0, z0, x1, y1, z1, { ...blk, ...e });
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
    deck.beam([(a + x) / 2, roofY(za) - 0.06, za], [(a + x) / 2, roofY(zb) - 0.06, zb], x - a, 0.018, { t: 0.02 + j * 0.06 + i * 0.03, d: 0.16, from: [0, 0.35, 0], s0: [0, 1, 1], us: 0.82, vs: 0.82, vary: 0.1 });
  }
  for (let j = 0; j < 6; j++) { const l = (z0 - z1) / 6, zb = z1 + j * l, za = zb + l + 0.04; metal.beam([(x0 + x1) / 2, roofY(za) - 0.045, za], [(x0 + x1) / 2, roofY(zb) - 0.045, zb], x1 - x0, 0.008, { t: 0.36 + j * 0.03, d: 0.12, s0: [0, 1, 1], pivot: [x1, roofY(za) - 0.05, za], color: 0x46525d, vary: 0.02 }); }
  const w = 0.41;
  for (let x = x1, i = 0; x > x0 + 0.02; x -= w, i++) {
    const a = Math.max(x0, x - w), e = { t: 0.52 + i * 0.011, d: 0.14, s0: [1, 0, 0], pivot: [x, roofY(z0) - 0.02, z0 + 0.03], color: 0x3d464f, vary: 0.05 };
    metal.beam([(a + x) / 2, roofY(z0) - 0.02, z0 + 0.03], [(a + x) / 2, roofY(z1) - 0.02, z1 - 0.03], x - a, 0.03, e);
    metal.beam([a + 0.012, roofY(z0) + 0.008, z0 + 0.03], [a + 0.012, roofY(z1) + 0.008, z1 - 0.03], 0.02, 0.05, e);
  }
  const T = 0xb9bcb8, y = roofY(z0), e = { t: 0.82, d: 0.16, color: T, vary: 0.03 }, th = cam.th;
  trim.box(x0, y - th, z0 - 0.02, x1, y - 0.115, z0, { ...e, pivot: [x0, y, z0], s0: [0, 1, 1] });
  trim.box(x0, y - 0.115, z0 - 0.02, x1, y - 0.002, z0 + 0.012, { ...e, color: 0x1f2429, pivot: [x0, y, z0], s0: [0, 1, 1] });
  for (const x of [x1 - 0.01, x0 + 0.01]) {
    trim.beam([x, y - (th + 0.115) / 2, z0], [x, roofY(z1) - (th + 0.115) / 2, z1], 0.02, th - 0.115, { ...e, pivot: [x, y, z0], s0: [1, 0, 0] });
    trim.beam([x + 0.004, y - 0.06, z0 + 0.012], [x + 0.004, roofY(z1) - 0.06, z1], 0.024, 0.113, { ...e, color: 0x1f2429, pivot: [x, y, z0], s0: [1, 0, 0] });
  }
  return [deck, metal, trim];
}

function siding() {
  const g = new Bag(20), dark = new Bag(21), w = 0.142, r = rng(33), holes = HOLES.map((h) => pad(h, 0.004));
  const tone = (k) => k[(r() * k.length) | 0];
  const F = [0x99663f, 0x885736, 0xa8734a, 0x7f5133, 0x93603c, 0xb07d54, 0x8d5938], Sd = [0x9f6437, 0x90562d, 0xaa6e3e, 0x864e29, 0x9a5e33, 0xb0774a];
  for (let x = -0.026; x > -W; x -= w) {
    const a = Math.max(-W, x - w + 0.004), t = 0.04 + 0.74 * (-x / W), c = tone(F);
    for (const q of cutRects([a, -b - 0.03, x, H], holes)) g.box(q[0], q[1], -0.022, q[2], q[3], 0, { t, d: 0.16, from: [0, 0, 0.1], s0: [1, 0.004, 1], pivot: [(a + x) / 2, q[1], 0], color: c, vary: 0.16, us: 1.3, vs: 0.3, grain: [0, 1, 0] });
    for (const q of cutRects([a - 0.004, -b, x, H], holes)) dark.box(q[0], q[1], -0.031, q[2], q[3], -0.027, { t: t + 0.13, d: 0.02, color: 0x24170e, vary: 0 });
  }
  for (let z = 0; z > -D; z -= w) {
    const e = Math.max(-D, z - w + 0.004), t = 0.06 + 0.7 * (-z / D), p = sideTop(z, e, -0.03, 99), q = sideTop(z, e - 0.004, 0, 99);
    g.prism(p, 'x', -0.022, 0.022, { t, d: 0.16, from: [0.1, 0, 0], s0: [1, 0.004, 1], pivot: [0, 0, z], color: tone(Sd), vary: 0.14, us: 1.3, vs: 0.3, grain: [0, 1, 0] });
    dark.prism(q, 'x', -0.031, 0.004, { t: t + 0.13, d: 0.02, color: 0x24170e, vary: 0 });
  }
  return [g, dark];
}

// lay of the snow around the building; the renderer uses the same numbers
const smooth = (x) => x * x * (3 - 2 * x), span = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const grade = (x, z) => {
  const side = smooth(span(x, 0.02, 1.7)) * (1 - 0.35 * span(z, 2, 12)), n = Math.sin(x * 0.55 + 1) * Math.cos(z * 0.48) * 0.13 + Math.sin(x * 0.19 - z * 0.23) * 0.3 * span(Math.hypot(x + 5, z + 4), 9, 26);
  return mix(-0.93, -0.3, side) + n * span(Math.hypot(Math.max(x, -W - x, 0), Math.max(z, -D - z, 0)), 0.2, 4) - 0.02;
};

const [wf, wg] = windows(), [rdk, rm, rtm] = roof(), [sd, sk] = siding();
const L = { concrete: concrete(), yard: yard(grade), frame: frame(), sheath: sheathing(), wrap: wrap(), flash: flashing(), winframe: wf, glass: wg, roofdeck: rdk, metal: rm, trim: rtm, siding: sd, gap: sk };
const head = {}, parts = []; let at = 0;
for (const [k, g] of Object.entries(L)) {
  head[k] = {};
  for (const [n, w] of [['p', 3], ['n', 3], ['u', 2], ['c', 3], ['pv', 3], ['fr', 3], ['s0', 3], ['t', 2]]) { const a = Float32Array.from(g[n]); head[k][n] = [at, a.length, w]; parts.push(Buffer.from(a.buffer)); at += a.length; }
}
const j = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(j.length);
writeFileSync(process.argv[2], Buffer.concat([len, j, ...parts]));
console.log(Object.entries(L).map(([k, g]) => `${k} ${g.p.length / 9}`).join(', '), 'triangles');
