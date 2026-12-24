#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# encode.sh graded_dir : builds both films (H.264 for Safari/Chrome/Edge, VP9 as the open alternative) plus posters
set -e
G=$1; F=$ROOT/film; D=$ROOT/intro/dist; mkdir -p $D
enc(){ m=$1; crf=$2; vcrf=$3
 n=$(ls $G/${m}_*.png | wc -l); hold=$(python3 -c "print(max(0,(168-$n))/24)")
 V="tpad=stop_mode=clone:stop_duration=$hold,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
 C="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
 ffmpeg -v error -y -framerate 24 -i $G/${m}_%04d.png -i $F/sound.wav -vf "$V" -t 7 $C -c:v libx264 -preset slower -profile:v high -crf $crf -x264-params keyint=48:aq-mode=3 -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 $D/intro-$m.mp4 &
 ffmpeg -v error -y -framerate 24 -i $G/${m}_%04d.png -i $F/sound.wav -vf "$V" -t 7 $C -c:v libvpx-vp9 -crf $vcrf -b:v 0 -row-mt 1 -cpu-used 3 -c:a libopus -b:a 80k -map_metadata -1 $D/intro-$m.webm &
 python3 -c "
from PIL import Image
Image.open('$G/${m}_0001.png').convert('RGB').save('$D/intro-$m.jpg',quality=72,optimize=True,progressive=True)"
}
enc wide ${2:-24} ${3:-36}; enc tall ${2:-24} ${3:-36}; wait; ls -la $D
