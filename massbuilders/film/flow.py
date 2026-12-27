"""Works out how everything moves from each picture of the film to the next.   v/bin/python flow.py WORK
Reads WORK/frames and WORK/moves (from moves.py), writes ../src/media/film/move-w.webp and move-t.webp (132 small maps each, one per pair
of pictures: 120 for the film, then 12 for the opening shot before it) and ../src/filmdata.js (the scale of each map, and how fast the
picture moves, which sets the pace of the scroll).
A map says, for the moment halfway between two pictures, how far each spot travels between them. player.js follows it to draw any moment in between.
Walls, snow and mountains use what moves.py measured in the scene. Along edges, where near meets far inside one cell, comparing the two pictures gives cleaner outlines.
Needs opencv-python-headless next to numpy and pillow."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
from PIL import Image

cv2.setNumThreads(1)
WORK, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '..', 'src')
SIZE, CELL, COLS, LAST, LEAD = {'wide': (1120, 630), 'tall': (630, 840)}, 14, 12, 120, 12


def name(s, n): return f'{s}_{n:03d}' if n >= 0 else f'{s}_i{-n:02d}'  # i12 is the first picture of the opening shot, i01 the one before the film
def load(s, n): return cv2.resize(cv2.imread(f'{WORK}/frames/{name(s, n)}.png'), SIZE[s], interpolation=cv2.INTER_AREA)
def grey(im): return cv2.createCLAHE(3, (8, 8)).apply(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY))
def warp(im, f):
    h, w = f.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return cv2.remap(im, x + f[..., 0], y + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def full(m, w, h):
    """a small map at full size, read the way the graphics chip reads it: straight lines between cell centres"""
    gh, gw = m.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return cv2.remap(m, (x + 0.5) / w * gw - 0.5, (y + 0.5) / h * gh - 0.5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def measured(s, n):
    """the move measured in the scene, and how far to rely on it: fully where the surface is continuous, not across an edge"""
    r = np.load(f'{WORK}/moves/{name(s, n)}.npy')[..., :2] * SIZE[s][0] / {'wide': 1600, 'tall': 900}[s]; gh, gw = r.shape[:2]
    m = np.pad(r.reshape(gh, gw, 2, 2, 2).transpose(0, 2, 1, 3, 4).reshape(gh * 2, gw * 2, 2), ((2, 2), (2, 2), (0, 0)), 'reflect', reflect_type='odd')
    near = np.lib.stride_tricks.sliding_window_view(m, (6, 6), axis=(0, 1))[::2, ::2].reshape(gh, gw, 2, 36); y, x = np.mgrid[-2.5:3, -2.5:3]; D = np.c_[np.ones(36), y.ravel(), x.ravel()]
    off = near @ (np.eye(36) - D @ np.linalg.pinv(D)); k = np.exp(-(off ** 2).mean(-1).sum(-1)).astype(np.float32)  # what is left after fitting one flat surface to the spots around, in pixels
    return r.mean(2).astype(np.float32), cv2.GaussianBlur(k, (0, 0), 0.6)[..., None]


def pair(a, b):
    """the move seen from halfway: a sampled half a step back and b half a step ahead show the same thing"""
    h, w = a.shape[:2]; gw, gh = w // CELL, h // CELL; m = np.zeros((gh, gw, 2), np.float32)
    for step in range(4):
        F = full(m, w, h); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(1); d.setVariationalRefinementIterations(5)
        A, B = warp(a, -F / 2), warp(b, F / 2); r = d.calc(grey(A), grey(B), None)
        # spots that match badly (something new appeared, or was uncovered) follow their neighbours
        bad = np.abs(A.astype(np.float32) - warp(B, r)).mean(2); trust = 1 / (1 + (cv2.GaussianBlur(bad, (0, 0), 3) / 14) ** 2)
        s = CELL / 2.2; k = cv2.GaussianBlur(trust, (0, 0), s) + 1e-4
        r = np.dstack([cv2.GaussianBlur(r[..., i] * trust, (0, 0), s) / k for i in (0, 1)]); m += cv2.resize(r, (gw, gh), interpolation=cv2.INTER_AREA)
    return m


def join(m, k, p): return m * k + p * (1 - k)


if __name__ == '__main__':
    out = {}
    for s in ('wide', 'tall'):
        order = [*range(LAST), *range(-LEAD, 0)]  # the film first, so its maps keep their numbers; the opening shot after it
        with ThreadPoolExecutor(4) as ex:
            pics = dict(zip(range(-LEAD, LAST + 1), ex.map(lambda n: load(s, n), range(-LEAD, LAST + 1)))); maps = list(ex.map(lambda n: join(*measured(s, n), pair(pics[n], pics[n + 1])), order))
        gh, gw = maps[0].shape[:2]; sheet = np.zeros((gh * -(-len(maps) // COLS), gw * COLS, 3), np.uint8); scale = []
        for n, m in enumerate(maps):
            k = max(1.0, float(np.abs(m).max())); scale.append(round(k, 1)); y, x = n // COLS * gh, n % COLS * gw
            sheet[y:y + gh, x:x + gw, :2] = np.clip(np.round(m / round(k, 1) * 127 + 128), 0, 255)
        Image.fromarray(sheet).save(f'{SRC}/media/film/move-{s[0]}.webp', lossless=True, quality=100, method=6)
        w = SIZE[s][0]; pace = [round(float(np.percentile(np.hypot(m[..., 0], m[..., 1]), 75)) / w * 1000, 1) for m in maps[:LAST]]
        out[s] = {'cells': [gw, gh], 'cols': COLS, 'scale': scale[:LAST], 'pace': pace, 'lead': scale[LAST:]}
        print(s, gw, gh, os.path.getsize(f'{SRC}/media/film/move-{s[0]}.webp'), 'bytes, largest move', max(scale), 'pace', pace[::10])
    arr = lambda a: '[' + ', '.join(f'{x:g}' for x in a) + ']'
    with open(f'{SRC}/filmdata.js', 'w') as f:
        f.write('// Written by film/flow.py. scale: the longest move in each map, in pixels of the small film. pace: how far most of the picture moves, in thousandths of its width.\n// lead: the same scale for the maps of the opening shot, which plays before the film.\nexport const MOVES = {\n')
        for s, d in out.items(): f.write(f"  {s}: {{ cells: {d['cells']}, cols: {d['cols']},\n    scale: {arr(d['scale'])},\n    pace: {arr(d['pace'])},\n    lead: {arr(d['lead'])} }},\n")
        f.write('};\n')
