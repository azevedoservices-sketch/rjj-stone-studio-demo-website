"""Version 2 of the opening film, frame by frame: the street, the doors and the kitchen (graded film frames), the photograph of the pizza
at the oven (oven_shot.py) and the cheese pull (pull_shot.js), which ends on the homepage's own picture. They melt into each other in steam.

cut_pull.py tall|wide kitchen oven pull out_folder first-last [--calm]"""

import sys, os
import cv2, numpy as np

calm = "--calm" in sys.argv
mode, kitchen, oven, pull, out, span = [a for a in sys.argv[1:] if a != "--calm"][:6]
first, last = map(int, span.split("-"))
os.makedirs(out, exist_ok=True)
cv2.setNumThreads(1)
read = lambda folder, f: cv2.imread(f"{folder}/{mode}_{f:04d}.png").astype(np.float32)
W, H = (1080, 1920) if mode == "tall" else (1920, 1080)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# kitchen to oven, oven to cheese pull: first and last frame of each change
A, B = ((40, 58), (92, 110)) if calm else ((43, 54), (86, 99))


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def clouds(seed, n=512):
    """soft clouds that repeat without a seam"""
    r = np.random.default_rng(seed)
    total = np.zeros((n, n), np.float32)
    for octave in range(3):
        c = 4 * 2**octave
        g = np.pad(r.random((c, c), dtype=np.float32), 2, mode="wrap")
        edge = 2 * n // c
        total += (
            cv2.resize(g, (n + 2 * edge,) * 2, interpolation=cv2.INTER_CUBIC)[edge:-edge, edge:-edge] * 0.52**octave
        )
    return (total - total.min()) / (total.max() - total.min())


N = clouds(6)
steam = lambda f, s: cv2.remap(
    N,
    (xx / W * 330 * s + f * 0.7) % 512,
    (yy / W * 330 * s + f * 3.1) % 512,
    cv2.INTER_LINEAR,
    borderMode=cv2.BORDER_WRAP,
)


def soft(p, r):
    """out of focus: blurred as light, not as numbers, so that bright spots stay bright"""
    if r < 0.6:
        return p
    q = cv2.resize((p / 255) ** 2.2, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    q = cv2.resize(cv2.GaussianBlur(q, (0, 0), r / 2), (W, H), interpolation=cv2.INTER_CUBIC)
    return np.clip(q, 0, 1) ** (1 / 2.2) * 255


def change(a, b, at, f):
    """The camera loses focus on one picture and finds it on the next, while a little steam drifts through."""
    k = smooth(at[0], at[1], f)
    if calm:
        return a * (1 - k) + b * k
    r = np.sin(np.pi * k) ** 1.5 * 0.030 * min(W, H)
    n = steam(f, 1.0) * 0.6 + steam(f * 1.4 + 90, 1.9) * 0.4
    m = smooth(0, 1, k * 1.5 - n * 0.5)[..., None]
    p = soft(a, r) * (1 - m) + soft(b, r) * m
    cloud = (np.sin(np.pi * k) ** 1.5 * (0.05 + 0.30 * smooth(0.35, 0.9, n)))[..., None]
    return p * (1 - cloud) + np.array([168, 186, 204], np.float32) * cloud


for f in range(first, last + 1):
    if f <= A[0]:
        p = read(kitchen, f)
    elif f < A[1]:
        p = change(read(kitchen, f), read(oven, f), A, f)
    elif f <= B[0]:
        p = read(oven, f)
    elif f < B[1]:
        p = change(read(oven, f), read(pull, f), B, f)
    else:
        p = read(pull, f)
    cv2.imwrite(f"{out}/{mode}_{f:04d}.png", p.clip(0, 255).round().astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])
