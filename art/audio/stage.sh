#!/usr/bin/env bash
# Mirror the Blood sources into the pinned Bloodshot checkout and compile them there.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
engine="$root/.build/bloodshot-audio"
film="$engine/src/examples/flagship/escapement_audio"
mkdir -p "$film"
rm -f "${film:?}"/*.blood
cp "$root"/art/audio/src/*.blood "$film/"
"$engine/scripts/bloodshot" build escapement_audio
