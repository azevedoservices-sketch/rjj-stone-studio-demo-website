"""Paints eyebrow hairs into the chef's skin texture (the source texture has none)."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

im = Image.open("skin_src.jpg").convert("RGB")
X0, Y0, W, H, S = 1560, 820, 340, 470, 6
r = np.random.default_rng(3)
a = Image.new("L", (W * S, H * S), 0)
d = ImageDraw.Draw(a)
k = S / 3  # coordinates below are in the 3x zoomed view


def curve(u):  # inner end, arch, outer tail
    y = 612 - 262 * u
    x = 402 - 42 * np.sin(np.pi * min(u / 0.72, 1) * 0.5) + (max(u - 0.72, 0) / 0.28) ** 1.6 * 42
    return x, y


for side in (0, 1):
    for i in range(900):
        u = r.random()
        x, y = curve(u)
        w = 25 * (1 - 0.72 * max(u - 0.55, 0) / 0.45) * (0.55 + 0.45 * min(u / 0.12, 1))
        o = r.normal(0, 0.42) * w
        x += o
        ang = np.radians(np.interp(u, [0, 0.25, 0.7, 1], [8, 38, 66, 96]) + r.normal(0, 9) - o * 0.9)
        L = r.uniform(16, 27) * (1 - 0.25 * u)
        x2, y2 = x - np.cos(ang) * L, y - np.sin(ang) * L
        if side:
            y, y2 = 1430 - y, 1430 - y2
        d.line(
            [(x * k, y * k), ((x + x2) / 2 * k, (y + y2) / 2 * k), (x2 * k, y2 * k)],
            fill=int(r.uniform(60, 135)),
            width=int(r.integers(2, 4)),
        )
m = np.asarray(a.filter(ImageFilter.GaussianBlur(S * 0.35)).resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
b = np.asarray(im).astype(np.float32).copy()
p = b[Y0 : Y0 + H, X0 : X0 + W]
b[Y0 : Y0 + H, X0 : X0 + W] = p * (1 - m[..., None] * 0.8) + np.array([46, 32, 25.0]) * m[..., None] * 0.8
Image.fromarray(b.clip(0, 255).astype(np.uint8)).save("skin.png")
Image.fromarray(b.clip(0, 255).astype(np.uint8)).crop((X0, Y0, X0 + W, Y0 + H)).resize((680, 940), 3).save(
    ROOT + "/scratch/s.png"
)
