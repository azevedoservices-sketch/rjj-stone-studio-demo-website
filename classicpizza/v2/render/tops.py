"""The 18 toppings, three pieces of each. tops.py out px samples name[,name]"""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sys

sys.path.insert(0, ROOT + "/v2/render")
from lab import *
from scipy.ndimage import distance_transform_edt as edt

out, res, smp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
G = 300
yy, xx = np.mgrid[-1 : 1 : G * 1j, -1 : 1 : G * 1j]


def n2(seed, s):
    q = np.random.default_rng(seed).normal(0, 1, (G, G))
    q = gf(q, s * G / 2, mode="wrap")
    return q / q.std()


def slab(f, T, e, C, R, seed=0, bump=0.0, z0=0, hf=None, **mk):
    """f>0 inside. Height rises over distance e to T; C, R are G x G maps"""
    d = edt(f > 0) * 2 / G + np.where(f > 0, np.clip(f * 0, 0, 1), 0)
    h = T * np.sqrt(np.clip(1 - (1 - np.clip(d / e, 0, 1)) ** 2, 0, 1))
    if hf is not None:
        h = h + hf * sm(0, e, d)
    h = h + bump * (n2(seed + 91, 0.02) + 0.6 * n2(seed + 92, 0.008)) * sm(0, e * 0.6, d)
    V = np.stack([xx, yy, np.maximum(h, 0) + z0], -1).reshape(-1, 3)
    I = np.arange(G * G).reshape(G, G)
    F = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4)
    keep = (f.ravel()[F] > 0).all(1)
    return (
        mesh("s", V, F[keep], attr_mat("m", **mk), np.clip(C, 0, 1).reshape(-1, 3), np.broadcast_to(R, (G, G)).ravel()),
        d,
    )


def D(f):
    return edt(f > 0) * 2 / G


def sph(n=150):
    v, u = np.mgrid[0 : math.pi : n * 1j, 0 : 2 * math.pi : 2 * n * 1j]
    P = np.stack([np.sin(v) * np.cos(u), np.sin(v) * np.sin(u), np.cos(v)], -1).reshape(-1, 3)
    I = np.arange(n * 2 * n).reshape(n, 2 * n)
    F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4)
    return P, F


P0, F0 = sph()
P1, F1 = sph(24)


def blob(scale, loc, seed, amp, ca, cb, cc=None, rough=0.4, rot=0, P=None, **mk):
    P = P0 if P is None else P
    F = F0 if P is P0 else F1
    N = Noise(seed)
    r = 1 + sum(a * N(P, f) for f, a in amp)
    q = P * np.asarray(scale) * r[:, None]
    c, s = math.cos(rot), math.sin(rot)
    q = np.stack([q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c, q[:, 2]], 1) + np.asarray(loc)
    t = N(P + 3, 3.1) * 0.5 + 0.35 * N(P + 5, 8.7) + (r - 1) * 5
    C = mixc(np.broadcast_to(lin(ca), P.shape), lin(cb), 0.5 + 0.42 * t)
    if cc is not None:
        C = mixc(C, lin(cc), sm(0.9, 1.4, N(P + 9, 11)))
    return mesh("b", q, F, attr_mat("m", **mk), np.clip(C, 0, 1), rough)


def ang(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


def pepperoni(v):
    r = np.hypot(xx, yy)
    t = np.arctan2(yy, xx)
    f = 0.9 * (1 + 0.018 * np.sin(t * 3 + v * 2) + 0.012 * np.sin(t * 7 + v)) - r
    C = mixc(np.broadcast_to(lin((190, 48, 20)), (G, G, 3)), lin((140, 22, 10)), 0.5 + 0.35 * n2(v, 0.09))
    k = n2(v + 10, 0.022) + 0.5 * n2(v + 20, 0.011)
    C = mixc(C, lin((226, 122, 66)), sm(1.05, 1.6, k) * 0.85)
    C = mixc(C, lin((70, 10, 6)), sm(1.2, 1.8, -k) * 0.7)
    C = mixc(C, lin((206, 72, 22)), 0.5 * sm(0.55, 0.1, r + 0.1 * n2(v + 5, 0.12)))
    C = mixc(C, lin((58, 10, 5)), sm(0.13, 0.01, f) * 0.85)
    C = mixc(C, lin((44, 10, 5)), sm(1.0, 2.2, n2(v + 7, 0.12) + 1.2 * (r - 0.75)) * 0.5)
    slab(
        f,
        0.075,
        0.05,
        C,
        0.24 + 0.05 * n2(v + 3, 0.03).clip(-1, 1),
        v,
        0.004,
        hf=0.13 * np.clip(r, 0, 1) ** 3 + 0.012 * n2(v + 4, 0.1),
        coat=0.5,
        coatr=0.12,
        sss=0.12,
        sr=(0.05, 0.015, 0.008),
    )


def sausage(v):
    g = np.random.default_rng(v + 4)
    L = [
        [(0.62, 0.52, 0.42, 0, 0, 0.2)],
        [(0.5, 0.44, 0.4, -0.24, 0.12, 0.2), (0.38, 0.42, 0.34, 0.36, -0.2, 0.15)],
        [(0.6, 0.42, 0.42, 0.02, -0.12, 0.2), (0.32, 0.3, 0.28, -0.1, 0.5, 0.12)],
    ][v]
    for i, (a, b, c, x, y, z) in enumerate(L):
        blob(
            (a, b, c),
            (x, y, z),
            v * 9 + i,
            ((2.2, 0.13), (5, 0.09), (11, 0.05), (23, 0.028)),
            (182, 116, 72),
            (112, 60, 34),
            (226, 182, 130),
            0.38,
            g.uniform(0, 3),
            coat=0.35,
            sss=0.1,
        )


def bacon(v):
    m = 190
    k = 80
    s = np.linspace(-1, 1, m)
    w = np.linspace(-1, 1, k)
    S, W = np.meshgrid(s, w, indexing="ij")
    Nn = Noise(v + 40)
    L = 0.88
    Q = lambda a, b, o, f, oc=2: Nn(
        np.stack([S * a + o, W * b, np.full_like(S, v + o)], -1).reshape(-1, 3), f, oc
    ).reshape(m, k)
    n = Q(2.2, 0.5, 0, 1.3)
    n3 = Q(3, 1.4, 4, 3.2)
    n4 = Q(9, 2, 8, 2.4)
    wd = 0.30 + 0.05 * Q(1.5, 0, 2, 1.1)
    X = S * (L + 0.05 * Q(0, 2, 6, 1.4))
    Y = W * wd + 0.09 * np.sin(S * (4.4 + v * 0.7) + v) + 0.05 * Q(1.6, 0, 9, 1)
    Z = (
        0.17
        + 0.11 * np.sin(S * (6.6 + v * 1.3) + v * 1.7 + W * 0.8) * (1 - 0.3 * W)
        + 0.05 * W * W
        + 0.022 * n3
        + 0.008 * n4
    )
    st = W * 1.35 + 0.42 * n + 0.25 * np.sin(S * 1.7 + v * 2)
    fat = np.maximum(
        sm(0.30, 0.12, np.abs(st - 0.38 - 0.1 * v + 0.07 * n3)),
        sm(0.2, 0.05, np.abs(st + 0.62 + 0.09 * n3)) * sm(-0.6, 0.5, Q(2, 0, 3, 1)),
    )
    C = mixc(np.broadcast_to(lin((164, 44, 24)), (m, k, 3)), lin((96, 22, 12)), 0.5 + 0.45 * n3 + 0.2 * n4)
    C = mixc(C, lin((240, 186, 122)), fat * (0.82 + 0.12 * n4))
    C = mixc(C, lin((202, 112, 44)), fat * sm(0.0, 1.3, n3) * 0.8)
    ed = np.maximum(np.abs(W) ** 7, np.abs(S) ** 16)
    C = mixc(C, lin((70, 24, 12)), ed * 0.75)
    C = mixc(C, lin((84, 28, 12)), sm(1.0, 2.0, Q(2, 1, 11, 1.8)) * 0.6)
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    I = np.arange(m * k).reshape(m, k)
    F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4)
    o = mesh("bac", V, F, attr_mat("m", coat=0.45, coatr=0.16, sss=0.12), np.clip(C, 0, 1).reshape(-1, 3), 0.3)
    md = o.modifiers.new("s", "SOLIDIFY")
    md.thickness = 0.05


def ham(v):
    a = 0.25 + v * 0.6
    c, s = math.cos(a), math.sin(a)
    X, Y = xx * c + yy * s, -xx * s + yy * c
    f = 0.72 * (1 + 0.03 * n2(v, 0.2)) - (np.abs(X) ** 5 + np.abs(Y * (1 + 0.12 * v - 0.1 * X)) ** 5) ** 0.2
    C = mixc(np.broadcast_to(lin((238, 150, 132)), (G, G, 3)), lin((222, 122, 106)), 0.45 + 0.35 * n2(v + 1, 0.12))
    C = mixc(C, lin((248, 190, 170)), sm(0.8, 2.2, n2(v + 2, 0.05)) * 0.45)
    C = mixc(C, lin((176, 84, 42)), sm(0.1, 0.0, f + 0.03 * n2(v + 3, 0.05)) * 0.85)
    C = mixc(C, lin((196, 106, 58)), sm(1.1, 2.2, n2(v + 6, 0.13)) * 0.6)
    slab(
        f,
        0.09,
        0.05,
        C,
        0.27,
        v,
        0.004,
        hf=0.07 * np.sin(X * 3.1 + v) + 0.05 * Y * Y + 0.014 * n2(v + 8, 0.1),
        coat=0.35,
        sss=0.25,
        sr=(0.08, 0.04, 0.03),
    )


def beef(v):
    g = np.random.default_rng(v + 31)
    L = [(0, 0, 0.42)] + [
        (0.5 * math.cos(a + v), 0.5 * math.sin(a + v), g.uniform(0.22, 0.34))
        for a in np.arange(5 + v % 2) * 6.283 / (5 + v % 2)
    ]
    for i, (x, y, r) in enumerate(L):
        blob(
            (r * g.uniform(0.9, 1.2), r * g.uniform(0.8, 1.1), r * 0.8),
            (x * g.uniform(0.8, 1.1), y * g.uniform(0.8, 1.1), r * 0.45),
            v * 20 + i,
            ((2.4, 0.13), (5.5, 0.10), (12, 0.06), (25, 0.03)),
            (122, 72, 44),
            (62, 32, 18),
            (168, 112, 70),
            0.42,
            g.uniform(0, 3),
            coat=0.3,
        )


def chicken(v):
    N = Noise(v + 60)
    P = P0
    a = 0.3 + v * 0.8
    ex = [0.66, 0.8, 0.72][v]
    q = np.sign(P) * np.abs(P) ** ex
    fib = N(P * np.array([0.7, 3.4, 2.4]) + v, 2.0, 2)
    r = 1 + 0.10 * N(P, 1.3) + 0.04 * fib + 0.018 * N(P, 13) + 0.03 * N(P, 4.5)
    Q = q * np.array([0.84, 0.47, 0.34]) * r[:, None]
    C = mixc(
        np.broadcast_to(lin((248, 224, 178)), P.shape), lin((222, 168, 104)), 0.35 + 0.3 * fib + 0.35 * N(P + 2, 2.1)
    )
    top = sm(0.0, 0.2, Q[:, 2])
    C = mixc(C, lin((186, 112, 48)), sm(0.2, 1.6, N(P + 6, 2.0, 3) + 0.8 * np.abs(q[:, 0])) * 0.8)
    for x0 in (-0.34, 0.22):
        dd = np.abs(Q[:, 0] + 0.35 * Q[:, 1] - x0 - 0.035 * N(P, 3.2))
        C = mixc(C, lin((176, 98, 38)), sm(0.16, 0.05, dd) * top * 0.75)
        C = mixc(C, lin((84, 40, 16)), sm(0.075, 0.0, dd + 0.03 * N(P + 8, 6)) * top * 0.85)
    c, s = math.cos(a), math.sin(a)
    Q = np.stack([Q[:, 0] * c - Q[:, 1] * s, Q[:, 0] * s + Q[:, 1] * c, Q[:, 2] + 0.2], 1)
    mesh("ch", Q, F0, attr_mat("m", coat=0.3, sss=0.2), np.clip(C, 0, 1), 0.36)


def mushroom(v):
    w = [1, 0.92, 1.06][v]
    X = xx / w + 0.05 * (v - 1) * yy
    Y = yy + 0.12
    cap = np.where(Y > -0.02, 1 - np.hypot(X / 0.86, Y / 0.74), -1)
    lob = np.maximum(cap, 0.32 - np.hypot((np.abs(X) - 0.52) / 1.0, (Y + 0.02) / 0.8))
    stem = np.minimum(0.2 + 0.05 * np.clip(-Y, 0, 1) - np.abs(X), np.minimum(Y + 0.66, 0.35 - Y))
    f = np.maximum(lob, stem)
    f = gf(np.where(f > 0, 1.0, -1.0), G * 0.012)
    d = D(f)
    C = mixc(np.broadcast_to(lin((246, 228, 194)), (G, G, 3)), lin((226, 190, 140)), 0.45 + 0.4 * n2(v, 0.08))
    gill = (
        sm(0.1, 0.03, np.abs(np.hypot(X / 0.62, (Y + 0.1) / 0.42) - 0.72 - 0.02 * n2(v + 2, 0.02)))
        * sm(0.2, 0.3, np.abs(X))
        * sm(0.3, 0.12, Y)
    )
    C = mixc(C, lin((112, 70, 40)), gill * 0.85)
    C = mixc(C, lin((150, 98, 56)), sm(0.075, 0.01, d) * sm(-0.05, 0.2, Y) * 0.9)
    C = mixc(C, lin((178, 120, 66)), sm(0.07, 0.0, d) * 0.6)
    C = mixc(C, lin((190, 130, 70)), sm(0.8, 2, n2(v + 5, 0.11)) * 0.65)
    slab(
        f,
        0.13,
        0.07,
        C,
        0.34,
        v,
        0.0035,
        hf=-0.05 * gill + 0.012 * n2(v + 3, 0.12),
        coat=0.3,
        sss=0.25,
        sr=(0.06, 0.035, 0.02),
    )


def onion(v):
    L = [
        ((-0.06, 0.05, 0.70, 0.10, 2.3, 0.4), (0.10, -0.12, 0.46, 0.085, 1.9, 3.3), (0.02, 0.16, 0.30, 0.07, 2.4, 1.2)),
        ((0.08, 0.0, 0.72, 0.095, 1.8, 2.2), (-0.12, 0.06, 0.52, 0.09, 2.5, 5.2), (0.12, -0.2, 0.28, 0.07, 1.9, 0.4)),
        ((0, -0.06, 0.66, 0.10, 2.6, 4.2), (0.06, 0.14, 0.44, 0.085, 1.7, 0.9), (-0.14, -0.1, 0.30, 0.075, 2.2, 2.6)),
    ][v]
    for i, (cx, cy, R, w, sp, a0) in enumerate(L):
        X, Y = xx - cx, (yy - cy) * (1.12 - 0.1 * i)
        r = np.hypot(X, Y)
        t = ang(np.arctan2(Y, X) - a0)
        tp = np.clip((sp - np.abs(t)) * 2.2, 0, 1) ** 0.5
        f = w * (0.25 + 0.75 * tp) * (1 + 0.10 * np.sin(t * 4 + v + i)) - np.abs(
            r - R * (1 + 0.07 * np.sin(t * 2.3 + v))
        )
        f = np.where(np.abs(t) < sp, f, -1)
        C = mixc(
            np.broadcast_to(lin((254, 244, 218)), (G, G, 3)),
            lin((232, 206, 150)),
            0.45 + 0.5 * np.sin((r - R) / w * 3.4 + 1.4 * n2(v + i, 0.06)),
        )
        C = mixc(C, lin((204, 140, 68)), sm(0.5, 0.0, sp - np.abs(t)) * 0.7 + sm(0.7, 1.9, n2(v + i + 4, 0.1)) * 0.6)
        slab(
            f,
            0.13,
            0.055,
            C,
            0.2,
            v + i,
            0.001,
            z0=0.05 * i,
            hf=0.07 * np.cos(t * 1.7 + i),
            coat=0.6,
            sss=0.45,
            sr=(0.1, 0.08, 0.05),
        )


def pepper(v):
    X, Y = xx, yy
    r = np.hypot(X, Y)
    t = np.arctan2(Y, X) + v * 1.3
    R = 0.68 * (1 + 0.11 * np.cos(3 * t + v) + 0.03 * np.sin(5 * t))
    w = 0.105 + 0.02 * np.cos(3 * t + v)
    gap = [0.75, 1.25, 1.0][v]
    f = np.minimum(w - np.abs(r - R), (math.pi - gap - np.abs(ang(t + v))) * 0.6)
    u = (r - R) / w
    C = mixc(
        np.broadcast_to(lin((126, 168, 52)), (G, G, 3)), lin((30, 94, 18)), sm(-0.55, 0.75, u + 0.18 * n2(v, 0.05))
    )
    C = mixc(C, lin((178, 204, 96)), sm(-0.3, -0.95, u) * 0.7)
    C = mixc(C, lin((70, 56, 18)), sm(1.0, 2.1, n2(v + 3, 0.09)) * 0.65)
    slab(
        f,
        0.2,
        0.075,
        C,
        0.2,
        v,
        0.0015,
        hf=0.03 * np.sin(t * 2 + v),
        coat=0.7,
        coatr=0.06,
        sss=0.15,
        sr=(0.03, 0.05, 0.01),
    )


def olive(v, ca=(13, 11, 12), cb=(44, 33, 34), cw=(86, 60, 52), pim=False):
    e = [1, 0.88, 1.08][v]
    r = np.hypot(xx * e, yy / (0.94 if v == 2 else 1))
    t = np.arctan2(yy, xx)
    o = 0.84 * (1 + 0.02 * np.sin(t * 2 + v))
    i = 0.36 * (1 + 0.10 * np.sin(t * 3 + v * 2) + 0.05 * np.sin(t * 5))
    f = np.minimum(o - r, r - i)
    C = mixc(np.broadcast_to(lin(cb), (G, G, 3)), lin(ca), sm(0.26, 0.04, o - r) + 0.1 * n2(v, 0.05))
    C = mixc(C, lin(cw), sm(0.12, 0.0, r - i) * 0.7)
    slab(f, 0.24, 0.17, C, 0.2, v, 0.0015, coat=0.75, coatr=0.07, sss=0.05)
    if pim:
        g_ = 0.43 - r
        C = mixc(np.broadcast_to(lin((206, 40, 14)), (G, G, 3)), lin((236, 96, 40)), 0.4 + 0.4 * n2(v + 3, 0.05))
        slab(g_, 0.2, 0.2, C, 0.2, v, 0.004, coat=0.6, sss=0.2)


def golive(v):
    olive(v, (96, 104, 26), (168, 166, 66), (196, 188, 96), True)


def tomato(v):
    e = [1, 0.94, 1.05][v]
    X, Y = xx * e, yy
    r = np.hypot(X, Y)
    t = np.arctan2(Y, X)
    k = [3, 4, 3][v]
    f = 0.88 * (1 + 0.022 * np.sin(t * k + v) + 0.01 * np.sin(t * 7)) - r
    ph = np.cos(k * (t + v * 0.5 + 0.05 * n2(v, 0.1)))
    lo = np.minimum(sm(-0.45, 0.1, ph), 1) * sm(0.69, 0.6, r) * sm(0.17, 0.27, r - 0.05 * ph)
    C = mixc(
        np.broadcast_to(lin((224, 62, 26)), (G, G, 3)),
        lin((196, 30, 12)),
        sm(0.16, 0.03, f) * 0.9 + 0.2 * n2(v + 1, 0.04),
    )
    C = mixc(C, lin((236, 112, 60)), sm(0.42, 0.1, r) * 0.6)
    C = mixc(C, lin((214, 84, 20)), lo * 0.8)
    g = np.random.default_rng(v + 8)
    sd = np.zeros((G, G))
    for _ in range(34):
        a = g.uniform(0, 6.283)
        q = g.uniform(0.32, 0.58)
        x0, y0 = q * math.cos(a), q * math.sin(a)
        c, s = math.cos(a), math.sin(a)
        u = ((X - x0) * c + (Y - y0) * s) / 0.058
        w = (-(X - x0) * s + (Y - y0) * c) / 0.034
        sd = np.maximum(sd, sm(1.1, 0.7, np.hypot(u, w)))
    sd = sd * sm(0.4, 0.7, lo)
    C = mixc(C, lin((248, 214, 128)), sd * 0.85)
    C = mixc(C, lin((120, 34, 12)), sm(1.3, 2.3, n2(v + 5, 0.09)) * 0.5)
    slab(
        f,
        0.15,
        0.07,
        C,
        0.2 - 0.06 * lo,
        v,
        0.0025,
        hf=-0.055 * gf(lo, 3) + 0.03 * sd,
        coat=0.65,
        coatr=0.06,
        sss=0.3,
        sr=(0.08, 0.02, 0.01),
    )


def broccoli(v):
    g = np.random.default_rng(v + 5)
    st = [(0, -0.05, 0)] + [(x, 0.18 + 0.1 * g.uniform(), 0.0) for x in (-0.36, 0.36)]
    for i, (x, y, w0, w1) in enumerate(
        (
            (0, 0.34, 0.17, 0.12),
            (-0.42, 0.24, 0.12, 0.08),
            (0.42, 0.24, 0.12, 0.08),
            (-0.2, 0.5, 0.1, 0.06),
            (0.22, 0.5, 0.1, 0.06),
        )
    ):
        k = 40
        u = np.linspace(0, 1, k)
        n_ = 28
        A = np.arange(n_) * 6.283 / n_
        px = x * u**1.35
        py = -0.80 + (0.80 + y) * u
        w = (w0 + (w1 - w0) * u) * (1 + 0.18 * np.exp(-((u / 0.08) ** 2)))
        N_ = Noise(v + i)
        V = np.stack(
            [
                (px[:, None] + w[:, None] * np.cos(A)),
                np.repeat(py[:, None], n_, 1),
                0.17 + 0.8 * w[:, None] * np.sin(A),
            ],
            -1,
        ).reshape(-1, 3)
        I = np.arange(k * n_).reshape(k, n_)
        J = np.roll(I, -1, 1)
        F = np.stack([I[:-1], J[:-1], J[1:], I[1:]], -1).reshape(-1, 4)
        F = np.concatenate([F, [(I[0][0], I[0][q], I[0][q + 1], I[0][q + 1]) for q in range(0)] or F[:1]])
        t_ = 0.5 + 0.5 * N_(V * np.array([4, 1, 4]), 2.4)
        C = mixc(np.broadcast_to(lin((196, 212, 132)), V.shape), lin((132, 166, 74)), t_ * 0.8 + 0.3 * np.repeat(u, n_))
        mesh("st", V, F, attr_mat("m", coat=0.35, sss=0.25, sr=(0.04, 0.06, 0.02)), np.clip(C, 0, 1), 0.34)
        V = np.concatenate([V[:n_], V[:n_].mean(0)[None] + [[0, -0.02, 0]]])
        mesh(
            "cap",
            V,
            [(q, (q + 1) % n_, n_, n_) if 0 else (q, (q + 1) % n_, n_, q) for q in range(0)]
            or np.array([[0, 1, 2, 3]]),
            attr_mat("m2"),
            np.broadcast_to(lin((214, 220, 160)), V.shape),
            0.4,
        )
    V = []
    F = []
    C = []
    n = 0
    cl = [(0, 0.36, 0.40), (-0.42, 0.22, 0.32), (0.42, 0.22, 0.32), (-0.22, 0.55, 0.27), (0.24, 0.56, 0.27)]
    for cx, cy, cr in cl:
        cx += g.uniform(-0.04, 0.04)
        m = int(620 * cr)
        for i in range(m):
            z = 1 - (i + 0.5) / m * 1.15
            a = i * 2.39996
            s = math.sqrt(max(0, 1 - z * z))
            q = np.array([cx + cr * s * math.cos(a), cy + cr * s * math.sin(a), 0.2 + cr * z * 0.9])
            rr = g.uniform(0.034, 0.056)
            V.append(P1 * rr * (1 + 0.15 * g.normal(size=3)) + q + g.normal(0, 0.012, 3))
            F.append(F1 + n)
            n += len(P1)
            tn = np.clip(0.35 + 0.55 * z * 0 + g.normal(0, 0.3), 0, 1)
            c = lin((40, 86, 22)) * (1 - tn) + lin((104, 146, 48)) * tn
            c = c * (1 - 0.55 * (g.uniform() < 0.07)) + lin((92, 62, 20)) * 0.55 * (g.uniform() < 0.12)
            C.append(np.repeat((c * (0.55 + 0.45 * max(z, 0)))[None], len(P1), 0))
    mesh(
        "br",
        np.concatenate(V),
        np.concatenate(F),
        attr_mat("m", coat=0.15, sss=0.1, sr=(0.01, 0.02, 0.006)),
        np.clip(np.concatenate(C), 0, 1),
        0.45,
    )


def pineapple(v):
    X, Y = xx, yy + 1.02
    r = np.hypot(X, Y)
    t = ang(np.arctan2(Y, X) - math.pi / 2)
    sp = [0.42, 0.48, 0.38][v]
    f = np.minimum(np.minimum(1.78 - r, r - 0.52), (sp - np.abs(t)) * r)
    f = gf(np.where(f > 0, 1.0, -1.0), G * 0.016)
    d = D(f)
    fib = np.sin(t * (46 + v * 5) + 1.4 * n2(v, 0.05) + 3 * n2(v + 1, 0.2))
    C = mixc(
        np.broadcast_to(lin((252, 212, 72)), (G, G, 3)), lin((236, 166, 32)), 0.5 + 0.28 * fib + 0.25 * n2(v + 2, 0.06)
    )
    C = mixc(C, lin((254, 234, 150)), sm(1.1, 0.6, r) * 0.5)
    C = mixc(
        C, lin((176, 92, 22)), sm(0.09, 0.0, d + 0.02 * n2(v + 3, 0.04)) * 0.8 + sm(1.1, 2.2, n2(v + 4, 0.1)) * 0.6
    )
    slab(
        f,
        0.24,
        0.07,
        C,
        0.24,
        v,
        0.003,
        hf=0.016 * fib + 0.016 * n2(v + 5, 0.05),
        coat=0.55,
        sss=0.35,
        sr=(0.1, 0.07, 0.02),
    )


def feta(v):
    g = np.random.default_rng(v + 12)
    for i, (cx, cy, R) in enumerate([(-0.04, 0.1, 0.66), (0.54, -0.48, 0.27), (-0.52, -0.56, 0.22)][: 3 - (v == 1)]):
        a = np.sort(g.uniform(0, 0.6, 5 + v % 2) + np.arange(5 + v % 2) * 6.283 / (5 + v % 2))
        f = np.full((G, G), 9.0)
        for q in a:
            f = np.minimum(f, R * g.uniform(0.8, 1.02) - ((xx - cx) * math.cos(q) + (yy - cy) * math.sin(q)))
        f = f + 0.014 * n2(v + i, 0.05) + 0.004 * n2(v + i + 50, 0.02)
        fc = np.abs(n2(v + i + 7, 0.10))
        C = mixc(
            np.broadcast_to(lin((252, 247, 234)), (G, G, 3)),
            lin((236, 222, 190)),
            0.3 + 0.3 * n2(v + i + 3, 0.04) + 0.5 * sm(0.25, 0.0, fc),
        )
        C = mixc(C, lin((216, 166, 94)), sm(1.0, 2.2, n2(v + i + 5, 0.10)) * 0.65)
        slab(
            f,
            0.42 * R / 0.6,
            0.13,
            C,
            0.6,
            v + i,
            0.006,
            hf=0.07 * ((xx - cx) * math.cos(v * 2) + (yy - cy) * math.sin(v * 2))
            + 0.05 * np.clip(fc, 0, 1.2)
            + 0.02 * n2(v + i + 17, 0.04),
            coat=0.08,
            sss=0.3,
            sr=(0.05, 0.045, 0.035),
        )


def corn(v):
    g = np.random.default_rng(v + 3)
    for i in range(3):
        a = i * 2.094 + v * 0.6 + 0.5
        x, y = 0.42 * math.cos(a), 0.42 * math.sin(a)
        rot = a + g.uniform(-0.6, 0.6)
        P = P0
        q = np.sign(P) * np.abs(P) ** 0.72
        N = Noise(v * 5 + i)
        tp = 1 - 0.24 * q[:, 0]
        Q = q * np.array([0.44, 0.35, 0.24]) * np.stack([np.ones(len(q)), tp, tp], 1)
        Q[:, 2] -= 0.07 * np.exp(-((Q[:, 0] + 0.16) ** 2 + Q[:, 1] ** 2) / 0.02)
        Q *= (1 + 0.02 * N(P, 2.4))[:, None]
        C = mixc(
            np.broadcast_to(lin((254, 206, 48)), P.shape), lin((240, 160, 24)), 0.45 + 0.4 * N(P, 1.7) + 0.4 * q[:, 0]
        )
        C = mixc(C, lin((252, 234, 170)), sm(0.7, 1, q[:, 0]) * 0.8)
        C = mixc(C, lin((150, 82, 20)), sm(1.5, 2.3, N(P + 4, 2.4)) * 0.6)
        c, s = math.cos(rot), math.sin(rot)
        mesh(
            "k",
            np.stack([Q[:, 0] * c - Q[:, 1] * s + x, Q[:, 0] * s + Q[:, 1] * c + y, Q[:, 2] + 0.16], 1),
            F0,
            attr_mat("m", coat=0.7, coatr=0.06, sss=0.3, sr=(0.08, 0.05, 0.01)),
            np.clip(C, 0, 1),
            0.22,
        )


def catupiry(v):
    r = np.hypot(xx, yy * (1 + 0.10 * v)) * (1 + 0.035 * n2(v + 9, 0.22))
    t = np.arctan2(yy, xx)
    f = 0.82 * (1 + 0.03 * np.sin(t * 2 + v * 2) + 0.02 * np.sin(t * 3 + v)) - r
    d_ = 1 if v % 2 else -1
    tt = t + d_ * r * 8 + v * 2 + 0.35 * n2(v + 6, 0.2)
    sw = 0.5 + 0.5 * np.cos(tt)
    sw = sw**1.6
    C = mixc(
        np.broadcast_to(lin((246, 226, 180)), (G, G, 3)), lin((255, 248, 228)), 0.25 + 0.75 * sw + 0.12 * n2(v, 0.06)
    )
    C = mixc(C, lin((226, 166, 86)), sm(0.6, 2.4, n2(v + 2, 0.13) + 0.8 * sw - 0.4) * 0.55)
    C = mixc(C, lin((214, 150, 70)), sm(0.12, 0.0, f) * 0.45)
    slab(
        f,
        0.2,
        0.24,
        C,
        0.3,
        v,
        0.001,
        hf=0.10 * sw * sm(0.85, 0.3, r) + 0.20 * np.exp(-((r / 0.3) ** 2)),
        coat=0.5,
        coatr=0.1,
        sss=0.5,
        sr=(0.12, 0.09, 0.06),
    )


def palm(v):
    e = [1, 1.08, 0.94][v]
    r = np.hypot(xx * e, yy)
    t = np.arctan2(yy, xx)
    f = 0.8 * (1 + 0.018 * np.sin(t * 4 + v)) - r
    rg = np.sin(r * 31 + 0.5 * n2(v, 0.1) + v)
    C = mixc(
        np.broadcast_to(lin((250, 240, 212)), (G, G, 3)), lin((222, 200, 150)), 0.35 + 0.38 * rg + 0.2 * n2(v + 1, 0.05)
    )
    C = mixc(C, lin((206, 176, 112)), sm(0.05, 0.0, np.abs(r - 0.3 - 0.03 * np.sin(t * 2))) * 0.7)
    C = mixc(C, lin((196, 134, 64)), sm(0.09, 0.0, f) * 0.6 + sm(1.1, 2.2, n2(v + 4, 0.11)) * 0.55)
    slab(
        f,
        0.3,
        0.09,
        C,
        0.3,
        v,
        0.002,
        hf=0.014 * rg - 0.05 * sm(0.05, 0.0, np.abs(r - 0.3)),
        coat=0.4,
        sss=0.4,
        sr=(0.09, 0.07, 0.04),
    )


ALL = "pepperoni sausage bacon ham beef chicken mushroom onion pepper olive golive tomato broccoli pineapple feta corn catupiry palm".split()
if __name__ == "__main__":
    studio()
    setup(smp)
    camera(2.12 if sys.argv[4] != "x" else 2, res)
    for n in (ALL if sys.argv[4] == "all" else sys.argv[4].split(",")):
        for v in range(3):
            for o in [o for o in bpy.data.objects if o.type == "MESH"]:
                bpy.data.objects.remove(o)
            for m in list(bpy.data.materials):
                bpy.data.materials.remove(m)
            globals()[n](v)
            save(f"{out}/{n}_{v}.png")
        print("DONE", n, flush=True)
