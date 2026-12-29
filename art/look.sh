#!/usr/bin/env bash
# Contact sheets for the eye: art/look.sh [pages...] -> .build/out/look/p<page>.png
set -euo pipefail
cd "$(dirname "$0")/.."
out="${OUT:-.build/out/look}"; mkdir -p "$out"
pages=("$@"); [[ $# -gt 0 ]] || pages=(0 1 2 3 4 5 6 7 8)
export BLOODSHOT_DENOISE=oidn BLOODSHOT_SPP="${SPP:-24}"
printf '%s\n' "${pages[@]}" | xargs -P 3 -I{} sh -c '.build/out/escapement --size "${SIZE:-1600x1000}" --scale 1 --set MODE=sheet --set PAGE={} ${EXTRA:-} --still '"$out"'/p{}.png --at "${AT:-f0}" >'"$out"'/{}.log 2>&1 || tail -3 '"$out"'/{}.log'
