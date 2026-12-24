#!/usr/bin/env bash
# Finished renders side by side: sheet.sh <out> <columns> <name ...>
cd "$(dirname "$0")/.."; o=$1; c=$2; shift 2; a=(); f=; v=; l=; n=0
for i in "$@"; do a+=(-i art/out/$i.png); f+="[$n]scale=480:480:force_original_aspect_ratio=decrease,pad=480:480:-1:-1:gray[v$n];"; v+="[v$n]"; l+="$((n%c*480))_$((n/c*480))|"; n=$((n+1)); done
ffmpeg -v error -y "${a[@]}" -filter_complex "$f${v}xstack=inputs=$n:layout=${l%|}" -frames:v 1 art/out/$o.png
