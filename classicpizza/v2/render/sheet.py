import sys
from PIL import Image

out, cols, sz, *fs = sys.argv[1:]
cols = int(cols)
sz = int(sz)
o = Image.new("RGB", (cols * sz, -(-len(fs) // cols) * sz), (214, 160, 86))
for i, f in enumerate(fs):
    a = Image.open(f).convert("RGBA").resize((sz, sz))
    o.paste(a, (i % cols * sz, i // cols * sz), a)
o.save(out)
