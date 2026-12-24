#!/bin/bash
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
P=${PY:-python3};cd $ROOT/v2/render
nice -n 12 $P -W ignore raw.py out/base 760 28 tomato alfredo pesto bbq garlic
