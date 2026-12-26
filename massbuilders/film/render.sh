#!/bin/bash
# The whole film, both shapes.  film/render.sh WORK     About three hours on four cores. Safe to stop and start again.
# First all 121 pictures, then finer versions of the six people stop on (WORK/rest).
# WORK needs a Python environment in WORK/v:  uv venv --python 3.13 v && uv pip install --python v/bin/python bpy numpy pillow numba
cd "$(dirname "$0")"; W=$(realpath "$1"); mkdir -p "$W/land" "$W/frames" "$W/rest"
node house.mjs "$W/land/house.bin" && "$W/v/bin/python" land.py "$W/land" > /dev/null
one() { nice -n 12 "$W/v/bin/python" -W ignore scene.py "$1" "$W/land" "$W/frames" all; nice -n 12 "$W/v/bin/python" -W ignore scene.py "$1" "$W/land" "$W/rest" 0,20,40,60,80,100 1.5 16; }
for f in wide tall; do one $f 2>&1 | grep --line-buffered "^done\|rror" >> "$W/$f.log" & done; wait
