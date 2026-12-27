#!/bin/bash
# finish_pull.sh tall|wide [x264crf vp9crf] : makes version 2 of the opening film, in v2/film.
# The street, the doors and the kitchen come from the one-take film (graded frames, finish_fly.sh). Then the photograph of the pizza at the oven
# (oven_shot.py, pictures in film/oven) and the cheese pull, drawn with the homepage's own code (pull_shot.js), so that the last picture is the homepage.
# With it comes the calm cut, for people who have Reduce Motion on: the sign, the oven and the pizza, each from a camera that stands still.
set -e
cd "$(dirname "$0")"
m=$1; A=${2:-24}; B=${3:-36}; OUT=../v2/film; W=pull_work/$m; KITCHEN=${GRADED:-graded5}
mkdir -p "$W" "$OUT"; export NODE_PATH=${NODE_PATH:-$(npm root -g)}
all() { for f in $(seq $2 $3); do [ -s "$W/$1/${m}_$(printf %04d $f).png" ] || { echo "$1: frame $f is missing"; exit 1; }; done; }
# --- the shots. Delete film/pull_work to have them made again
if [ ! -d $W/oven_calm ]; then
  node pull_shot.js $m 84 141 $W/pull & node pull_shot.js $m 90 141 $W/pull_calm --calm & wait
  for r in 44-62 63-81 82-100; do python3 oven_shot.py $m oven/$m.webp $r $W/oven & done; wait
  for r in 38-62 63-87 88-112; do python3 oven_shot.py $m oven/$m.webp $r $W/oven_calm --calm & done; wait
fi
all pull 84 141; all pull_calm 90 141; all oven 44 100; all oven_calm 38 112
mkdir -p $W/sign; for f in calm_work/$m/sign/*.png; do ln -sf "$PWD/$f" "$W/sign/${m}_$(basename "$f")"; done
# --- the cuts
for r in 1-46 47-75 76-108 109-141; do python3 cut_pull.py $m $KITCHEN $W/oven $W/pull $W/film $r & done; wait
for r in 1-46 47-75 76-108 109-141; do python3 cut_pull.py $m $W/sign $W/oven_calm $W/pull_calm $W/calm $r --calm & done; wait
all film 1 141; all calm 1 141
python3 sound.py $W/film.wav --pull; python3 sound.py $W/calm.wav --pull --calm
# --- the files: H.264 for iPhones and most browsers, VP9 for the rest. The last picture is held to 7 seconds
V="tpad=stop_mode=clone:stop_duration=1.125,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
C="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
encode() { # frames sound name
  ffmpeg -v error -y -framerate 24 -i "$W/$1/${m}_%04d.png" -i "$2" -vf "$V" -t 7 $C -c:v libx264 -preset slower -profile:v high -level 4.0 -refs 4 -crf $A -x264-params keyint=48:aq-mode=3 -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 "$OUT/$3.mp4"
  ffmpeg -v error -y -framerate 24 -i "$W/$1/${m}_%04d.png" -i "$2" -vf "$V" -t 7 $C -c:v libvpx-vp9 -crf $B -b:v 0 -row-mt 1 -cpu-used 3 -c:a libopus -b:a 80k -map_metadata -1 "$OUT/$3.webm"
}
encode film $W/film.wav intro-$m & encode calm $W/calm.wav intro-$m-calm & wait
# a copy in high quality to keep
ffmpeg -v error -y -framerate 24 -i "$W/film/${m}_%04d.png" -i $W/film.wav -vf "$V" -t 7 $C -c:v libx264 -preset slow -crf 17 -c:a aac -b:a 192k -movflags +faststart -map_metadata -1 master/v2-$m.mp4
# the sound by itself, for phones that will not start a video (intro/sound.js)
ffmpeg -v error -y -i $W/film.wav -b:a 160k -map_metadata -1 $OUT/intro-sound.mp3
ffmpeg -v error -y -i $W/calm.wav -b:a 160k -map_metadata -1 $OUT/intro-sound-calm.mp3
python3 -c "
from PIL import Image
Image.open('$W/film/${m}_0001.png').convert('RGB').save('$OUT/intro-$m.jpg',quality=72,optimize=True,progressive=True)"
ls -l $OUT
