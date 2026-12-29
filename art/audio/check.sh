#!/usr/bin/env bash
# Decode the delivered beds and run Bloodshot's audio QA on exactly the region the game repeats.
# Needs ffmpeg and a finished build. Pictures land in .build/bloodshot-audio/target/escapement/.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$root/.build/bloodshot-audio/target/escapement"
bad=0
for name in bed_day bed_deep bed_tide bed_iron; do
  loop() { grep -o "\"$1\": [0-9.]*" "$work/$name.json" | grep -o '[0-9.]*$'; }
  ffmpeg -v error -y -i "$root/site/assets/audio/$name.m4a" \
    -af "aresample=48000,atrim=start=$(loop loopStart):end=$(loop loopEnd),asetpts=N/SR/TB" -c:a pcm_s24le "$work/$name.decoded.wav"
  "$root/.build/bloodshot-audio/scripts/bloodshot" qa --audio "$work/$name.decoded.wav" --loop --loop-audio \
    --spec-out "$work/$name.spec.png" --seam-wave-out "$work/$name.seam.png" --json > "$work/$name.qa.json" || true
  echo "$name $(grep -o '"passed":[a-z]*\|"integrated_lufs":[-0-9.]*\|"true_peak_dbtp":[-0-9.]*\|"click_count":[0-9]*\|"seam_delta":[0-9.]*' "$work/$name.qa.json" | tail -n +2 | tr '\n' ' ')"
  grep -q '^{"passed":true' "$work/$name.qa.json" || bad=1
done
exit $bad
