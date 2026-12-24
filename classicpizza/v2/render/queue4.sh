#!/bin/bash
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
P=${PY:-python3};cd $ROOT/v2/render;J=""
for c in regular light extra;do for z in l s;do for s in tomato alfredo pesto bbq garlic;do J="$J $z,$s,$c";done;done;done
nice -n 10 $P -W ignore base.py out/base 900 22 $J
