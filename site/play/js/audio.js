import { pref } from './store.js';
const DIR = '../assets/audio/';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, gainOf = d => Math.pow(10, d / 20), rnd = v => (Math.random() * 2 - 1) * v;
// Loudness of each bus with its slider at the place it starts. Sliders are squared, so the lower half is useful.
const START = { sfx: .8, music: .6, ambience: .8 }, LOUD = { sfx: 1.2, music: .5, ambience: 1 };
// Lift for the whole mix, then a limiter. Browsers add make-up gain to a compressor by the rule in the standard; TRIM takes it out again.
const LIFT = 2.8, LIMIT = { threshold: -10, knee: 4, ratio: 16, attack: .002, release: .16 }, TRIM = .57;

// The mixing desk. Nothing is fetched until the first click, when browsers allow sound.
//   ui ────────────────────────┐
//   world (effects) ─┬─ air ───┼─ mix ─ limiter ─ gate ─ out
//   works (machines) ┘         │
//   songs ─ duck ─ door ───────┘
export class Sound {
  constructor() { this.buf = {}; this.wait = {}; this.meta = null; this.last = {}; this.take = {}; this.live = []; this.now = null; this.want = 'music_day'; this.vol = {}; for (const k in START) this.vol[k] = pref.get(k, START[k]); this.ear = { x: 0, z: 0, half: 14, dist: 27 }; }
  get sfx() { return this.vol.sfx; } get mus() { return this.vol.music; }
  async wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(), gain = v => { const g = c.createGain(); g.gain.value = v; return g; }, low = () => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = .5; return f; };
    const n = this.n = { ui: gain(1), world: gain(1), works: gain(1), songs: gain(1), air: low(), door: low(), duckW: gain(1), duckM: gain(1), mix: gain(LIFT), trim: gain(TRIM), gate: gain(1), lim: c.createDynamicsCompressor(), clip: c.createWaveShaper() };
    for (const k in LIMIT) n.lim[k].value = LIMIT[k]; const q = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); q[i] = Math.sign(x) * (a < .8 ? a : .8 + .19 * Math.tanh((a - .8) / .19)); } n.clip.curve = q;
    n.ui.connect(n.mix); n.world.connect(n.air); n.works.connect(n.duckW).connect(n.air); n.air.connect(n.mix); n.songs.connect(n.duckM).connect(n.door).connect(n.mix); n.mix.connect(n.lim).connect(n.trim).connect(n.clip).connect(n.gate).connect(c.destination); this.levels(0);
    try { this.meta = await (await fetch(DIR + 'audio.json')).json(); } catch { return; }
    this.music(this.want); for (const k in this.meta) if (!k.startsWith('music')) this.get(k);
  }
  glide(p, v, s = .08) { const t = this.ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, Math.max(.001, s)); }
  levels(s = .03) { if (!this.n) return; const v = k => (this.vol[k] / START[k]) ** 2 * LOUD[k]; this.glide(this.n.ui.gain, v('sfx'), s); this.glide(this.n.world.gain, v('sfx'), s); this.glide(this.n.works.gain, v('ambience'), s); this.glide(this.n.songs.gain, v('music'), s); }
  set(k, v) { if (k === 'mus') k = 'music'; if (!(k in START)) return; this.vol[k] = v; pref.set(k, v); this.levels(); }
  get(k) { return this.wait[k] ??= (async () => { try { const r = await fetch(DIR + this.meta[k].file); this.buf[k] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* play on without it */ } return this.buf[k]; })(); }
  // Step back so something can be heard: music by `db`, machines by half of that.
  duck(db, seconds = 1) { if (!this.n) return; const t = this.ctx.currentTime; for (const [p, d] of [[this.n.duckM.gain, db], [this.n.duckW.gain, db / 2]]) { p.cancelScheduledValues(t); p.setTargetAtTime(gainOf(-Math.abs(d)), t, .03); p.setTargetAtTime(1, t + seconds, .45); } }
  // One sound. `gap` is the least time in ms between two of the same name. semi: semitones up. x, z: a place in the world. pan -1..1. delay: seconds from now, at: a time on the audio clock.
  play(name, vol = 1, gap = 45, { semi = 0, pan = 0, x, z, at, delay = 0, bus } = {}) {
    const m = this.meta?.[name], b = this.buf[name]; if (!m || !b || this.vol.sfx <= 0 || !this.n) return; const c = this.ctx, now = c.currentTime, t = Math.max(now, at ?? now) + delay; if (Math.abs(t - (this.last[name] ?? -9)) * 1000 < gap) return; this.last[name] = t;
    if (x !== undefined) { const e = this.ear, d = Math.hypot(x - e.x, z - e.z); pan = clamp((x - e.x) / e.half, -1, 1) * .6; vol *= clamp(1.18 - e.dist / 130, .35, 1) / (1 + (d / 26) ** 2); }
    if (vol < .004) return; const n = this.live = this.live.filter(v => v.end > now); if (n.length > 27) { const v = n.shift(); try { v.s.stop(now + .02); } catch { } }
    const s = c.createBufferSource(), g = c.createGain(), rate = Math.pow(2, (semi + rnd(m.drift ?? .1)) / 12); s.buffer = b; s.playbackRate.value = rate; g.gain.value = m.gain * vol; const out = this.n[bus || (x === undefined ? 'ui' : 'world')]; let q = s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; q = q.connect(p); } q.connect(out); s.start(t); const v = { s, g, t, end: t + b.duration / rate }; n.push(v); return v;
  }
  async music(k, { offset = 0, fade = 4 } = {}) {
    this.want = k; if (!this.meta || this.now?.k === k) return; const b = await this.get(k); if (!b || this.want !== k || this.now?.k === k) return;
    const m = this.meta[k], t = this.ctx.currentTime + .02, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = m.loopStart; s.loopEnd = m.loopEnd;
    g.gain.value = 0; g.gain.setTargetAtTime(m.gain, t, fade / 3); s.connect(g).connect(this.n.songs); s.start(t, m.loopStart + offset);
    if (this.now) { const o = this.now; this.glide(o.g.gain, 0, fade / 3); o.s.stop(t + fade * 2); } this.now = { k, s, g, t0: t - offset };
  }
}

// ---- What the factory announces, in sound. Several things of a kind in one frame become a run instead of a pile, so they are counted first.
const RUN = [0, 2, 7, 9, 12, 9, 7, 2], FALL = [12, 9, 7, 2, 0, -3, -5, -12];
export function wireSound(G) {
  const S = G.snd, p = (...a) => S.play(...a), here = e => ({ x: e.x, z: e.y }); S.G = G; S.put = []; S.cut = []; S.run = { n: 0, t: -9 };
  G.on('placed', e => S.put.push(e)); G.on('removed', e => S.cut.push(e));
  G.on('mined', e => p(e.a === 1 ? 'chop' : e.a === 2 ? 'mine_stone' : 'mine_ore', 1, 60, { ...here(e), semi: rnd(1) })); G.on('crafted', () => p('craft', .8, 120));
  G.on('researched', () => { S.duck(5, 1.6); p('research_done'); }); G.on('staged', () => { S.duck(10, 3.5); p('stage_done', 1.3); }); G.on('goal', e => p('unlock', 1, 45, { semi: [0, 2, 4, 7, 9][e.a % 5] })); G.on('feat', () => { for (let i = 0; i < 3; i++) p('click', .8, 0, { semi: i * 2 - 4, delay: i * .07 }); p('unlock', .6, 45, { delay: .24 }); });
  G.on('moonfall', () => p('meteor')); G.on('impact', e => p('mine_stone', .4 + e.near, 45, { ...here(e), semi: -7 })); G.on('shard', () => p('pickup', 1, 45, { semi: 5 })); G.on('core', () => { S.duck(5, 1.5); p('research_done', .7, 45, { semi: -5 }); }); G.on('alternate', () => p('research_done')); G.on('full', () => p('error', .5, 3000)); G.on('stalled', () => p('error', .6, 800));
  G.on('setting', e => S.set(e.key, e.value));
}
function batches(G) {
  const S = G.snd, now = S.ctx.currentTime;
  if (S.put.length) {
    const l = S.put; S.put = [];
    if (l.length === 1) { const e = l[0], it = G.item(e.a), a = it ? it.w * it.h : 1, line = it && (it.class === 1 || it.class === 11), o = { x: e.x, z: e.y, delay: .045 };
      if (line) { const r = S.run; r.n = now - r.t < .5 ? r.n + 1 : 0; r.t = now; S.play('place', r.n ? .6 : .85, 20, { ...o, semi: RUN[r.n % 8] }); }
      else { const [semi, v] = a < 2 ? [7, .75] : a < 7 ? [2, .9] : a < 16 ? [-3, 1] : a < 40 ? [-5, 1.15] : [-12, 1.3]; S.play('place', v, 20, { ...o, semi }); if (a > 7) S.play('rotate', .4, 20, { ...o, delay: .15, semi: semi + 2 }); } }
    else cascade(S, 'place', l, 1);
  }
  if (S.cut.length) { const l = S.cut; S.cut = []; cascade(S, 'remove', l, 0); }
}
function cascade(S, name, l, up) { const n = Math.min(l.length, 8); for (let i = 0; i < n; i++) { const e = l[Math.floor(i * l.length / n)]; S.play(name, n > 1 ? .9 - .07 * i : 1, 0, { x: e.x, z: e.y, delay: i * .028, semi: n > 1 ? FALL[up ? n - 1 - i : i] : 0 }); } if (l.length > 7) S.play('place', .9, 0, { delay: n * .028 + .02, semi: -12 }); }
// Every frame, with the lists the renderer is about to draw.
export function soundFrame(G, dt, f) {
  const S = G.snd; if (!S.n) { S.put.length = S.cut.length = 0; return; } const r = G.r, c = r.cam; S.ear.x = c.x; S.ear.z = c.y; S.ear.dist = c.dist; S.ear.half = Math.max(4, (r.pick(1, 0)[0] - r.pick(-1, 0)[0]) / 2); batches(G);
}
