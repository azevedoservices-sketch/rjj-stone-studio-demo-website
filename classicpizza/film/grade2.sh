#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# grade2.sh wide|tall : finishing pass at full HD for the finished frames in frames2/
cd $ROOT/film; m=$1; S=1080x1920; [ $m = wide ] && S=1920x1080; mkdir -p graded2
n=$(ls frames2/${m}_*.png | wc -l); [ $n = 146 ] || { echo "only $n of 146 frames"; exit 1; }
for r in 1-37 38-74 75-110 111-146; do python3 post.py $m frames2 graded2 $r $S & done; wait
echo $m $(ls graded2/${m}_*.png | wc -l)
