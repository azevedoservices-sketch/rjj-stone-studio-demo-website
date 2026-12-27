"""Cuts the finished pictures into what the homepage moves about: hero.webp, pull.webp (six pictures in one file) and hero-small.webp.

usage: HERO_WORK=folder python3 layers.py
The order in pull.webp: bare pan, slice, torn ends / cheese near, middle, far. v2/app.js (PICTURES) counts on it."""

import os

import cv2
import numpy as np
from PIL import Image

from shapes import FRAMES, blur, compose, grid, read, sample, smooth

V2 = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SIZE = 1024


def layer(colour, alpha):
    return np.dstack([colour, alpha])


def bare_pan(plate):
    o, i = compose(plate, 9.0, SIZE, frame=FRAMES[0.56])
    edge = smooth(-0.03, -0.006, i["w"]) * smooth(1.045, 1.02, i["r"]) * smooth(-0.06, -0.03, i["u"])
    return layer(o, edge)


def slice_alone(plate):
    i = compose(plate, 0.0, SIZE, frame=FRAMES[0.56])[1]
    return layer(sample(plate, *grid(SIZE, *FRAMES[0.56])), i["slice"])


def cheese(plate, name, out):
    """Lifts the cheese off the picture: it is bright and warm, the pan is black and its rim is grey steel.
    What is darker than the pan alone is the cheese's shadow."""
    q = read(name)
    bare, i = compose(plate, out, SIZE)
    w, ws, r, rs = i["w"], i["ws"], i["r"], i["rs"]
    gap = smooth(-0.004, 0.004, w) * smooth(0.004, -0.004, ws)
    steel = smooth(0.12, 0.22, blur(bare.max(2), 4)) * smooth(0.99, 1.02, r)
    warm = np.maximum(smooth(0.045, 0.085, blur(q[..., 0] - q[..., 2], 0.7)), smooth(0.76, 0.84, q.max(2)))
    bright = smooth(0.17, 0.50, q.max(2)) * (1 - steel * (1 - warm))
    dark = 1 - bright
    shadow = np.clip(1 - (q.mean(2) + 0.02) / (bare.mean(2) + 0.02), 0, 0.6) * dark
    shadow = blur(shadow, 3) / np.maximum(blur(dark, 3), 0.05) * dark * gap  # soft, without the pan's own grain
    shadow *= smooth(1.06, 0.99, r) * smooth(0.96, 0.88, rs)
    # a soft band along both cuts belongs to the cheese as well, so it runs into the pizza without an edge. It is thin on the crust
    here, there = (1 - 0.85 * smooth(0.84, 0.92, k) for k in (r, rs))
    band = smooth(1.02, 0.99, rs) * smooth(-0.05, -0.022, w / here) * smooth(0.05, 0.022, ws / there)
    band *= smooth(-0.06, -0.03, i["u"]) * smooth(0.425, 0.40, np.abs(i["v"]))
    band = band * np.where(ws > -0.004, i["crust"], 1)  # never the table beside the slice's crust
    band = band * np.where(w < 0.004, smooth(0.985, 0.965, r), 1)  # nor the pan beside the pizza's
    a = blur((np.where(gap > 0.5, bright, 1.0) * band).astype(np.float32), 0.6)
    # the thin edge of a string takes its colour from the string, not from the dark behind it
    sure = np.where(gap > 0.5, smooth(0.6, 0.95, bright), 1.0)[..., None].astype(np.float32)
    near = blur(q * sure, 2) / np.maximum(blur(sure[..., 0], 2)[..., None], 1e-3)
    colour = q * sure + near.clip(0, 1) * (1 - sure)
    total = a + (1 - a) * shadow * band
    return layer(colour * (a / np.maximum(total, 1e-4))[..., None], total)


def save(a, path, **how):
    Image.fromarray((a.clip(0, 1) * 255 + 0.5).astype(np.uint8)).save(path, method=6, **how)
    print(os.path.relpath(path, V2), os.path.getsize(path) // 1000, "KB")


if __name__ == "__main__":
    plate = read("plate.png")
    top = [bare_pan(plate), slice_alone(plate), cheese(plate, "cheese_torn.png", 0.9)]
    below = [cheese(plate, f"cheese_{n}.png", out) for n, out in (("near", 0.25), ("middle", 0.56), ("far", 0.9))]
    sheet = np.concatenate([np.concatenate(top, 1), np.concatenate(below, 1)], 0)
    sheet[..., :3] *= sheet[..., 3:] > 0.002  # nothing hidden where it is clear
    save(sheet, V2 + "/site/media/pull.webp", quality=84, alpha_quality=90)
    save(plate, V2 + "/site/media/hero.webp", quality=86)
    save(cv2.resize(plate, (1000, 1000), interpolation=cv2.INTER_AREA), V2 + "/art/hero-small.webp", quality=80)
