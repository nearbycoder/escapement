# ESCAPEMENT art

Every model, icon, texture, picture and the trailer, written in Blood on Bloodshot.

`art/build.sh` fetches the pinned Bloodshot into `.build/`, compiles `art/src` and regenerates
`site/assets`. Needs macOS with Metal, Blood, `cwebp` and `ffmpeg`. Give it a part name
(`models`, `icons`, `ground`, `keys`, `trailer`) to rebuild just that.

| File | What it holds |
|---|---|
| `src/kit.blood` | Finishes, animation kinds and the part builders everything uses |
| `src/logistics.blood` `machines.blood` `items.blood` `world.blood` `ark.blood` | The models |
| `src/catalog.blood` | Every model name and its builder |
| `src/bake.blood` `export.blood` | Hidden-face removal, ambient occlusion, `models.bin` |
| `src/icons.blood` `ground.blood` | Icon atlas, seabed textures |
| `src/world_set.blood` `town.blood` `film.blood` | Terrain, sky and Moon; the factory layout; cameras for key art and trailer |

For the eye: `art/look.sh [pages]` renders contact sheets of the models, `art/baked.sh [pages]` shows
the exported triangles with their baked occlusion, `art/peek.sh 2s,9s` renders trailer frames. They
write to `.build/out`.
