"""Shared timing for the chef, the peel and the pizza, so every script agrees on where things are."""

import math, numpy as np

PULL = 1.06
PR = 0.2
TX, TY, CZ = 0.0, 3.4, 0.96
FPS = 24
END = 152


def spline(ts, vs, t):
    ts = np.array(ts, float)
    vs = np.array(vs, float)
    n = len(ts)
    h = np.diff(ts)
    A = np.eye(n)
    r = np.zeros(n)
    for i in range(1, n - 1):
        A[i, i - 1 : i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
        r[i] = 6 * ((vs[i + 1] - vs[i]) / h[i] - (vs[i] - vs[i - 1]) / h[i - 1])
    A[-1, -2:] = h[-1], 2 * h[-1]
    r[-1] = 6 * (0 - (vs[-1] - vs[-2]) / h[-1])
    A[0, :2] = 2 * h[0], h[0]
    r[0] = 6 * (vs[1] - vs[0]) / h[0]
    m = np.linalg.solve(A, r)
    t = min(max(t, ts[0]), ts[-1])
    i = min(int(np.searchsorted(ts, t, "right") - 1), n - 2)
    a, b = ts[i + 1] - t, t - ts[i]
    return float(
        m[i] * a**3 / (6 * h[i])
        + m[i + 1] * b**3 / (6 * h[i])
        + (vs[i] / h[i] - m[i] * h[i] / 6) * a
        + (vs[i + 1] / h[i] - m[i + 1] * h[i] / 6) * b
    )


def ease(a, b, t):
    t = min(max((t - a) / (b - a), 0), 1)
    return t * t * t * (t * (6 * t - 15) + 10)


# time     in oven      pulled    clear     swing     over counter  touch
TS = [0, 2.55, 2.95, 3.45, 3.85, 4.25, 4.7, 4.98]


def peel_state(t):
    x = spline(TS, [-0.03, -0.03, -0.04, -0.10, -0.20, -0.16, -0.01, 0], t)
    y = spline(TS, [5.29, 5.29, 5.2, 4.70, 4.30, 3.86, TY + 0.03, TY], t)
    z = spline(TS, [0.994, 0.994, 1.0, 1.045, 1.10, 1.10, 1.02, CZ + 0.025], t)
    ha = math.radians(spline(TS, [-68, -68, -66, -46, -4, 44, 84, 90], t))
    out = pull(t)
    x += out * PULL * math.cos(ha)
    y += out * PULL * math.sin(ha)
    z += ease(5.5, 5.95, t) * 0.1
    return x, y, z, ha, 0.0


def pull(t):
    return ease(5.0, 5.95, t)


def pizza_state(t):
    # the front edge meets the pan first; the back rides the blade until it slips out, then settles
    x, y, z, ha, _ = peel_state(min(t, 5.0))
    if t <= 5.0:
        return x, y, z + 0.001, ha, 0.0
    h = CZ + 0.0255
    z0 = CZ + 0.0045
    e = pull(t) * PULL - 0.225
    if e >= 0.2:
        k = min(1, (t - T_OFF) / 0.09)
        m = (h - z0) / 0.4 * (1 - k * k)
        return x, y, z0 + m * 0.2, ha, math.atan(m)
    m = min(math.tan(math.radians(3.2)), (h - z0) / max(e + 0.2, 1e-4)) * ease(-0.225, -0.12, e)
    return x, y, h - m * max(e, -0.2), ha, math.atan(m)


T_OFF = next(5 + i / 1000 for i in range(1000) if pull(5 + i / 1000) * PULL - 0.225 >= 0.2)
GRIP = 0.405  # distance from pizza centre to the fist


def body_state(t):
    ph = spline(TS, [-138, -138, -134, -112, -72, -34, -6, 0], t)
    x = spline(TS, [0.40, 0.40, 0.41, 0.44, 0.44, 0.36, 0.24, 0.21], t)
    y = spline(TS, [4.42, 4.42, 4.42, 4.40, 4.42, 4.40, 4.31, 4.28], t)
    lean = spline(TS, [25, 25, 23, 13, 8, 12, 24, 26], t) - ease(5.1, 5.9, t) * 22
    return x, y + ease(5.1, 5.95, t) * 0.27, math.radians(ph), math.radians(lean)
