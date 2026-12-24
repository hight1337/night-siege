#!/usr/bin/env bash
# Interface pieces -> public/ui
cd "$(dirname "$0")/.."; export B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
one() { "$B" -b --factory-startup -P art/ui.py -- "$1" > "art/out/u_$1.log" 2>&1; grep -hE "^ASSET|^[A-Za-z]*Error|line [0-9]+, in" "art/out/u_$1.log"; ffmpeg -v error -y -i "art/out/u_$1.png" -c:v libwebp -quality 90 "public/ui/$1.webp"; }
export -f one; [ $# = 0 ] && set -- panel btn btn_hot btn_off row_can row_own row_wait sign sign_can sign_on sign_off pip pip_on medal tag seal lock board hide ribbon dish dish_hot coin finger book tab tab_on close gate star star_off bar
printf '%s\n' "$@" | xargs -P 6 -I{} bash -c 'one {}'
