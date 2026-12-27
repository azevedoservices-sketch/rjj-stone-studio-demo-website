"""Lays newly drawn pizza windows (scene.py ... --crop) over finished frames of the same shot, with a soft edge.
usage: python3 paste.py wide|tall  finished_dir  windows_dir  outdir  a-b"""

import json
import os
import sys

import cv2
import numpy as np

mode, base, windows, out, span = sys.argv[1:6]
HERE = os.path.dirname(os.path.abspath(__file__)) + "/"
W, H = (1920, 1080) if mode == "wide" else (1080, 1920)
os.makedirs(out, exist_ok=True)
a, b = map(int, span.split("-"))
for f in range(a, b + 1):
    name = f"{mode}_{f:04d}"
    full = cv2.imread(f"{base}/{name}.png").astype(np.float32)
    if full.shape[1] != W:
        full = cv2.resize(full, (W, H), interpolation=cv2.INTER_LANCZOS4)
    x0, x1, y0, y1 = json.load(open(f"{windows}/{name}.json"))
    part = cv2.imread(f"{windows}/{name}.png").astype(np.float32)
    h, w = y1 - y0, x1 - x0
    if part.shape[:2] != (h, w):
        part = cv2.resize(part, (w, h), interpolation=cv2.INTER_LANCZOS4)
    # the pan's deepest shadow is black, never blue
    top = part.max(2)
    m = np.clip((part[..., 0] - part[..., 2]) / 4, 0, 1) * np.clip((56 - top) / 16, 0, 1)
    grey = part @ np.array([0.11, 0.59, 0.30], np.float32)
    part += (grey[..., None] - part) * m[..., None]
    # soft edge, except where the window touches the edge of the picture
    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    d = np.full((h, w), 1e3, np.float32)
    for near, at_edge in ((xx, x0 == 0), (w - 1 - xx, x1 == W), (yy, y0 == 0), (h - 1 - yy, y1 == H)):
        if not at_edge:
            d = np.minimum(d, near)
    m = np.clip((d - 2) / 22, 0, 1)
    m = (m * m * (3 - 2 * m))[..., None]
    full[y0:y1, x0:x1] = full[y0:y1, x0:x1] * (1 - m) + part * m
    cv2.imwrite(f"{out}/{name}.png", (full.clip(0, 255) + 0.5).astype(np.uint8))
