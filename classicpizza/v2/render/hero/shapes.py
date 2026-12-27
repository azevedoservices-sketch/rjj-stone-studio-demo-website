"""Shapes shared by the hero pictures: where the pizza, the slice and the strings of cheese are.

All lengths are in pizza radii, measured from the middle of the pizza, with y pointing down.
Along the pull is u, across it is v. In every picture of the whole pan the radius is 440/1024 of the width."""

import os

import cv2
import numpy as np

WORK = os.environ.get("HERO_WORK", os.path.join(os.path.dirname(os.path.abspath(__file__)), "work")) + "/"
RADIUS = 440 / 1024
DIR = 2.62  # which way the slice goes; the same numbers are in v2/app.js
HALF = 0.4  # half the slice's angle
UX, UY = np.cos(DIR), np.sin(DIR)
# how far the slice is out: (how far along the pull the picture's middle lies, how much it shows to every side)
FRAMES = {0.25: (0.80, 0.86), 0.56: (0.80, 0.86), 0.9: (0.92, 1.0)}


def read(name):
    return cv2.cvtColor(cv2.imread(WORK + name), cv2.COLOR_BGR2RGB).astype(np.float32) / 255


def write(name, a):
    a = (a.clip(0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(WORK + name, cv2.cvtColor(a, cv2.COLOR_RGB2BGR) if a.ndim == 3 else a)


def blur(a, s):
    return cv2.GaussianBlur(a, (0, 0), s)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def moved(a, x, y):
    return np.roll(np.roll(a, int(x), 1), int(y), 0)


def outline(t):
    """The crust's edge is never a perfect circle."""
    return 0.988 + sum(
        k * np.sin(n * t + p)
        for k, n, p in ((0.006, 3, 1), (0.005, 7, 2.1), (0.004, 13, 0.4), (0.003, 23, 4), (0.002, 41, 0))
    )


def grid(n, middle, reach):
    """Position of every pixel of a square picture around the pull."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    return (x + 0.5) / n * 2 * reach - reach + middle * UX, (y + 0.5) / n * 2 * reach - reach + middle * UY


def sample(picture, x, y):
    n = picture.shape[0]
    r = n * RADIUS
    at = [(q * r + n / 2 - 0.5).astype(np.float32) for q in (x, y)]
    return cv2.remap(picture, *at, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def empty_pan(n):
    pan = cv2.resize(read("pan.png"), (n, n), interpolation=cv2.INTER_LANCZOS4)
    grey = pan.mean(2, keepdims=True)
    return (grey + (pan - grey) * 0.45) * 1.35


def cuts(x, y):
    """Distance to the nearer cut (above 0 inside the slice), u and v. A cut is never perfectly straight."""
    u, v = x * UX + y * UY, -x * UY + y * UX
    r = np.hypot(x, y)

    def waver(seed):
        g = np.random.default_rng(seed)
        return sum(0.0035 / k**0.6 * np.sin(r * 9 * k + g.uniform(0, 6)) for k in (1, 2, 3, 5, 8))

    side = lambda s: u * np.sin(HALF) - s * v * np.cos(HALF)
    return np.minimum(side(1) + waver(1), side(-1) + waver(2)), u, v


def melt(a, b, k):
    """Joins two shapes the way soft cheese joins."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def strings(u, v, out, seed=5):
    """Guide for the pulled cheese: below 0 is cheese. The same strings at every distance."""
    g = np.random.default_rng(seed)
    d = np.full(u.shape, 9.0, np.float32)
    for s in (-1, 1):
        a = 0.07
        while a < 0.87:
            thick = g.random() < 0.3
            w = g.uniform(0.022, 0.036) if thick else g.uniform(0.005, 0.014)
            gap = g.uniform(0.06, 0.11) if thick else g.uniform(0.022, 0.065)
            g.random()
            a2 = np.clip(a + g.normal(0, 0.03), 0.04, 0.89)
            bow = g.normal(0, 0.014)
            v0, v1 = s * a * np.sin(HALF), s * a2 * np.sin(HALF)
            u0, u1 = a * np.cos(HALF), a2 * np.cos(HALF) + out
            t = np.clip((u - u0) / (u1 - u0), 0, 1)
            c = v0 + (v1 - v0) * t + bow * 4 * t * (1 - t) + 0.005 * np.sin(t * 8 + a * 40) * np.sin(np.pi * t)
            end = np.minimum(t, 1 - t) * (u1 - u0)
            thin = 0.12 + 0.45 * np.exp(-out * 2.2)
            half = w * (thin + (1 - thin) * np.exp(-end / 0.06)) + 0.02 * np.exp(-end / 0.03) * (1 if thick else 0.6)
            d = melt(d, np.maximum(np.abs(v - c) - half, np.maximum(u0 - 0.012 - u, u - u1 - 0.012)), 0.014)
            a += gap
    return d


def compose(plate, out, n=1024, guide=None, frame=None):
    """The pizza with one slice moved out, cropped round the gap. guide: strings or None. Also returns the shapes used."""
    middle, reach = frame or FRAMES[out]
    px = n / (2 * reach)
    x, y = grid(n, middle, reach)
    picture = sample(plate, x, y)
    r = np.hypot(x, y)
    w, u, v = cuts(x, y)
    crisp = lambda d: np.clip(d * px / 1.4 + 0.5, 0, 1)[..., None]
    body = crisp(-w - 0.004)
    o = sample(empty_pan(plate.shape[0]), x, y)
    # the pizza stands a little high: it shades the bare pan next to it
    shade = blur(moved(body[..., 0] * (r < 1.0), 0.02 * px, 0.03 * px), 0.02 * px)
    o *= 1 - 0.75 * shade[..., None] * (w > -0.01)[..., None]
    keep = np.where((r < 1.0)[..., None], body, 1.0)
    o = o * (1 - keep) + picture * keep
    xs, ys = x - UX * out, y - UY * out
    ws = cuts(xs, ys)[0]
    rs = np.hypot(xs, ys)
    slice_picture = sample(plate, xs, ys)
    # outline of the slice: its cuts, and the crust's own edge, found by its brightness against the black pan
    bright = blur((slice_picture.max(2) > 0.2).astype(np.float32), 2.0)
    crust = np.clip((bright - 0.5) * 3 + 0.5, 0, 1) * np.clip((1.0 - rs) * px / 2 + 0.5, 0, 1)
    crust = np.where(rs < 0.9, 1, crust)
    is_slice = crisp(ws - 0.004)[..., 0] * crust
    o *= 1 - 0.75 * blur(moved(is_slice, 0.03 * px, 0.05 * px), 0.03 * px)[..., None]
    if guide:
        d = guide(u, v, out)
        shade = blur(np.clip(0.5 - moved(d, 0.012 * px, 0.03 * px) * px / 2, 0, 1), 0.008 * px)[..., None]
        o *= 1 - 0.6 * shade * ((w > 0) & (ws < 0))[..., None]
    o = o * (1 - is_slice[..., None]) + slice_picture * is_slice[..., None]
    if guide:
        dark, light = np.array([0.93, 0.80, 0.55]), np.array([1.0, 0.94, 0.78])
        colour = dark + (light - dark) * np.clip(-d / 0.02, 0, 1)[..., None]
        near = np.clip((np.minimum(w, -ws) + 0.02) / 0.02, 0, 1) * (u > 0.02) * (np.abs(v) < 0.4)
        a = (np.clip(0.5 - d * px / 1.6, 0, 1) * near)[..., None]
        o = o * (1 - a) + colour * a
    return o, dict(u=u, v=v, w=w, ws=ws, r=r, rs=rs, slice=is_slice, crust=crust)


def uneven(a, seed, waves):
    g = np.random.default_rng(seed)
    return sum(np.sin(a * n + g.uniform(0, 6.3)) for n in waves) / len(waves)


def snapped(plate, pulled, n=1024, seed=3):
    """The moment after the snap, made from the pulled cheese itself: both ends of every string shrink back and thin out to a tip.

    pulled: the cheese of the 0.56 picture alone, with transparency. Worked out at twice the size, for smooth edges."""
    o, i = compose(plate, 0.9, n)
    m, (middle, reach), (was_middle, was_reach) = 2 * n, FRAMES[0.9], FRAMES[0.56]
    px = m / (2 * reach)
    x, y = grid(m, middle, reach)
    colour, alpha = np.zeros((m, m, 3), np.float32), np.zeros((m, m), np.float32)
    for side, sign, out, home in ((0, 1, 0, 0), (1, -1, 0.9, 0.56)):  # what hangs from the pizza, then from the slice
        xs, ys = x - out * UX, y - out * UY
        w, _, v = cuts(xs, ys)
        away = sign * w / np.sin(HALF)  # distance from the cut, along the pull
        along = np.abs(v) / np.sin(HALF)
        a = along * np.sign(v) + 3 * side
        length = np.clip(0.17 + 0.208 * uneven(a, seed + side, (9, 21, 34, 47)), 0.05, 0.36)
        k = np.clip(np.maximum(away, 0) / length, 0, 1.5)
        curl = 0.035 * k * k * uneven(a, seed + 7 + side, (7, 17, 29))
        reached = sign * (0.35 * np.maximum(away, 0) + 0.035 - np.minimum(away, 0))
        at = (xs + UX * (home + reached) - UY * curl, ys + UY * (home + reached) + UX * curl)
        at = [(q - was_middle * c + was_reach) / (2 * was_reach) * pulled.shape[0] - 0.5 for q, c in zip(at, (UX, UY))]
        got = cv2.remap(pulled.astype(np.float32), *[q.astype(np.float32) for q in at], cv2.INTER_CUBIC)
        there = np.clip(got[..., 3], 0, 1)
        solid = (there > 0.5).astype(np.uint8)
        inside = cv2.distanceTransform(solid, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - solid, cv2.DIST_L2, 5)
        d = blur((inside / px - 0.03 * k**1.7).astype(np.float32), 6.4)
        shape = np.clip(d * px / 2.5 + 0.5, 0, 1) * (k < 1.4)
        shape *= smooth(-0.045, -0.012, away + 0.01 * uneven(a, seed + 20 + side, (13, 37, 61)))
        shape *= smooth(1.0, 0.985, np.hypot(xs, ys))
        if side == 0:
            shape *= smooth(0.07, 0.13, along)
        # round: lit from the upper left
        height = blur(np.sqrt(np.clip(d, 0, 0.014) / 0.014).astype(np.float32), 4)
        slope = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3) + cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3)
        c = np.where((there > 0.6)[..., None], np.clip(got[..., :3], 0, 1), [0.93, 0.88, 0.76]) * [1.03, 1.0, 0.93]
        c = c * (1 + np.clip(-1.6 * slope, -0.3, 0.16) * smooth(0, 0.4, k))[..., None]
        colour = colour * (1 - shape[..., None]) + c * shape[..., None]
        alpha = np.maximum(alpha, shape)
    half = lambda q: cv2.resize(q, (n, n), interpolation=cv2.INTER_AREA)
    a = half(alpha)[..., None]
    colour = (half(colour) / np.maximum(a, 1e-3)).clip(0, 1)
    shade = (
        blur(moved(a[..., 0], 0.010 * px / 2, 0.022 * px / 2), 0.010 * px / 2) * (i["w"] > -0.004) * (i["ws"] < 0.004)
    )
    return o * (1 - 0.7 * shade[..., None]) * (1 - a) + colour * a
