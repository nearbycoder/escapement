# ESCAPEMENT art

Every model, icon, texture, picture and the trailer, written in Blood on Bloodshot.

`art/build.sh` fetches the pinned Bloodshot into `.build/`, compiles `art/src` and regenerates
`site/assets`. Needs macOS with Metal, Blood, `cwebp` and `ffmpeg`. Give it a part name
(`models`, `icons`, `ground`, `keys`, `trailer`) to rebuild just that.

| File | What it holds |
|---|---|
| `src/kit.blood` | Finishes, material classes, animation kinds and the basic part builders |
| `src/forge.blood` | Rounded turning, plates and boxes with edge wear |
| `src/fittings.blood` | The parts drawer: gears that mesh, balances, valves, gauges, bolts, panels, chimneys |
| `src/logistics.blood` `machines*.blood` `items.blood` `world.blood` `ark.blood` | The models |
| `src/catalog.blood` | Every model name and its builder |
| `src/bake.blood` `export.blood` | Hidden-face removal, ambient occlusion, `models.bin` |
| `src/icons.blood` `ground.blood` | Icon atlas, seabed textures |
| `src/world_set.blood` `town.blood` `film.blood` | Terrain, sky and Moon; the factory layout; cameras for key art and trailer |

Each model is exported twice, `near` for close views and `far` for the crowd, with the same parts and
motion. Detail 1 is far, 2 near, 3 and up for films and icons. Far meshes drop pieces too small to see;
wrap thin pieces that make the outline in `m.hold(true)` and `m.hold(false)` to keep them.

`art/view.sh name "drill lab / lab~far"` renders a few models close up, `art/count.sh "drill lab"` prints
their triangles, and `art/check.py` checks the published files.

For the eye: `art/look.sh [pages]` renders contact sheets of the models, `art/baked.sh [pages]` shows
the exported triangles with their baked occlusion, `art/peek.sh 2s,9s` renders trailer frames. They
write to `.build/out`.
