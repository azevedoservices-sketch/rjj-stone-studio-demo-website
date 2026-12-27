"""Synthesised restaurant sound, timed to the film. No samples, no music, nothing licensed.
sound.py out.wav [--calm] [--pull]     --calm: the cut for Reduce Motion, --pull: version 2, which ends with the cheese pull
"""

import numpy as np, wave, sys

SR = 44100
D = 7.2
n = int(SR * D)
t = np.arange(n) / SR
rng = np.random.default_rng(2)
out = np.zeros((n, 2))


def band(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4))
    return np.fft.irfft(X, len(x))


def noise(sec):
    return rng.normal(size=int(sec * SR))


def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    m = min(len(sig), n - i)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    out[i : i + m, 0] += sig[:m] * gain * l
    out[i : i + m, 1] += sig[:m] * gain * r


def env(sec, a, r):
    k = np.arange(int(sec * SR)) / SR
    return np.minimum(k / a, 1) * np.exp(-np.maximum(k - a, 0) / r)


def smooth(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


norm = lambda x: x / np.abs(x).max()
# street outside, then the room opening up as the doors part
street = norm(band(noise(D), 60, 420))
put(street * (1 - 0.85 * smooth(0.4, 1.7, t)), 0, 0.05)
room = norm(band(noise(D), 180, 1500))
swell = 1 + 0.35 * np.sin(2 * np.pi * 0.7 * t) * np.sin(2 * np.pi * 0.23 * t + 1)
put(room * swell * (0.18 + 0.82 * smooth(0.4, 1.7, t)), 0, 0.055)
# muffled voices: vowel-like bands with syllable rhythm, never words
for k in range(6):
    f0 = rng.uniform(95, 210)
    vib = np.cumsum(f0 * (1 + 0.05 * np.sin(2 * np.pi * rng.uniform(0.6, 1.6) * t + k))) / SR
    src = sum(np.sin(2 * np.pi * vib * h) / h for h in range(1, 14))
    v = band(src, rng.uniform(280, 420), rng.uniform(700, 1000))
    syl = np.clip(np.sin(2 * np.pi * rng.uniform(2.4, 3.8) * t + rng.uniform(0, 6)), 0, 1) ** 0.7 * np.clip(
        np.sin(2 * np.pi * rng.uniform(0.25, 0.5) * t + rng.uniform(0, 6)) + 0.4, 0, 1
    )
    put(
        norm(v * syl) * smooth(0.6, 1.9, t) * (1 - 0.45 * smooth(1.9, 2.5, t) * (1 - smooth(3.8, 4.6, t))),
        0,
        0.016,
        rng.uniform(-0.8, 0.8),
    )
# oven: low burner hum plus roar as the camera nears it
hum = np.sin(2 * np.pi * 58 * t) + 0.4 * np.sin(2 * np.pi * 116 * t)
fire = norm(band(noise(D), 90, 700))
put((hum * 0.25 + fire) * smooth(1.0, 2.3, t) * (1 - 0.72 * smooth(3.6, 4.7, t)), 0, 0.095)
# the calm cut (--calm) has no doors, no dive and no peel, so none of their sounds
every = put
put = (lambda *a: None) if "--calm" in sys.argv else every
# little bell on the door
for at, g in ((0.55, 1.0), (0.69, 0.6), (0.92, 0.35)):
    k = np.arange(int(2.2 * SR)) / SR
    b = sum(
        a * np.sin(2 * np.pi * f * k) * np.exp(-k / d)
        for f, a, d in ((2093, 1, 0.5), (4186 * 1.003, 0.45, 0.28), (5610, 0.3, 0.18), (7930, 0.16, 0.1))
    )
    put(b, at, 0.05 * g, 0.15)
# doors: latch, soft wood creak, air
put(norm(band(noise(0.05), 900, 5000)) * env(0.05, 0.001, 0.008), 0.40, 0.14)
put(norm(band(noise(0.12), 80, 420)) * env(0.12, 0.002, 0.03), 0.41, 0.28)
k = np.arange(int(1.1 * SR)) / SR
ck = np.sign(np.sin(2 * np.pi * np.cumsum(38 + 22 * np.sin(np.pi * k / 1.1)) / SR)) * 0.5 + 0.5
cr = band(np.diff(ck, prepend=0) * 6, 350, 2200)
put(norm(cr) * np.sin(np.pi * k / 1.1) ** 2, 0.52, 0.035, -0.2)
put(norm(band(noise(1.4), 120, 900)) * np.sin(np.pi * np.arange(int(1.4 * SR)) / (1.4 * SR)) ** 2, 0.46, 0.06)
put(norm(band(noise(0.2), 60, 260)) * env(0.2, 0.003, 0.05), 1.72, 0.12)
# the dive through the door to the oven: air rushing past, brighter as it peaks, crossing from left to right
k = np.linspace(0, 1, int(1.55 * SR))
lift = np.sin(np.pi * k**0.82) ** 2.2
low, high = norm(band(noise(1.55), 70, 420)), norm(band(noise(1.55), 500, 2600))
for ch, side in ((-0.5, 1 - k), (0.5, k)):
    put((low * 1.0 + high * 0.42 * lift) * lift * (0.35 + 0.65 * side), 0.62, 0.115, ch)
# peel drawn across the oven stone
s = norm(band(noise(1.25), 700, 3800))
e = np.sin(np.pi * np.linspace(0, 1, len(s))) ** 1.5
grit = 0.6 + 0.4 * np.abs(band(noise(1.25), 20, 60)) / 0.3
put(s * e * np.clip(grit, 0, 1.6), 2.30, 0.060, -0.1)
put = every
# sizzle: dense tiny pops over a bed of hiss
z = np.zeros(int(3.6 * SR))
for i in rng.integers(0, len(z) - 400, 900):
    m = rng.integers(40, 260)
    z[i : i + m] += rng.normal(size=m) * np.exp(-np.arange(m) / (m / 5)) * rng.uniform(0.2, 1) ** 2
z = norm(band(z, 2600, 9000)) + 0.22 * norm(band(noise(3.6), 3500, 9500))
k = np.linspace(0, 3.6, len(z))
put(z * smooth(0, 0.7, k) * (1 - smooth(1.9, 3.4, k)), 1.95, 0.115)
if "--pull" in sys.argv:
    # version 2: the server slides under the slice, then warm cheese stretches: soft, close, a little sticky
    s = norm(band(noise(0.42), 1500, 6500))
    put(s * np.sin(np.pi * np.linspace(0, 1, len(s)) ** 0.7) ** 2, 3.72, 0.05, 0.25)
    s = norm(band(noise(1.5), 260, 1500))
    k = np.linspace(0, 1, len(s))
    sticky = 0.35 + 0.65 * np.clip(norm(band(noise(1.5), 6, 26)), 0, 1)
    put(s * sticky * np.sin(np.pi * k**0.75) ** 2, 4.0, 0.05, 0.05)
    for at, g in ((4.62, 1.0), (4.93, 0.7), (5.21, 0.8), (5.46, 0.5)):
        put(norm(band(noise(0.03), 700, 3200)) * env(0.03, 0.001, 0.006), at, 0.035 * g, 0.1)
else:
    # blade meets the pan, pizza slides, pan rings once
    put(norm(band(noise(0.1), 200, 1400)) * env(0.1, 0.001, 0.02), 4.77, 0.2)
    s = norm(band(noise(0.62), 900, 5200))
    put(s * np.sin(np.pi * np.linspace(0, 1, len(s)) ** 0.8) ** 1.4, 4.84, 0.07, 0.05)
    k = np.arange(int(1.1 * SR)) / SR
    ring = sum(
        a * np.sin(2 * np.pi * f * k) * np.exp(-k / d)
        for f, a, d in ((612, 1, 0.1), (1420, 0.6, 0.16), (2310, 0.4, 0.12), (3650, 0.2, 0.07))
    )
    put(ring, 5.29, 0.07)
    put(norm(band(noise(0.14), 70, 380)) * env(0.14, 0.002, 0.035), 5.29, 0.3)
# small room reverb
ir = rng.normal(size=(int(0.5 * SR), 2)) * np.exp(-np.arange(int(0.5 * SR)) / SR / 0.11)[:, None]
wet = np.stack(
    [np.fft.irfft(np.fft.rfft(out[:, c], n * 2) * np.fft.rfft(ir[:, c], n * 2), n * 2)[:n] for c in (0, 1)], 1
)
out = out + wet / np.abs(wet).max() * np.abs(out).max() * 0.16
out *= (smooth(0, 0.25, t) * (1 - smooth(6.0, 7.2, t)))[:, None]
out = np.tanh(out / np.abs(out).max() * 1.15) * 0.62
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
print("peak", np.abs(out).max(), "rms", out.std())
