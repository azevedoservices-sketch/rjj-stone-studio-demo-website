#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# still.sh mode frames scale samples outsheet cols
P=$ROOT/film/3d
timeout 170 $P/v/bin/python -W ignore $ROOT/film/scene.py $1 $P/t $3 $4 $2 --force --fast --notree 2>&1 | grep -E "FRAME|Error|line " | tr '\n' ' ' | cut -c1-600
python3 $ROOT/film/sheet.py $P/t/$5 $6 $(for f in ${2//,/ }; do printf "$P/t/$1_%04d.png " $f; done)
