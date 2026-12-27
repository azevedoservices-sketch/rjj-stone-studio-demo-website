#!/bin/bash
# finish_calm.sh wide|tall x264crf vp9crf outdir : the cut for people who have Reduce Motion on. No flying camera:
# the sign, very slowly nearer; the pizza from a camera that stands still, steam rising; the pizza on the pan. Dissolves between them.
# It ends on the same frames as the full film, so the hand-over to the page is the same. Run after finish_fly.sh.
# The still close-up is one picture:  3d/v/bin/python scene.py tall calm_src 1 40 73 --fly --fast --notree --pre=ACCURATE --nomb   (wide: 72)
set -e
cd "$(dirname "$0")"
m=$1; O=$4; H=73; Z=1080x1920; export GRADED=${GRADED:-graded3}; F=${CALM:-calm_src}
if [ "$m" = wide ]; then H=72; Z=1920x1080; fi
W=calm_work/$m
mkdir -p "$W/sign" "$W/pizza" "$W/cut" "$O"
ffmpeg -v error -y -framerate 24 -start_number 1 -t 0.75 -i $GRADED/${m}_%04d.png -vf "setpts=4*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1" "$W/sign/%04d.png" &
for r in 42-68 69-95 96-121; do python3 post.py $m $F "$W/pizza" $r $Z --fly --hold=$H & done
wait
python3 calm.py $m
python3 sound.py "$W/sound.wav" --calm
V="tpad=stop_mode=clone:stop_duration=1.125,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
C="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
ffmpeg -v error -y -framerate 24 -i "$W/cut/%04d.png" -i "$W/sound.wav" -vf "$V" -t 7 $C -c:v libx264 -preset slower -profile:v high -level 4.0 -refs 4 -crf $2 -x264-params keyint=48:aq-mode=3 -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 "$O/intro-$m-calm.mp4" &
ffmpeg -v error -y -framerate 24 -i "$W/cut/%04d.png" -i "$W/sound.wav" -vf "$V" -t 7 $C -c:v libvpx-vp9 -crf $3 -b:v 0 -row-mt 1 -cpu-used 3 -c:a libopus -b:a 80k -map_metadata -1 "$O/intro-$m-calm.webm" &
wait
ls -l "$O"/intro-$m-calm.*
