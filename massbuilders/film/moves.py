"""Measures in the 3D scene itself how far every spot of the picture travels to the next picture.
  v/bin/python moves.py wide|tall WORK FROM-TO [FROM-TO ...]      writes WORK/moves/wide_000.npy and so on; finished ones are skipped
`lead` in place of FROM-TO does the opening shot, the pictures before the film (wide_i12.npy to wide_i01.npy).
From the moment halfway between two pictures it looks through each spot, finds what is there, and asks the two cameras where that thing is
in their own picture. Nothing is guessed from the pictures, so a panel that appears is never mistaken for one that moves. flow.py packs the result."""
import os, sys

FMT, WORK, PARTS = sys.argv[1], sys.argv[2], sys.argv[3:]
sys.argv = ['scene.py', FMT, os.path.join(WORK, 'land'), WORK, '']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Vector
import scene
from scene import LAST, LEAD, S, V, VO, W, H

CELL, RAYS = 20, 2  # one map cell per 20 points of the picture (14 pixels of the film), 2 x 2 looks through each


def lens():
    """camera as numbers: where it is, how it is turned, points per unit of slope, centre"""
    m = np.array(VO.matrix_world); return m[:3, 3].copy(), m[:3, :3].copy(), V.lens / 36 * W, W / 2 - V.shift_x * W, H / 2 + V.shift_y * W
def seen(cam, X, far):
    p, q, f, cx, cy = cam; d = (X - p * ~far[:, None]) @ q; return np.c_[cx + f * d[:, 0] / -d[:, 2], cy - f * d[:, 1] / -d[:, 2]]


gw, gh = W // CELL, H // CELL; o = (np.arange(RAYS) + 0.5) / RAYS
px = np.stack(np.meshgrid((np.arange(gw)[:, None] + o).ravel() * CELL, (np.arange(gh)[:, None] + o).ravel() * CELL), -1).reshape(-1, 2)
os.makedirs(os.path.join(WORK, 'moves'), exist_ok=True)
for part in PARTS:
    a, _, b = part.partition('-')
    for n in range(-LEAD, 0) if part == 'lead' else range(int(a), min(LAST, int(b or a) + 1)):
        out = os.path.join(WORK, 'moves', scene.name(FMT, n)[:-4] + '.npy')
        if os.path.exists(out): continue
        ends = []
        for k in (n, n + 1): scene.camera(6 * k / LAST); ends.append(lens())
        scene.pose(6 * (n + 0.5) / LAST)
        for l in scene.L.values(): l.o.hide_viewport = l.o.hide_render
        deps = bpy.context.evaluated_depsgraph_get(); p, q, f, cx, cy = lens(); eye = Vector(p)
        ways = np.c_[(px[:, 0] - cx) / f, (cy - px[:, 1]) / f, -np.ones(len(px))] @ q.T; ways /= np.linalg.norm(ways, axis=1)[:, None]
        X = np.empty_like(ways); far = np.zeros(len(ways), bool)
        for i, w in enumerate(ways):
            hit, at = S.ray_cast(deps, eye, Vector(w))[:2]; X[i] = at if hit else w; far[i] = not hit
        dist = np.where(far, 1e4, np.linalg.norm(X - p, axis=1)); m = seen(ends[1], X, far) - seen(ends[0], X, far)
        np.save(out, np.c_[m, dist].reshape(gh, RAYS, gw, RAYS, 3).transpose(0, 2, 1, 3, 4).reshape(gh, gw, RAYS * RAYS, 3).astype(np.float32)); print('moves', FMT, n, flush=True)
