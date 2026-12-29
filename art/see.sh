#!/usr/bin/env bash
# See a few models in the game's own renderer: art/see.sh out.png "assembler1 assembler2 / lab" [dist=9 tilt=0.98 far night yaw=0.6 time=1.5 …]
# Bakes only the models named (a few seconds), then photographs them. Run art/stage.sh first after changing a source.
set -euo pipefail
cd "$(dirname "$0")/.."
out=$1; list=$2; shift 2
dir=$(mktemp -d "${TMPDIR:-/tmp}/see.XXXXXX"); trap 'rm -rf "$dir"' EXIT
only=$(echo "$list" | tr '/' ' ' | sed 's/~far//g' | xargs | tr ' ' ',')
nice -n 10 .build/out/escapement export "$dir" "$only" 2>&1 | grep -E "near=|cannot|error" | cut -c1-150
mv "$dir/models.bin.tmp" "$dir/models.bin"; mv "$dir/models.json.tmp" "$dir/models.json"
node "${LOOK3D:?set LOOK3D to look3d.mjs}" "$PWD" "$out" "$list" "dir=$dir" "$@"
