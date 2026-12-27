"""The photograph of the pizza at the oven, as a shot: the camera moves in slowly, steam rises, the heat makes the air tremble.

oven_shot.py tall|wide picture.png first-last out_folder [--calm]      --calm: the camera stands still, only the steam moves
"""

import sys, os
import cv2, numpy as np

calm = "--calm" in sys.argv
mode, picture, span, out = [a for a in sys.argv[1:] if a != "--calm"][:4]
first, last = map(int, span.split("-"))
W, H = (1080, 1920) if mode == "tall" else (1920, 1080)
# in the picture, as parts of its width and height: the middle of the pizza, half its width (part of the width), the far edge of the oven floor
PX, PY, PR, HORIZON = {"tall": (0.494, 0.63, 0.45, 0.53), "wide": (0.49, 0.62, 0.36, 0.37)}[mode]
os.makedirs(out, exist_ok=True)
cv2.setNumThreads(1)
image = cv2.imread(picture).astype(np.float32) / 255
h, w = image.shape[:2]
linear = np.where(image <= 0.04045, image / 12.92, ((image + 0.055) / 1.055) ** 2.4).astype(np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def clouds(seed, n=1024):
    """soft clouds that repeat without a seam"""
    r = np.random.default_rng(seed)
    total = np.zeros((n, n), np.float32)
    for octave in range(5):
        c = 4 * 2**octave
        g = np.pad(r.random((c, c), dtype=np.float32), 2, mode="wrap")
        edge = 2 * n // c
        total += cv2.resize(g, (n + 2 * edge,) * 2, interpolation=cv2.INTER_CUBIC)[edge:-edge, edge:-edge] * 0.5**octave
    total -= total.min()
    return total / total.max()


N1, N2 = clouds(3), clouds(8)
look = lambda n, u, v: cv2.remap(
    n,
    (u * 1024 % 1024).astype(np.float32),
    (v * 1024 % 1024).astype(np.float32),
    cv2.INTER_LINEAR,
    borderMode=cv2.BORDER_WRAP,
)

for f in range(first, last + 1):
    t = f / 24
    k = 0 if calm else (f - 46) / 56
    # the picture covers the frame; the camera goes in by a fifth and rises a little, and what is far away moves less than what is near
    zoom = max(W / w, H / h) * (1.025 + 0.24 * k)
    cx, cy = PX * w, (PY + 0.01) * h
    v0 = (yy - H * PY) / zoom + cy
    near = np.clip((v0 / h - HORIZON) / (1 - HORIZON), -0.5, 1)
    u = (xx - W / 2) / zoom * (1 + 0.05 * k * (0.5 - near)) + cx + (0.012 * w * (0.5 - k)) * (near - 0.45)
    v = v0 + 0.02 * h * k * (near - 0.4)
    # trembling air in front of the oven
    a = 0 if calm else 0.0011 * w * (1 - smooth(HORIZON - 0.02, HORIZON + 0.16, v / h))
    u += a * (look(N1, xx / W * 0.7, yy / W * 0.7 + t * 0.5) - 0.5) * 2
    v += a * (look(N2, xx / W * 0.7, yy / W * 0.7 + t * 0.6) - 0.5) * 2
    u, v = np.clip(u, 1, w - 2).astype(np.float32), np.clip(v, 1, h - 2).astype(np.float32)
    p = cv2.remap(linear, u, v, cv2.INTER_CUBIC)
    # steam off the cheese: faint wisps that lean and fade as they rise
    R = PR * W * (1.025 + 0.24 * k)
    X, Y = (xx - W / 2) / R, (yy - H * PY) / R
    lean = (look(N1, X * 0.16 + 0.2, Y * 0.20 + t * 0.10) - 0.5) * (0.30 - 0.25 * Y)
    wisps = look(N2, (X + lean) * 0.42 + 0.1, Y * 0.15 + t * 0.17) * look(
        N1, (X + lean * 1.4) * 0.75 + 0.7, Y * 0.24 + t * 0.26
    )
    where = smooth(0.30, -0.12, Y) * smooth(-1.7, -0.45, Y) * np.exp(-((X / 0.62) ** 2))
    d = smooth(0.12, 0.62, wisps) * where * 0.26
    d = cv2.GaussianBlur(d.astype(np.float32), (0, 0), R * 0.014)[..., None]
    p = p * (1 - d * 0.7) + np.array([0.70, 0.76, 0.84], np.float32) * 0.62 * d
    # the glow of the oven and of the lamps
    light = p @ np.array([0.07, 0.72, 0.21], np.float32)
    q = cv2.resize(p * np.clip((light - 0.6) / 0.4, 0, 1)[..., None], (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    p = (
        p
        + cv2.resize(cv2.GaussianBlur(q, (0, 0), min(W, H) / 4 * 0.03), (W, H), interpolation=cv2.INTER_CUBIC).clip(0)
        * 0.12
    )
    p = np.where(p <= 0.0031308, p * 12.92, 1.055 * np.clip(p, 1e-8, None) ** (1 / 2.4) - 0.055)
    cv2.imwrite(
        f"{out}/{mode}_{f:04d}.png", (p * 255).clip(0, 255).round().astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1]
    )
