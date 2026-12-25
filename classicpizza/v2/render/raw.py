"""Before the oven: pale dough, sauce and freshly grated mozzarella. raw.py out res samples sauce..."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sys

sys.path.insert(0, ROOT + "/v2/render")
from lab import *

out, res, smp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
SM = 0.7
SAU = {
    "tomato": ((128, 18, 5), (190, 52, 14), 0.24),
    "alfredo": ((236, 214, 166), (250, 238, 208), 0.3),
    "pesto": ((62, 84, 20), (126, 140, 44), 0.34),
    "bbq": ((74, 20, 8), (128, 44, 16), 0.2),
    "garlic": ((214, 164, 76), (240, 206, 130), 0.24),
}
N = 1300


def field(R, sauce, cheese, seed=7):
    W = 1.06 * R
    y, x = np.mgrid[-W : W : N * 1j, -W : W : N * 1j]
    r0 = np.hypot(x, y)
    th = np.arctan2(y, x)
    px = N / (2 * W)
    g = np.random.default_rng(seed)

    def nz(s, k=0):  # noise with feature size s (units), unit variance
        q = np.random.default_rng(seed * 100 + k).normal(0, 1, (N, N))
        q = gf(q, s * px, mode="wrap")
        return q / q.std()

    rim = R * (
        1
        + 0.0045 * np.sin(th * 5 + 1)
        + 0.004 * np.sin(th * 9 + 2.2)
        + 0.0025 * np.sin(th * 17 + 0.4)
        + 0.002 * np.sin(th * 31)
    )
    d = rim - r0  # distance in from the edge
    wv = 0.012 * np.sin(th * 7 + 0.8) + 0.01 * np.sin(th * 13 + 2) + 0.007 * np.sin(th * 23 + 1) + 0.006 * nz(0.03, 1)
    # crust: a low, puffy, pan-baked edge
    e = 0.085
    puff = np.where(d < e, np.sqrt(np.clip(1 - ((d - e * 0.52) / (e * 0.56)) ** 2, 0, 1)), 0)
    inner = 0.022 * sm(0.0, 0.1, d)
    H = np.where(d < e * 0.52, 0.052 * puff, np.maximum(0.052 * puff, 0) * 1)
    H = np.maximum(H, inner) + 0.002 * nz(0.012, 2) * sm(0, 0.02, d) + 0.0045 * nz(0.05, 3) * sm(0.0, 0.03, d)
    gold = lin((238, 212, 162))
    deep = lin((222, 188, 132))
    pale = lin((248, 230, 194))
    C = mixc(
        mixc(gold, deep, sm(-0.2, 1.6, nz(0.035, 4) + 0.35 * nz(0.01, 5))), pale, 0.55 * sm(0.2, 1.8, -nz(0.05, 6))
    )
    C = mixc(C, deep * 0.8, sm(0.028, 0.0, d) * 0.6)
    Rg = np.full((N, N), 0.42) - 0.08 * sm(0, 1.5, nz(0.03, 4))
    # sauce, a little past where the cheese stops
    ds = d - 0.07 - wv * 0.8
    s = sm(0, 0.014, ds)
    a, b, sr = SAU[sauce]
    sn = nz(0.012, 11) + 0.8 * nz(0.035, 12) + 0.4 * nz(0.005, 13)
    SC = mixc(lin(a), lin(b), 0.5 + 0.3 * sn)
    if sauce == "pesto":
        SC = mixc(SC, lin((30, 52, 12)), sm(0.6, 1.6, nz(0.006, 14)))
        SC = mixc(SC, lin((206, 196, 96)), sm(1.1, 2, nz(0.02, 15)) * 0.7)
    if sauce == "tomato":
        SC = mixc(SC, lin((92, 60, 18)), sm(2.3, 2.7, nz(0.0035, 16)) * 0.8)
    if sauce == "garlic":
        SC = mixc(SC, lin((252, 236, 190)), sm(1.4, 1.9, nz(0.007, 17)))
        SC = mixc(SC, lin((74, 92, 30)), sm(2.3, 2.6, nz(0.004, 18)))
    if sauce == "alfredo":
        SC = mixc(SC, lin((80, 76, 50)), sm(2.55, 2.75, nz(0.003, 19)))
    C = mixc(C, SC, s)
    H = H + s * (0.004 + 0.0022 * sn)
    Rg = Rg * (1 - s) + s * sr
    # cheese: many melted pieces running into one another
    m = np.zeros((N, N))
    cnt = int({"light": 190, "regular": 330, "extra": 560}[cheese] * R * R)
    for i in range(cnt):
        q = R * 0.9 * math.sqrt((i + 0.5) / cnt) + g.normal(0, 0.03)
        t = i * 2.39996 + g.normal(0, 0.35)
        cx, cy = q * math.cos(t), q * math.sin(t)
        u, v = g.uniform(0.035, 0.075), g.uniform(0.022, 0.045)
        an = g.uniform(0, 3.14)
        W_ = 0.17
        i0, i1 = [int(np.clip((k + W) * px, 0, N)) for k in (cy - W_, cy + W_)]
        j0, j1 = [int(np.clip((k + W) * px, 0, N)) for k in (cx - W_, cx + W_)]
        X = x[i0:i1, j0:j1] - cx
        Y = y[i0:i1, j0:j1] - cy
        U = (X * math.cos(an) + Y * math.sin(an)) / u
        Vv = (-X * math.sin(an) + Y * math.cos(an)) / v
        m[i0:i1, j0:j1] += np.exp(-(U * U + Vv * Vv) * 0.8)
    m = m + 0.10 * nz(0.012, 21) + 0.13 * nz(0.03, 22)
    edge = sm(0.045, 0.075, d + wv)
    cv = {"light": (0.44, 0.66), "regular": (0.13, 0.34), "extra": (0.0, 0.06)}[cheese]
    cov = sm(*cv, m) * 0
    body = np.clip(m, 0, 2.2)
    H = H + cov * (0.008 + 0.016 * np.tanh(body * 0.9) + 0.0022 * nz(0.01, 23) + 0.004 * nz(0.028, 24))
    cream = lin((248, 222, 166))
    mel = lin((238, 184, 88))
    oil = lin((216, 122, 30))
    CC = mixc(mel, cream, sm(0.55, 1.5, body + 0.25 * nz(0.02, 25)))
    CC = mixc(CC, oil, 0.95 * sm(-0.1, 1.3, nz(0.05, 26) + 0.55 * nz(0.014, 27)) * sm(1.9, 0.7, body))
    if sauce in ("pesto", "bbq", "tomato"):
        CC = mixc(CC, CC * lin(SAU[sauce][1]) / lin(SAU[sauce][1]).max() * 1.05, 0.30 * sm(0.95, 0.3, body))
    # blisters and toasted spots
    br = np.zeros((N, N))
    bh = np.zeros((N, N))
    for i in range(int(430 * R * R)):
        q = R * 0.93 * math.sqrt(g.uniform(0, 1))
        t = g.uniform(0, 6.283)
        cx, cy = q * math.cos(t), q * math.sin(t)
        cl = 0.5 + 0.5 * math.sin(cx * 7 + 1.3) * math.sin(cy * 6 + 0.4)
        if g.uniform() > 0.25 + 0.75 * cl:
            continue
        u = g.lognormal(math.log(0.0125), 0.45)
        W_ = u * 4
        i0, i1 = [int(np.clip((k + W) * px, 0, N)) for k in (cy - W_, cy + W_)]
        j0, j1 = [int(np.clip((k + W) * px, 0, N)) for k in (cx - W_, cx + W_)]
        X = x[i0:i1, j0:j1] - cx
        Y = y[i0:i1, j0:j1] - cy
        q2 = np.hypot(X, Y * g.uniform(0.75, 1.3)) / u
        bh[i0:i1, j0:j1] = np.maximum(bh[i0:i1, j0:j1], np.clip(1 - q2**2, 0, 1) ** 0.7 * u * 0.42)
        br[i0:i1, j0:j1] = np.maximum(br[i0:i1, j0:j1], sm(1.45, 0.55, q2) * g.uniform(0.35, 1))
    br = br * (1 + 0.35 * nz(0.004, 28) + 0.25 * nz(0.009, 29))
    br = np.clip(br + 0.8 * sm(0.75, 2.0, nz(0.045, 30) + 0.5 * nz(0.009, 31)), 0, 1.2)
    toast = sm(0.2, 0.05, d + wv) * (0.62 + 0.4 * nz(0.018, 32))
    br = np.clip(np.maximum(br, toast), 0, 1.15)
    H = H + cov * bh
    CC = mixc(CC, lin((214, 122, 34)), sm(0.08, 0.5, br) * 0.9)
    CC = mixc(CC, lin((150, 68, 16)), sm(0.5, 0.95, br) * 0.88)
    CC = mixc(CC, lin((84, 36, 12)), sm(0.92, 1.2, br) * 0.75)
    C = mixc(C, CC, cov)
    Rg = Rg * (1 - cov) + cov * np.clip(
        0.25 - 0.1 * sm(0.0, 1.6, nz(0.045, 26)) + 0.18 * sm(0.3, 0.9, br) + 0.03 * nz(0.008, 33), 0.12, 0.7
    )
    H = np.where(d > 0, H, 0)
    H *= sm(-0.0005, 0.012, d) ** 0.5
    return x, y, d, H, np.clip(C, 0, 1), Rg, W


def surface(R, sauce, cheese):
    x, y, d, H, C, Rg, W = field(R, sauce, cheese)
    k = 2
    xs, ys, hs, ds = [a[::k, ::k] for a in (x, y, H, d)]
    n = xs.shape[0]
    V = np.stack([xs, ys, hs + 0.012], -1).reshape(-1, 3)
    I = np.arange(n * n).reshape(n, n)
    F = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4)
    keep = (ds.ravel()[F] > -0.0015).all(1)
    m = pbr("pz", sss=0.18, sr=(0.03, 0.015, 0.006), coat=0.35, coatr=0.1)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.5 / W, 0.5 / W, 1)
    mp.inputs["Location"].default_value = (0.5, 0.5, 0)
    nt.links.new(tc.outputs["Object"], mp.inputs[0])
    for a, s in ((C, "Base Color"), (Rg, "Roughness"), (H, "h")):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = image(s, a)
        t.interpolation = "Cubic"
        t.extension = "EXTEND"
        nt.links.new(mp.outputs[0], t.inputs[0])
        if s == "h":
            bp = nt.nodes.new("ShaderNodeBump")
            bp.inputs["Distance"].default_value = 1
            bp.inputs["Strength"].default_value = 0.55
            nt.links.new(t.outputs[0], bp.inputs["Height"])
            nt.links.new(bp.outputs[0], b.inputs["Normal"])
        else:
            nt.links.new(t.outputs[0], b.inputs[s])
    return mesh("pizza", V, F[keep], m)


def lathe(prof, m, n=200):
    k = len(prof)
    a = np.arange(n) * 2 * np.pi / n
    V = np.array([(r * c, r * s, z) for c, s in zip(np.cos(a), np.sin(a)) for r, z in prof])
    F = [
        (i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + j + 1, i * k + j + 1)
        for i in range(n)
        for j in range(k - 1)
    ]
    return mesh("l", V, F, m)


def shreds(n=3000, seed=5):
    g = np.random.default_rng(seed)
    k, q = 8, 7
    A = np.arange(q) * 2 * np.pi / q
    V = []
    F = []
    C = []
    for i in range(n):
        r = 0.885 * math.sqrt(g.uniform())
        t = g.uniform(0, 6.283)
        cx, cy = r * math.cos(t), r * math.sin(t)
        L = g.uniform(0.055, 0.13)
        a = g.uniform(0, 6.283)
        cv = g.normal(0, 7)
        tilt = g.normal(0, 0.12)
        w = g.uniform(0.0046, 0.0066)
        z0 = 0.034 + g.uniform(0, 0.028)
        u = np.linspace(-0.5, 0.5, k) * L
        th = a + cv * u
        px = np.cumsum(np.cos(th)) * L / k
        py = np.cumsum(np.sin(th)) * L / k
        px -= px.mean()
        py -= py.mean()
        pz = z0 + u * tilt
        rad = w * np.array([0.5] + [1] * (k - 2) + [0.5])
        nx, ny = -np.sin(th), np.cos(th)
        b = i * k * q
        P = np.stack(
            [
                (px + cx)[:, None] + rad[:, None] * np.cos(A) * nx[:, None],
                (py + cy)[:, None] + rad[:, None] * np.cos(A) * ny[:, None],
                pz[:, None] + rad[:, None] * np.sin(A) * 0.8,
            ],
            -1,
        ).reshape(-1, 3)
        V.append(P)
        I = np.arange(k * q).reshape(k, q) + b
        J = np.roll(I, -1, 1)
        F.append(np.stack([I[:-1], J[:-1], J[1:], I[1:]], -1).reshape(-1, 4))
        c = lin((252, 240, 208)) * g.uniform(0.9, 1.03)
        C.append(np.repeat(c[None], k * q, 0))
    mesh(
        "sh",
        np.concatenate(V),
        np.concatenate(F),
        attr_mat("sm", sss=0.3, sr=(0.02, 0.015, 0.01), coat=0.1),
        np.clip(np.concatenate(C), 0, 1),
        0.45,
    )


if __name__ == "__main__":
    studio()
    setup(smp)
    camera(2.06, res)
    for sa in sys.argv[4:]:
        for o in [o for o in bpy.data.objects if o.type == "MESH"]:
            bpy.data.objects.remove(o)
        surface(1, sa, "light")
        shreds()
        save(f"{out}/raw_{sa}.png")
        print("DONE raw", sa, flush=True)
