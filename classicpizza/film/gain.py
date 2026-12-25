import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import cv2, json, numpy as np, sys

T = ROOT + "/scratch/"
L = lambda s: np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
f = cv2.imread(T + "x/wide_0146.png").astype(np.float32) / 255
h = cv2.imread(T + "hero_d.png").astype(np.float32) / 255
H, W = f.shape[:2]
c = json.load(open("calib.json"))["wide"]
N = 400
S = N * 0.45


def patch(im, x, y, r):
    k = S / r
    return cv2.warpAffine(
        im,
        np.float32([[k, 0, N / 2 - x * k], [0, k, N / 2 - y * k]]),
        (N, N),
        flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC,
    )


a, b = patch(f, c["x"] * W, c["y"] * H, c["r"] * W), patch(h, 1058.4 * 2, 440.48 * 2, 329.28 * 2)
yy, xx = np.mgrid[:N, :N] - N / 2
rr = np.hypot(xx, yy)
ang = np.degrees(np.arctan2(yy, xx))
m = (rr < S * 0.88) & ~((ang > 120) & (ang < 180))
A, B = L(a[m]), L(b[m])
g = np.array(json.load(open("pgain.json")) if len(sys.argv) < 2 else [0.6] * 3)
q = (B.mean(0) / A.mean(0))[::-1]
print(
    "film",
    (a[m].mean(0)[::-1] * 255).round(),
    "site",
    (b[m].mean(0)[::-1] * 255).round(),
    "ratio",
    q.round(3),
    "rms diff",
    np.sqrt(((a[m] - b[m]) ** 2).mean()).round(3),
)
json.dump((g * q).clip(0.05, 1.2).round(4).tolist(), open("pgain.json", "w"))
print(open("pgain.json").read())
cv2.imwrite(T + "g.png", (np.concatenate([a, b], 1) * 255).astype(np.uint8))
