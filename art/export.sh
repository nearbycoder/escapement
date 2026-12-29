#!/usr/bin/env bash
# Bake and publish models.bin + models.json atomically.
set -euo pipefail
cd "$(dirname "$0")/.."
work=.build/out/assets; mkdir -p "$work" site/assets
.build/out/escapement export "$work" 2> .build/out/export.log || { tail -5 .build/out/export.log; exit 1; }
tail -1 .build/out/export.log
for f in models.bin models.json; do
  cp "$work/$f.tmp" "site/assets/.$f.tmp"
done
chmod 644 site/assets/.models.*.tmp
mv -f site/assets/.models.bin.tmp site/assets/models.bin
mv -f site/assets/.models.json.tmp site/assets/models.json
# The game downloads the packed copy, so refresh it together with models.json.
node tools/pack-models.mjs
