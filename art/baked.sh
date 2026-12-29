#!/usr/bin/env bash
# Sheets of the exported triangles with their baked occlusion: .build/out/baked/p<page>.png
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=.build/out/baked SPP="${SPP:-8}" EXTRA="--set BAKED=true" exec art/look.sh "$@"
