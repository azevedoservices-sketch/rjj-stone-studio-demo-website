import sys
from PIL import Image

a = [Image.open(p).convert("RGB") for p in sys.argv[3:]]
k = int(sys.argv[2])
w, h = a[0].size
o = Image.new("RGB", (k * (w + 8), ((len(a) - 1) // k + 1) * (h + 8)))
for i, x in enumerate(a):
    o.paste(x, (i % k * (w + 8), i // k * (h + 8)))
o.thumbnail((2000, 2000))
o.save(sys.argv[1])
