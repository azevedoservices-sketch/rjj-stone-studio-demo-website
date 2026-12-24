#!/bin/bash
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
# finished renders, low priority so quick checks stay quick
P=$ROOT/film/3d;cd $ROOT/v2/render;mkdir -p out/tops out/base
nice -n 19 $P/v/bin/python -W ignore tops.py out/tops 240 56 all
J="";for z in l s;do for s in tomato alfredo pesto bbq garlic;do for c in regular light extra;do J="$J $z,$s,$c";done;done;done
nice -n 19 $P/v/bin/python -W ignore base.py out/base 1000 40 $J
