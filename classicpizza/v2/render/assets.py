"""Turns the finished renders into the small pictures the page uses. Safe to run again at any time."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import os, glob, subprocess, sys
from PIL import Image

R = ROOT + "/v2/render/out/"
M = ROOT + "/v2/site/media/"
G = ROOT + "/v2/render/grade.py"
FL = ROOT + "/film/graded2/"
os.makedirs(M, exist_ok=True)
new = lambda s, d: not os.path.exists(d) or os.path.getmtime(s) > os.path.getmtime(d)


def grade(s, d, q, w=0, v=0.42):
    if os.path.exists(s) and new(s, d):
        subprocess.run([sys.executable, G, s, d, str(q), str(w), str(v)], check=True)


N = "pepperoni sausage bacon ham beef chicken mushroom onion pepper olive golive tomato broccoli pineapple feta corn catupiry palm".split()
if "--tops" in sys.argv or not os.path.exists(M + "tops.webp"):
    o = Image.new("RGBA", (720, 240 * len(N)))
    for j, n in enumerate(N):
        for i in range(3):
            o.paste(Image.open(f"{R}tops/{n}_{i}.png").convert("RGBA"), (i * 240, j * 240))
    o.save(M + "tops.webp", quality=84, method=6, alpha_quality=90)
for p in glob.glob(R + "base/*.png"):
    d = M + os.path.basename(p)[:-4] + ".webp"
    if new(p, d):
        Image.open(p).save(d, quality=80, method=6, alpha_quality=88)
for k in ("order", "pan", "oven", "box", "door"):
    grade(R + f"track/{k}.png", M + f"t-{k}.webp", 80)
for p in sorted(glob.glob(R + "mouse/m_*.png")):
    grade(p, M + "m%d.webp" % int(p[-6:-4]), 74, 680, 0.3)
for n, q in (("wood", 62), ("brick", 58)):
    if os.path.exists(R + f"tex/{n}.png"):
        grade(R + f"tex/{n}.png", M + n + ".webp", q, 0, 0)
for n, s, box, w in (("front-wide", "wide_0001", None, 1920), ("front-tall", "tall_0001", (0, 330, 1080, 1720), 1000)):
    d = M + n + ".webp"
    if not os.path.exists(d):
        i = Image.open(FL + s + ".png").convert("RGB")
        i = i.crop(box) if box else i
        i.thumbnail((w, 9999))
        i.save(d, quality=76, method=6)
print(len(os.listdir(M)), "files", sum(os.path.getsize(M + f) for f in os.listdir(M)) // 1024, "KB")
