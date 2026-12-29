"""Turns the rendered light circuits into the pictures the site mixes, and into previews.

python3 post.py draft palco preview      one mixed picture per look, to judge the scene
python3 post.py final all site           the pictures in site/media and their data in site/js/data.js
"""

import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE) + "/site/media/"
GROUPS = ["neon", "stageA", "stageB", "led", "bar", "house"]
GAMMA = 2.2

# A look: colour and level for each circuit. The site holds the same table (js/looks.js).
# The colours a circuit can take and the looks. The site holds the same tables (js/looks.js).
COLORS = {"gold": (1.0, 0.74, 0.36), "amber": (1.0, 0.5, 0.14), "red": (1.0, 0.1, 0.06), "pink": (1.0, 0.08, 0.5), "violet": (0.5, 0.18, 1.0), "blue": (0.1, 0.25, 1.0), "cyan": (0.1, 0.8, 1.0), "green": (0.2, 1.0, 0.35), "white": (1.0, 0.84, 0.62), "plain": (1, 1, 1)}
LOOKS = {
    "casa": {"neon": ("gold", 100), "stageA": ("amber", 55), "stageB": ("white", 35), "led": ("plain", 100), "bar": ("plain", 90), "house": ("plain", 12)},
    "latina": {"neon": ("pink", 100), "stageA": ("pink", 100), "stageB": ("blue", 100), "led": ("plain", 60), "bar": ("plain", 60), "house": ("plain", 0)},
    "sertaneja": {"neon": ("gold", 100), "stageA": ("amber", 100), "stageB": ("red", 80), "led": ("plain", 100), "bar": ("plain", 80), "house": ("plain", 5)},
    "prime": {"neon": ("gold", 100), "stageA": ("violet", 100), "stageB": ("gold", 90), "led": ("plain", 80), "bar": ("plain", 70), "house": ("plain", 0)},
    "pagode": {"neon": ("gold", 100), "stageA": ("amber", 90), "stageB": ("cyan", 60), "led": ("plain", 90), "bar": ("plain", 100), "house": ("plain", 30)},
    "limpeza": {"neon": ("plain", 30), "stageA": ("plain", 0), "stageB": ("plain", 0), "led": ("plain", 40), "bar": ("plain", 40), "house": ("plain", 100)},
}
STILLS = ["casa", "latina", "sertaneja", "prime", "pagode"]
EXPOSURE = 1.0
# How bright each circuit is at full, and where one view needs a circuit trimmed
TARGET = {"neon": 0.9, "stageA": 1.6, "stageB": 1.6, "led": 0.8, "bar": 1.0, "house": 0.9}
# Each room is exposed like its own photograph: where a circuit is only seen as bounced light, it is turned down
TRIM = {
    "bar": {"bar": 0.42, "led": 0.8},
    "lounge": {"led": 0.8, "bar": 0.12},
    "salao": {"stageA": 0.5, "stageB": 0.5, "neon": 0.3},
}


def blur(image, radius):
    """Soft glow of a float picture."""
    pad = int(radius * 3) + 1
    wide = np.pad(image, ((pad, pad), (pad, pad), (0, 0)), mode="edge")
    fy = np.fft.fftfreq(wide.shape[0])[:, None]
    fx = np.fft.rfftfreq(wide.shape[1])[None, :]
    soft = np.exp(-2 * (np.pi * radius) ** 2 * (fx**2 + fy**2))
    out = np.fft.irfft2(np.fft.rfft2(wide, axes=(0, 1)) * soft[:, :, None], s=wide.shape[:2], axes=(0, 1))
    return out[pad:-pad, pad:-pad].astype(np.float32)


def bloom(image):
    """What a lens does with very bright spots: a little of their light spreads."""
    width = image.shape[1]
    peak = np.percentile(image, 99.2)
    hot = np.clip(image - peak, 0, peak * 8)
    return image + 0.5 * blur(hot, width / 260) + 0.22 * blur(hot, width / 70) + 0.08 * blur(hot, width / 22)


def tone(x):
    """From light to screen: bright parts roll off softly instead of clipping."""
    x = np.maximum(x, 0)
    y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
    return np.clip(y, 0, 1) ** (1 / GAMMA)


def load(quality, view):
    src = f"{HERE}/out/{quality}/"
    passes = {g: bloom(np.load(f"{src}{view}-{g}.npy").astype(np.float32)) for g in GROUPS}
    depth = np.load(f"{src}{view}-depth.npy").astype(np.float32)
    with open(f"{src}{view}.json") as file:
        meta = json.load(file)
    return passes, depth, meta


def scales(passes):
    """Each circuit is stored so that its brightest useful light is 1."""
    return {g: float(max(np.percentile(passes[g], 99.7), 1e-4)) for g in GROUPS}


def mix(stored, gains, look):
    total = 0
    for g in GROUPS:
        color, level = LOOKS[look][g]
        total = total + stored[g] * (np.array(COLORS[color], np.float32) * (level / 100) * gains[g])
    return tone(total * EXPOSURE)


def main():
    quality, wanted, mode = sys.argv[1], sys.argv[2], sys.argv[3]
    views = ["palco", "palcotall", "bar", "lounge", "salao"] if wanted == "all" else wanted.split(",")
    index = {}
    for view in views:
        passes, depth, meta = load(quality, view)
        ref = scales(passes)
        # every circuit is set to a common brightness; the looks do the rest
        stored = {g: np.clip(passes[g] / ref[g], 0, 1) for g in GROUPS}
        gains = {g: TARGET[g] * TRIM.get(view, {}).get(g, 1.0) for g in GROUPS}
        if mode == "preview":
            os.makedirs(f"{HERE}/out/preview", exist_ok=True)
            for look in sys.argv[4].split(",") if len(sys.argv) > 4 else LOOKS:
                picture = (mix(stored, gains, look) * 255 + 0.5).astype(np.uint8)
                Image.fromarray(picture).save(f"{HERE}/out/preview/{view}-{look}.jpg", quality=90)
            continue
        os.makedirs(SITE, exist_ok=True)
        height, width = depth.shape
        for g in GROUPS:
            coded = (stored[g] ** (1 / GAMMA) * 255 + 0.5).astype(np.uint8)
            Image.fromarray(coded).save(f"{SITE}{view}-{g}.webp", quality=82, method=6)
        near = np.clip(depth, 0, 1) ** 0.5
        Image.fromarray((near * 255 + 0.5).astype(np.uint8)).save(f"{SITE}{view}-depth.webp", quality=80, method=6)
        # still pictures for browsers that cannot mix the light: every room in the house look, the stage in every look
        for look in STILLS if view.startswith("palco") else ["casa"]:
            poster = (mix(stored, gains, look) * 255 + 0.5).astype(np.uint8)
            name = view if look == "casa" else f"{view}-{look}"
            Image.fromarray(poster).save(f"{SITE}{name}.webp", quality=80, method=6)
        index[view] = {"size": [width, height], "gain": {g: round(v, 3) for g, v in gains.items()}, "beams": meta["beams"], "far": meta["far"]}
    if mode == "site":
        with open(f"{HERE}/out/plan.json") as file:
            plan = json.load(file)
        with open(f"{os.path.dirname(HERE)}/site/js/data.js", "w") as file:
            file.write("// Written by render/post.py from the 3D model. Do not edit by hand: render again instead.\n")
            file.write("// VIEW_DATA: for each picture, its size, how bright each light circuit is, and where the stage lamps' beams run.\n")
            file.write("export const VIEW_DATA = " + json.dumps(index, separators=(",", ":")) + ";\n")
            file.write("// PLAN: the room in metres, seen from above (x across, y from the door to the stage).\n")
            file.write("export const PLAN = " + json.dumps(plan, separators=(",", ":")) + ";\n")
        print({v: sum(os.path.getsize(SITE + f) for f in os.listdir(SITE) if f.startswith(v)) // 1024 for v in views}, "KB")


main()
