#!/usr/bin/env bash
# Path trace the trailer shot by shot, score it, publish trailer.mp4 + poster.
# Music and launch sound are the game's own Bloodshot audio (site/assets/audio).
set -euo pipefail
cd "$(dirname "$0")/.."
work=.build/out/film; mkdir -p "$work" site/assets
export BLOODSHOT_DENOISE=oidn
reel() { # name from to spp
  BLOODSHOT_SPP=$4 "${FILM:-.build/out/escapement}" --size "${SIZE:-1920x1080}" --fps 30 --scale 1 --set MODE=film \
    --render "$work/$1.mp4" --from "$2" --to "$3" --no-audio --no-verify --crf 10 > "$work/$1.log" 2>&1 || { tail -4 "$work/$1.log"; return 1; }
}
if [[ ${1:-} != mix ]]; then
  k=${SPP:-48}
  # Two at a time keeps the machine usable.
  { reel a 0s 4s $((k * 7 / 6)); reel c 8s 10s "$k"; reel e2 21s 26s $((k * 3 / 4)); } & p=$!
  { reel b 4s 8s "$k"; reel d 10s 16s $((k * 3 / 4)); reel e1 16s 21s $((k * 3 / 4)); }
  wait $p
fi
printf "file '%s.mp4'\n" a b c d e1 e2 > "$work/list.txt"
A=site/assets/audio
ffmpeg -v error -y -f concat -safe 0 -i "$work/list.txt" \
  -ss 1.0 -t 14 -i "$A/bed_iron.m4a" -i "$A/launch.m4a" -i .build/bloodshot-audio/target/escapement/place_m.wav -ss 5.0 -i "$A/music_launch.m4a" \
  -filter_complex "
    [1:a]aresample=48000,volume=3dB,afade=t=in:d=0.02,afade=t=out:st=12.2:d=1.6[bed];
    [4:a]aresample=48000,volume=-1dB,adelay=13000:all=1[score];
    [bed][score]amix=inputs=2:duration=longest:normalize=0,atrim=0:26,afade=t=out:st=23.8:d=2.2[m];
    [2:a]aresample=48000,volume=-7dB,adelay=13200:all=1,apad=whole_dur=26,atrim=0:26,afade=t=out:st=24:d=2[l];
    [3:a]aresample=48000,volume=-6dB,asplit=4[p1][p2][p3][p4];
    [p1]adelay=4000:all=1[q1];[p2]adelay=8000:all=1[q2];[p3]adelay=10000:all=1[q3];[p4]adelay=16000:all=1[q4];
    [m][l][q1][q2][q3][q4]amix=inputs=6:duration=first:normalize=0,alimiter=limit=0.80:level=disabled[a];
    [0:v]fade=t=in:st=0:d=0.25,fade=t=out:st=25.2:d=0.8,format=yuv420p[v]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset slow -b:v 3700k -maxrate 7500k -bufsize 9000k -profile:v high -r 30 -g 60 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 160k -movflags +faststart -t 26 "$work/trailer.mp4"
BLOODSHOT_SPP=192 "${FILM:-.build/out/escapement}" --size 1920x1080 --fps 30 --scale 1 --set MODE=film --stills "$work" --at 21s > "$work/poster.log" 2>&1
cwebp -quiet -q 86 -m 6 -sharp_yuv "$work/f630.png" -o "$work/trailer-poster.webp"
for f in trailer.mp4 trailer-poster.webp; do cp "$work/$f" "site/assets/.$f.tmp"; chmod 644 "site/assets/.$f.tmp"; mv -f "site/assets/.$f.tmp" "site/assets/$f"; done
ls -l site/assets/trailer.mp4 site/assets/trailer-poster.webp
