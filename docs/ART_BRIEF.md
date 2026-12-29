# ESCAPEMENT art contract

A browser factory game. 2D gameplay on a plane, drawn with real 3D models from a tilted,
near-top-down camera (about 55 degrees down, narrow FOV). All geometry, icons, textures, key art, trailer
and sound are made with **Bloodshot** (github.com/anomalyco/bloodshot) in **Blood**. The game
code (sim/ and site/play/) is written by someone else at the same time: stay inside
`art/`, `site/assets/` and `.build/`.

## Setting and look

The Moon is falling. It took the sea first. You build a clockwork factory on the drained ocean floor
and assemble an Ark to leave Earth.

- **World:** bleached salt flats, dried coral (faded pink), kelp-wood, tide-pool teal, rusted shipwrecks.
  Daylight, warm-white sun, long soft shadows. It is a bright, pale world, not a dark sci-fi one.
- **Machines:** a watchmaker's workshop scaled up. Cream enamel housings, brass trim and gears, blued-steel
  rods, oxide-red accents, visible moving gears. Chunky, toy-like, readable at 40 px. Bevel edges.
- **Palette (sRGB):** enamel `#EFE6D2`, brass `#C39A4A`, blued steel `#2C4A73`, oxide red `#B5402A`,
  iron `#5B6066`, dark iron `#33373C`, copper `#C4703F`, sea-glass `#7FB8A8`, coral `#E2A08C`, salt `#E9E3D6`,
  kelp wood `#8A6A45`, concrete `#B9B2A4`, glow amber `#FFB347`, glow teal `#6FE3D0`.

## Coordinates

1 unit = 1 tile. +Y up, +X east, +Z south. Model origin is the centre of the footprint at ground level.
Models face **north (-Z)**: belts carry toward -Z, inserters pick up at +Z and drop at -Z, outputs leave at -Z.
Stay inside the footprint (0.04 margin each side). Heights: belts 0.22 (carrying surface at y = 0.20), inserters
about 0.7, 3x3 machines 1.4 to 2.2, refinery up to 3.5, ark stages stack.

## Deliverable 1: `site/assets/models.bin` + `site/assets/models.json`

Little-endian. All vertices, then all indices.

- vertex stride **32 bytes**: `f32 px,py,pz` | `i8 nx,ny,nz,0` (normal * 127) | `u8 r,g,b,ao`
  (sRGB albedo, baked ambient occlusion 0..255) | `u8 metallic, roughness, emissive, tint` (0..255;
  `tint` = how strongly the per-instance colour multiplies this vertex) | `f32 u` | `f32 surf_v`
- `u32` indices, relative to the model's own vertex base
- belt carrying surfaces: `u` = -1..1 across, `surf_v` = 0..1 along the direction of travel (entry to exit, also round
  curves) and set byte `tint` = 255 and `emissive` = 1 as a "scrolling belt surface" marker. Everything else `u = surf_v = 0`.
- bake AO per vertex by hemisphere ray casting against the model and a ground plane (subdivide big flat faces near contacts
  if AO looks blotchy).

```json
{ "vertexBytes": N, "indexBytes": M, "models": { "assembler1": { "vbase": 0, "vcount": 0, "height": 1.8,
  "parts": [ { "ioff": 0, "icount": 0, "anim": "static" },
             { "ioff": 0, "icount": 0, "anim": "spin", "pivot": [0,1,0], "axis": [0,1,0], "rate": 1.0 } ] } } }
```

`ioff` counts indices from the start of the index block. `anim` is one of
`static`; `spin` (radians = phase*rate about pivot/axis); `bob` (offset = axis*sin(phase*rate)*`amp`);
`swing` (radians = sin(phase*rate)*`amp`); `aux` (radians = instance aux*rate; inserter arms: aux 0 = hand over +Z pickup,
aux pi = hand over -Z drop). Give every machine at least one moving part. Budget: machines 600-2500 triangles,
big set pieces up to 6000, belts under 150, items under 160.

### Building models (width x depth in tiles)

`belt_straight` 1x1, `belt_curve` 1x1 (enters from +X side i.e. item comes from the east, exits -Z; the game mirrors it by
negative X scale, so also export `belt_curve_l` entering from -X), `tunnel_in` 1x1 (belt goes down into a hood toward -Z), `tunnel_out` 1x1,
`splitter` 1x1, `inserter` 1x1 (base static; arm+hand `aux`), `inserter_long` 1x1, `inserter_stack` 1x1, `inserter_burner` 1x1,
`chest_wood` 1x1, `chest_iron` 1x1, `chest_steel` 1x1, `chest_supply` 1x1, `chest_demand` 1x1, `drone_port` 3x3, `drone` (0.5, flies),
`burner_drill` 2x2, `drill` 3x3, `deep_drill` 5x5, `pumpjack` 3x3, `furnace_stone` 2x2, `furnace_steel` 2x2, `furnace_arc` 3x3,
`assembler1` `assembler2` `assembler3` 3x3 (same family, richer each tier), `chem_plant` 3x3, `refinery` 5x5, `centrifuge` 3x3,
`liquefier` 3x3, `autoclave` 3x3, `lab` 3x3 (a small observatory with a turning brass orrery), `pump` 1x1, `pipe_x` 1x1 four-way hub,
`pipe_i` 1x1 straight along Z, `pipe_l` 1x1 joins -Z and +X, `pipe_t` 1x1 joins -Z, +X, +Z, `pipe_end` 1x1 opening at -Z, `pipe_tunnel` 1x1 (opening at +Z, dives toward -Z),
`tank` 3x3, `boiler` 3x2, `engine` 3x5 (steam engine with flywheel), `solar` 3x3, `accumulator` 2x2, `reactor` 5x5,
`pole_small` 1x1 (wire height 1.9), `pole_medium` 1x1 (2.4), `substation` 2x2 (2.8), `metronome` 3x3 (a giant metronome, arm `swing`),
`moon_catcher` 5x5 (upturned dish), `lamp` 1x1, `cradle` 9x9 (launch pad and gantry; keep a 5x5 clear centre),
`ark_1` engines skirt, `ark_2` lower tanks, `ark_3` upper tanks, `ark_4` hull, `ark_5` guidance and life ring, `ark_6` nose and payload
(each about 4.4 wide, origin on the pad, already offset upward so all six stack into one rocket about 16 high). The rocket should be gorgeous.

### World models

`player` (0.8 tall: a tinkerer in a cream diving-suit with a brass helmet; parts: body static, two legs `swing` opposite phase),
`tree_1..3` (dead kelp-wood trunks and coral fans, 1-2.5 tall), `coral_1..3`, `rock_1..3` (0.5-1.2 wide), `ore_1..3` (a flattish cluster
about 0.8 wide of nuggets, full `tint` so the game colours it), `seep` (black tar pool 1x1 with rim), `wreck_1..3` (rusted ship hull pieces, about 5x3),
`meteor` (glowing moon rock, 0.6), `ghost_arrow` (flat chevron 0.6 pointing -Z).

### Item models: name them `item_<id>`, about 0.26 wide, sitting on y = 0, distinct silhouettes and colours

driftwood stone coal iron_ore copper_ore quartz bauxite rutile uranium_ore moonshard iron_plate copper_plate brick steel glass
silicon aluminium titanium lithium gear copper_wire iron_rod spring bearing motor circuit adv_circuit processor chronochip concrete frame
plastic rubber sulfur battery carbon_fiber composite aerogel heat_tile superalloy solid_fuel fuel_rod ruby sapphire emerald
ruby2 sapphire2 emerald2 dial_red dial_green dial_blue dial_amber dial_violet dial_white dial_black (a tiny enamel clock face with hands on
a brass puck, coloured face) thruster turbopump astrolabe hull_section life_support cryotank propellant seed_vault cryo_pod reactor_core
heat_shield memory_core

## Deliverable 2: icons, `site/assets/icons.webp` + `site/assets/icons.json`

Path-traced by Bloodshot from the same meshes, transparent background, 96x96 cells, three-quarter view, soft key light, slight contact
shadow. One per item id above, one per building id: belt1 belt2 belt3 tunnel1 tunnel2 tunnel3 splitter inserter_burner inserter
inserter_long inserter_fast inserter_stack chest_wood chest_iron chest_steel chest_supply chest_demand drone_port drone burner_drill drill
deep_drill pumpjack furnace_stone furnace_steel furnace_arc assembler1 assembler2 assembler3 chem_plant refinery centrifuge liquefier
autoclave lab pump pipe pipe_tunnel tank boiler engine solar accumulator reactor pole_small pole_medium substation metronome moon_catcher
lamp cradle ark, and one droplet icon per fluid: seawater crude naphtha residue lubricant acid hydrogen oxygen steam.
Tier tints (belts, tunnels): t1 brass, t2 oxide red, t3 blued steel. inserter_fast = inserter tinted blued steel.
JSON: `{ "cell": 96, "cols": C, "icons": { "gear": 0, ... } }`.

## Deliverable 3: ground textures

`site/assets/ground_{salt,sand,silt,reef,concrete}.webp` 512x512 seamless albedo, plus one shared `ground_detail_n.webp` normal map. Subtle,
low contrast; machines must read on top.

## Deliverable 4: key art and trailer (Bloodshot path traced)

- `site/assets/keyart.webp` 2560x1440 and `keyart-mobile.webp` 1080x1440: a busy factory at low sun on the seabed, belts full of items, the Ark
  half-built on its cradle, an enormous cracked Moon low over the horizon. Leave calm space upper left for a title. No text.
- 3 or 4 `site/assets/render-*.webp` 1600x1000 close-up beauty shots of machines.
- `site/assets/trailer.mp4` 20-30 s 1080p H.264 under 14 MB + `trailer-poster.webp`: belt run macro, inserters in rhythm, pull back over the
  factory, the Ark lifting off past the Moon. Cut on the beat of a clock tick. Bloodshot score.

## Deliverable 5: sound (Bloodshot audio), `site/assets/audio/`

`.m4a` or `.mp3`: music loops `music_day`, `music_deep`, `music_launch` (60-120 s, seamless, calm mechanical-orchestral: tick-tock percussion,
marimba, soft strings; pleasant for hours), and short one-shots `place remove rotate click craft pickup mine_stone mine_ore chop research_done
stage_done launch meteor error unlock`.

## Order

Deliver 1 first and fast (rough is fine, then refine), because the game needs it. Keep sources in `art/` and a one-command `art/build.sh`
that fetches a pinned Bloodshot into `.build/`, stages the sources and regenerates everything.
