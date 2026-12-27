#!/bin/bash
# finish_fly.sh wide|tall x264crf vp9crf outdir : grade and encode one version of the one-take film
# 141 rendered frames, then the last one is held to 7 s. Sound included, plus the poster (first frame).
set -e
cd "$(dirname "$0")"
m=$1; O=$4; F=${FRAMES:-frames3}; G=${GRADED:-graded3}; mkdir -p $G "$O"
n=$(ls $F/${m}_*.png | wc -l)
if [ "$n" != 141 ]; then echo "$m has $n of 141 frames"; exit 1; fi
if [ "$m" = tall ]; then Z=1080x1920; else Z=1920x1080; fi
for r in 1-36 37-72 73-108 109-141; do python3 post.py $m $F $G $r $Z --fly & done; wait
g=$(ls $G/${m}_*.png | wc -l)
if [ "$g" != 141 ]; then echo "$m graded $g of 141"; exit 1; fi
python3 sound.py sound.wav
V="tpad=stop_mode=clone:stop_duration=1.125,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
C="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
ffmpeg -v error -y -framerate 24 -i $G/${m}_%04d.png -i sound.wav -vf "$V" -t 7 $C -c:v libx264 -preset slower -profile:v high -level 4.0 -refs 4 -crf $2 -x264-params keyint=48:aq-mode=3 -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 "$O/intro-$m.mp4" &
ffmpeg -v error -y -framerate 24 -i $G/${m}_%04d.png -i sound.wav -vf "$V" -t 7 $C -c:v libvpx-vp9 -crf $3 -b:v 0 -row-mt 1 -cpu-used 3 -c:a libopus -b:a 80k -map_metadata -1 "$O/intro-$m.webm" &
wait
python3 -c "
from PIL import Image
Image.open('$G/${m}_0001.png').convert('RGB').save('$O/intro-$m.jpg',quality=72,optimize=True,progressive=True)"
ls -l "$O"
