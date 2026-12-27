#!/bin/bash
# pizza.sh wide|tall : draws only the pizza (and the pan) again and lays it over the finished frames of the same shot.
# For when the pizza's picture changes: about an hour for each version instead of two. Safe to stop and start again.
# First:  python3 prep_photo.py && python3 relief.py    After:  FRAMES=frames5 GRADED=graded5 bash finish_fly.sh $m 28 41 out
set -e
cd "$(dirname "$0")"; P=${BPY:-3d/v/bin/python}; m=$1; H=73; if [ "$m" = wide ]; then H=72; fi
mkdir -p windows calm_windows frames5 calm_src5
r(){ $P -W ignore scene.py $m $1 $2 $3 $4 --fly --fast --notree --pizza "${@:5}"; }
r windows 1 10 118-141 --pre=FAST; r windows .8 10 60-117 --pre=FAST; r windows .8 10 26-59 --pre=FAST
r calm_windows 1 40 $H --pre=ACCURATE --nomb
for f in $(seq -f %04g 1 25); do cp frames3/${m}_$f.png frames5/; done
python3 paste.py $m frames3 windows frames5 26-141
python3 paste.py $m calm_src calm_windows calm_src5 $H-$H
echo "$m: $(ls frames5/${m}_*.png | wc -l) of 141"
