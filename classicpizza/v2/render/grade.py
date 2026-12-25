"""Same finish as the film: gentle contrast, warm highlights, soft bloom, vignette. grade.py in out [quality] [size] [vig]"""

import sys, numpy as np
from PIL import Image, ImageFilter

a, b = sys.argv[1:3]
q = int(sys.argv[3]) if len(sys.argv) > 3 else 82
im = Image.open(a).convert("RGB")
if len(sys.argv) > 4 and int(sys.argv[4]):
    w = int(sys.argv[4])
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
vg = float(sys.argv[5]) if len(sys.argv) > 5 else 0.42
x = np.asarray(im).astype(np.float32) / 255
h, w = x.shape[:2]
bl = np.asarray(im.filter(ImageFilter.GaussianBlur(w / 60))).astype(np.float32) / 255
x = 1 - (1 - x) * (1 - np.clip(bl - 0.72, 0, 1) * 0.45)
l = x @ np.array([0.3, 0.59, 0.11], np.float32)
c = x * x * (3 - 2 * x)
x = x * 0.52 + c * 0.48
l = l[..., None]
x = l + (x - l) * 1.05
x = x * (np.array([1.02, 1.0, 0.955], np.float32) * l + np.array([0.985, 0.97, 0.975], np.float32) * (1 - l))
yy, xx = np.mgrid[-1 : 1 : h * 1j, -1 : 1 : w * 1j]
v = 1 - vg * np.clip(np.hypot(xx * 0.9, yy * 0.9) - 0.45, 0, 1) ** 1.5
x *= v[..., None]
x = np.clip(x, 0, 1)
o = Image.fromarray((x * 255 + 0.5).astype("uint8"))
o.save(b, **({"quality": q, "method": 6} if b.endswith("webp") else {"quality": q} if b.endswith("jpg") else {}))
