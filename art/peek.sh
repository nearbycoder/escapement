#!/usr/bin/env bash
# Trailer frames for the eye: art/peek.sh 0.5s,3.5s,... -> .build/out/film/peek/f*.png
set -euo pipefail
cd "$(dirname "$0")/.."
out=.build/out/film/peek; rm -rf "$out"; mkdir -p "$out"
BLOODSHOT_DENOISE=oidn BLOODSHOT_SPP="${SPP:-8}" .build/out/escapement --size "${SIZE:-640x360}" --fps 30 --scale 1 --set MODE=film --stills "$out" --at "$1" > "$out/log" 2>&1 || tail -3 "$out/log"
