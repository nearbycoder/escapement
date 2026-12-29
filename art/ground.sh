#!/usr/bin/env bash
# Bake the seabed maps and publish them as WebP.
set -euo pipefail
cd "$(dirname "$0")/.."
work=.build/out/ground; mkdir -p "$work" site/assets
.build/out/escapement ground "$work"
for f in salt sand silt reef concrete detail_n; do
  q=86; [[ $f == detail_n ]] && q=92
  cwebp -quiet -q $q -m 6 -sharp_yuv "$work/ground_$f.png" -o "site/assets/.ground_$f.webp.tmp"
  chmod 644 "site/assets/.ground_$f.webp.tmp"
  mv -f "site/assets/.ground_$f.webp.tmp" "site/assets/ground_$f.webp"
done
