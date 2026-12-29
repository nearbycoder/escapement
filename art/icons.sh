#!/usr/bin/env bash
# Path trace every icon, compose the atlas, publish icons.webp + icons.json.
# FROM=12 keeps the slices already rendered and starts again at that one.
set -euo pipefail
cd "$(dirname "$0")/.."
work=.build/out/icons; from=${FROM:-0}; [ "$from" -gt 0 ] || rm -rf "$work"; mkdir -p "$work/all" site/assets
export n=$(.build/out/escapement icon-count 2>&1) work BLOODSHOT_DENOISE=oidn BLOODSHOT_SPP="${SPP:-64}"
# Sixteen slices, each with only its own icons loaded (SLICES in icons.blood).
slice() {
  a=$(( (n * $1 + 15) / 16 * 4 )); b=$(( (n * ($1 + 1) + 15) / 16 * 4 - 1 ))
  .build/out/escapement --size 384x384 --scale 1 --set MODE=icon --set PAGE=$1 --stills "$work/all" --at "$(seq -f 'f%g' -s, "$a" "$b" | sed 's/,$//')" > "$work/$1.log" 2>&1 || { tail -1 "$work/$1.log"; exit 1; }
}
export -f slice
seq "$from" 15 | xargs -P "${JOBS:-4}" -I{} bash -c 'slice {}'
.build/out/escapement pack "$work/all" "$work/icons"
cwebp -quiet -q 90 -alpha_q 100 -m 6 -exact "$work/icons.png" -o "$work/icons.webp" 2>/dev/null || cwebp -quiet -q 90 -m 6 "$work/icons.png" -o "$work/icons.webp"
for f in icons.webp icons.json; do cp "$work/$f" "site/assets/.$f.tmp"; chmod 644 "site/assets/.$f.tmp"; mv -f "site/assets/.$f.tmp" "site/assets/$f"; done
