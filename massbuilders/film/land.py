"""Mountains, trees and textures for the film. Results are kept in the work folder, so this runs once."""
import os
import numpy as np
from numba import njit
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))


def noise2(x, y, seed=0):
    def h(i, j):
        n = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263 + seed * 144665) & 0xffffffff
        n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
        return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
    i, j = np.floor(x), np.floor(y); f, g = x - i, y - j
    u, v = f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v


def fbm(x, y, seed=0, octaves=5, ridged=False):
    s = np.zeros_like(x, float); a = 0.5; t = 0
    for k in range(octaves):
        n = noise2(x, y, seed + k * 7)
        s += a * (1 - np.abs(2 * n - 1) if ridged else n); t += a; x, y, a = x * 2.03 + 11.3, y * 2.03 + 4.7, a * 0.5
    return s / t


@njit(cache=True)
def erode(h, up, steps, dt, K, m, dx):
    """Rivers cutting into rising rock: gives real ridges and gullies."""
    ny, nx = h.shape; n = ny * nx; f = h.ravel(); u = up.ravel()
    rec = np.empty(n, np.int64); dist = np.empty(n); order = np.empty(n, np.int64); area = np.empty(n)
    for _ in range(steps):
        for j in range(ny):
            for i in range(nx):
                k = j * nx + i; rec[k] = k; dist[k] = dx; best = 0.0
                if i == 0 or j == 0 or i == nx - 1 or j == ny - 1: continue
                for dj in (-1, 0, 1):
                    for di in (-1, 0, 1):
                        if di == 0 and dj == 0: continue
                        q = k + dj * nx + di; d = dx * (1.41421356 if di and dj else 1.0); s = (f[k] - f[q]) / d
                        if s > best: best = s; rec[k] = q; dist[k] = d
        order[:] = np.argsort(f)
        area[:] = dx * dx
        for a in range(n - 1, -1, -1):
            k = order[a]
            if rec[k] != k: area[rec[k]] += area[k]
        for a in range(n):
            k = order[a]
            if rec[k] == k:
                j, i = k // nx, k % nx
                if 0 < i < nx - 1 and 0 < j < ny - 1: f[k] += u[k] * dt
                continue
            c = K * area[k] ** m * dt / dist[k]
            f[k] = (f[k] + u[k] * dt + c * f[rec[k]]) / (1 + c)
    return f.reshape(ny, nx)


@njit(cache=True)
def settle(h, dx, limit, steps):
    """Loose snow and scree slide until no slope is steeper than `limit`."""
    ny, nx = h.shape
    for _ in range(steps):
        for j in range(1, ny - 1):
            for i in range(1, nx - 1):
                for dj, di in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                    d = h[j, i] - h[j + dj, i + di] - limit * dx
                    if d > 0: h[j, i] -= d * 0.22; h[j + dj, i + di] += d * 0.22
    return h


# [angle from the view direction, distance, height, radius]: the three peaks of the logo, and their neighbours
PEAKS = [(0.0, 300, 140, 150), (-0.27, 270, 98, 98), (0.30, 270, 104, 104), (-0.55, 300, 74, 100), (0.64, 300, 80, 104), (-0.9, 310, 92, 112), (0.98, 310, 74, 108), (-1.3, 300, 80, 110), (1.35, 300, 80, 110)]


def mountains(dx=1.25):
    x = np.arange(-470, 470 + dx, dx); z = np.arange(-560, -84, dx); X, Z = np.meshgrid(x, z)
    # bend the map so nothing is a perfect cone, then join the peaks with ridges
    wx = X + 95 * (fbm(X * 0.011, Z * 0.011, 21, 4) - 0.5) + 26 * (fbm(X * 0.045, Z * 0.045, 22, 3) - 0.5)
    wz = Z + 95 * (fbm(X * 0.011 + 40, Z * 0.011, 23, 4) - 0.5) + 26 * (fbm(X * 0.045 + 9, Z * 0.045, 24, 3) - 0.5)
    tot = np.zeros_like(X)
    for i, (a, d, h, r) in enumerate(PEAKS):
        px, pz = np.sin(a) * d, -np.cos(a) * d
        # keep each summit where it is drawn: undo the bend at the summit itself
        k = np.argmin((X - px) ** 2 + (Z - pz) ** 2); ox, oz = wx.flat[k] - px, wz.flat[k] - pz
        q = np.hypot(wx - ox - px, wz - oz - pz); an = np.arctan2(wz - oz - pz, wx - ox - px)
        arms = 1 + 0.30 * np.cos(3 * an + i * 2.1) + 0.14 * np.cos(5 * an + i * 1.3)
        tot += (h * np.clip(1 - q / (r * 1.3 * arms), 0, 1) ** 1.18) ** 3
    want = tot ** (1 / 3)
    ang = np.arctan2(X, -Z); far = np.exp(-((np.hypot(X, Z) - 345) / 60) ** 2)
    want = np.maximum(want, far * (52 + 30 * fbm(ang * 9 + 5, ang * 0 + 2, 31, 3)))
    want += 10 * fbm(X * 0.02, Z * 0.02, 3) * np.clip((-Z - 90) / 80, 0, 1)
    h = want * 0.55 + 12 * fbm(X * 0.03, Z * 0.03, 5) + np.random.default_rng(1).random(X.shape) * 0.8
    h = erode(h.copy(), want / 100 + 0.02, 130, 1.0, 0.0065, 0.42, dx)
    big = lambda f: np.asarray(Image.fromarray(f.astype(np.float32)).resize((f.shape[1] // 30, f.shape[0] // 30), Image.BOX).resize((f.shape[1], f.shape[0]), Image.BICUBIC))
    h = h * np.clip((big(want) + 8) / (big(h) + 8), 0.2, 6)
    h = settle(h, dx, 1.45, 10)
    h += 7 * (fbm(X * 0.045, Z * 0.045, 8, 5, True) - 0.5) * np.clip(h / 40, 0, 1) + 1.3 * (fbm(X * 0.2, Z * 0.2, 9, 4, True) - 0.5) * np.clip(h / 25, 0, 1)
    return X, h - 5, Z


def ico():
    t = (1 + 5 ** 0.5) / 2
    v = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = [np.array(p) / np.linalg.norm(p) for p in v]; mid = {}; out = []
    def m(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid: p = v[a] + v[b]; v.append(p / np.linalg.norm(p)); mid[k] = len(v) - 1
        return mid[k]
    for a, b, c in f: ab, bc, ca = m(a, b), m(b, c), m(c, a); out += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
    return np.array(v), np.array(out)


def spruce(seed, H=10.0, slim=1.0):
    """One tree, z up, H tall. Returns needles (n,3,3), snow vertices, snow faces, trunk vertices, trunk faces."""
    r = np.random.default_rng(seed); needles, sv, sf = [], [], []; iv, jf = ico(); nv = 0
    # branches spiral up at uneven heights, so no two trees show the same steps
    N = 430; hs = np.sort(np.clip((np.arange(N) + r.uniform(-3.5, 3.5, N)) / N, 0, 1) ** 1.12); turn = r.uniform(0, 6.3)
    for l, t in enumerate(hs):
        z0 = H * (0.045 + 0.925 * t); reach = H * slim * (0.2 * (1 - t) ** 0.78 + 0.014) * r.uniform(0.8, 1.12)
        for b in range(1):
            a = turn + l * 2.39996 + r.uniform(-0.5, 0.5); L = reach * r.uniform(0.62, 1.12); d = np.array([np.cos(a), np.sin(a), 0]); s = np.array([-d[1], d[0], 0])
            droop, lift = r.uniform(0.45, 0.95) * (1 - 0.75 * t), r.uniform(0.2, 0.5)
            curve = lambda q: np.array([0, 0, z0 + r.uniform(-0.03, 0.03)]) + d * (L * q[:, None]) + np.array([0, 0, 1]) * (L * (-droop * q + lift * q * q))[:, None]
            nt = max(5, int(12 * L / (H * 0.18))); q = np.repeat(np.linspace(0.14, 1.0, nt), 2); side = np.tile([-1.0, 1.0], nt)
            P = curve(q); lt = L * (0.40 * (1 - q) ** 0.7 + 0.07) * r.uniform(0.75, 1.2, len(q))
            T = d * r.uniform(0.55, 0.85, len(q))[:, None] + s * (side * r.uniform(0.6, 0.95, len(q)))[:, None]; T[:, 2] -= r.uniform(0.1, 0.62, len(q)); T /= np.linalg.norm(T, axis=1)[:, None]
            m = 15; u = np.tile(np.linspace(0.02, 1, m), (len(q), 1)) + r.uniform(-0.03, 0.03, (len(q), m)); base = P[:, None] + T[:, None] * (lt[:, None] * u)[..., None]
            O = np.cross(T, [0, 0, 1.0]); O /= np.linalg.norm(O, axis=1)[:, None]; w = np.where(np.arange(m) % 2, 1.0, -1.0) * r.uniform(0.5, 1.0, (len(q), m))
            G = T[:, None] * r.uniform(0.5, 0.9, (len(q), m))[..., None] + O[:, None] * w[..., None]; G[..., 2] += r.uniform(-0.34, 0.3, (len(q), m)); G /= np.linalg.norm(G, axis=2)[..., None]
            ln = H * r.uniform(0.0085, 0.0165, (len(q), m)); wd = T[:, None] * (H * 0.0016)
            tip = base + G * ln[..., None]; needles.append(np.stack([base - wd, base + wd, tip], 2).reshape(-1, 3, 3))
            if r.random() < 0.7:
                for c in np.linspace(0.34, 0.94, 4 if L > H * 0.07 else 2):
                    if r.random() < 0.16: continue
                    e = np.array([L * r.uniform(0.11, 0.19), L * r.uniform(0.07, 0.17) * (1.15 - c * 0.6), H * r.uniform(0.0035, 0.008)])
                    k = iv * (1 + r.uniform(-0.16, 0.16, (len(iv), 1))) * e; k[:, 2] = np.where(k[:, 2] < 0, k[:, 2] * 0.35, k[:, 2])
                    o = curve(np.array([c]))[0]; g = L * (-droop + 2 * lift * c); ax = d + np.array([0, 0, g / L])
                    sv.append(o + ax * k[:, :1] + s * k[:, 1:2] + np.array([0, 0, 1]) * (k[:, 2:] + H * 0.004)); sf.append(jf + nv); nv += len(iv)
    n = 9; ring = np.arange(n) * 2 * np.pi / n; tv = []
    for z, rad in ((-0.1, 0.014), (0.3, 0.0088), (0.7, 0.0038), (0.99, 0.0006)): tv.append(np.c_[np.cos(ring) * rad * H, np.sin(ring) * rad * H, np.full(n, z * H)])
    tf = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)]
    return np.concatenate(needles), np.concatenate(sv), np.concatenate(sf), np.concatenate(tv), np.array(tf)


def osb(path, s=2048):
    r = np.random.default_rng(9); im = Image.new('RGB', (s, s), '#c9a873'); tones = ['#dcc191', '#c49c63', '#b48a54', '#d3b27c', '#a57a45', '#e3cda1', '#bd9761']
    for i in range(16000):
        l, w = r.uniform(50, 190), r.uniform(10, 42); a = r.normal(0, 0.5) + (np.pi / 2 if r.random() < 0.25 else 0); q = tones[r.integers(7)]; c = tuple(int(q[k:k + 2], 16) for k in (1, 3, 5)); k = r.uniform(0.86, 1.1); c = tuple(min(255, int(v * k)) for v in c)
        x, y = r.uniform(0, s, 2); dx, dy, ex, ey = np.cos(a) * l / 2, np.sin(a) * l / 2, -np.sin(a) * w / 2, np.cos(a) * w / 2
        for ox in (-s, 0, s):
            for oy in (-s, 0, s):
                if -200 < x + ox < s + 200 and -200 < y + oy < s + 200:
                    q = [(x + ox + sx * dx * j + sy * ex, y + oy + sx * dy * j + sy * ey) for sx, sy, j in ((-1, -1, 1), (0, -1.1, 1), (1, -0.7, 0.96), (1, 0.8, 1), (0, 1, 1), (-1, 0.9, 0.94))]
                    d = ImageDraw.Draw(im); d.polygon(q, fill=c); d.line(q + q[:1], fill=tuple(int(v * 0.86) for v in c), width=1)
    im.save(path)


def housewrap(path):
    """White wrap printed with their own logo lettering."""
    w, h = 3072, 1536; im = Image.new('RGB', (w, h), '#eef1f2'); d = ImageDraw.Draw(im)
    word = Image.open(os.path.join(HERE, '../src/media/word.webp')).convert('RGBA'); a = word.split()[3]; box = a.getbbox(); a = a.crop(box); a = a.resize((900, int(a.height * 900 / a.width)), Image.LANCZOS)
    ink = Image.new('RGB', a.size, '#3d566f')
    for cx, cy in ((w // 4, h // 4), (3 * w // 4, 3 * h // 4)): im.paste(ink, (cx - 450, cy - a.height // 2), a.point(lambda v: int(v * 0.82)))
    for y in (h // 2 - 8, h - 8):
        for x in range(0, w, 72): d.line((x, y, x + 34, y), fill='#a9b4bd', width=4)
    im.save(path)


def make(work):
    os.makedirs(work, exist_ok=True); f = os.path.join(work, 'land.npz')
    if not os.path.exists(f):
        X, Y, Z = mountains(); d = dict(mx=X, my=Y, mz=Z)
        for i, slim in enumerate((1.0, 0.86, 0.74, 1.12)):
            for k, v in zip(('n', 'sv', 'sf', 'tv', 'tf'), spruce(40 + i, 10, slim)): d[f't{i}{k}'] = v
        osb(os.path.join(work, 'osb.png')); housewrap(os.path.join(work, 'wrap.png')); np.savez(f, **d)
    return np.load(f)


if __name__ == '__main__':
    import sys, time; t = time.time(); d = make(sys.argv[1]); print({k: d[k].shape for k in d.files}, 'peak', d['my'].max(), round(time.time() - t, 1), 's')
