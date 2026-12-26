"""Looks for jumps in the finished film.   v/bin/python check.py WORK
Every picture should sit between its two neighbours. One that doesn't (a light that pops, a board that flashes) scores far above the ones around it."""
import os, sys
import numpy as np
from PIL import Image

WORK, LAST = sys.argv[1], 120
for f in ('wide', 'tall'):
    have = [n for n in range(LAST + 1) if os.path.exists(f'{WORK}/frames/{f}_{n:03d}.png')]
    small = {n: np.asarray(Image.open(f'{WORK}/frames/{f}_{n:03d}.png').convert('RGB').resize((320, 180) if f == 'wide' else (225, 300), Image.BOX), np.float32) for n in have}
    odd = {}; bright = {}
    for a, n, b in zip(have, have[1:], have[2:]):
        if b - n != n - a: continue
        mid = (small[a] + small[b]) / 2; odd[n] = np.abs(small[n] - mid).mean() / (np.abs(small[a] - small[b]).mean() + 1.0); bright[n] = small[n].mean() - mid.mean()
    v = np.array(list(odd.values())); limit = max(0.75, np.median(v) * 2) if len(v) else 0
    print(f, f'{len(have)} of {LAST + 1} pictures, typical {np.median(v):.2f}, highest {v.max():.2f}' if len(v) else 'too few pictures yet')
    print('  look at:', [(n, round(float(x), 2)) for n, x in odd.items() if x > limit] or 'none'); print('  brightness jumps:', [(n, round(float(x), 1)) for n, x in bright.items() if abs(x) > 2.5] or 'none')
    if len(have) <= LAST: print('  missing:', LAST + 1 - len(have))
