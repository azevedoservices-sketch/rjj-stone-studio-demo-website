"""Cuts the photograph of the cheese pull into what the homepage moves about, and saves every picture the page loads.

    python3 layers.py            needs numpy, opencv-python, pillow and pymatting

source/photo.webp          the photograph, with the slice lifted out of the pizza
source/without_slice.webp  the same photograph without the slice, its cheese and the server
outlines.json              where the slice and each of the ten strands of cheese are

Made in v2/art: hero-wide.webp and hero-tall.webp (the room without the slice, for wide and upright
screens), pull.webp (the slice and the strands, side by side), parts.json (what lies where) and hero-small.webp (part of the page itself, shows before the rest).
Every position is in the photograph's own units, 832 across, whatever its real size is."""

import json
import os

import cv2
import numpy as np
from PIL import Image
from pymatting import estimate_alpha_cf, estimate_foreground_ml

from room import room

HERE = os.path.dirname(os.path.abspath(__file__)) + "/"
ART = os.path.abspath(HERE + "../../art") + "/"
UNITS = 832
ATLAS = (512, 476)  # size of the picture with the parts
SHOTS = {"wide": 1.5, "tall": 1.6}  # pixels in one unit

OUTLINES = json.load(open(HERE + "outlines.json"))
STRANDS = {s["name"]: s for s in OUTLINES["strands"]}


def load(name):
    return np.asarray(Image.open(HERE + "source/" + name).convert("RGB")).astype(np.float64) / 255


def longer(picture, scale):
    """The hand that holds the server is outside the picture: carries its handle on a little further to the right, along its own slope."""
    more, back = int(36 * scale), int(24 * scale)
    width, up = picture.shape[1], round(0.30 * back)
    picture = np.pad(picture, [(0, 0), (0, more), (0, 0)], mode="edge")
    for x in range(width, width + more):
        picture[: picture.shape[0] - up, x] = picture[up:, x - back]
    return picture


class Cut:
    """The slice and the strands, each with its own transparency."""

    def __init__(self, photo):
        self.scale = photo.shape[1] / UNITS
        photo = longer(photo, self.scale)
        height, width = photo.shape[:2]
        y, x = np.mgrid[0:height, 0:width].astype(np.float32)
        self.y, self.x = (y + 0.5) / self.scale, (x + 0.5) / self.scale
        self.edges = {name: self.strand_edges(s["rows"]) for name, s in STRANDS.items()}
        self.foot = {n: np.clip((s["rows"][-1][0] - self.y) / s["melt"], 0, 1) for n, s in STRANDS.items()}
        self.cut_out(photo)

    def strand_edges(self, rows):
        rows = np.array(rows, np.float32)
        left, right = (np.interp(self.y, rows[:, 0], rows[:, i]) for i in (1, 2))
        return left, right, (self.y > rows[0, 0]) & (self.y < rows[-1, 0])

    def cut_out(self, photo):
        x, y, scale = self.x, self.y, self.scale
        shape = np.zeros(photo.shape[:2], np.uint8)
        points = np.round(np.array(OUTLINES["slice"]) * scale * 16).astype(np.int32)
        cv2.fillPoly(shape, [points], 255, cv2.LINE_8, 4)
        inside = cv2.distanceTransform(shape, cv2.DIST_L2, 5) / scale
        self.outside = cv2.distanceTransform(255 - shape, cv2.DIST_L2, 5) / scale
        sure = inside > 2
        maybe = (self.outside < 2.2) & ~sure
        for left, right, on in self.edges.values():
            rim = np.minimum(1.3, (right - left) * 0.3)
            sure |= on & (x > left + rim) & (x < right - rim)
            maybe |= on & (x > left - 1.7) & (x < right + 1.7)
        # a dark slit between the first two strands
        middle = np.interp(y, [308, 330, 350, 380, 400, 412], [408, 409, 410, 412, 412.5, 412.5])
        slit = (np.abs(x - middle) < 1.6) & (y > 306) & (y < 414)
        sure &= ~slit
        maybe |= slit
        x0, y0, x1, y1 = (int(v * scale) for v in (366, 160, 868, 572))
        part = np.s_[y0:y1, x0:x1]
        alpha, colour = np.zeros(photo.shape[:2]), photo.copy()
        alpha[part] = estimate_alpha_cf(photo[part], np.where(sure, 1.0, np.where(maybe, 0.5, 0))[part])
        alpha = np.clip((alpha - 0.04) / 0.92, 0, 1)
        colour[part] = estimate_foreground_ml(photo[part], alpha[part])
        # dark pixels between two strands are background, not cheese; so is the red of a tomato behind them
        light, red = colour.mean(2), colour[..., 0] - colour[..., 1]
        cheese = np.clip((light - np.interp(y, [400, 480], [0.16, 0.36])) / 0.2, 0, 1) * np.clip(
            (0.42 - red) / 0.15, 0, 1
        )
        self.alpha = np.where(((shape == 0) | (y > 340)) & (y > 300) & (x < 600), alpha * cheese, alpha)
        # the thinnest strands picked up the grey of the pan behind them
        for name in "IJKL":
            left, right, on = self.edges[name]
            m = on & (y > 380) & (x > left - 2) & (x < right + 2)
            cream = np.minimum(1, colour[m].mean(1, keepdims=True) * 1.15 + 0.04) * np.array([1.03, 0.98, 0.82])
            colour[m] = 0.6 * colour[m] + 0.4 * cream
        self.colour = np.clip(colour, 0, 1)

    def slice(self):
        """The slice without the strands: just below its own cheese it fades into them. Whatever lies further down belongs to the strands."""
        alpha = self.alpha.copy()
        most = np.zeros_like(alpha)
        some = np.zeros(alpha.shape, bool)
        for name, (left, right, on) in self.edges.items():
            m = on & (self.x > left - 2) & (self.x < right + 2)
            some |= m
            most[m] = np.maximum(most[m], self.foot[name][m])
        alpha[some] *= most[some]
        keep = np.ones_like(alpha)
        for name, (left, right, _) in self.edges.items():
            top = STRANDS[name]["rows"][0][0] + 16
            m = (self.x > left - 3) & (self.x < right + 3) & (self.y > top - 6)
            keep[m] = np.minimum(keep[m], np.clip((top + 2 - self.y[m]) / 8, 0, 1))
        keep[(self.outside > 3) & (self.y > 330)] = 0
        return alpha * keep

    def strand(self, name):
        left, right, on = self.edges[name]
        # up to half way to its neighbours and a hair further, so that no line shows between them. One that is melting leaves its place to the next
        low, high = left - 2.2, right + 2.2
        for other, (l, r, o) in self.edges.items():
            if other == name:
                continue
            o = o & (self.foot[other] >= 1)
            low = np.where(o & (l + r < left + right), np.maximum(low, (r + left) / 2 - 1.2), low)
            high = np.where(o & (l + r > left + right), np.minimum(high, (l + right) / 2 + 1.2), high)
        sides = np.clip((self.x - low) * self.scale + 0.5, 0, 1) * np.clip((high - self.x) * self.scale + 0.5, 0, 1)
        top = np.clip((self.y - STRANDS[name]["rows"][0][0]) / 5, 0, 1)
        return self.alpha * (on * sides * top * self.foot[name])


def atlas(cut):
    """All parts side by side in one picture. parts.json: each box is [x, y, width, height in the photograph, x, y in this picture]."""
    size = [round(v * cut.scale) for v in ATLAS]
    sheet = np.zeros((size[1], size[0], 4))
    info = {"size": list(ATLAS), "strands": []}

    def put(box, alpha):
        x, y, width, height, to_x, to_y = (round(v * cut.scale) for v in box)
        from_ = np.s_[y : y + height, x : x + width]
        h, w = alpha[from_].shape
        sheet[to_y : to_y + h, to_x : to_x + w] = np.dstack([cut.colour[from_], alpha[from_]])

    info["slice"] = [370, 172, 497, 222, 4, 4]
    put(info["slice"], cut.slice())
    x, y = 4, 234
    for name, s in STRANDS.items():
        rows = s["rows"]
        left, right = min(r[1] for r in rows) - 5, max(r[2] for r in rows) + 5
        box = [left, rows[0][0], right - left, rows[-1][0] - rows[0][0], x, y]
        assert x + box[2] < ATLAS[0] and y + box[3] < ATLAS[1], "no room left for " + name
        put(box, cut.strand(name))
        info["strands"].append({"box": box, "rows": rows, "limit": s["stretch"]})
        x += int(box[2]) + 4
    return Image.fromarray((sheet * 255).clip(0, 255).round().astype(np.uint8)), info


def shot(without, name, scale, rng):
    """The room without the slice, at the size the page shows it."""
    wide = room(without, name)
    height, width = (round(v * scale) for v in wide["room"].shape[:2])
    n, w = round(UNITS * scale), round(wide["mask"].shape[1] * scale)
    bigger = lambda a, h, w: cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC)
    out = bigger(wide["room"], height, width)
    grain = cv2.GaussianBlur(rng.normal(0, 1, (height, width)).astype(np.float32), (0, 0), 0.6)[..., None] * 2.2
    out = out + grain * (0.4 + out.mean(2, keepdims=True) / 60)
    centre = cv2.resize(without, (n, n), interpolation=cv2.INTER_AREA)[:, -w:]
    mask = np.clip(bigger(wide["mask"], n, w), 0, 1)[..., None]
    out[-n:, -w:] = out[-n:, -w:] * (1 - mask) + centre * np.clip(bigger(wide["gain"], n, w), 0, 2) * mask
    if name == "tall":  # the wall goes dark towards the top, behind the page's words
        light = np.clip(np.arange(height) / (height * 0.16), 0, 1)[:, None, None]
        out = out * light + np.array([18, 10, 8]) * (1 - light)
    return out.clip(0, 255).round().astype(np.uint8), [
        int(wide["at"][0]),
        int(wide["at"][1]),
        wide["room"].shape[1],
        wide["room"].shape[0],
    ]


def small(picture, scale, sheet, info):
    """The photograph as it was, put together again from the parts: 600 pixels, small enough to live inside the page."""
    n = round(UNITS * scale)
    page = Image.fromarray(picture[-n:, -n:]).convert("RGBA").resize((UNITS, UNITS), Image.LANCZOS)
    z = sheet.width / ATLAS[0]
    for x, y, w, h, ax, ay in [s["box"] for s in info["strands"]] + [info["slice"]]:
        part = sheet.crop([round(v * z) for v in (ax, ay, ax + w, ay + h)]).resize((round(w), round(h)), Image.LANCZOS)
        page.alpha_composite(part.crop((0, 0, min(part.width, UNITS - round(x)), part.height)), (round(x), round(y)))
    return page.convert("RGB").resize((600, 600), Image.LANCZOS)


if __name__ == "__main__":
    sheet, info = atlas(Cut(load("photo.webp")))
    sheet.save(ART + "pull.webp", quality=88, method=6, alpha_quality=90)
    without = (load("without_slice.webp") * 255).astype(np.float32)
    rng, shots = np.random.default_rng(1), {}
    info["area"] = {}
    for name, scale in SHOTS.items():
        shots[name], info["area"][name] = shot(without, name, scale, rng)
        Image.fromarray(shots[name]).save(f"{ART}hero-{name}.webp", quality=80, method=6)
    with open(ART + "parts.json", "w") as file:
        json.dump(info, file, separators=(",", ":"))
    small(shots["wide"], SHOTS["wide"], sheet, info).save(ART + "hero-small.webp", quality=60, method=6)
    for name in (
        "hero-wide.webp",
        "hero-tall.webp",
        "pull.webp",
        "hero-small.webp",
    ):
        print(name, os.path.getsize(ART + name) // 1024, "KB")
