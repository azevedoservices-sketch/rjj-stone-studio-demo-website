"""Icons from the letters of his own logo (C and P, navy with the white edge, on the logo's red), and the shared-link picture from the film."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import numpy as np, os, json
from PIL import Image, ImageDraw, ImageFilter

H = ROOT + "/"
O = H + "v2/icon/"
S = H + "v2/site/"
os.makedirs(O, exist_ok=True)
os.makedirs(S, exist_ok=True)
a = np.asarray(Image.open(H + "film/logo_big.png").convert("RGBA")).astype(int)
navy = (a[..., 3] > 128) & (a[..., 2] > 80) & (a[..., 0] < 70) & (a[..., 1] < 90)


def comp(seed):  # flood fill from a point inside the letter
    m = Image.fromarray((navy * 255).astype("uint8"))
    b = m.copy()
    ImageDraw.floodfill(b, seed, 128)
    return np.asarray(b) == 128


ys, xs = np.nonzero(navy)
print("navy box", xs.min(), xs.max(), ys.min(), ys.max())
thin = Image.fromarray((navy * 255).astype("uint8"))


def grow(m, k):
    return np.asarray(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.MaxFilter(k))) > 128


def pick(x0, x1, y0, y1, K=15):
    global navy
    full = navy
    navy = np.asarray(thin.filter(ImageFilter.MinFilter(K))) > 128
    try:
        c = _pick(x0, x1, y0, y1)
    finally:
        navy = full
    return grow(c, K + 4) & full


def _pick(x0, x1, y0, y1):
    best = None
    seen = np.zeros(navy.shape, bool)
    for y in range(y0, y1, 6):
        for x in range(x0, x1, 6):
            if navy[y, x] and not seen[y, x]:
                c = comp((x, y))
                seen |= c
                if best is None or c.sum() > best.sum():
                    best = c
    return best


P = comp((770, 180))


def box(m):
    y, x = np.nonzero(m)
    return x.min(), y.min(), x.max() + 1, y.max() + 1


print("P", box(P), P.sum())


def letter(m):
    b = box(m)
    return Image.fromarray((m * 255).astype("uint8")).crop(b)


def icon(n, pad, round_):
    k = 4
    W = n * k
    im = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, W - 1, W - 1), W * 0.22 if round_ else 0, fill=(235, 0, 0, 255))
    p = letter(P)
    h = W * (1 - 2 * pad)
    s = h / max(p.height, p.width)
    p = p.resize((int(p.width * s), int(p.height * s)), Image.LANCZOS)
    m = Image.new("L", (W, W))
    m.paste(p, ((W - p.width) // 2, (W - p.height) // 2), p)
    e = max(3, int(W * 0.022)) | 1
    w = m.filter(ImageFilter.MaxFilter(e * 2 + 1 if e * 2 + 1 < 60 else 59)).filter(ImageFilter.GaussianBlur(k * 0.6))
    im.paste((255, 255, 255, 255), (0, 0), w)
    im.paste((0, 46, 114, 255), (0, 0), m)
    return im.resize((n, n), Image.LANCZOS)


icon(96, 0.10, True).save(O + "icon-96.png")
icon(180, 0.17, False).convert("RGB").save(S + "icon-180.png")
for n in (192, 512):
    icon(n, 0.2, False).convert("RGB").save(S + f"icon-{n}.png")
json.dump(
    {
        "name": "Classic Pizza",
        "short_name": "Classic Pizza",
        "start_url": "./",
        "display": "browser",
        "background_color": "#ffffff",
        "theme_color": "#eb0000",
        "icons": [
            {"src": f"icon-{n}.png", "sizes": f"{n}x{n}", "type": "image/png", "purpose": p}
            for n in (192, 512)
            for p in ("any", "maskable")
        ],
    },
    open(S + "site.webmanifest", "w"),
)
i = Image.open(H + "film/graded2/wide_0001.png").convert("RGB")
W = 1500
y = 20
i = i.crop(((1920 - W) // 2, y, (1920 + W) // 2, y + round(W * 630 / 1200))).resize((1200, 630), Image.LANCZOS)
i.save(S + "share.jpg", quality=88, optimize=True)
o = Image.new("RGB", (1500, 660), (240, 240, 240))
for q, (n, x) in zip((512, 180, 96, 32, 16), ((330, 10), (180, 350), (96, 540), (32, 650), (16, 700))):
    z = (
        Image.open(S + "icon-512.png" if q == 512 else S + "icon-180.png" if q == 180 else O + "icon-96.png")
        .convert("RGBA")
        .resize((n, n), Image.LANCZOS)
    )
    o.paste(z, (x, 10), z)
o.paste(i.resize((600, 315)), (780, 10))
o.save(ROOT + "/scratch/s.png")
