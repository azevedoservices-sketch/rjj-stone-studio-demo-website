"""calm.py wide|tall : lays out the calm cut from calm_work/<mode>/sign, calm_work/<mode>/pizza and the graded film. Called by finish_calm.sh."""

import os
import sys
import numpy as np
from PIL import Image

m = sys.argv[1]
W = f"calm_work/{m}/"
G = os.environ.get("GRADED", "graded3")


def s(a, b, x):
    t = min(max((x - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)


def g(p):
    return np.asarray(Image.open(p).convert("RGB"), np.float32)


for f in range(1, 142):
    a, c = s(41, 57, f), s(108, 121, f)  # sign to pizza, pizza to pan
    o = 0
    if a < 1:
        o = o + g(W + f"sign/{f:04d}.png") * (1 - a)
    if a > 0 and c < 1:
        o = o + g(W + f"pizza/{m}_{f:04d}.png") * a * (1 - c)
    if c > 0:
        o = o + g(f"{G}/{m}_{f:04d}.png") * c
    Image.fromarray(np.uint8(np.clip(o + 0.5, 0, 255))).save(W + f"cut/{f:04d}.png", compress_level=1)
print("calm", m, "laid out")
