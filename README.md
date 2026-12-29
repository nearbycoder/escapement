# Escapement

The Moon is falling. It took the sea first. Build a clockwork factory on the drained seabed, by hand and then by belt, and leave Earth.

**[Play it in your browser](https://nearbycoder.github.io/escapement/play/)** · [Website and trailer](https://nearbycoder.github.io/escapement/) · [Walk around a finished works](https://nearbycoder.github.io/escapement/play/?works)

![The Ark lifts off in front of a cracked Moon](site/assets/og.jpg)

![A finished works from above: belts, observatories, refineries and the Ark on its pad](site/assets/cap-works.webp)

## The game

- Start with an empty pack. Mine, chop and smelt by hand, then hand each job to a machine.
- Two-lane belts, tunnels, splitters, five kinds of inserter, couriers, pipes, steam, sun and reactors.
- 140 recipes, 26 of them alternates found in shipwrecks. 191 researches in ten branches and seven eras.
- Six Ark stages gate the later eras, then one launch.
- Regulators (overclocking), jewels (modules), metronomes (beacons), blueprints you can share as text, undo.
- No enemies, no decay, no fail state. Autosaves in the browser, with file export.

A steady first run is estimated at about eight hours. That number comes from a model, [`tools/pacing.mjs`](tools/pacing.mjs), not from timed play-tests.

## How it is made

| Part | Where | Language |
| --- | --- | --- |
| Simulation, rules, saves, draw lists | [`sim/`](sim/src) | [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly |
| Models, icons, textures, key art, film | [`art/`](art) | Blood, with [Bloodshot](https://github.com/anomalyco/bloodshot) |
| Music and effects | [`art/audio/`](art/audio) | Blood, with Bloodshot |
| Renderer and interface | [`site/play/`](site/play) | WebGL 2 and plain JavaScript, no dependencies, no build step |

The page holds no game rules. It asks the Blood module for what to draw and what things cost, and passes clicks back.

## Run it

```sh
python3 -m http.server -d site 8000   # then open http://localhost:8000
```

To change the simulation, install Blood 0.0.24 and LLVM's `wasm-ld`:

```sh
blood test sim             # simulation tests
./build.sh                 # builds site/play/escapement.wasm
node tools/opening.mjs 7   # a bot plays the first ten minutes from nothing
node tools/pacing.mjs      # the length model
node tools/showcase.mjs    # rebuilds the visitable works
node tools/tree-json.mjs   # research data for the website
```

Rebuilding art needs a Bloodshot checkout; see the scripts in `art/`. Fonts are Federo and Jost, both under the SIL Open Font License.

MIT licensed.
