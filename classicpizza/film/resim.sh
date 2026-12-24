P=$ROOT/film/3d; cd $ROOT/film; rm -f dress.log
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
timeout 60 $P/v/bin/python -W ignore chef_build.py 2>&1 | grep -E "Error|error mm" | tail -3
FINE=${FINE:-1} timeout 3000 $P/v/bin/python -W ignore chef_dress.py > dress.log 2>&1; echo done $? >> dress.log; tail -1 dress.log
