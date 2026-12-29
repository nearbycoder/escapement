#!/usr/bin/env bash
# Regenerate every ESCAPEMENT sound: fetch the pinned Bloodshot, compile the score, bounce,
# encode to AAC and write site/assets/audio/audio.json.
#   art/audio/build.sh            everything
#   art/audio/build.sh place chop only these (audio.json is rebuilt from the last full build)
# Needs git, curl and ffmpeg (or macOS afconvert, which is preferred when present).
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
engine="$root/.build/bloodshot-audio"
revision=31bd59ebe3d515775a211e4ad822cb5b25280bb3
work="$engine/target/escapement"
out="$root/site/assets/audio"
music=(music_day music_deep music_launch)
cues=(place remove rotate click craft pickup mine_stone mine_ore chop research_done stage_done launch meteor error unlock)

if [[ ! -d "$engine/.git" ]]; then
  git init -q "$engine"
  git -C "$engine" remote add origin https://github.com/anomalyco/bloodshot.git
fi
if [[ "$(git -C "$engine" rev-parse --verify HEAD 2>/dev/null || true)" != "$revision" ]]; then
  git -C "$engine" fetch -q --depth=1 origin "$revision"
  git -C "$engine" checkout -q --detach "$revision"
fi
[[ -d "$engine/pkg/audio" ]] || "$engine/scripts/bloodshot" setup --no-oidn
"$root/art/audio/stage.sh"
mkdir -p "$work" "$out"

encode() { # name bitrate channels
  local wav="$work/$1.wav" m4a="$out/$1.m4a" part="$work/$1.part.m4a"
  if command -v afconvert >/dev/null; then
    afconvert -f m4af -d aac -s 0 -b "$2" -c "$3" "$wav" "$part"
  else
    ffmpeg -v error -y -i "$wav" -ac "$3" -c:a aac -b:a "$2" -map_metadata -1 -movflags +faststart "$part"
  fi
  mv -f "$part" "$m4a"
}
make_one() {
  "$engine/target/escapement_audio" "$1" "$work" 2> "$work/$1.log" || { cat "$work/$1.log" >&2; return 1; }
  case "$1" in
    music_*) encode "$1" 128000 2 ;;
    stage_done|launch) encode "$1" 80000 1 ;;
    *) encode "$1" 64000 1 ;;
  esac
}

want=("$@")
[[ $# -gt 0 ]] || want=("${music[@]}" "${cues[@]}")
pids=()
for name in "${want[@]}"; do
  # A song already renders its stems in parallel, so songs take turns; cues are tiny.
  if [[ "$name" == music_* ]]; then make_one "$name"; else make_one "$name" & pids+=($!); fi
done
for pid in ${pids[@]+"${pids[@]}"}; do wait "$pid"; done

{
  printf '{\n'
  sep=''
  for name in "${music[@]}" "${cues[@]}"; do
    printf '%s  "%s": %s' "$sep" "$name" "$(cat "$work/$name.json")"
    sep=$',\n'
  done
  printf '\n}\n'
} > "$work/audio.json"
mv -f "$work/audio.json" "$out/audio.json"
du -ch "$out"/*.m4a | tail -1
