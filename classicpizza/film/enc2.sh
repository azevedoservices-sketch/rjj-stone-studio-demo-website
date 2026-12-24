#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# enc2.sh wide|tall x264crf vp9crf outdir : encode one graded film (146 frames held to 7 s, sound included) plus its poster
set -e
cd $ROOT/film; m=$1; O=$4; mkdir -p $O; [ $(ls graded2/${m}_*.png | wc -l) = 146 ] || { echo "$m incomplete"; exit 1; }
V="tpad=stop_mode=clone:stop_duration=0.9166,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"; C="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
ffmpeg -v error -y -framerate 24 -i graded2/${m}_%04d.png -i sound.wav -vf "$V" -t 7 $C -c:v libx264 -preset slower -profile:v high -level 4.0 -refs 4 -crf $2 -x264-params keyint=48:aq-mode=3 -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 $O/intro-$m.mp4 &
ffmpeg -v error -y -framerate 24 -i graded2/${m}_%04d.png -i sound.wav -vf "$V" -t 7 $C -c:v libvpx-vp9 -crf $3 -b:v 0 -row-mt 1 -cpu-used 3 -c:a libopus -b:a 80k -map_metadata -1 $O/intro-$m.webm &
wait
python3 -c "
from PIL import Image
Image.open('graded2/${m}_0001.png').convert('RGB').save('$O/intro-$m.jpg',quality=72,optimize=True,progressive=True)"
ls -l $O | awk '{print $5,$9}'
