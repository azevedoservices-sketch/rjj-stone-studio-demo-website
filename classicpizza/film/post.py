"""Finishing pass: heat shimmer at the oven, steam off the pizza, drifting flour, bloom, vignette and grade.
usage: python3 post.py wide|tall indir outdir frames(a-b) [WxH] [--fly]   (--fly: frames are film frames of the one-take version)
"""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import sys, json, os, math
import numpy as np
from PIL import Image
import cv2

FLY = "--fly" in sys.argv
HOLD = next(
    (int(q[7:]) for q in sys.argv if q.startswith("--hold=")), 0
)  # one picture held still while its steam keeps moving
sys.argv = [q for q in sys.argv if q != "--fly" and not q.startswith("--hold=")]
mode, ind, outd = sys.argv[1:4]
a, b = map(int, sys.argv[4].split("-"))
HERE = ROOT + "/film/"
T = json.load(open(HERE + (f"trackf_{mode}.json" if FLY else f"track_{mode}.json")))
os.makedirs(outd, exist_ok=True)
FPS = 24
cv2.setNumThreads(1)


def ease(a, b, t):
    t = min(max((t - a) / (b - a), 0), 1)
    return t * t * t * (t * (6 * t - 15) + 10)


def fbm(w, h, seed, base=4, octv=5):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    for o in range(octv):
        n = base * 2**o
        g = r.random((n, n), dtype=np.float32)
        g = np.concatenate([g, g[:3]], 0)
        g = np.concatenate([g, g[:, :3]], 1)
        big = cv2.resize(g, (int(w * (n + 3) / n), int(h * (n + 3) / n)), interpolation=cv2.INTER_CUBIC)[:h, :w]
        out += big * amp
        amp *= 0.5
    out -= out.min()
    return out / out.max()


N1, N2 = fbm(1024, 1024, 3), fbm(1024, 1024, 8)

S1, S2 = (cv2.GaussianBlur(q, (0, 0), 16) for q in (N1, N2))


def cream(a, k, hs=8.5, ss=0.38):
    """Close to the pizza: lemon yellows become warm, creamy melted cheese. Reds, blacks, crust and wood stay put."""
    st = lambda x, p, q: (lambda t: t * t * (3 - 2 * t))(np.clip((x - p) / (q - p), 0, 1))
    mx, mn = a.max(2), a.min(2)
    d = mx - mn + 1e-6
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = d / (mx + 1e-6)
    w = st(h, 38, 47) * st(h, 80, 68) * st(s, 0.18, 0.4) * k
    h2 = h - hs * w * st(h, 42, 54)
    v = mx * (1 + 0.03 * w)
    c = v * s * (1 - ss * w)
    x, m, z = c * (1 - np.abs((h2 / 60) % 2 - 1)), v - c, np.zeros_like(c)
    i = np.floor(h2 / 60).astype(int) % 6
    o = (
        np.stack([np.choose(i, q) for q in ([c, x, z, z, x, c], [x, c, c, x, z, z], [z, z, x, c, c, x])], 2)
        + m[..., None]
    )
    return np.clip(np.where(w[..., None] > 0, o, a), 0, 1).astype(np.float32)


def samp(N, u, v):
    return cv2.remap(
        N, ((u * 1023) % 1023).astype(np.float32), ((v * 1023) % 1023).astype(np.float32), cv2.INTER_LINEAR
    )


rng = np.random.default_rng(5)
DUST = np.c_[rng.random((60, 2)), rng.uniform(0.4, 1.3, 60), rng.uniform(-1, 1, (60, 2)), rng.random(60)]
to_lin = lambda s: np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
to_srgb = lambda l: np.where(l <= 0.0031308, l * 12.92, 1.055 * np.clip(l, 1e-8, None) ** (1 / 2.4) - 0.055)

for f in range(a, b + 1):
    p = HOLD or f  # the picture; f stays the moment
    src = f"{ind}/{mode}_{p:04d}.png"
    im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32) / 255
    H, W = im.shape[:2]
    t = ((T[p - 1][7] if FLY else f) - 1) / FPS  # where the action is
    clk = (f - 1) / FPS if FLY else t  # how much film has passed: smoke and heat never go into slow motion
    near = ease(2.7, 3.0, t) * (1 - ease(3.9, 4.6, t)) if FLY else 0
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    pz, pe, om, oe, ot = T[p - 1][:5]
    ck = (
        ease(2.3, 2.8, t) * (1 - ease(4.3, 5.0, t)) if FLY else 0
    )  # gone before the landing, where the pizza must equal the page's
    if ck > 0:
        im = cream(im, ck)
    lin = to_lin(im).astype(np.float32)
    # --- heat shimmer: only the air in front of and above the oven mouth
    amt = ease(1.9, 3.0, t) * (1 - ease(4.2, 4.7, t))
    if amt > 0.01 and om[2] > 0:
        ow = abs(oe[0] - om[0]) * W
        ocx, ocy = om[0] * W, ot[1] * H
        m = np.exp(-(((xx - ocx) / (ow * 0.85)) ** 4)) * np.exp(-(((yy - ocy + ow * 0.12) / (ow * 0.3)) ** 2))
        n = samp(N1, (xx - ocx) / ow * 0.35 + 0.5, (yy - ocy) / ow * 0.5 + t * 0.55) - 0.5
        n2 = samp(N2, (xx - ocx) / ow * 0.35, (yy - ocy) / ow * 0.5 + t * 0.7) - 0.5
        k = amt * m * ow * 0.007
        if FLY and near > 0:  # up close the same heat bends the picture in broad, slow waves
            u, v_ = (xx - ocx) / W, (yy - ocy) / W
            b1, b2 = (
                samp(S1, u * 0.30 + 0.5, v_ * 0.42 + clk * 0.30) - 0.5,
                samp(S2, u * 0.30, v_ * 0.42 + clk * 0.38) - 0.5,
            )
            n, n2, k = (
                n * (1 - near) + b1 * near,
                n2 * (1 - near) + b2 * near,
                k * (1 - near) + amt * m * W * 0.008 * near,
            )
        lin = cv2.remap(lin, xx + n * k * 2, yy + n2 * k, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    # --- steam rising off the cheese: thin curling threads inside a soft haze, lit by the oven behind
    if FLY:
        st = ease(2.62, 3.05, t) * (1 - 0.62 * ease(3.7, 4.7, t)) * (1 - ease(4.9, 5.75, t))
        if st > 0.01 and pz[2] > 0:
            R = max(math.hypot((pe[0] - pz[0]) * W, (pe[1] - pz[1]) * H), 4)
            X, Y = (xx - pz[0] * W) / R, (yy - pz[1] * H) / R
            up = clk * 0.85
            wx = samp(N1, X * 0.30 + 0.2, Y * 0.26 + up * 0.26 + 3) - 0.5
            wy = samp(N2, X * 0.34 + 0.6, Y * 0.30 + up * 0.30 + 3) - 0.5
            a1 = samp(N2, X * 0.30 + wx * 0.42 + 0.1, Y * 0.13 + wy * 0.16 + up * 0.22 + 3)
            a2 = samp(N1, X * 0.52 + wx * 0.55 + 0.7, Y * 0.20 + wy * 0.22 + up * 0.34 + 3)
            thread = (
                np.clip(1 - np.abs(a1 * 2 - 1) * 3.2, 0, 1) ** 2 * 0.8
                + np.clip(1 - np.abs(a2 * 2 - 1) * 4.2, 0, 1) ** 2 * 0.5
            )
            haze = np.clip((a1 * 0.6 + a2 * 0.4 - 0.38) * 2.2, 0, 1)
            env = np.clip((0.42 - Y) / 0.7, 0, 1) * np.clip((Y + 1.75) / 1.25, 0, 1) * np.exp(-((X / 1.02) ** 4))
            d = np.clip(thread * 0.62 + haze * 0.42, 0, 1) * env * st * 0.50
            d = cv2.GaussianBlur(d.astype(np.float32), (0, 0), max(R * 0.010, 0.6))
            glow = np.array([1.0, 0.90, 0.78], np.float32) * 0.86
            lin = lin * (1 - d[..., None] * 0.82) + glow * d[..., None]
    else:
        st = ease(2.9, 3.6, t) * (1 - 0.45 * ease(5.2, 6.0, t))
        if st > 0.01 and pz[2] > 0:
            R = max(abs(pe[0] - pz[0]) * W, 4)
            X, Y = (xx - pz[0] * W) / R, (yy - pz[1] * H) / R
            top = ease(4.2, 5.6, t)  # 0 seen from the side, 1 seen from above
            rise = 1.5 - 0.35 * top
            col = np.zeros((H, W), np.float32)
            for i in range(5):
                ph = i * 1.7
                cx = (
                    (-0.62 + 0.31 * i) + 0.10 * np.sin(Y * 2.6 + t * 2.1 + ph) + 0.05 * np.sin(Y * 5.3 - t * 3 + ph * 2)
                )
                w = 0.11 + 0.13 * np.clip(-Y + 0.2, 0, 2)
                env = np.clip((0.18 + 0.25 * top - Y) / 0.35, 0, 1) * np.clip(
                    (Y + rise + 0.2 * math.sin(ph)) / 1.1, 0, 1
                )
                col += np.exp(-(((X - cx) / w) ** 2)) * env * (0.7 + 0.3 * math.sin(ph * 3))
            tex = samp(N1, X * 0.22 + 0.3, Y * 0.16 + t * 0.34) * 0.6 + samp(N2, X * 0.5 + 0.1, Y * 0.3 + t * 0.5) * 0.4
            d = np.clip(col * np.clip((tex - 0.34) * 2.6, 0, 1), 0, 1) * st * (0.34 - 0.17 * top)
            d = cv2.GaussianBlur(d, (0, 0), max(R * 0.025, 1))
            warm = np.array([1.0, 0.93, 0.84], np.float32) * 0.78
            lin = lin * (1 - d[..., None]) + warm * d[..., None]
    # --- bloom from lamps, sign and oven
    lum = lin @ np.array([0.21, 0.72, 0.07], np.float32)
    hi = lin * np.clip((lum - 0.62) / 0.38, 0, 1)[..., None]
    s = min(W, H)
    q = cv2.resize(hi, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    bl = cv2.GaussianBlur(q, (0, 0), s / 4 * 0.012) * 0.5 + cv2.GaussianBlur(q, (0, 0), s / 4 * 0.045) * 0.5
    end = 1 - ease(5.0, 5.9, t)  # the last frames stay clean so they meet the site exactly
    lin += cv2.resize(bl, (W, H), interpolation=cv2.INTER_CUBIC).clip(0) * 0.15 * (0.25 + 0.75 * end)
    # --- lens falloff
    rr = ((xx / W - 0.5) ** 2 * (1.0 if W > H else 0.8) + (yy / H - 0.5) ** 2) * 2
    lin *= (1 - 0.24 * end * np.clip(rr, 0, 1) ** 1.3)[..., None]
    out = np.clip(to_srgb(np.clip(lin, 0, 1)), 0, 1)
    # --- gentle contrast; never touches hue, so the logo and pizza stay true
    c = out + (0.06 * end) * np.sin((out - 0.5) * 2 * math.pi) * -0.5 * -1 * (out * (1 - out)) * 4
    out = np.clip(c, 0, 1)
    l = out @ np.array([0.21, 0.72, 0.07], np.float32)  # a touch of crispness on luminance only
    out = np.clip(out + ((l - cv2.GaussianBlur(l, (0, 0), min(H, W) / 900)) * 0.55)[..., None], 0, 1)
    if FLY:  # open tighter on the sign, then ease out to the full picture before the doors
        z = 1.17 - 0.17 * ease(-0.35, 1.25, clk)
        if z > 1.0005:
            out = np.clip(
                cv2.warpAffine(
                    out,
                    np.float32([[z, 0, W * 0.5 * (1 - z)], [0, z, H * (0.40 if H > W else 0.42) * (1 - z)]]),
                    (W, H),
                    flags=cv2.INTER_LANCZOS4,
                    borderMode=cv2.BORDER_REPLICATE,
                ),
                0,
                1,
            )
    if FLY:
        out[:, :2], out[:, -2:], out[:2], out[-2:] = out[:, 2:3], out[:, -3:-2], out[2:3], out[-3:-2]
    if len(sys.argv) > 5:
        w, h = map(int, sys.argv[5].split("x"))
        out = cv2.resize(out, (w, h), interpolation=cv2.INTER_LANCZOS4)
    g = np.random.default_rng(f).normal(0, 0.0016, out.shape[:2]).astype(np.float32)
    out = np.clip(out + g[..., None] * end, 0, 1)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(f"{outd}/{mode}_{f:04d}.png", compress_level=1)
print("done", a, b)
