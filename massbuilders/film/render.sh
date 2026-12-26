#!/bin/bash
# The whole film, both shapes.  film/render.sh WORK     About three hours on four cores. Safe to stop and start again.
# WORK needs a Python environment in WORK/v:  uv venv --python 3.13 v && uv pip install --python v/bin/python bpy numpy pillow numba
cd "$(dirname "$0")"; W=$(realpath "$1"); mkdir -p "$W/land" "$W/frames"
node house.mjs "$W/land/house.bin" && "$W/v/bin/python" land.py "$W/land" > /dev/null
for f in wide tall; do nice -n 12 "$W/v/bin/python" -W ignore scene.py $f "$W/land" "$W/frames" all 2>&1 | grep --line-buffered "^done\|rror" > "$W/$f.log" & done; wait
