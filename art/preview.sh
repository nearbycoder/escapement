#!/usr/bin/env bash
# Icon atlas on mid grey and tiled ground maps, for the eye.
set -euo pipefail
cd "$(dirname "$0")/../.build/out"; mkdir -p look
ffmpeg -v error -y -f lavfi -i color=c=0x6b6a66:s=1152x1056 -i icons/icons.png -filter_complex "[0][1]overlay=0:0" -frames:v 1 look/atlas.png
in=(); f=""; i=0
for n in salt sand silt reef concrete detail_n; do
  in+=(-i "ground/ground_$n.png")
  f+="[$i]format=rgb24,split=4[a$i][b$i][c$i][d$i];[a$i][b$i]hstack[t$i];[c$i][d$i]hstack[u$i];[t$i][u$i]vstack,scale=640:640[g$i];"; i=$((i+1))
done
ffmpeg -v error -y "${in[@]}" -filter_complex "$f[g0][g1][g2]hstack=3[x];[g3][g4][g5]hstack=3[y];[x][y]vstack" -frames:v 1 look/ground.png
