# Crisp, print-size versions of the real logo and the site's own pizza for the 3D scene
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageFilter

S = ROOT + "/scratch/"
l = Image.open(ROOT + "/assets/logo.png").convert("RGBA")
W, H = l.size
K = 8
big = l.resize((W * K, H * K), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3.2))
a = np.asarray(big).astype(float)
pal = np.array([[235, 0, 0], [0, 46, 114], [255, 255, 255]], float)
d = ((a[..., None, :3] - pal) ** 2).sum(-1)
w = np.exp(-d / (2 * 28**2))
w /= w.sum(-1, keepdims=True) + 1e-9
rgb = (w[..., None] * pal).sum(-2)
al = np.clip((a[..., 3] - 128) / 40 + 0.5, 0, 1) * 255
im = Image.fromarray(np.dstack([rgb, al]).astype("uint8"), "RGBA").resize((W * 5, H * 5), Image.LANCZOS)
im.save("logo_big.png")
p = Image.open(S + "cp/pizza2.webp").convert("RGBA")
q = np.asarray(p).astype(float)
n = q.shape[0]
# bleed crust colour outward so the 3D rim has no dark edge
yy, xx = np.mgrid[0:n, 0:n]
u = (xx - n / 2 + 0.5) / (n / 2)
v = (yy - n / 2 + 0.5) / (n / 2)
r = np.hypot(u, v)
k = np.minimum(1, 0.955 / np.maximum(r, 1e-6))
sx = np.clip((u * k + 1) * n / 2, 0, n - 1).astype(int)
sy = np.clip((v * k + 1) * n / 2, 0, n - 1).astype(int)
Image.fromarray(q[sy, sx, :3].astype("uint8")).save("pizza_col.png")
o = Image.new("RGB", (W * 5, H * 5), (240, 236, 226))
o.paste(im, (0, 0), im)
o.save(S + "site/A.png")
print(im.size, n)
