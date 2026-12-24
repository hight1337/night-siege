#!/usr/bin/env bash
# Close-ups of finished models, three sides each, stacked into art/out/<out>.png: look.sh <out> <name ...>
cd "$(dirname "$0")/.."; o=$1; shift
printf '%s\n' "$@" | xargs -P 5 -I{} "${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" -b --factory-startup -P art/look.py -- {} > art/out/look.log 2>&1
grep -E "^[A-Za-z]*Error|line [0-9]+, in" art/out/look.log | head
a=(); n=0; for i in "$@"; do a+=(-i art/out/c_$i.png); n=$((n+1)); done
if [ $n = 1 ]; then cp art/out/c_$1.png art/out/$o.png; else ffmpeg -v error -y "${a[@]}" -filter_complex "vstack=inputs=$n" art/out/$o.png; fi
