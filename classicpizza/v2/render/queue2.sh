#!/bin/bash
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
P=${PY:-python3};cd $ROOT/v2/render;mkdir -p out/track out/tex out/mouse
nice -n 10 $P -W ignore tex.py wood out/tex/wood.png 1000 1900 12
nice -n 10 $P -W ignore tex.py brick out/tex/brick.png 1300 1800 12
for k in door box pan oven order;do nice -n 10 $P -W ignore track.py $k out/track/$k 960 24;done
D=$(python3 -c "print(','.join('%.2f'%(66-58*(i/21)) for i in range(22)))")
nice -n 10 $P -W ignore mouse.py out/mouse/m 760 800 16 $D tall
