# ESCAPEMENT sound

All sound is composed and synthesised in Blood with [Bloodshot](https://github.com/anomalyco/bloodshot)
(MIT, pinned in `build.sh`). There are no recordings, samples or instrument packs, so the audio carries
no licence terms beyond this repository's own.

- `art/audio/build.sh` regenerates `site/assets/audio/`. Name sounds to rebuild only those; `pack` rewrites only the pack and the table.
- `art/audio/check.sh` decodes the beds and runs Bloodshot's audio QA on the region the game repeats.
- `node tools/checks/sound.mjs` listens to the running game: names, levels, clipping, silence when hidden, the launch.

| Source | What is in it |
| --- | --- |
| `src/songs.blood` | Four slow beds (day, iron, tide, deep) and the launch, a score written second by second to the launch clock |
| `src/notes.blood` | Single notes of ten instruments, for the band that plays over the beds and for rewards |
| `src/works.blood` | Twelve endless machine textures, and the single strokes the game puts on the beat |
| `src/cues.blood` | Everything the hand does: interface, building, digging, walking |
| `src/rewards.blood` | Rewards, the Moon, trouble, the launch, and things far away |
| `src/matter.blood` | What things are made of: brass, steel, enamel, wood, stone, glass, and noise shaped by hand |
| `src/instruments.blood`, `src/music.blood` | Tuned bars, players, the desk, loop folding |

Everything is in D major pentatonic. The motif is 5 1 2 3 (A D E F#). Day, iron and tide run at 80 beats a minute, deep at 60, the launch at 120,
so a texture of six seconds is a whole number of beats in all of them.

## The table

`audio.json` lists `packs` and `sounds`. A sound has a `file`, or a `pack` with `at` and `size` in bytes. `gain` brings it to the loudness
its source asks for, so the game needs no balance of its own.

| `kind` | Fields |
| --- | --- |
| `song` | `loopStart`, `loopEnd` in seconds, with a second of wrapped sound on each side; `bpm`. The chords are copied in `site/play/js/music.js` |
| `score` | `duration`. Played once, from wherever the launch clock is |
| `works` | `loopStart`, `loopEnd` |
| `notes` | `zones` (MIDI notes), one every `slot` seconds |
| `cue` | `takes` of the same thing, one every `slot` seconds; `drift`, how many semitones each play may wander |

## Who plays what

`site/play/js/audio.js` is the desk: volumes, limiter, ducking, menus that muffle, and the list of what each event sounds like.
`music.js` chooses songs, leads the band and keeps the beat. `voices.js` is the machines, the wind and the Moon.
