#!/usr/bin/env bash
# Rebuild every picture and model in site/assets from the Blood sources in art/src.
#   art/build.sh            everything (about 20 minutes, nearly all of it the trailer)
#   art/build.sh models     only models.bin + models.json   (also: icons ground keys trailer)
# The trailer uses the game's music, so run art/audio/build.sh first on a fresh checkout.
set -euo pipefail
cd "$(dirname "$0")"
./setup.sh
./stage.sh
want=("$@"); [[ $# -gt 0 ]] || want=(models ground icons keys trailer)
for part in "${want[@]}"; do
  case $part in
    models) ./export.sh; echo "models.bin + models.json complete" > ../site/assets/MODELS_READY ;;
    ground|icons|keys|trailer) "./$part.sh" ;;
    *) echo "unknown part: $part" >&2; exit 1 ;;
  esac
done
