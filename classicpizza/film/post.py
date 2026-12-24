"""Finishing pass: heat shimmer at the oven, steam off the pizza, drifting flour, bloom, vignette and grade.
usage: python3 post.py wide|tall indir outdir frames(a-b) [WxH]"""
import os;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import sys, json, os, math
import numpy as np
from PIL import Image
import cv2
mode, ind, outd = sys.argv[1:4]
a, b = map(int, sys.argv[4].split('-'))
HERE = ROOT+'/film/'
T = json.load(open(HERE + f'track_{mode}.json'))
os.makedirs(outd, exist_ok=True)
FPS = 24
cv2.setNumThreads(1)

def ease(a, b, t):
    t = min(max((t - a) / (b - a), 0), 1)
    return t * t * t * (t * (6 * t - 15) + 10)

def fbm(w, h, seed, base=4, octv=5):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp = 1.
    for o in range(octv):
        n = base * 2 ** o
        g = r.random((n, n), dtype=np.float32)
        g = np.concatenate([g, g[:3]], 0)
        g = np.concatenate([g, g[:, :3]], 1)
        big = cv2.resize(g, (int(w * (n + 3) / n), int(h * (n + 3) / n)), interpolation=cv2.INTER_CUBIC)[:h, :w]
        out += big * amp
        amp *= .5
    out -= out.min()
    return out / out.max()

N1, N2 = fbm(1024, 1024, 3), fbm(1024, 1024, 8)

def samp(N, u, v):
    return cv2.remap(N, ((u * 1023) % 1023).astype(np.float32), ((v * 1023) % 1023).astype(np.float32), cv2.INTER_LINEAR)

rng = np.random.default_rng(5)
DUST = np.c_[rng.random((60, 2)), rng.uniform(.4, 1.3, 60), rng.uniform(-1, 1, (60, 2)), rng.random(60)]
to_lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
to_srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.clip(l, 1e-8, None) ** (1 / 2.4) - .055)

for f in range(a, b + 1):
    src = f'{ind}/{mode}_{f:04d}.png'
    im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
    H, W = im.shape[:2]
    t = (f - 1) / FPS
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    pz, pe, om, oe, ot, _, _ = T[f - 1]
    lin = to_lin(im).astype(np.float32)
    # --- heat shimmer: only the air in front of and above the oven mouth
    amt = ease(1.9, 3.0, t) * (1 - ease(4.2, 4.7, t))
    if amt > .01 and om[2] > 0:
        ow = abs(oe[0] - om[0]) * W
        ocx, ocy = om[0] * W, ot[1] * H
        m = np.exp(-((xx - ocx) / (ow * .85)) ** 4) * np.exp(-((yy - ocy + ow * .12) / (ow * .3)) ** 2)
        n = samp(N1, (xx - ocx) / ow * .35 + .5, (yy - ocy) / ow * .5 + t * .55) - .5
        n2 = samp(N2, (xx - ocx) / ow * .35, (yy - ocy) / ow * .5 + t * .7) - .5
        k = amt * m * ow * .007
        lin = cv2.remap(lin, xx + n * k * 2, yy + n2 * k, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    # --- steam: soft wisps that belong to the pizza and rise in screen space
    st = ease(2.9, 3.6, t) * (1 - .45 * ease(5.2, 6.0, t))
    if st > .01 and pz[2] > 0:
        R = max(abs(pe[0] - pz[0]) * W, 4)
        X, Y = (xx - pz[0] * W) / R, (yy - pz[1] * H) / R
        top = ease(4.2, 5.6, t)           # 0 seen from the side, 1 seen from above
        rise = 1.5 - .35 * top
        col = np.zeros((H, W), np.float32)
        for i in range(5):
            ph = i * 1.7
            cx = (-.62 + .31 * i) + .10 * np.sin(Y * 2.6 + t * 2.1 + ph) + .05 * np.sin(Y * 5.3 - t * 3 + ph * 2)
            w = .11 + .13 * np.clip(-Y + .2, 0, 2)
            env = np.clip((.18 + .25 * top - Y) / .35, 0, 1) * np.clip((Y + rise + .2 * math.sin(ph)) / 1.1, 0, 1)
            col += np.exp(-((X - cx) / w) ** 2) * env * (.7 + .3 * math.sin(ph * 3))
        tex = samp(N1, X * .22 + .3, Y * .16 + t * .34) * .6 + samp(N2, X * .5 + .1, Y * .3 + t * .5) * .4
        d = np.clip(col * np.clip((tex - .34) * 2.6, 0, 1), 0, 1) * st * (.34 - .17 * top)
        d = cv2.GaussianBlur(d, (0, 0), max(R * .025, 1))
        warm = np.array([1., .93, .84], np.float32) * .78
        lin = lin * (1 - d[..., None]) + warm * d[..., None]
    # --- bloom from lamps, sign and oven
    lum = lin @ np.array([.21, .72, .07], np.float32)
    hi = lin * np.clip((lum - .62) / .38, 0, 1)[..., None]
    s = min(W, H)
    q = cv2.resize(hi, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    bl = cv2.GaussianBlur(q, (0, 0), s / 4 * .012) * .5 + cv2.GaussianBlur(q, (0, 0), s / 4 * .045) * .5
    end = 1 - ease(5.0, 5.9, t)             # the last frames stay clean so they meet the site exactly
    lin += cv2.resize(bl, (W, H), interpolation=cv2.INTER_CUBIC).clip(0) * .15 * (.25 + .75 * end)
    # --- lens falloff
    rr = ((xx / W - .5) ** 2 * (1.0 if W > H else .8) + (yy / H - .5) ** 2) * 2
    lin *= (1 - .24 * end * np.clip(rr, 0, 1) ** 1.3)[..., None]
    out = np.clip(to_srgb(np.clip(lin, 0, 1)), 0, 1)
    # --- gentle contrast; never touches hue, so the logo and pizza stay true
    c = out + (.06 * end) * np.sin((out - .5) * 2 * math.pi) * -.5 * -1 * (out * (1 - out)) * 4
    out = np.clip(c, 0, 1)
    l = out @ np.array([.21, .72, .07], np.float32)          # a touch of crispness on luminance only
    out = np.clip(out + ((l - cv2.GaussianBlur(l, (0, 0), min(H, W) / 900)) * .55)[..., None], 0, 1)
    if len(sys.argv) > 5:
        w, h = map(int, sys.argv[5].split('x'))
        out = cv2.resize(out, (w, h), interpolation=cv2.INTER_LANCZOS4)
    g = np.random.default_rng(f).normal(0, .0016, out.shape[:2]).astype(np.float32)
    out = np.clip(out + g[..., None] * end, 0, 1)
    Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'{outd}/{mode}_{f:04d}.png', compress_level=1)
print('done', a, b)
