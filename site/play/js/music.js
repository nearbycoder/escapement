// The music. Slow beds of bowed strings are recordings (art/audio/src/songs.blood); a small band plays over them live, note by note, so no pass is
// like the last. Rests between songs are long, and the works is what you hear in them. Machines and rewards take their beat and their notes from here.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, midi = s => { const m = /^([A-G]#?)(\d)$/.exec(s); return 12 * (+m[2] + 1) + { C: 0, D: 2, E: 4, F: 5, 'F#': 6, G: 7, A: 9, B: 11, 'C#': 1 }[m[1]]; };
// The chords under each bed, as the score plays them. Each lasts `beats`.
const bed = (bpm, beats, chords) => ({ bpm, beats, chords: chords.split(', ').map(c => c.split(' ').map(midi)) });
const BEDS = {
  bed_day: bed(80, 8, 'D3 A3 E4 F#4, B2 F#3 D4 E4, G2 D3 B3 F#4, A2 E3 B3 D4, F#2 D3 A3 E4, G2 D3 A3 B3, E2 B2 G3 D4, A2 E3 A3 D4, B2 F#3 C#4 D4, F#2 C#3 A3 E4, G2 D3 B3 F#4, F#2 D3 A3 D4, G2 D3 A3 B3, F#2 D3 A3 F#4, E2 B2 G3 F#4, A2 E3 B3 D4'),
  bed_deep: bed(60, 8, 'B2 F#3 C#4 D4, G2 D3 B3 F#4, E2 B2 G3 F#4, F#2 C#3 A3 E4, G2 D3 A3 B3, F#2 D3 A3 E4, E2 B2 G3 D4, A2 E3 B3 C#4, B2 F#3 C#4 D4, G2 D3 A3 F#4, E2 B2 F#3 G3, F#2 C#3 F#3 B3'),
  bed_tide: bed(80, 6, 'E2 B2 G3 F#4, E2 C#3 A3 E4, G2 D3 B3 F#4, F#2 D3 A3 F#4, E2 B2 G3 D4, C3 G3 B3 E4, B2 G3 D4 G4, A2 E3 C#4 E4, D3 A3 D4 F#4, B2 F#3 D4 F#4, G2 D3 B3 D4, A2 E3 A3 C#4, F#2 C#3 A3 E4, B2 F#3 B3 D4, E2 B2 G3 D4, A2 E3 G3 D4'),
  bed_iron: bed(80, 8, 'B2 F#3 D4 F#4, A2 F#3 D4 E4, G2 D3 B3 F#4, E2 B2 G3 D4, F#2 D3 A3 F#4, G2 D3 B3 D4, A2 E3 B3 D4, A2 E3 C#4 E4, B2 F#3 D4 F#4, D3 A3 D4 F#4, E2 B2 G3 F#4, G2 D3 B3 G4, F#2 C#3 A3 E4, G2 D3 B3 F#4, A2 E3 A3 D4, A2 E3 C#4 E4'),
};
const WAS = { music_day: 'bed_day', music_deep: 'bed_deep' };
// The band's book. A pulse is a chord walked in eighths (a digit is a tone of the chord, counted up; - is a rest). A phrase is [eighth, steps along the scale] from a tone of the chord.
const PULSE = { 8: ['0-2-1-2-', '0--2--1-', '0123--2-', '0-1-2-3-', '-2-1-2-3', '0---2---', '02-1-3-2', '0-3-2-1-'], 6: ['0-2-1-', '012321', '0--2--', '0-12--', '-2-1-3', '0-321-'] };
const PHRASE = [[[0, 0], [3, 1], [4, 2], [8, 1], [11, 0], [12, -1]], [[0, 2], [2, 1], [3, 0], [6, 1], [8, 2]], [[0, 0], [1, 1], [2, 2], [4, 4], [10, 3], [12, 2]], [[4, 3], [6, 2], [8, 3], [12, 1]], [[0, 4], [4, 3], [6, 2], [8, 0]], [[2, 0], [3, 1], [6, 2], [10, 1], [11, 2], [14, 3]], [[0, 3], [8, 2]], [[0, 0], [6, 2], [8, 4], [14, 3]], [[0, 5], [2, 4], [4, 2], [7, 1], [8, 2]], [[4, 0], [5, 1], [6, 2], [7, 3], [8, 4]]];
const SCALE = [0, 2, 4, 7, 9].map(v => v + 2); // D E F# A B
const near = (m, list) => { let b = m, d = 99; for (const q of list) { const e = Math.abs(((m - q + 6) % 12 + 12) % 12 - 6); if (e < d) { d = e; b = m - (((m - q + 6) % 12 + 12) % 12 - 6); } } return b; };
const step = (m, n) => { let o = Math.floor((m - 2) / 12), i = [0, 2, 4, 7, 9].indexOf(((m - 2) % 12 + 12) % 12); if (i < 0) i = [0, 2, 4, 7, 9].findIndex(v => v > ((m - 2) % 12 + 12) % 12), i = i < 0 ? 4 : i; i += n; o += Math.floor(i / 5); i = ((i % 5) + 5) % 5; return o * 12 + SCALE[i]; };
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Music {
  constructor(S) { this.S = S; this.clk = { k: 'bed_day', bpm: 80, t0: 0 }; this.now = null; this.rest = 0; this.q = []; this.next = 0; this.span = 0; this.past = []; this.mode = 'title'; this.book = null; this.r = Math.random; this.wanted = null; }
  wake() {
    const S = this.S, c = S.ctx, t = c.currentTime; this.band = c.createGain(); this.wet = c.createGain(); this.wet.gain.value = .55; const v = this.hall = c.createConvolver(), sr = c.sampleRate, n = Math.floor(sr * 2.6), b = c.createBuffer(2, n, sr);
    // A room for the band: noise that dies away, its treble first.
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const u = i / sr, a = .5 * Math.exp(-u * 1.1) + .03; y += (Math.random() * 2 - 1 - y) * a; d[i] = u < .012 ? 0 : y * Math.exp(-u * 2.6) * Math.min(1, (u - .012) / .02); } } v.buffer = b;
    this.band.connect(S.n.songs); this.band.connect(this.wet).connect(v).connect(S.n.songs); this.clk.t0 = t; this.next = 0; this.rest = t + (this.mode === 'title' ? .2 : 1.5); this.drone();
  }
  // ---- The clock everything keeps to
  beat(t = this.S.ctx.currentTime) { return (t - this.clk.t0) * this.clk.bpm / 60; }
  at(beat) { return this.clk.t0 + beat * 60 / this.clk.bpm; }
  // The time of the next line on a grid of `per` lines to the beat, at least `lead` seconds from now.
  line(per = 4, lead = .02) { return this.at(Math.ceil(this.beat(this.S.ctx.currentTime + lead) * per - 1e-6) / per); }
  onBeat(f) { if (this.S.ctx) f(this.line(1, .03)); }
  chord(t = this.S.ctx.currentTime) { const b = BEDS[this.clk.k], i = Math.floor(this.beat(t) / b.beats); return b.chords[((i % b.chords.length) + b.chords.length) % b.chords.length]; }
  // The note of the chord now sounding that is nearest to m.
  tone(m, t) { return near(m, this.chord(t)); }

  // ---- The band
  note(voice, m, t, vol, pan = 0, out = this.band) {
    const S = this.S, z = S.meta[voice]; if (!z || !S.buf[voice]) return; let i = 0; for (let j = 1; j < z.zones.length; j++) if (Math.abs(z.zones[j] - m) < Math.abs(z.zones[i] - m)) i = j; const c = S.ctx, s = c.createBufferSource(), g = c.createGain(), rate = Math.pow(2, (m - z.zones[i]) / 12); s.buffer = S.buf[voice]; s.playbackRate.value = rate; g.gain.value = z.gain * vol;
    let q = s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; q = q.connect(p); } q.connect(out); s.start(Math.max(t, c.currentTime), i * z.slot, z.slot); return q;
  }
  // A reward: a run up the chord on the beat of the moment. It goes past the ducking, because the ducking is for it.
  flourish(voice, up, n, vol = 1, delay = 0) {
    const S = this.S; if (!S.ctx || !S.buf[voice] || S.vol.sfx <= 0) return; const t = this.line(4, .02 + delay), c = this.chord(t), d = 60 / this.clk.bpm / (n > 4 ? 8 : 4), l = []; for (let m = 62 + up - 2; l.length < n; m++) if (c.some(q => (m - q) % 12 === 0)) l.push(m);
    for (let i = 0; i < n; i++) { const s = this.note(voice, l[i], t + i * d, vol * (i === n - 1 ? 1.25 : .85) * (S.vol.sfx / .8) ** 2, (i - n / 2) * .08, S.n.ui); if (s) s.connect(this.wet); }
  }
  // What the band plays in the coming chord. Each pass over a bed draws a new page: who walks the chord, who sings, and where they rest.
  page() {
    const r = this.r, G = this.S.G, deep = this.clk.k === 'bed_deep', tide = this.clk.k === 'bed_tide', iron = this.clk.k === 'bed_iron', size = clamp((G.hud?.built || 0) / 150, 0, 1), one = l => l[r() * l.length | 0];
    const pulse = one(tide ? ['n_harp', 'n_box', 'n_harp'] : deep ? ['n_vibes', 'n_harp'] : iron ? ['n_marimba', 'n_marimba', 'n_harp'] : ['n_marimba', 'n_harp', 'n_marimba', 'n_vibes']), solo = one((tide ? ['n_celesta', 'n_box', 'n_glass'] : deep ? ['n_glass', 'n_celesta', 'n_vibes'] : iron ? ['n_anvil', 'n_vibes', 'n_horn'] : ['n_celesta', 'n_vibes', 'n_box', 'n_glass', 'n_horn']).filter(v => v !== pulse && v !== this.book?.solo));
    const six = BEDS[this.clk.k].beats === 6, P = PULSE[six ? 6 : 8], a = r() * PHRASE.length | 0; this.book = { pulse, solo, a: one(P), b: one(P), tunes: [a, (a + 1 + (r() * 4 | 0)) % PHRASE.length, (a + 5) % PHRASE.length], shape: one(['0-1-02-1', '01--0-2-', '--0-1-02', '0--12-0-', '-0-2-01-']), from: this.now?.pass ? r() * 3 | 0 : 2 + (r() * 2 | 0), thick: (deep ? .35 : .55) + size * .3, centre: solo === 'n_horn' ? 59 : solo === 'n_vibes' || solo === 'n_anvil' ? 69 : 78, six };
  }
  write(i, alone) {
    const B = BEDS[this.clk.k], n = B.chords.length, c = B.chords[((i % n) + n) % n], at = i * B.beats, k = ((i % n) + n) % n, r = this.r; if (!k || !this.book) this.page(); const b = this.book, eighths = B.beats * 2, half = eighths / 2, put = (e, voice, m, v, pan) => this.q.push({ t: at + e / 2 + (r() - .5) * .018, voice, m, v: v * (.88 + r() * .24), pan });
    const up = m => { while (m < 55) m += 12; return m; }, tones = c.slice(1).map(up).sort((x, y) => x - y); tones.push(tones[0] + 12);
    // The walk: out for a stretch in every eight, and thinner at the ends.
    if (!alone && k >= b.from && k % 8 !== 7 && (k % 4 !== 3 || r() < b.thick)) for (let h = 0; h < 2; h++) { const p = h && k % 2 ? b.b : b.a; for (let e = 0; e < p.length; e++) if (p[e] !== '-' && (e % 4 === 0 || r() < .6 + b.thick * .5)) put(h * half + e, b.pulse, tones[+p[e]], (b.pulse === 'n_vibes' ? .15 : .24) * (e ? 1 : 1.3), -.28 + tones[+p[e]] % 5 * .05); }
    // The tune: question, answer, and as much silence.
    const s = b.shape[k % 8]; if (s !== '-' && (alone || k >= b.from + 1)) { const f = PHRASE[b.tunes[+s]], m = near(b.centre + (k % 8 > 3 ? 2 : -1), c); for (const [e, d] of f) if (e < eighths) { const q = d ? step(m, d) : m; put(e, b.solo, e % 4 ? q : near(q, c), (alone ? .3 : .38) * (b.solo === 'n_horn' ? .8 : 1), .22); } }
    if (alone && r() < .5) put(0, 'n_bow', near(50, c), .32, -.1); if (!alone && this.clk.k !== 'bed_iron' && k % 8 === 4 && r() < .5) put(0, 'n_bell', near(50, c), .22, .4);
  }

  // ---- Which song, and when
  mood() { const G = this.S.G, h = G.hud; if (this.mode !== 'play') return 'bed_tide'; const d = (h?.tick ?? 0) % 25200, sun = h?.sun ?? 1; if (sun < .3) return 'bed_deep'; if (sun < .72 && d > 6000 && d < 12000) return 'bed_tide'; return this.late() && this.past.at(-1) !== 'bed_iron' ? 'bed_iron' : 'bed_day'; }
  late() { return (this.S.G.hud?.stage || 0) >= 2 || (this.S.G.hud?.built || 0) > 220; }
  // Older calls by name. The launch and what follows it are kept by the launch clock.
  ask(name) { const k = WAS[name] ?? name; if (BEDS[k] && this.mode === 'play' && !this.now) this.wanted = k; }
  async start(k, { fade = 3, vol = 1 } = {}) {
    if (this.coming === k) return; this.coming = k; const S = this.S, b = await S.get(k); if (this.coming !== k) return; this.coming = null; if (this.mode === 'launch') return; if (!b) { this.rest = S.ctx.currentTime + 40; S.drop(k); return; } const m = S.meta[k], c = S.ctx, old = this.now, t = Math.max(c.currentTime + .05, this.line(1, .05)); if (old) this.end(old.k === k ? .5 : fade);
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = m.loopStart; s.loopEnd = m.loopEnd; g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(m.gain * vol, t, fade / 3); s.connect(g).connect(S.n.songs); s.start(t, m.loopStart); this.clk = { k, bpm: BEDS[k].bpm, t0: t }; this.q.length = 0; this.span = -1; this.r = dice(Math.random() * 1e9 | 0); this.book = null;
    const len = m.loopEnd - m.loopStart; this.now = { k, s, g, t0: t, len, pass: 0, stop: t + len * (this.mode === 'title' ? 99 : k === 'bed_deep' ? 2 : 1 + (Math.random() < .65)) - 4 }; this.past.push(k); if (this.past.length > 4) this.past.shift(); this.alone = false;
  }
  end(fade = 5) { const o = this.now; if (!o) return; this.now = null; const t = this.S.ctx.currentTime; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, fade / 3); o.s.stop(t + fade * 2); const S = this.S; o.s.onended = () => { if (this.now?.k !== o.k && this.coming !== o.k) S.drop(o.k); }; }
  // A long rest. In half of them somebody practises alone after a while.
  hush(a = 38, b = 95) { const t = this.S.ctx.currentTime; this.q.length = 0; this.rest = t + a + Math.random() * (b - a); this.alone = Math.random() < .5; this.span = Math.ceil(this.beat() / BEDS[this.clk.k].beats) + 2; this.r = dice(Math.random() * 1e9 | 0); this.book = null; }
  title() { this.mode = 'title'; if (!this.S.ctx) return; if (this.now?.k !== 'bed_tide') { this.end(2.5); this.rest = this.S.ctx.currentTime + .6; } this.stopScore(1.5); }
  begin(e) { this.mode = 'play'; if (!this.S.ctx) return; const t = this.S.ctx.currentTime; this.stopScore(1); this.end(e.fresh ? 5 : 3); this.rest = t + (e.fresh ? 9.5 : 3); this.alone = false; this.q.length = 0; }
  stage(a) { const S = this.S; this.onBeat(at => { S.duck(15, 5.2); S.play('stage', 1, 500, { at, take: a > 3 ? 1 : 0 }); this.q.length = 0; this.rest = Math.max(this.rest, at + 7); }); }
  film(e) { if (e.on || !/launch|ending/.test(e.name) || this.S.G.cine) return; this.landed = true; if (this.mode === 'after') this.mode = 'play'; }
  cue(e) { const S = this.S; if (e.film === 'sister' && e.name === 'fire') { const o = { ...this.pad, delay: 1.2 }; S.duck(9, 9); S.play('release', .8, 500, o); S.play('engines', .8, 0, { ...o, offset: 1 }); this.away = S.ctx?.currentTime - 5; } if (e.name === 'lamp') { S.play('toggle', 1.2, 100, { semi: -5 }); this.lamp(); } }
  lamp() { const t = this.S.ctx?.currentTime; if (!t) return; this.note('n_glass', 74, t + .12, .5); this.note('n_bow', 50, t + .1, .5, -.2); this.note('n_bow', 57, t + .9, .4, .2); this.note('n_bow', 66, t + 2.2, .35); for (const [d, m] of [[3.2, 69], [3.6, 74], [4.4, 78], [5.6, 81], [6.4, 78], [7.2, 86]]) this.note('n_celesta', m, t + d, .3, .2); }

  // ---- The launch. The score was written to the launch clock, so it starts where the clock is and is put right if the clock jumps.
  launch() { if (this.mode === 'launch') return; this.mode = 'launch'; this.landed = false; this.did = {}; if (!this.S.ctx) return; this.end(1.2); this.q.length = 0; this.S.get('music_launch'); }
  stopScore(fade = 2) { const o = this.score; if (!o) return; this.score = null; const t = this.S.ctx.currentTime; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, fade / 3); o.s.stop(t + fade * 2); }
  liftoff(G) {
    const S = this.S, c = S.ctx, now = c.currentTime, h = G.hud, m = S.meta.music_launch, b = S.buf.music_launch, seen = h.launch || 0; let o = this.score;
    // Between two readings of the launch clock the audio clock carries it on.
    if (seen !== this.seen) { this.seen = seen; this.seenAt = now; } const T = h.escaped ? (o ? now - o.t0 : 60) : seen + Math.min(.2, now - (this.seenAt ?? now)); this.T = T;
    if (b && T < m.duration - 1 && (!o || Math.abs(now - o.t0 - T) > .25) && !(this.did.home && !o)) { if (o) this.stopScore(.25); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.setValueAtTime(0, now); g.gain.setTargetAtTime(m.gain, now + .01, o || T > .5 ? .08 : .01); s.connect(g).connect(S.n.songs); s.start(now + .01, Math.max(0, T)); o = this.score = { s, g, t0: now + .01 - T }; this.clk = { k: 'bed_day', bpm: 120, t0: o.t0 }; this.did.fire = this.did.fire && T > this.did.fire ? this.did.fire : 0; }
    // 6.0 silence, 6.2 the escapement lets go, then the engines until the seabed is gone.
    if (T >= 6.12 && T < 15 && !this.did.fire) { this.did.fire = T; const d = Math.max(0, 6.2 - T); if (T < 7) S.play('release', 1, 500, { delay: d }); this.fire?.g.gain.setTargetAtTime(0, now, .1); this.fire = S.play('engines', 1, 0, { delay: d, offset: Math.max(1, T - 5.2) }); }
    if (T > 50 || (h.escaped && !o)) this.did.home = 1; if (this.did.home) { this.stopScore(3); this.mode = this.landed ? 'play' : 'after'; this.rest = now + 4; this.wanted = 'bed_tide'; }
  }

  // ---- The Moon's own note: a fifth in the deep, from the second stage of the Ark. Louder at night and with every stage.
  drone() { const S = this.S, c = S.ctx, o = this.moon = c.createGain(); o.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.connect(o); o.connect(S.n.duckW); for (const [hz, v, sway] of [[55, .5, .07], [110, .32, .05], [110.4, .22, .11], [165, .16, .09], [220.3, .07, .13], [330.2, .035, .17], [440.5, .016, .21]]) { const s = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), a = c.createGain(); s.frequency.value = hz; g.gain.value = v; l.frequency.value = sway; a.gain.value = v * .45; l.connect(a).connect(g.gain); s.connect(g).connect(f); s.start(); l.start(); } }

  // Every frame.
  frame(G) {
    const S = this.S, now = S.ctx.currentTime, h = G.hud; if (this.mode === 'launch') { this.liftoff(G); return; }
    if (now - (this.moonAt || -9) > .5) { this.moonAt = now; const s = h?.stage || 0, on = G.playing && s >= 2 && !G.ui.paused?.(); this.moon.gain.setTargetAtTime(on ? .0126 * Math.pow(10, (s - 2) * 3 / 20) * (.35 + .65 * (1 - (h.sun ?? 1))) * (S.vol.ambience / .7) ** 2 : 0, now, 1.6); }
    if (this.now) {
      const o = this.now, pass = Math.floor((now - o.t0) / o.len); if (pass !== o.pass) { o.pass = pass; this.book = null; } const want = this.wanted || this.mood(), left = o.stop - now;
      // Out at the end of its passes; or at a half-way line, if the light has changed and there is much of it still to go.
      const bar = this.beat(now) % (BEDS[o.k].beats * 4), wrong = want !== o.k && !(want === 'bed_day' && o.k === 'bed_iron') && left > 30 && now - o.t0 > 40 && bar < .3; if (left <= 0 || wrong && this.mode === 'play') { this.end(wrong ? 7 : 5); if (this.mode !== 'title') this.hush(wrong ? 12 : 38, wrong ? 30 : 95); }
    } else if (now >= this.rest && !this.coming && (!G.cine || this.mode === 'after')) { const k = this.wanted || this.mood(); this.wanted = null; this.start(k, { fade: this.mode === 'title' ? 2 : 3 }); }
    // The band writes one chord ahead and plays a quarter of a second ahead.
    if (!this.now && !this.alone || this.coming) return; if (this.alone && !this.now && this.rest - now < 14) return; const B = BEDS[this.clk.k], i = Math.floor((this.beat(now) + 1.2) / B.beats); if (i > this.span) { this.span = i; this.write(i, !this.now); this.q.sort((a, b) => a.t - b.t); }
    while (this.q.length && this.at(this.q[0].t) < now + .25) { const e = this.q.shift(), t = this.at(e.t); if (t > now - .05) this.note(e.voice, e.m, t, e.v, e.pan); }
  }
}
