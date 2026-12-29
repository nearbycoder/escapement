#!/usr/bin/env bash
# Key art and beauty shots. art/keys.sh [draft]
set -euo pipefail
cd "$(dirname "$0")/.."
out=.build/out/key; mkdir -p "$out" site/assets
export BLOODSHOT_DENOISE=oidn
shot() { # name mode page size spp
  BLOODSHOT_SPP=$5 .build/out/escapement --size "$4" --scale 1 --set MODE="$2" --set PAGE="$3" --still "$out/$1.png" --at f0 > "$out/$1.log" 2>&1 || tail -3 "$out/$1.log"
}
if [[ ${1:-} == draft ]]; then
  shot keyart key 0 1280x720 12 & shot keyart-mobile mobile 0 720x960 12 & wait; exit
fi
shot keyart key 0 2560x1440 256
shot keyart-mobile mobile 0 1080x1440 256 & shot render-assembler beauty 0 1600x1000 256 & wait
shot render-belt beauty 1 1600x1000 384 & shot render-furnace beauty 2 1600x1000 256 & wait
shot render-ark beauty 3 1600x1000 256
for n in keyart keyart-mobile render-assembler render-belt render-furnace render-ark; do
  cwebp -quiet -q "${Q:-88}" -m 6 -sharp_yuv "$out/$n.png" -o "site/assets/.$n.webp.tmp"
  chmod 644 "site/assets/.$n.webp.tmp"; mv -f "site/assets/.$n.webp.tmp" "site/assets/$n.webp"
done
