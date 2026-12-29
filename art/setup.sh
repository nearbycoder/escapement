#!/usr/bin/env bash
# Fetch the pinned Bloodshot into .build/bloodshot. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
revision=31bd59ebe3d515775a211e4ad822cb5b25280bb3
engine=.build/bloodshot
if [[ ! -d "$engine/.git" ]]; then
  mkdir -p "$engine"
  git -C "$engine" init -q
  git -C "$engine" remote add origin https://github.com/anomalyco/bloodshot.git
fi
if [[ $(git -C "$engine" rev-parse HEAD 2>/dev/null || true) != "$revision" ]]; then
  git -C "$engine" fetch -q --depth=1 origin "$revision"
  git -C "$engine" checkout -q --detach "$revision"
fi
command -v cwebp >/dev/null && command -v ffmpeg >/dev/null || { echo "Needs cwebp and ffmpeg: brew install webp ffmpeg" >&2; exit 1; }
[[ -e "$engine/.escapement-setup" ]] || { "$engine/scripts/bloodshot" setup; touch "$engine/.escapement-setup"; }
