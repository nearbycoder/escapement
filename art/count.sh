#!/usr/bin/env bash
# Near and far triangles without publishing: art/count.sh "belt chest pump"
set -euo pipefail
cd "$(dirname "$0")/.."
for k in $1; do
  d=$(mktemp -d "${TMPDIR:-/tmp}/count.XXXXXX")
  (nice -n 10 .build/out/escapement export "$d" "$k" 2>&1 | grep near= | cut -c1-78; rm -rf "$d") &
done
wait
