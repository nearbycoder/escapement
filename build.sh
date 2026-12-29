#!/usr/bin/env bash
# Builds the game's WebAssembly from Blood. Needs Blood (blood-lang.org) and wasm-ld (brew install llvm lld).
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:/opt/homebrew/opt/lld/bin:/opt/homebrew/opt/lld@22/bin:/opt/homebrew/opt/llvm/bin:/opt/homebrew/opt/llvm@22/bin:$PATH"
blood build sim --target wasm32-unknown-unknown --emit cdylib --opt 3 -o site/play/escapement.wasm
chmod 644 site/play/escapement.wasm
ls -l site/play/escapement.wasm | awk '{print $5 " bytes"}'
