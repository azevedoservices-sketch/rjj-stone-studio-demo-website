#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# finish_phone.sh frames_dir : finishing pass, encode and page build for the phone film only (the wide film files are left as they are)
set -e
F=$ROOT/film; I=$1; G=$F/graded_phone; D=$ROOT/intro/dist; mkdir -p $G; cd $F
n=$(ls $I/tall_*.png | wc -l); [ $n = 146 ] || { echo "only $n of 146 frames"; exit 1; }
for r in 1-37 38-74 75-110 111-146; do python3 post.py tall $I $G $r 810x1440 & done; wait
[ $(ls $G/tall_*.png | wc -l) = 146 ] || { echo "finishing pass incomplete"; exit 1; }
V="tpad=stop_mode=clone:stop_duration=$(python3 -c 'print(22/24)'),scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
C="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
ffmpeg -v error -y -framerate 24 -i $G/tall_%04d.png -i sound.wav -vf "$V" -t 7 $C -c:v libx264 -preset slower -profile:v high -crf 28 -x264-params keyint=48:aq-mode=3 -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 $D/intro-tall.mp4 &
ffmpeg -v error -y -framerate 24 -i $G/tall_%04d.png -i sound.wav -vf "$V" -t 7 $C -c:v libvpx-vp9 -crf 42 -b:v 0 -row-mt 1 -cpu-used 3 -c:a libopus -b:a 80k -map_metadata -1 $D/intro-tall.webm &
wait
python3 -c "
from PIL import Image
Image.open('$G/tall_0001.png').convert('RGB').save('$D/intro-tall.jpg',quality=76,optimize=True,progressive=True)"
cd ../intro && python3 build_intro.py; ls -la $D
