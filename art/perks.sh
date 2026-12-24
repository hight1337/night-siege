#!/usr/bin/env bash
# Emblems of improvements, spells and relics -> public/icons, and all of them on one sheet: art/out/perks.png
cd "$(dirname "$0")/.."; export B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
ALL="arrow1 arrow2 arrow3 arrow4 fire1 fire2 fire3 fire4 ice1 ice2 ice3 ice4 bolt1 bolt2 bolt3 bolt4 fort1 fort2 fort3 fort4 bell1 bell2 bell3 bell4 magic1 magic2 magic3 magic4 rain wall glass lamp heart ring shard crown horn scale pearl mirror"
[ $# = 0 ] && set -- $ALL
printf '%s\n' "$@" | xargs -n "$(( ($# + 3) / 4 ))" -P 4 bash -c '"$B" -b --factory-startup -P art/perks.py -- "$@" 2>&1 | grep -E "Error|line [0-9]+, in"; for i; do ffmpeg -v error -y -i "art/out/p_$i.png" -c:v libwebp -quality 90 "public/icons/$(case $i in glass|lamp|heart|ring|shard|crown|horn|scale|pearl|mirror) echo relic_;; esac)$i.webp"; done' _
n=0; I=(); L=""; for i in $ALL; do I+=(-i "art/out/p_$i.png"); L+="$((n%9*200))_$((n/9*200))|"; n=$((n+1)); done
ffmpeg -v error -y "${I[@]}" -filter_complex "$(for k in $(seq 0 $((n-1))); do echo -n "[$k]scale=190:190[a$k];"; done)$(for k in $(seq 0 $((n-1))); do echo -n "[a$k]"; done)xstack=inputs=$n:layout=${L%|}:fill=0x1a2531,format=rgb24" -frames:v 1 art/out/perks.png
