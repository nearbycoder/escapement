#!/usr/bin/env bash
# Copy the Blood sources into the private Bloodshot checkout and compile them.
set -euo pipefail
cd "$(dirname "$0")/.."
engine=.build/bloodshot
film="$engine/src/examples/flagship/escapement"
mkdir -p "$film" .build/out
rsync -a --delete --checksum --include='*.blood' --exclude='*' art/src/ "$film/"
"$engine/scripts/bloodshot" build escapement
cp "$engine/target/escapement" .build/out/.film.$$
mv -f .build/out/.film.$$ .build/out/escapement
