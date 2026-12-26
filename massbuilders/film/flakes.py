"""The snow that drifts over the first picture: one seamless tile.   v/bin/python flakes.py ../src/media/flakes.webp"""
import sys
import numpy as np
from PIL import Image
n, r = 640, np.random.default_rng(12); a = np.zeros((n, n), np.float32); y, x = np.mgrid[0:n, 0:n].astype(np.float32)
for _ in range(74):
    cx, cy, s, o = r.uniform(0, n), r.uniform(0, n), r.choice([0.8, 1.1, 1.6, 2.6], p=[.4, .35, .2, .05]), r.uniform(0.35, 0.95)
    dx, dy = np.abs(x - cx), np.abs(y - cy); d = np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy)); a = np.maximum(a, o * np.exp(-(d / s) ** 2) * (0.5 if s > 2 else 1))
im = np.zeros((n, n, 4), 'uint8'); im[..., :3] = 255; im[..., 3] = (a * 255).astype('uint8'); Image.fromarray(im).save(sys.argv[1], 'WEBP', quality=70, method=6)
