#!/usr/bin/env bash
# The fortress screen -> public/ui/keep.webp and public/ui/keep/<building><step>.webp. Arguments: base, arrow4, fire2 ... or nothing for all.
cd "$(dirname "$0")/.."; mkdir -p public/ui/keep; export B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
[ $# = 0 ] && set -- base {arrow,fire,ice,bolt,fort,bell,magic}{1,2,3,4}
printf '%s\n' "$@" | xargs -P 5 -I{} bash -c 'i={}; n=${i//[a-z]/}; "$B" -b --factory-startup -P art/keep.py -- ${i%[0-9]} $n 2>&1 | grep -E "^ASSET|[a-z]Error:|line [0-9]+, in"'
node tools/keepcut.mjs "$@"
