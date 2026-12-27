#!/bin/bash
# fly.sh wide|tall : final frames 16-141 of the one-take film (1-15 are kept from the first version). Safe to stop and start again: finished frames are skipped.
# Needs film/3d (the 3D assets, not in the repository). About two hours for each version on four cores.
cd "$(dirname "$0")"; P=${BPY:-3d/v/bin/python}; O=${OUT:-frames3}; mkdir -p $O
r(){ $P -W ignore scene.py $1 $O $2 $3 $4 --fly --fast --notree --pre=FAST; }
r $1 .85 12 16-22; r $1 .6667 14 23-117; r $1 1 10 118-141; echo "finished $1: $(ls $O/$1_*.png | wc -l) of 126"
