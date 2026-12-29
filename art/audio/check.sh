#!/usr/bin/env bash
# Decode the delivered loops and run Bloodshot's audio QA on exactly the region the game repeats.
# Needs ffmpeg and a finished build. Pictures land in .build/bloodshot-audio/target/escapement/.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$root/.build/bloodshot-audio/target/escapement"
check() { # name loopStart loopEnd
  ffmpeg -v error -y -i "$root/site/assets/audio/$1.m4a" \
    -af "aresample=48000,atrim=start_sample=$(($2 * 48000)):end_sample=$(($3 * 48000)),asetpts=N/SR/TB" -c:a pcm_s24le "$work/$1.decoded.wav"
  "$root/.build/bloodshot-audio/scripts/bloodshot" qa --audio "$work/$1.decoded.wav" --loop --loop-audio \
    --spec-out "$work/$1.spec.png" --seam-wave-out "$work/$1.seam.png" --json > "$work/$1.qa.json" || true
  echo "$1 $(grep -o '"passed":[a-z]*\|"integrated_lufs":[-0-9.]*\|"true_peak_dbtp":[-0-9.]*\|"click_count":[0-9]*\|"seam_delta":[0-9.]*' "$work/$1.qa.json" | tail -n +2 | tr '\n' ' ')"
  grep -q '^{"passed":true' "$work/$1.qa.json"
}
check music_day 1 97
check music_deep 1 97
check music_launch 1 81
