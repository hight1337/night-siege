#!/usr/bin/env bash
cd "$(dirname "$0")/.."; "${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" -b --factory-startup -P art/logo.py -- logo > art/out/logo.log 2>&1; grep -E "^[A-Za-z]*Error|line [0-9]+, in|ASSET" art/out/logo.log
ffmpeg -v error -y -f lavfi -i color=0x141c28:s=1500x720 -i art/out/logo.png -filter_complex overlay -frames:v 1 art/out/logo_v.png; ffmpeg -v error -y -i art/out/logo.png -c:v libwebp -quality 90 public/ui/logo.webp
