"""Turns finished frames into the pictures the site plays.   v/bin/python encode.py WORK [--draft]
Reads WORK/frames (every picture, small), WORK/fine (every 2nd picture and the opening shot, twice that size) and WORK/rest (the six pictures
people stop on, finer still). Writes ../src/media/film, ../src/media/film/fine and still-*.webp.
Frames that are not rendered yet are left out. With --draft they are filled with the nearest finished one, so the page can be worked on meanwhile.
A shape whose fine film is not complete is marked so in ../src/finedata.js, and the page plays its small film."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

WORK, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
MEDIA = os.path.join(HERE, '..', 'src', 'media'); os.makedirs(os.path.join(MEDIA, 'film'), exist_ok=True)
LAST, LEAD, SIZE = 120, 12, {'wide': (1120, 630), 'tall': (630, 840)}
FINE = {'wide': (2240, 1260), 'tall': (1260, 1680)}; os.makedirs(os.path.join(MEDIA, 'film', 'fine'), exist_ok=True)  # a phone shows three dots for each point of the page


def grade(im):
    """a lens: light spills a little around the lamps and off the snow, corners fall away, the blacks stay cool"""
    w, h = im.size; a = np.asarray(im, np.float32) / 255
    small = im.resize((w // 4, h // 4), Image.BILINEAR); s = np.asarray(small, np.float32) / 255; hot = np.clip((s.max(2, keepdims=True) - 0.72) / 0.28, 0, 1) * s
    glow = 0
    for r, k in ((w / 260, 0.16), (w / 70, 0.13)):
        b = Image.fromarray((np.clip(hot, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)).resize((w, h), Image.BICUBIC); glow = glow + np.asarray(b, np.float32) / 255 * k
    a = 1 - (1 - a) * (1 - glow)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); d = np.hypot((x / w - 0.56) * 1.1, y / h - 0.5); a *= (1 - 0.2 * np.clip((d - 0.38) / 0.5, 0, 1) ** 1.6)[..., None]
    a = np.clip(a, 0, 1); a = a + 0.055 * (a * a * (3 - 2 * a) - a) * 2  # a touch more contrast
    rng = np.random.default_rng(1); a += rng.normal(0, 0.0035, (h, w, 1))  # hides steps in the night sky
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('uint8'))


def one(job):
    src, dst, size, q = job
    im = Image.open(src); size = size or im.size
    if os.path.exists(dst) and os.path.getmtime(dst) > os.path.getmtime(src) and Image.open(dst).size == size: return 0
    im = im.convert('RGB')
    if im.size != size: im = im.resize(size, Image.LANCZOS)
    grade(im).save(dst, 'WEBP', quality=q, method=6, use_sharp_yuv=True); return 1


jobs, missing, whole = [], 0, {}
for f in ('wide', 'tall'):
    have = [n for n in range(LAST + 1) if os.path.exists(f'{WORK}/frames/{f}_{n:03d}.png')]
    for n in range(LAST + 1):
        near = min(have, key=lambda m: abs(m - n)); missing += near != n
        if near != n and '--draft' not in sys.argv: continue
        jobs.append((f'{WORK}/frames/{f}_{near:03d}.png', f'{MEDIA}/film/{f[0]}{n:03d}.webp', SIZE[f], 64))
    # the fine film: the chapters come from the finer pictures in WORK/rest, so the film and the still that fades in over it are one and the same
    src = lambda n: f'{WORK}/fine/{f}_i{-n:02d}.png' if n < 0 else f'{WORK}/rest/{f}_{n:03d}.png' if n % 20 == 0 and n < LAST else f'{WORK}/fine/{f}_{n:03d}.png'
    ready = [n for n in range(-LEAD, LAST + 1, 2) if os.path.exists(src(n))]
    for n in range(-LEAD, LAST + 1, 2):
        near = min(ready, key=lambda m: abs(m - n)) if ready else None; missing += near != n; whole[f] = whole.get(f, True) and near == n
        if near is None or (near != n and '--draft' not in sys.argv): continue
        jobs.append((src(near), f"{MEDIA}/film/fine/{f[0]}{'i%02d' % -n if n < 0 else '%03d' % n}.webp", FINE[f], 40))
    for i in range(6):
        fine = f'{WORK}/rest/{f}_{i * 20:03d}.png'; src = fine if os.path.exists(fine) else f'{WORK}/frames/{f}_{min(have, key=lambda m: abs(m - i * 20)):03d}.png'
        jobs.append((src, f'{MEDIA}/still-{i}-{f[0]}.webp', None, 72))
with ThreadPoolExecutor(3) as ex: made = sum(ex.map(one, jobs))
# the page plays the fine film of a shape only when all of it is really there
open(os.path.join(HERE, '..', 'src', 'finedata.js'), 'w').write('// written by film/encode.py: which shapes have their whole fine film\nexport const FINE = { wide: %s, tall: %s };\n' % tuple(str(whole[f]).lower() for f in ('wide', 'tall')))
size = lambda d, p: sum(os.path.getsize(f'{MEDIA}/{d}/{x}') for x in os.listdir(f'{MEDIA}/{d}') if x.startswith(p) and x.endswith('.webp')) / 1e6
print(f'{made} written, {missing} frames not rendered yet. small: wide {size("film", "w"):.1f} MB, tall {size("film", "t"):.1f} MB. fine: wide {size("film/fine", "w"):.1f} MB, tall {size("film/fine", "t"):.1f} MB')
