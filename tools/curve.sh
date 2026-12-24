#!/usr/bin/env bash
# Difficulty line over all levels, one process per level: curve.sh [runs] ['{"1":{"hp":1.2},...}'] [pilots]
cd "$(dirname "$0")/.."; mkdir -p art/out/curve; rm -f art/out/curve/*.json
npx vite build --ssr src/dev-sim.ts --outDir art/out/sim --emptyOutDir false 2>&1 | grep -i -A5 error && exit 1
node tools/curve.mjs "${1:-10}" "${2:-{\}}" "${3:-chaos,usual,skilled,noPerks,noMerge,noBell}"
