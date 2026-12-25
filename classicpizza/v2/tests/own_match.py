"""own_match.py name [wide|tall] [calm] : after own.js, compares what was on screen with the film's own pictures: right picture at the right moment, right colours."""

import json, sys, subprocess, numpy as np

name, m = sys.argv[1], (sys.argv[2:] + ["tall"])[0]
R = __file__.rsplit("/v2/", 1)[0]
f = f'{R}/v2/dist/intro-{m}{"-calm" if "calm" in name else ""}.mp4'
raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", f, "-vf", "scale=54:96:flags=area,format=rgb24", "-f", "rawvideo", "-"],
    capture_output=True,
).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, 96, 54, 3).astype(float)
bad = 0
for t, p in json.load(open(f"{R}/scratch/own/{name}.json")):
    a = np.array(p, float).reshape(96, 54, 3)
    e = np.abs(V - a).mean((1, 2, 3))
    k = int(e.argmin())
    w = int(t * 24 + 0.1)
    # the best match may sit a picture away; a still picture matches its neighbours equally well
    c = np.abs((a - V[k]).mean((0, 1))).max()
    ok = (
        min(e[max(0, w - 1) : w + 2]) < e[k] + 1.5 and e[k] < 18 and c < 5
    )  # shrinking a brick wall costs up to 15, for a normal video too
    bad += not ok
    print(
        "ok  " if ok else "FAIL",
        f"at {t:.2f} s expected picture {w}, closest {k}, difference {e[k]:.1f} of 255, colour shift",
        np.round((a - V[k]).mean((0, 1)), 1),
    )
print(name, "all right" if not bad else f"{bad} wrong")
sys.exit(bad > 0)
