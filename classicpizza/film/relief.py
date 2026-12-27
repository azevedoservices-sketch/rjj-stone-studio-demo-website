"""Gives the photographed pizza real depth. Every tomato, garlic clove and piece of steak was marked on the photo by eye; olives are found by colour.
usage: python3 relief.py  ->  relief.npy (metres, bottom row first, for a pizza of radius .2 m)"""

import cv2, numpy as np, os, sys

H = os.path.dirname(os.path.abspath(__file__)) + "/"
im = cv2.imread(H + "pizza_col.png").astype(np.float32) / 255
n = im.shape[0]
yy, xx = np.mgrid[:n, :n].astype(np.float32)
r = np.hypot(xx - n / 2, yy - n / 2) / (n / 2)
# centre x, y, half width, half height, turn (degrees)
TOM = [
    (375, 130, 28, 33),
    (666, 106, 31, 27),
    (366, 283, 44, 50),
    (547, 200, 32, 27),
    (624, 308, 35, 45),
    (803, 213, 27, 22),
    (166, 310, 30, 28),
    (438, 465, 36, 41),
    (122, 497, 34, 41),
    (874, 418, 37, 48),
    (868, 602, 24, 36),
    (337, 632, 28, 45, 20),
    (455, 688, 42, 58),
    (578, 742, 45, 46),
    (648, 607, 36, 36),
]
CRE = [
    (522, 90, 33, 31),
    (547, 350, 46, 58),
    (186, 466, 39, 47),
    (237, 383, 41, 43),
    (780, 365, 41, 45),
    (692, 365, 33, 40),
    (314, 515, 46, 51),
    (373, 728, 38, 56),
    (765, 185, 28, 22),
    (710, 180, 35, 28),
    (640, 166, 19, 37, -15),
]
# sliced thin, lying almost flat
LOW = [
    (808, 562, 42, 38),
    (733, 590, 30, 42),
    (600, 555, 38, 45),
    (795, 490, 30, 45),
]
STK = [
    (428, 88, 44, 30),
    (263, 185, 39, 46),
    (723, 137, 28, 29),
    (612, 230, 48, 42),
    (480, 221, 28, 39),
    (803, 270, 42, 32),
    (98, 362, 54, 31),
    (128, 412, 19, 24),
    (575, 440, 43, 49),
    (497, 543, 39, 41),
    (715, 430, 42, 40),
    (692, 515, 29, 50),
    (682, 645, 29, 54, -10),
    (533, 703, 36, 53, 15),
    (172, 612, 36, 80, 20),
    (275, 728, 54, 52),
    (662, 862, 47, 41),
    (76, 470, 25, 31),
    (392, 418, 25, 25),
    (302, 325, 19, 33),
]


def ell(q):
    x, y, a, b = q[:4]
    t = np.radians(q[4] if len(q) > 4 else 0)
    u, v = xx - x, yy - y
    return np.hypot((u * np.cos(t) + v * np.sin(t)) / a, (-u * np.sin(t) + v * np.cos(t)) / b)


lum = im @ np.array([0.11, 0.59, 0.30], np.float32)
dark = cv2.GaussianBlur((cv2.GaussianBlur(im.max(2), (0, 0), 1.5) < 0.46).astype(np.float32), (0, 0), 1.5)
G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
Z = np.zeros((n, n), np.float32)
for q in TOM:
    e = ell(q)
    Z = np.maximum(Z, 0.0098 * (min(q[2:4]) / 42) ** 0.5 * np.sqrt(np.clip(1 - e**2.4, 0, 1)))
for q in CRE:
    e = ell(q)
    Z = np.maximum(Z, 0.0068 * (min(q[2:4]) / 42) ** 0.5 * np.sqrt(np.clip(1 - e**2.2, 0, 1)))
for q in LOW:
    e = ell(q)
    Z = np.maximum(Z, 0.0030 * np.sqrt(np.clip(1 - e**4, 0, 1)))
stk = np.zeros_like(Z)
for q in STK:
    e = ell(q)
    w = np.clip((1.08 - e) / 0.16, 0, 1)
    m = G((G(dark, 3) > 0.35).astype(np.float32), 2.2) * w
    stk = np.maximum(stk, w)
    Z = np.maximum(Z, m * (0.0098 + 0.016 * np.clip(G(lum, 1.5) - G(lum, 18), -0.12, 0.16)))
# olives: what is still dark
m = ((dark > 0.5) & (stk < 0.05) & (r < 0.88)).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
Z = np.maximum(Z, 0.0058 * np.sqrt(np.clip(1 - (1 - np.clip(d / 8, 0, 1)) ** 2, 0, 1)))
# melted cheese: soft swells and small blisters between the toppings
R = np.random.default_rng(2)
nz = lambda s: (lambda a: a / np.abs(a).max())(G(R.normal(size=(n, n)).astype(np.float32), s))
ch = 0.0022 * nz(22) + 0.0016 * nz(9) + np.clip(G(lum, 2) - G(lum, 13), -0.2, 0.2) * 0.006
free = 1 - np.clip(Z / 0.003, 0, 1)
Z = G(Z, 1.5) + ch * (0.35 + 0.65 * free)
Z *= np.clip((0.975 - r) / 0.05, 0, 1)
np.save(H + "relief.npy", Z[::-1].astype(np.float32))
print("highest topping %.1f mm" % (Z.max() * 1e3))
if len(sys.argv) > 1:
    cv2.imwrite(
        sys.argv[1],
        np.concatenate(
            [
                (im * 255).astype(np.uint8),
                cv2.cvtColor(
                    (np.clip((Z + 0.002) / (Z.max() + 0.002), 0, 1) * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR
                ),
            ],
            1,
        ),
    )
