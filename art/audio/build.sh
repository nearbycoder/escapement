#!/usr/bin/env bash
# Regenerate every ESCAPEMENT sound: fetch the pinned Bloodshot, compile the score, bounce, encode to AAC, and write
# site/assets/audio: the songs, one pack with everything small in it, and audio.json, the table the game plays from.
#   art/audio/build.sh                 everything
#   art/audio/build.sh place_m chop    only these (the pack and the table are rebuilt from the last full build)
#   art/audio/build.sh pack            only the pack and the table
# Needs git, curl, python3 and ffmpeg (or macOS afconvert, which is preferred when present).
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
engine="$root/.build/bloodshot-audio"
revision=31bd59ebe3d515775a211e4ad822cb5b25280bb3
work="$engine/target/escapement"
out="$root/site/assets/audio"

if [[ ! -d "$engine/.git" ]]; then
  git init -q "$engine"
  git -C "$engine" remote add origin https://github.com/anomalyco/bloodshot.git
fi
if [[ "$(git -C "$engine" rev-parse --verify HEAD 2>/dev/null || true)" != "$revision" ]]; then
  git -C "$engine" fetch -q --depth=1 origin "$revision"
  git -C "$engine" checkout -q --detach "$revision"
fi
[[ -d "$engine/pkg/audio" ]] || "$engine/scripts/bloodshot" setup --no-oidn
[[ "${1:-}" == pack ]] || "$root/art/audio/stage.sh"
program="$engine/target/escapement_audio"
mkdir -p "$work" "$out"
"$program" list "$work" 2>/dev/null

encode() { # name bitrate channels
  local wav="$work/$1.wav" m4a="$work/$1.m4a" part="$work/$1.part.m4a"
  if command -v afconvert >/dev/null; then
    afconvert -f m4af -d aac -s 0 -q 127 -b "$2" -c "$3" "$wav" "$part"
  else
    ffmpeg -v error -y -i "$wav" -ac "$3" -c:a aac -b:a "$2" -map_metadata -1 -movflags +faststart "$part"
  fi
  mv -f "$part" "$m4a"
}
make_one() { # name bitrate channels
  "$program" "$1" "$work" 2> "$work/$1.log" || { cat "$work/$1.log" >&2; return 1; }
  encode "$@"
}

if [[ "${1:-}" != pack ]]; then
  while read -r name rate channels; do
    [[ $# -eq 0 || " $* " == *" $name "* ]] && make_one "$name" "$rate" "$channels"
  done < "$work/list.txt"
fi

python3 "$root/art/audio/pack.py" "$work" "$out"
