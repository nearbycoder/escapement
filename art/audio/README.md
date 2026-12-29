# ESCAPEMENT sound

All sound is composed and synthesised in Blood with [Bloodshot](https://github.com/anomalyco/bloodshot)
(MIT, pinned in `build.sh`). There are no recordings, samples or instrument packs, so the audio carries
no licence terms beyond this repository's own.

- `art/audio/build.sh` regenerates `site/assets/audio/`. Name sounds to rebuild only those.
- `art/audio/check.sh` decodes the loops and runs Bloodshot's audio QA on the repeated region.
- `src/loops.blood` has the notes, `src/music.blood` the players, `src/cues.blood` the one-shots,
  `src/instruments.blood` the tuned bars, desk and loop folding.

The motif is 5 1 2 3 (A D E F#). Day is D major at 80 BPM, deep is B minor at 60, launch is D major at 120.
One-shots use the same scale, so they sit inside any loop.

## Playing it

`audio.json` maps a name to `file`, `duration`, `gain` (linear, a starting balance), and for one-shots
`rateJitter` (vary `playbackRate` by up to ± this much per play). Loops add `loopStart` and `loopEnd` in seconds:

```js
const src = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: s.loopStart, loopEnd: s.loopEnd })
src.connect(gain).connect(ctx.destination)
src.start(when, s.loopStart)
```

One second of wrapped audio surrounds each loop region, so an AAC decoder that does not trim its
delay still loops cleanly.
