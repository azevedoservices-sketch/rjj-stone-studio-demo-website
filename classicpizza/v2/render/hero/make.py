"""Makes the homepage pizza and its pulled cheese, step by step: HERO_WORK=folder HERO_MODEL=folder python3 make.py

It starts from the site's first pizza picture (made from the restaurant's own photo) and that photo as the example of the real food.
Finished steps are skipped, so it is safe to stop and start again. About two hours on four cores. Then run layers.py.
work/pan.png comes first: Blender's Python with pan.py work/pan.png 1024 200."""

import os
import sys

import cv2
import numpy as np
from diffusers.pipelines.flux2.pipeline_flux2_klein import compute_empirical_mu
from PIL import Image, ImageDraw, ImageFilter

from enlarge import enlarge
from layers import cheese as lifted
from model import Model
from shapes import RADIUS, WORK, blur, compose, empty_pan, moved, outline, read, smooth, snapped, strings, write

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../..")) + "/"
N = 1584  # width of the finished picture
R = N * RADIUS
MID = N / 2

WHOLE = (
    "Overhead food photograph, camera pointing straight down. One whole freshly baked Greek-style pan pizza sitting in a round "
    "black steel pizza pan with a thin worn steel rim, on a black table. The pizza is covered in real melted mozzarella with "
    "golden-brown blistered spots and small pools of yellow oil, roasted cherry tomato halves with glossy wrinkled skin, dark seared "
    "beef cubes, black olive rings, round slices of hearts of palm dusted with dried oregano, and sweetcorn kernels. Golden, uneven, "
    "lightly charred crust. Soft window light from the upper left, natural contact shadows, crisp focus, fine texture, unretouched "
    "real photograph, 50mm lens."
)
CLOSE = (
    "Turn this into a razor sharp, highly detailed photograph of the same real pizza, seen from straight above. The base between the "
    "toppings is melted mozzarella cheese: creamy white and pale yellow with golden brown blisters, stretchy, shiny with small oil "
    "droplets. There is no red sauce. Keep every topping, every colour and every position exactly the same: orange-red roasted cherry "
    "tomato halves with glossy skin, dark brown seared beef cubes with visible meat fibres, shiny black olive rings, ivory white slices "
    "of hearts of palm with dried oregano flakes, yellow sweetcorn. Everything in focus, natural window light, unretouched photograph. "
    "A thin golden brown baked crust with dark blisters where the pizza ends, on a black steel pan."
)
CRUST = (
    "Overhead photograph, straight down, of the outer edge of the same real pizza baked in a black steel pan. The crust rim looks "
    "exactly like the crust in the reference photo: golden orange-brown, puffy, uneven, blistered with irregular burnt dark bubbles, "
    "browned bubbling cheese spilling over it in lacy crisp edges, small highlights of oil. Sharp focus, real baked bread texture, "
    "natural window light, unretouched food photograph."
)
CHEESE = (
    "Overhead food photograph. A slice of pizza is being pulled away from the pizza to the lower left, out of the black steel pan. "
    "Real melted mozzarella cheese {} between the cut edge of the pizza and the cut edge of the slice. The pulled cheese is pale ivory "
    "white, soft, glossy and slightly see-through, uneven in thickness: thick gooey ropes, fine hair-thin threads, strings that merge "
    "and split and small torn holes, drooping and melting smoothly into the cheese on both cut edges. The dark pan shows between the "
    "strings. Natural soft window light, soft shadows under the strings, crisp focus, unretouched real photograph."
)
NEAR = CHEESE.format("just begins to stretch in many short thick strings and soft sheets")
MIDDLE = CHEESE.format("stretches in many long strings and thin translucent sheets")
FAR = CHEESE.format("is stretched very far into long, thin, fine strings and a few thicker ropes")
TORN = (
    "Overhead food photograph. A slice of pizza has just been pulled free from the pizza, to the lower left, out of the black "
    "steel pan. The stretched mozzarella has just torn: along both cut edges hang short, uneven, soft tongues and thin wisps of "
    "melted cheese that taper to rounded tips, some thick, some thin, some places bare, the same warm creamy melted cheese that "
    "covers the pizza, a little translucent at the thin tips, with soft highlights and gentle shadows. Between them the bare "
    "dark steel pan. Natural soft window light, crisp focus, unretouched real photograph."
)


def even(first, steps):
    """Small, equal steps: for adding detail."""
    return np.linspace(first, 0, steps + 1).tolist()


def curved(first, steps, size):
    """The model's own steps, joined where the noise is down to `first`: for new shapes."""
    s = np.linspace(1, 1 / steps, steps)
    mu = np.exp(compute_empirical_mu(size * size // 256, steps))
    s = mu / (mu + (1 / s - 1))
    return [*s[s <= first].tolist(), 0.0]


def grain(n, seed):
    return np.random.default_rng(seed).normal(0, 1, (n, n, 1)).astype(np.float32)


def done(name):
    return os.path.exists(WORK + name)


def feather(mask):
    return blur(cv2.erode(read(mask)[..., 0], np.ones((9, 9))), 4)[..., None]


def paste(plate, name, mask, x, y):
    q, m = read(name), feather(mask)
    n = q.shape[0]
    plate[y : y + n, x : x + n] = plate[y : y + n, x : x + n] * (1 - m) + q * m


def around(x, y, n):
    """Distance from the pizza's middle and angle, for every pixel of a cut-out."""
    yy, xx = np.mgrid[y : y + n, x : x + n].astype(np.float32)
    dx, dy = (xx + 0.5 - MID) / R, (yy + 0.5 - MID) / R
    return dx, dy, np.hypot(dx, dy), np.arctan2(dy, dx)


def first_picture(model):
    """The whole pizza, small, painted over the old picture so that every topping stays where the opening film has it."""
    n, r = 1024, 440
    old = Image.open(ROOT + "v2/art/pizza2.webp").convert("RGBA").resize((2 * r, 2 * r), Image.LANCZOS)
    im = Image.new("RGBA", (n, n), (17, 14, 13, 255))
    draw = ImageDraw.Draw(im)
    for radius, colour in ((1.1, (128, 121, 116)), (1.07, (22, 19, 18)), (1.03, (34, 29, 27))):
        draw.ellipse([n / 2 - radius * r, n / 2 - radius * r, n / 2 + radius * r, n / 2 + radius * r], fill=colour)
    shade = Image.new("L", (n, n), 0)
    ImageDraw.Draw(shade).ellipse([n / 2 - r - 4, n / 2 - r + 4, n / 2 + r + 8, n / 2 + r + 16], fill=190)
    im.paste((6, 4, 3, 255), (0, 0), shade.filter(ImageFilter.GaussianBlur(9)))
    im.alpha_composite(old, (n // 2 - r, n // 2 - r))
    im.convert("RGB").save(WORK + "first_in.png")
    photo = np.asarray(Image.open(ROOT + "assets/p1.jpg").convert("RGB")).astype(np.float32) / 255
    photo = Image.fromarray((enlarge(photo) * 255).astype(np.uint8)).crop((0, 150, 3600, 2160))
    photo.resize((640, 352), Image.LANCZOS).save(WORK + "photo.png")
    model.paint("first.png", WHOLE, 768, curved(0.88, 24, 768), "first_in.png", 4, 0.7, 3, like="photo.png")


def on_the_pan():
    """Enlarged, given an uneven edge, and set on the steel pan with a shadow."""
    a = cv2.resize(enlarge(read("first.png")), (N, N), interpolation=cv2.INTER_AREA)
    dx, dy, r, t = around(0, 0, N)
    edge = outline(t)
    k = 1 + (1 / edge - 1) * np.clip((r - 0.8) / 0.18, 0, 1)
    at = [(MID - 0.5 + d * k * R).astype(np.float32) for d in (dx, dy)]
    a = cv2.remap(a, *at, cv2.INTER_CUBIC)
    alpha = np.clip((edge - 0.004 - r) * R / 1.6 + 0.5, 0, 1)[..., None]
    shade = blur(moved(alpha[..., 0], 0.018 * R, 0.03 * R), 0.022 * R)[..., None]
    rounded = np.clip((edge - r) / 0.035, 0, 1)[..., None] ** 0.6
    return empty_pan(N) * (1 - 0.8 * shade) * (1 - alpha) + a * (0.55 + 0.45 * rounded) * alpha


TILE = 768
LOW, HIGH = int(round(MID - 1.04 * R)), int(round(MID + 1.04 * R)) - TILE
CORNERS = [(LOW, LOW), (HIGH, LOW), (LOW, HIGH), (HIGH, HIGH)]


def close_ups(model, plate):
    """Four overlapping close-ups bring in the fine detail. Each one sees the finished part of its neighbours and leaves it alone."""
    finished = np.zeros((N, N), np.float32)
    for k, (x, y) in enumerate(CORNERS):
        part = np.s_[y : y + TILE, x : x + TILE]
        p, d = plate[part], finished[part]
        write(f"close{k}_like.png", p)
        write(f"close{k}_in.png", p + (1 - d[..., None]) * (0.6 * (p - blur(p, 1.6)) + 0.03 * grain(TILE, k)))
        write(
            f"close{k}_mask.png", (cv2.erode((d > 0.97).astype(np.float32), np.ones((25, 25))) < 0.5).astype(np.float32)
        )
        if not done(f"close{k}.png"):
            names = dict(like=f"close{k}_like.png", mask=f"close{k}_mask.png")
            model.paint(f"close{k}.png", CLOSE, TILE, even(0.78, 9), f"close{k}_in.png", 3, 0.5, 4, **names)
        q, like = read(f"close{k}.png"), read(f"close{k}_like.png")
        q = q + 0.75 * (blur(like, 0.07 * R) - blur(q, 0.07 * R))
        i = np.arange(TILE)
        side = lambda low: np.clip((TILE - 1 - i) / 70.0, 0, 1) if low else np.clip(i / 70.0, 0, 1)
        a = np.outer(side(y == LOW), side(x == LOW)).astype(np.float32)
        a = a * a * (3 - 2 * a) * np.clip((1.035 - around(x, y, TILE)[2]) / 0.02, 0, 1) * (1 - d)
        plate[part] = p * (1 - a[..., None]) + q * a[..., None]
        finished[part] = np.maximum(d, d + a)


CRUSTS = ((2, 98, 182, 33), (0, 178, 272, 34), (1, 268, 354, 35), (3, -10, 102, 36))  # corner, from and to angle, seed


def crust(model, plate):
    """A puffy baked rim, a quarter at a time, after the example of the best piece of crust in the picture itself."""
    write("crust_like.png", plate[930:1442, 900:1412])
    for k, a0, a1, seed in CRUSTS:
        x, y = CORNERS[k]
        dx, dy, r, t = around(x, y, TILE)
        angle = np.degrees(t) if k == 3 else np.degrees(t) % 360
        inner = 0.885 + 0.014 * np.sin(5 * t + 0.7) + 0.010 * np.sin(11 * t + 2) + 0.007 * np.sin(19 * t + 1)
        edge = outline(t)
        arc = np.clip(np.minimum(angle - a0, a1 - angle) / 6, 0, 1)
        q = np.clip((r - inner) / (edge - inner), 0, 1)
        g = np.random.default_rng(20 + k)
        spots = [blur(g.normal(0, 1, (TILE, TILE)).astype(np.float32), s) for s in (13, 5)]
        spots = [s / s.std() for s in spots]
        light = 0.62 + 0.42 * np.sin(np.pi * q**0.8) - 0.25 * q - 0.10 * (dx + dy) * q
        burnt = np.clip(np.clip(spots[0] - 0.9, 0, 1) + 0.35 * np.clip(spots[1] - 1.1, 0, 1), 0, 1)[..., None]
        colour = np.array([0.90, 0.62, 0.32]) * light[..., None] * (1 - burnt) + np.array([0.26, 0.13, 0.06]) * burnt
        m = (blur(((q > 0) * (r < edge) * arc).astype(np.float32), 2.5) * (r < edge - 0.003))[..., None]
        part = plate[y : y + TILE, x : x + TILE]
        write(f"crust{k}_in.png", part * (1 - m) + colour * m + 0.02 * grain(TILE, k) * m)
        write(f"crust{k}_mask.png", ((r > inner - 0.03) & (r < edge + 0.006) & (arc > 0.05)).astype(np.float32))
        if not done(f"crust{k}.png"):
            names = dict(like="crust_like.png", mask=f"crust{k}_mask.png")
            model.paint(f"crust{k}.png", CRUST, TILE, even(0.95, 12), f"crust{k}_in.png", 3.5, 0.6, seed, **names)
        paste(plate, f"crust{k}.png", f"crust{k}_mask.png", x, y)


JOINT = 512


def joints(model, plate):
    """Heals the four places where two parts of the crust meet."""
    for k, middle in enumerate((180, 270, 352, 100)):
        t = np.radians(middle)
        x, y = (min(max(int(MID + 0.90 * R * f(t)) - JOINT // 2, 0), N - JOINT) for f in (np.cos, np.sin))
        _, _, r, t = around(x, y, JOINT)
        d = (np.degrees(t) - middle + 180) % 360 - 180
        half = 7.5

        def turned(angle):
            t = np.radians(angle)
            at = [(MID - 0.5 + r * R * f(t)).astype(np.float32) for f in (np.cos, np.sin)]
            return cv2.remap(plate, *at, cv2.INTER_CUBIC)

        s = smooth(-half, half, d)[..., None]
        mix = turned(middle - half - (half + d) * 0.6) * (1 - s) + turned(middle + half + (half - d) * 0.6) * s
        m = (np.clip((half - abs(d)) / 1.5, 0, 1) * np.clip((r - 0.885) / 0.02, 0, 1) * (r < 1.03))[..., None]
        part = plate[y : y + JOINT, x : x + JOINT]
        write(f"joint{k}_in.png", part * (1 - m) + mix * m + 0.02 * grain(JOINT, k) * m)
        write(f"joint{k}_mask.png", ((abs(d) < half + 0.5) & (r > 0.875) & (r < 1.03)).astype(np.float32))
        if not done(f"joint{k}.png"):
            names = dict(like="crust_like.png", mask=f"joint{k}_mask.png")
            model.paint(f"joint{k}.png", CRUST, JOINT, even(0.72, 9), f"joint{k}_in.png", 3.5, 0.6, 40 + k, **names)
        paste(plate, f"joint{k}.png", f"joint{k}_mask.png", x, y)


def colour(a):
    """Riper tomatoes, creamier yellows, slightly calmer overall."""
    h, s, v = cv2.split(cv2.cvtColor(a.clip(0, 1).astype(np.float32), cv2.COLOR_RGB2HSV))
    h = np.where(h > 180, h - 360, h)
    red = smooth(27, 17, h) * smooth(0.62, 0.82, s) * smooth(0.42, 0.60, v)
    yellow = smooth(43, 52, h) * smooth(75, 64, h) * smooth(0.45, 0.80, s)
    orange = smooth(20, 28, h) * smooth(44, 38, h) * smooth(0.70, 0.95, s) * smooth(0.6, 0.8, v)
    h = (h - 9 * red - 5 * yellow) % 360
    s = (s * (1 - 0.04 * red - 0.24 * yellow - 0.13 * orange)).clip(0, 1)
    v = v * (1 - 0.09 * red - 0.02 * orange)
    return cv2.cvtColor(np.dstack([h, s, v]).astype(np.float32), cv2.COLOR_HSV2RGB)


def trim(plate):
    """Healing the left joint left a soft, see-through edge there. This gives the crust a clean outline again, on dark pan."""
    _, _, r, t = around(0, 0, N)
    off = (np.degrees(t) % 360) - 179
    here = (np.clip((16 - abs(off)) / 4, 0, 1) * np.clip((r - 0.925) / 0.01, 0, 1) * (r < 1.04))[..., None]
    light = blur(plate, 1.2).max(2)
    solid = smooth(0.50, 0.66, light)[..., None]
    shade = blur(moved(blur((light > 0.55).astype(np.float32), 2), 0.018 * R, 0.03 * R), 0.022 * R)[..., None]
    pan = empty_pan(N) * (1 - 0.8 * shade) * 0.8
    # the crust's colour is carried outwards a little, so the new edge is not grey
    inside = (light > 0.62).astype(np.float32)[..., None]
    near = blur(plate * inside, 5) / np.maximum(blur(inside[..., 0], 5)[..., None], 1e-3)
    body = np.where((light > 0.66)[..., None], plate, 0.55 * plate + 0.45 * near)
    body = body * (0.82 + 0.18 * np.clip((light - 0.5) / 0.25, 0, 1))[..., None]
    return plate * (1 - here) + (body * solid + pan * (1 - solid)) * here


# the snapped cheese is made from the middle picture, so its shapes are real already: the model only smooths them
MENDS = {"far": [((386, 399), (448, 356), 0.51), ((430, 671), (546, 647), 0.27)]}  # gaps the model left in a string
PULLS = (
    ("middle", MIDDLE, 0.56, curved(0.93, 24, 1024), 11),
    ("far", FAR, 0.9, curved(0.93, 24, 1024), 11),
    ("near", NEAR, 0.25, curved(0.93, 24, 1024), 11),
    ("torn", TORN, 0.9, even(0.52, 7), 33),
)


def mend(a, start, end, rise, wide=2.1):
    """Joins the two loose ends of one string with a soft curve that leaves both in the direction of the strings.

    rise: how far that direction goes up for every step to the right."""
    y, x = np.mgrid[0 : a.shape[0], 0 : a.shape[1]].astype(np.float32)
    (x0, y0), (x1, y1) = start, end
    long = 0.4 * np.hypot(x1 - x0, y1 - y0)
    sx, sy = long / np.hypot(1, rise), -rise * long / np.hypot(1, rise)
    d, t = np.full(x.shape, 1e3, np.float32), np.zeros(x.shape, np.float32)
    for k in np.linspace(0, 1, 160):
        b = (1 - k) ** 3, 3 * k * (1 - k) ** 2, 3 * k * k * (1 - k), k**3
        cx = b[0] * x0 + b[1] * (x0 + sx) + b[2] * (x1 - sx) + b[3] * x1
        cy = b[0] * y0 + b[1] * (y0 + sy) + b[2] * (y1 - sy) + b[3] * y1
        e = np.hypot(x - cx, y - cy)
        t = np.where(e < d, k, t)
        d = np.minimum(d, e)
    first, last = (a[q - 1 : q + 2, p - 1 : p + 2].reshape(-1, 3).max(0) for p, q in (start, end))
    colour = (first + (last - first) * t[..., None]) * (1 - 0.14 * smooth(0.2, 1, d / wide))[..., None]
    k = np.clip(wide - d + 0.5, 0, 1)[..., None]
    return a * (1 - k) + colour * k


def cheese(model, plate):
    """The slice is moved out by drawing; the model paints only the cheese in the gap."""
    for name, words, out, times, seed in PULLS:
        if done(f"cheese_{name}.png"):
            continue
        o, i = compose(plate, out, guide=strings)
        if name == "torn":
            o = snapped(plate, lifted(plate, "cheese_middle.png", 0.56))
        write(f"cheese_{name}_in.png", o)
        gap = (i["w"] > -0.05) & (i["ws"] < 0.05) & (i["u"] > -0.06) & (i["u"] < 1.0 + out) & (np.abs(i["v"]) < 0.42)
        write(f"cheese_{name}_mask.png", gap.astype(np.float32))
        mask = f"cheese_{name}_mask.png"
        model.paint(f"cheese_{name}.png", words, 1024, times, f"cheese_{name}_in.png", 4, 0.7, seed, mask=mask)
        for gap in MENDS.get(name, []):
            write(f"cheese_{name}.png", mend(read(f"cheese_{name}.png"), *gap))


if __name__ == "__main__":
    if not done("pan.png"):
        sys.exit("make work/pan.png with pan.py first")
    model = Model([WHOLE, CLOSE, CRUST, NEAR, MIDDLE, FAR, TORN])
    if not done("first.png"):
        first_picture(model)
    if not done("plate.png"):
        plate = on_the_pan()
        close_ups(model, plate)
        crust(model, plate)
        joints(model, plate)
        write("plate.png", trim(colour(plate)))
    cheese(model, read("plate.png"))
