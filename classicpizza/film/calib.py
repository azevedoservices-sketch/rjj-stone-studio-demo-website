"""Registers the film's last frame against the website's pizza: exact centre, radius and colour."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import cv2, json, numpy as np, sys

T = ROOT + "/scratch/"
out = {}
for mode, n, g in (("wide", "d", (1058.4, 440.48, 329.28)), ("tall", "m", (241.8, 660, 156))):
    f = cv2.imread(ROOT + f"/film/frames2/{mode}_0146.png").astype(np.float32) / 255
    h = cv2.imread(T + f"hero_{n}.png").astype(np.float32) / 255
    H, W = f.shape[:2]
    tr = json.load(open(ROOT + f"/film/track_{mode}.json"))[145]
    c0 = tr[0]
    r0 = abs(tr[1][0] - c0[0]) * W
    N = 600
    S = N * 0.42  # canonical pizza patch: radius S, centred

    def patch(im, x, y, r):
        k = S / r
        M = np.float32([[k, 0, N / 2 - x * k], [0, k, N / 2 - y * k]])
        return cv2.warpAffine(im, M, (N, N), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)

    ref = patch(h, g[0] * 2, g[1] * 2, g[2] * 2)
    cur = patch(f, c0[0] * W, c0[1] * H, r0)
    yy, xx = np.mgrid[:N, :N]
    rr = np.hypot(xx - N / 2, yy - N / 2)
    mask = (rr < S * 0.9).astype(np.uint8) * 255
    G = lambda a: cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), (0, 0), 2)
    M = np.eye(2, 3, dtype=np.float32)
    cc, M = cv2.findTransformECC(G(ref), G(cur), M, cv2.MOTION_AFFINE, (3, 200, 1e-7), mask, 5)
    sc = np.sqrt(abs(np.linalg.det(M[:, :2])))
    rot = np.degrees(np.arctan2(M[1, 0], M[0, 0]))
    ctr = M @ np.array([N / 2, N / 2, 1])
    k = S / r0
    x = (ctr[0] - N / 2) / k + c0[0] * W
    y = (ctr[1] - N / 2) / k + c0[1] * H
    r = r0 * sc
    print(
        mode,
        "corr %.4f scale %.4f (x %.4f y %.4f) rot %.3f" % (cc, sc, np.hypot(*M[:, 0]), np.hypot(*M[:, 1]), rot),
        "centre",
        round(x / W, 5),
        round(y / H, 5),
        "r/W",
        round(r / W, 5),
        "track",
        c0[:2],
        round(r0 / W, 5),
    )
    al = patch(f, x, y, r)
    A, B = al[rr < S * 0.93], ref[rr < S * 0.93]
    # colour: low-frequency fit, per channel gain and offset in display space
    a_, b_ = [cv2.GaussianBlur(q, (0, 0), 6)[rr < S * 0.88] for q in (al, ref)]
    fit = [np.polyfit(a_[:, i], b_[:, i], 1).round(4).tolist() for i in (2, 1, 0)]
    print("  mean film RGB", (A.mean(0)[::-1] * 255).round(1), "site", (B.mean(0)[::-1] * 255).round(1), "fit", fit)
    out[mode] = dict(x=float(x / W), y=float(y / H), r=float(r / W), w=W, h=H, fit=fit)
    cv2.imwrite(T + f"cal_{mode}.png", np.concatenate([al, ref, np.abs(al - ref)], 1) * 255)
json.dump(out, open(ROOT + "/film/calib.json", "w"))
