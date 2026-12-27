#!/bin/bash
# The whole film, both shapes.  film/render.sh WORK     About five hours on four cores. Safe to stop and start again.
# First all 121 pictures, small (WORK/frames), with the 12 of the opening shot that plays before the film, and finer versions of the six people stop on (WORK/rest).
# Then every 2nd picture and the opening shot at twice the size, for phones and large screens (WORK/fine).
# Then the maps the page moves with (WORK/moves, about five minutes, and src/media/film/move-*.webp), and the pictures themselves (encode.py).
# WORK needs a Python environment in WORK/v:  uv venv --python 3.13 v && uv pip install --python v/bin/python bpy numpy pillow numba opencv-python-headless
cd "$(dirname "$0")"; W=$(realpath "$1"); mkdir -p "$W/land" "$W/frames" "$W/rest" "$W/fine"
node house.mjs "$W/land/house.bin" && "$W/v/bin/python" land.py "$W/land" > /dev/null
py() { nice -n 12 "$W/v/bin/python" -W ignore "$@"; }
LEAD=i12,i11,i10,i9,i8,i7,i6,i5,i4,i3,i2,i1; EVEN=$(seq -s, 2 2 120 | sed -E 's/(^|,)(20|40|60|80|100)(,|$)/\1\3/g; s/,,/,/g')  # the chapters come from WORK/rest
one() { py scene.py "$1" "$W/land" "$W/frames" all; py scene.py "$1" "$W/land" "$W/frames" $LEAD 0.7 10; py scene.py "$1" "$W/land" "$W/rest" 0,20,40,60,80,100 1.5 16; }
for f in wide tall; do one $f 2>&1 | grep --line-buffered "^done\|rror" >> "$W/$f.log" & done; wait
for f in tall wide; do py scene.py $f "$W/land" "$W/fine" i12,i10,i8,i6,i4,i2,$EVEN 1.4 10 2>&1 | grep --line-buffered "^done\|rror" >> "$W/$f.log"; done  # one at a time: each picture uses every core
for r in "wide 0-59" "wide 60-119" "tall 0-59" "tall 60-119" "wide lead" "tall lead"; do set -- $r; py moves.py $1 "$W" $2 2>&1 | grep --line-buffered "^moves\|rror" >> "$W/moves.log" & done; wait
"$W/v/bin/python" flow.py "$W" && "$W/v/bin/python" encode.py "$W"
