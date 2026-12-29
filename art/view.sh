#!/usr/bin/env bash
# Look closely at a few models: art/view.sh out-name "assembler1 assembler2 / lab~far" [extra --set flags]
#   -> .build/out/view/<out-name>.png     SIZE, SPP and AT as in look.sh
set -euo pipefail
cd "$(dirname "$0")/.."
out=.build/out/view; mkdir -p "$out"
name=$1; list=$2; shift 2
BLOODSHOT_DENOISE=oidn BLOODSHOT_SPP="${SPP:-24}" .build/out/escapement --size "${SIZE:-1600x1000}" --scale 1 --set MODE=sheet \
  --set "NAMES=$list" "$@" --still "$out/$name.png" --at "${AT:-f0}" > "$out/$name.log" 2>&1 || tail -4 "$out/$name.log"
