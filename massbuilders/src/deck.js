// Deck sketcher: draws a deck from a few sizes and counts what is in it. Feet and inches in, metres inside.
import * as THREE from 'three';
import { Bag, clamp, free, makeGround, makePines, makeRenderer, makeSky, mix, skyReflection, smooth, woodTexture } from './kit.js';

const FT = 0.3048, IN = 0.0254;
export const RISE_MAX = 7.75, GUARD_FROM = 30;

export function count({ width, depth, height, rail, stairs }) {
  const guard = height >= GUARD_FROM, railed = guard || rail !== 'none', risers = Math.ceil(height / RISE_MAX), hasStairs = stairs !== 'none';
  return {
    area: width * depth,
    joists: Math.ceil((width * 12) / 16) + 1,
    boards: Math.ceil((depth * 12) / 5.7) * width,
    rail: railed ? width + 2 * depth - (hasStairs ? 4 : 0) : 0,
    risers: hasStairs ? risers : 0,
    rise: height / risers,
    guard,
    // Denver Community Planning and Development, residential decks page
    denver: height >= 30 ? 'Zoning permit and building permit' : height >= 12 ? 'Zoning permit' : 'Under both permit heights',
  };
}

const BOARDS = { cedar: [0xb9773f, 0xa96835, 0xc58549], grey: [0x8d9596, 0x838b8d, 0x979e9f], walnut: [0x60432f, 0x553a28, 0x6c4c37] };

export function createDeck(canvas, { dpr = 1, small = false } = {}) {
  const renderer = makeRenderer(canvas, dpr), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 900);
  scene.fog = new THREE.Fog(0xd9e8f3, 40, 130);
  const sky = makeSky(); scene.add(sky);
  sky.u.top.value.set(0x2a7dce); sky.u.mid.value.set(0x86bfea); sky.u.low.value.set(0xdcebf6);
  const ground = makeGround(260, 60, (x, z) => (z > 9 || Math.abs(x) > 12 ? Math.sin(x * 0.3) * Math.cos(z * 0.25) * 0.18 * smooth(clamp((Math.hypot(x, z) - 10) / 14)) : 0) - 0.01); scene.add(ground);
  const spots = [[-15, 0, -4, 9], [-19, 0, 2, 7.5], [15.5, 0, -5, 10], [20, 0, 1, 8], [-23, 0, -9, 11], [25, 0, -12, 10], [-13, 0, -13, 8], [13, 0, -15, 9]]; for (let i = 0; i < 22; i++) spots.push([(i - 11) * 6 + (i % 3) * 1.7, 0, -24 - (i % 4) * 5, 8 + (i % 5)]);
  scene.add(makePines(spots));
  scene.add(new THREE.HemisphereLight(0xc4def6, 0xb6bec6, 1.5));
  const sun = new THREE.DirectionalLight(0xfff3e0, 3.3); sun.position.set(-11, 15, 13); sun.target.position.set(0, 0, 2); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1536 : 2048, small ? 1536 : 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -8, near: 1, far: 45 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  const wood = woodTexture(5, 0.9), cedar = woodTexture(8, 1.05), M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.82, ...o });
  const glass = M({ color: 0x1b2a33, roughness: 0.06, metalness: 0.35, envMap: skyReflection(renderer, sky) });
  let model = null, boards = null, P = null, reveal = 1, az = -0.62, el = 0.36, tAz = az, tEl = el, dist = 10, tDist = 10, look = new THREE.Vector3(), tLook = new THREE.Vector3(), size = [1, 1], off = false;

  function build(o) {
    P = o;
    if (model) { scene.remove(model); model.traverse((m) => { m.geometry?.dispose(); if (m.material) m.material.dispose(); m.customDepthMaterial?.dispose(); }); }
    model = new THREE.Group();
    const w = o.width * FT, d = o.depth * FT, h = o.height * IN, x0 = -w / 2, x1 = w / 2, K = count(o);
    const lum = { color: 0xd3a869, vary: 0.16, us: 1.6, vs: 0.35 }, fr = new Bag(2), bd = new Bag(3), rl = new Bag(4), cn = new Bag(5), wl = new Bag(6), gl = new Bag(7);
    const T = 0.025, top = h, under = h - T, jh = Math.min(0.235, Math.max(0.09, under - 0.04)), jb = under - jh;
    // house wall, cedar boards with a sliding door at deck height
    const ww = Math.max(7, w / 2 + 2.4), wt = h + 3.1, dw = Math.min(1.35, w / 2 - 0.35), dh = 2.1;
    for (let x = -ww, i = 0; x < ww; x += 0.142, i++) {
      const c = [0x8d5b3a, 0x7f5033, 0x99663f, 0x744a30][(i * 7 + ((i * i) % 5)) % 4], e = { color: c, vary: 0.14, us: 1.3, vs: 0.3, grain: [0, 1, 0] };
      const inDoor = x + 0.138 > -dw && x < dw;
      if (inDoor) { if (h > 0.45) wl.box(x, 0.4, -0.03, x + 0.138, h, 0, e); wl.box(x, h + dh, -0.03, x + 0.138, wt, 0, e); } else wl.box(x, Math.min(0.4, h + 0.02), -0.03, x + 0.138, wt, 0, e);
    }
    wl.box(-ww, 0, -0.08, ww, wt, -0.032, { color: 0x24170e, vary: 0 });
    wl.box(-ww - 0.25, wt, -0.5, ww + 0.25, wt + 0.16, 0.42, { color: 0xb9bcb8, vary: 0 }); wl.box(-ww - 0.27, wt + 0.16, -0.5, ww + 0.27, wt + 0.24, 0.45, { color: 0x2b3238, vary: 0 });
    cn.box(-ww, -0.2, -0.1, ww, Math.min(0.4, h + 0.02), -0.004, { color: 0xb4babd, vary: 0 });
    const bk = { color: 0x15181b, vary: 0 };
    for (const [a, b, c, e] of [[-dw, 0, -dw + 0.06, dh], [dw - 0.06, 0, dw, dh], [-dw, dh - 0.06, dw, dh], [-dw, 0, dw, 0.07], [-0.05, 0, 0.05, dh]]) wl.box(a, h + b, -0.05, c, h + e, 0.02, bk);
    gl.box(-dw + 0.02, h + 0.02, -0.04, dw - 0.02, h + dh - 0.02, -0.02, { vary: 0 });
    // framing
    fr.box(x0, jb, 0, x1, under, 0.04, lum); fr.box(x0, jb, d - 0.04, x1, under, d, lum);
    const nJ = K.joists; for (let i = 0; i < nJ; i++) { const x = mix(x0 + 0.02, x1 - 0.02, i / (nJ - 1)); fr.box(x - 0.019, jb, 0.04, x + 0.019, under, d - 0.04, lum); }
    const beams = d > 3.8 ? [d * 0.5, d - 0.45] : [d - 0.45], np = Math.max(2, Math.ceil((w - 0.5) / 2.4) + 1);
    const bh = Math.min(0.235, Math.max(0, jb - 0.06));
    for (const z of beams) {
      if (bh > 0.08) fr.box(x0 + 0.05, jb - bh, z - 0.045, x1 - 0.05, jb, z + 0.045, lum);
      for (let i = 0; i < np; i++) { const x = mix(x0 + 0.3, x1 - 0.3, i / (np - 1)), pt = jb - Math.max(0, bh); if (pt > 0.12) fr.box(x - 0.07, 0.06, z - 0.07, x + 0.07, pt, z + 0.07, lum); cn.box(x - 0.16, -0.2, z - 0.16, x + 0.16, Math.min(0.08, Math.max(0.01, pt)), z + 0.16, { color: 0xc3c8ca, vary: 0.04 }); }
    }
    // boards
    const C = BOARDS[o.board], nb = Math.max(1, Math.round((d + 0.03) / 0.145)), bw = (d + 0.03) / nb;
    for (let i = 0; i < nb; i++) { const z = i * bw, e = { color: C[i % 3], vary: 0.1, us: 1.2, vs: 0.3, t: (0.8 * i) / nb, d: 0.2, from: [0, 0.35, 0] }; bd.box(x0 - 0.025, under, z, x1 + 0.025, top, z + bw - 0.005, e); }
    // stairs, one side of the front edge
    const has = o.stairs !== 'none', sw = 4 * FT, sx = { left: x0 + sw / 2 + 0.06, middle: 0, right: x1 - sw / 2 - 0.06 }[o.stairs] ?? 0, n = Math.max(1, K.risers), rise = h / n, run = 0.267, endZ = d + (n - 1) * run;
    const white = o.rail === 'white', RC = { color: white ? 0xf2f4f5 : 0x1a1e22, vary: 0 }, BC = { color: 0x191c20, vary: 0 }, ph = white ? 0.055 : 0.032, rh = 36 * IN;
    if (has && n > 1) {
      for (const s of [-1, 0, 1]) { const X = sx + s * (sw / 2 - 0.05); fr.beam([X, h - rise - 0.1, d], [X, 0.02, endZ - run * 0.1], 0.04, 0.2, lum); }
      for (let i = 1; i < n; i++) { const y = h - i * rise, z = d + (i - 1) * run; for (const q of [0, 0.136]) bd.box(sx - sw / 2, y - T, z + q, sx + sw / 2, y, z + q + 0.13, { color: C[i % 3], vary: 0.08, us: 1.2, vs: 0.3 }); rl.box(sx - sw / 2, y - rise, z + 0.002, sx + sw / 2, y - T, z + 0.018, { color: white ? 0xeceff0 : C[0], vary: 0.02 }); }
      cn.box(sx - sw / 2 - 0.05, -0.1, endZ, sx + sw / 2 + 0.05, 0.03, endZ + 0.95, { color: 0xc3c8ca, vary: 0 });
    }
    // railing
    if (K.rail) {
      const panel = (A, B, y0, y1, posts = [1, 1]) => {
        const len = Math.hypot(B[0] - A[0], B[1] - A[1]); if (len < 0.12) return;
        const at = (t, y) => [mix(A[0], B[0], t), mix(y0, y1, t) + y, mix(A[1], B[1], t)], seg = Math.max(1, Math.ceil(len / (o.rail === 'cable' ? 1.2 : 1.8)));
        for (let i = 0; i <= seg; i++) { if ((i === 0 && !posts[0]) || (i === seg && !posts[1])) continue; const p = at(i / seg, 0); rl.box(p[0] - ph, p[1] - 0.02, p[2] - ph, p[0] + ph, p[1] + rh + 0.05, p[2] + ph, RC); if (white) rl.box(p[0] - 0.068, p[1] + rh + 0.05, p[2] - 0.068, p[0] + 0.068, p[1] + rh + 0.075, p[2] + 0.068, RC); }
        rl.beam(at(0, rh), at(1, rh), white ? 0.09 : 0.06, white ? 0.05 : 0.035, RC);
        if (o.rail === 'cable') { for (let y = 3 * IN; y < rh - 0.05; y += 3 * IN) rl.beam(at(0, y), at(1, y), 0.007, 0.007, { color: 0xaeb6bc, vary: 0 }); return; }
        rl.beam(at(0, 0.09), at(1, 0.09), white ? 0.05 : 0.035, white ? 0.05 : 0.035, RC);
        const nb2 = Math.floor(len / 0.11); for (let i = 1; i < nb2; i++) { const a = at(i / nb2, 0.1), b = at(i / nb2, rh - 0.02); rl.box(a[0] - 0.009, a[1], a[2] - 0.009, a[0] + 0.009, b[1], a[2] + 0.009, BC); }
      };
      const e = 0.07, f = d - 0.06, L = x0 + e, R = x1 - e;
      panel([L, 0.1], [L, f], h, h); panel([R, 0.1], [R, f], h, h);
      const a = sx - sw / 2 - 0.02, b = sx + sw / 2 + 0.02;
      if (has) { if (a - L > 0.14) panel([L, f], [a, f], h, h, [0, 1]); if (R - b > 0.14) panel([b, f], [R, f], h, h, [1, 0]); } else panel([L, f], [R, f], h, h, [0, 0]);
      if (has && n >= 4) for (const X of [a + 0.06, b - 0.06]) panel([X, f + 0.1], [X, endZ - 0.02], h - rise * 0.35, rise * 0.75, [0, 1]);
    }
    // measuring lines
    const dm = new Bag(8), gd = { color: 0xd09848, vary: 0 }, zd = (has && n > 1 ? endZ + 1.15 : d + 0.75), xd = x1 + 0.7;
    dm.box(x0, 0.03, zd, x1, 0.045, zd + 0.02, gd); for (const x of [x0, x1]) dm.box(x - 0.01, 0.03, zd - 0.14, x + 0.01, 0.045, zd + 0.16, gd);
    dm.box(xd, 0.03, 0, xd + 0.02, 0.045, d, gd); for (const z of [0, d]) dm.box(xd - 0.14, 0.03, z - 0.01, xd + 0.16, 0.045, z + 0.01, gd);
    const add = (b, m, opt) => { if (b.p.length) { const q = b.mesh(m, opt); model.add(q); return q; } };
    add(wl, M({ map: cedar })); add(cn, M({ roughness: 0.95 })); add(fr, M({ map: wood })); boards = add(bd, M({ map: wood })); add(rl, M({ roughness: 0.5 })); add(dm, M({ emissive: 0x6b4413 }), { cast: false, receive: false });
    const g = add(gl, glass, { cast: false }); g.material.envMapIntensity = 1.1;
    boards.uP.value = reveal; scene.add(model);
    api.marks = { width: [0, 0.04, zd + 0.02], depth: [xd + 0.02, 0.04, d / 2], height: [x0 - 0.35, h / 2, d] };
    tLook.set(0, h * 0.5 + 0.35, d * 0.42 + (has ? Math.min(1.2, n * run * 0.25) : 0));
    const reach = Math.max(w * 0.62 + 1.2, d * 0.8 + 1.6 + (has ? n * run * 0.4 : 0), h + 2);
    const a = size[0] / size[1]; tDist = (reach / Math.tan((16 * Math.PI) / 180)) * (a < 1 ? mix(1.12, 1, a) / a * 0.92 : 0.86);
    renderer.shadowMap.needsUpdate = true;
  }
  const V = new THREE.Vector3();
  const api = {
    marks: null,
    build,
    resize(w, h) { size = [w, h]; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (P) build(P); },
    turn(dx, dy) { tAz = clamp(tAz + dx, -1.35, 1.35); tEl = clamp(tEl + dy, 0.07, 1.25); },
    jump() { az = tAz; el = tEl; dist = tDist; look.copy(tLook); },
    reveal(v) { reveal = v; if (boards) { boards.uP.value = v * 1.001; boards.visible = v > 0; renderer.shadowMap.needsUpdate = true; } },
    // moves toward the wanted view, says whether it is still moving
    draw() {
      if (off) return false;
      const k = 0.14, m = Math.abs(tAz - az) + Math.abs(tEl - el) + Math.abs(tDist - dist) * 0.05 + look.distanceTo(tLook);
      az += (tAz - az) * k; el += (tEl - el) * k; dist += (tDist - dist) * k; look.lerp(tLook, k);
      camera.position.set(look.x + Math.sin(az) * Math.cos(el) * dist, Math.max(0.35, look.y + Math.sin(el) * dist), look.z + Math.cos(az) * Math.cos(el) * dist); camera.lookAt(look);
      renderer.render(scene, camera); return m > 0.002;
    },
    at(p) { V.set(...p).project(camera); return [(V.x * 0.5 + 0.5) * size[0], (0.5 - V.y * 0.5) * size[1], V.z < 1]; },
    dispose() { off = true; free(scene); renderer.dispose(); },
  };
  return api;
}
