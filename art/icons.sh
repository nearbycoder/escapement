#!/usr/bin/env bash
# Path trace every icon, compose the atlas, publish icons.webp + icons.json.
set -euo pipefail
cd "$(dirname "$0")/.."
work=.build/out/icons; rm -rf "$work"; mkdir -p "$work" site/assets
n=$(( $(.build/out/escapement icon-count 2>&1) * 4 ))
export BLOODSHOT_DENOISE=oidn BLOODSHOT_SPP="${SPP:-64}"
# Three independent slices of the frame list.
for k in 0 1 2; do
  a=$(( n * k / 3 )); b=$(( n * (k + 1) / 3 - 1 ))
  frames=$(seq -f 'f%g' -s, "$a" "$b" | sed 's/,$//')
  mkdir -p "$work/$k"
  .build/out/escapement --size 384x384 --scale 1 --set MODE=icon --stills "$work/$k" --at "$frames" > "$work/$k.log" 2>&1 &
done
wait
mkdir "$work/all"; mv "$work"/[012]/f*.png "$work/all/"
.build/out/escapement pack "$work/all" "$work/icons"
cwebp -quiet -q 90 -alpha_q 100 -m 6 -exact "$work/icons.png" -o "$work/icons.webp" 2>/dev/null || cwebp -quiet -q 90 -m 6 "$work/icons.png" -o "$work/icons.webp"
for f in icons.webp icons.json; do cp "$work/$f" "site/assets/.$f.tmp"; chmod 644 "site/assets/.$f.tmp"; mv -f "site/assets/.$f.tmp" "site/assets/$f"; done
