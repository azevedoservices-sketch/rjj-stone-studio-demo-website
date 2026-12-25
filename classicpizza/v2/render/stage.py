"""Re-opens the film's restaurant set without the camera move or the chef, ready for new shots."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sys

FILM = ROOT + "/film/"


def load():
    sys.argv = ["scene.py", "wide", "/tmp", "1", "1", "1", "--nochef"]
    src = (
        open(FILM + "scene.py")
        .read()
        .split("# ------------------------------------------------------------------ render")[0]
    )
    g = {"__name__": "set"}
    exec(compile(src, "scene.py", "exec"), g)
    return g
