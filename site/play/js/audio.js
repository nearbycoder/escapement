import { pref } from './store.js';
import { Music } from './music.js';
import { Works } from './voices.js';
const DIR = '../assets/audio/';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, gainOf = d => Math.pow(10, d / 20), rnd = v => (Math.random() * 2 - 1) * v;
// Where the sliders start. They are squared, so the lower half is useful; at these places every sound has the loudness its spec asks for.
const START = { sfx: .8, music: .5, ambience: .7 };
// A limiter for the whole mix. Browsers add make-up gain to a compressor by the rule in the standard; TRIM takes it out again.
const LIMIT = { threshold: -10, knee: 4, ratio: 16, attack: .002, release: .16 }, TRIM = .57;
// Names the rest of the game has used, and what they mean now. The launch is played by the launch clock, never by a call.
const ALSO = { place: 'place_m', remove: 'lift', rotate: 'turn', pickup: 'taken', mine_stone: 'rock', mine_ore: 'ore', error: 'deny', unlock: 'wind', research_done: 'wind', stage_done: 'stage', meteor: 'moon_warn', launch: '', engines: 'launch' };

// The mixing desk. No context exists until the first click, when browsers allow sound.
//   ui ─────────────────────────────┐
//   world (effects) ───────┬─ air ──┼─ mix ─ limiter ─ clip ─ gate ─ out
//   works (machines, wind) ┘        │        air and door are low-passes that close when a menu stands in front of the world
//   songs ─ duck ─ door ────────────┘
export class Sound {
  constructor() {
    this.buf = {}; this.wait = {}; this.meta = null; this.last = {}; this.take = {}; this.live = []; this.slow = 0; this.vol = {}; for (const k in START) this.vol[k] = pref.get(k, START[k]);
    this.ear = { x: 0, z: 0, half: 14, dist: 27 }; this.songs = new Music(this); this.works = new Works(this); this.room = ''; this.lean = 1; // the band stands back while the works is overwound
  }
  get sfx() { return this.vol.sfx; } get mus() { return this.vol.music; }
  // Fetched while the title is up, so the first click already has a sound.
  async fetch() { return this.table ??= (async () => { const m = await (await fetch(DIR + 'audio.json')).json(); this.packs = {}; for (const k of m.packs) this.packs[k] = fetch(DIR + k).then(r => r.arrayBuffer()); return this.meta = m.sounds; })(); }
  async wake() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.away) this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(), gain = v => { const g = c.createGain(); g.gain.value = v; return g; }, low = () => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = .4; return f; };
    const n = this.n = { ui: gain(1), world: gain(1), works: gain(1), songs: gain(1), air: low(), door: low(), airV: gain(1), duckW: gain(1), duckM: gain(1), mix: gain(1), trim: gain(TRIM), gate: gain(1), lim: c.createDynamicsCompressor(), clip: c.createWaveShaper() };
    for (const k in LIMIT) n.lim[k].value = LIMIT[k]; const q = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); q[i] = Math.sign(x) * (a < .8 ? a : .8 + .17 * Math.tanh((a - .8) / .17)); } n.clip.curve = q;
    n.ui.connect(n.mix); n.world.connect(n.air); n.works.connect(n.duckW).connect(n.air); n.air.connect(n.airV).connect(n.mix); n.songs.connect(n.duckM).connect(n.door).connect(n.mix); n.mix.connect(n.lim).connect(n.trim).connect(n.clip).connect(n.gate).connect(c.destination); this.levels(.01);
    try { await this.fetch(); } catch { return; } this.songs.wake(); this.works.wake();
    const l = Object.keys(this.meta).filter(k => this.meta[k].pack); l.sort((a, b) => (this.meta[a].kind === 'cue' ? 0 : 1) - (this.meta[b].kind === 'cue' ? 0 : 1)); for (const k of l) await this.get(k);
  }
  glide(p, v, s = .08, t = this.ctx.currentTime) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, Math.max(.001, s)); }
  levels(s = .03) { if (!this.n) return; const v = k => (this.vol[k] / START[k]) ** 2; this.glide(this.n.ui.gain, v('sfx'), s); this.glide(this.n.world.gain, v('sfx'), s); this.glide(this.n.works.gain, v('ambience'), s); this.glide(this.n.songs.gain, v('music') * this.lean, s); }
  set(k, v) { if (k === 'mus') k = 'music'; if (!(k in START)) return; this.vol[k] = v; pref.set(k, v); this.levels(); }
  // Songs are resampled to 32 kHz as they are unpacked: nothing in them is higher, and it saves a third of their memory.
  get(k) { return this.wait[k] ??= (async () => { try { const m = this.meta[k], b = m.pack ? (await this.packs[m.pack]).slice(m.at, m.at + m.size) : await (await fetch(DIR + m.file)).arrayBuffer(); let c = this.ctx; if (m.kind === 'song') try { c = new OfflineAudioContext(2, 1, 32000); } catch { } this.buf[k] = await c.decodeAudioData(b); } catch { /* play on without it */ } return this.buf[k]; })(); }
  drop(k) { delete this.buf[k]; delete this.wait[k]; }
  // Step back so something can be heard: music by `db`, machines by half of that.
  duck(db, seconds = 1) { if (!this.n) return; const t = this.ctx.currentTime; for (const [p, d] of [[this.n.duckM.gain, db], [this.n.duckW.gain, db / 2]]) { p.cancelScheduledValues(t); p.setTargetAtTime(gainOf(-Math.abs(d)), t, .03); p.setTargetAtTime(1, t + seconds, .45); } }
  // What stands between the player and the world: '' nothing, 'window' a panel, 'pause' the works has stopped.
  stand(room) { if (!this.n || room === this.room) return; this.room = room; const n = this.n, [a, v, d] = { '': [20000, 1, 20000], window: [2600, .8, 9000], pause: [700, .55, 950] }[room]; this.glide(n.air.frequency, a, .09); this.glide(n.airV.gain, v, .09); this.glide(n.door.frequency, d, .14); }
  // A page nobody is looking at is silent, unless the player asked for it.
  hide(on, keep) { this.away = on && !keep; if (!this.n) return; const c = this.ctx; clearTimeout(this.sleep); if (this.away) { this.glide(this.n.gate.gain, 0, .12); this.sleep = setTimeout(() => this.away && c.suspend(), 700); } else if (!on) { if (c.state !== 'running') c.resume(); this.glide(this.n.gate.gain, 1, .35); } }
  // One sound. `gap` is the least time in ms between two of the same name. semi: semitones up. x, z: a place in the world. pan -1..1. delay: seconds from now, at: a time on the audio clock, take: which recording.
  play(name, vol = 1, gap = 45, o = {}) {
    name = ALSO[name] ?? name; const m = this.meta?.[name]; if (!m || !this.buf[name] || this.vol.sfx <= 0 || !this.n) return; const now = this.ctx.currentTime, t = Math.max(now, o.at ?? now) + (o.delay || 0); if (Math.abs(t - (this.last[name] ?? -9)) * 1000 < gap) return; let pan = o.pan || 0;
    if (o.x !== undefined) { const e = this.ear, d = Math.hypot(o.x - e.x, o.z - e.z); pan = clamp((o.x - e.x) / e.half, -1, 1) * .6; vol *= clamp(1.18 - e.dist / 130, .35, 1) / (1 + (d / 26) ** 2); }
    if (vol < .004) return; this.last[name] = t; const l = this.live = this.live.filter(v => v.end > now); if (l.length > 27) { const v = l.shift(); try { v.g.gain.setTargetAtTime(0, now, .008); v.s.stop(now + .05); } catch { } }
    const v = this.fire(name, t, vol, (o.semi || 0) + rnd(m.drift || 0), pan, this.n[o.bus || (o.x === undefined ? 'ui' : 'world')], o.take, o.offset); l.push(v); return v;
  }
  // The bare voice under play(): no gap, no place, no limit on how many.
  fire(name, t, vol, semi, pan, out, take, offset = 0) {
    const m = this.meta[name], c = this.ctx, k = m.takes || 1; if (take === undefined) { take = k > 1 ? Math.random() * (k - 1) | 0 : 0; if (k > 1 && take >= (this.take[name] ?? k)) take++; this.take[name] = take; }
    const s = c.createBufferSource(), g = c.createGain(), rate = Math.pow(2, semi / 12), len = m.slot - offset; s.buffer = this.buf[name]; s.playbackRate.value = rate; g.gain.value = m.gain * vol; let q = s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; q = q.connect(p); }
    q.connect(out); if (offset) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(m.gain * vol, t + .05); } s.start(t, take * m.slot + offset, len); return { s, g, t, end: t + len / rate };
  }
  music(name) { this.songs.ask(name); }
}

// ---- What the factory announces, in sound. Several things of a kind in one frame become a run instead of a pile, so they are counted first.
const RUN = [0, 2, 7, 9, 12, 9, 7, 2], FALL = [12, 9, 7, 2, 0, -3, -5, -12], CLIMB = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
// Which instrument tells of which branch of research, and how high.
const BRANCH = [['n_marimba', 0], ['n_anvil', 12], ['n_box', 12], ['n_harp', 7], ['n_vibes', 0], ['n_glass', 12], ['n_celesta', 12], ['n_horn', 0], ['n_marimba', 12], ['n_bell', 12]];
const BLOW = [, 'chop', 'rock', 'ore', 'hull', 'coral'], ALARM = [, 0, 0, .7, .7, .5, .6];
export function wireSound(G) {
  const S = G.snd, M = S.songs, p = (...a) => S.play(...a), here = (e, o) => ({ x: e.x, z: e.y, ...o }), film = () => !!G.cine; S.G = G; S.put = []; S.cut = []; S.run = { n: 0, t: -9 }; let blows = false, hits = 0, told = -99;
  const now = () => S.ctx?.currentTime ?? 0; if (typeof requestIdleCallback === 'function') requestIdleCallback(() => S.fetch().catch(() => { S.table = null; }), { timeout: 4000 }); else setTimeout(() => S.fetch().catch(() => { S.table = null; }), 2500);
  // Building
  G.on('placed', e => S.put.push(e)); G.on('removed', e => S.cut.push(e));
  G.on('hold', e => p(e.kind || e.tool ? 'hold' : 'stow', 1, 60)); G.on('turned', e => p('turn', 1, 40, { semi: e.back ? -2 : 0, ...(e.x === undefined ? {} : { x: e.x, z: e.y }) })); G.on('copied', () => p('copy')); G.on('pasted', () => p('copy', 1, 45, { semi: 5 })); G.on('dressed', () => p('link', .8));
  G.on('undone', () => p('turn', 1, 60, { semi: -5 })); G.on('redone', () => p('turn', 1, 60, { semi: 5 })); G.on('dived', e => p('unbolt', .8, 60, here(e, { semi: -5 }))); G.on('denied', e => e.soft ? p('tick', 1.6, 300, { semi: -7 }) : p('deny', .9, 260, here(e)));
  G.on('lifted', e => { const it = G.item(e.kind); p(it && it.w * it.h > 8 ? 'lift_l' : 'lift', 1, 20, here(e)); }); G.on('moved', e => { const it = G.item(e.kind), [n, v] = weigh(it ? it.w * it.h : 1); p(n, v, 20, here(e)); });
  G.on('overwind', e => { S.lean = e.on ? .7 : 1; S.levels(.4); if (e.on) p('wind', 1.2, 300, { semi: -5 }); else p('t_tock', 1.2, 100, { take: 1, semi: e.spent ? -7 : 0 }); });
  // Hands. A sweep over many machines climbs.
  const climb = e => CLIMB[Math.min(9, Math.max(0, (e.i ?? 1) - 1))]; G.on('fed', e => p('fed', 1, 30, here(e, { semi: climb(e) }))); G.on('taken', e => p('taken', 1, 30, here(e, { semi: climb(e) })));
  G.on('blow', e => { blows = true; const n = BLOW[e.a] || 'rock', left = e.b; hits = S.blowAt === e.x + ':' + e.y ? hits + 1 : 0; S.blowAt = e.x + ':' + e.y; if (e.a === 5) { p(left ? 'unbolt' : 'lift', 1, 40, here(e, { semi: Math.min(7, hits) })); return; } if (left > 0) p(n, 1, 40, here(e, { semi: Math.min(5, hits * .7) + rnd(.4) })); else p(n === 'hull' ? 'hull_open' : n + '_done', 1, 40, here(e)); });
  G.on('mined', e => { if (!blows) p(e.a === 1 ? 'chop' : e.a === 2 ? 'rock' : 'ore', 1, 60, here(e, { semi: rnd(.6) })); }); G.on('popped', e => p('pop', 1, 50, { semi: rnd(2) })); G.on('crafted', () => p('craft', .9, 160));
  G.on('step', e => { p('step_' + (e.ground === 'water' ? 'silt' : e.ground), 1, 90, { semi: e.ground === 'water' ? -4 : 0 }); if (Math.random() < .3) p('buckle', 1, 90, { delay: .05 }); });
  // Rewards, from a glint to a bell tower. In a film nothing speaks but the film.
  G.on('first', () => { if (!film() && now() - told > 1.2) p('first', 1, 900, { delay: .12 }); }); G.on('best', () => { if (!film()) p('best', .8, 5000, { delay: .2 }); });
  G.on('researched', e => {
    const t = G.d.techs[e.a]; if (film() || !t || !S.n) return; const t0 = now(), quick = t0 - told < 45, [voice, up] = BRANCH[t.branch] || BRANCH[2]; told = t0;
    if (/_dial$/.test(t.key)) { S.duck(9, 3.2); M.onBeat(at => p('era', 1, 200, { at })); return; }
    if (!quick) S.duck(5, 1.7); p('wind', quick ? .3 : .7, 300); M.flourish(voice, up + (t.era > 3 ? 3 : 0), quick ? 2 : 4 + (t.era >> 1), quick ? .5 : 1);
  });
  G.on('staged', e => { M.stage(e.a); }); G.on('payday', e => { if (film()) return; S.duck(5, 1.1); p('stamp', 1, 100, { delay: .13 }); M.flourish('n_bell', CLIMB[(e.goal || 0) % 5] - 12, 1, .7, .16); });
  G.on('feat', () => { if (film()) return; S.duck(6, 1.8); p('wind', 1, 300); p('feat', 1, 700, { delay: .5 }); }); G.on('core', () => { if (film()) return; S.duck(7, 2.8); p('core', 1, 500); }); G.on('alternate', () => { S.duck(4, 1.2); p('link', 1); M.flourish('n_glass', 12, 3, .8); });
  G.on('lit', e => p('t_spark', 1.2, 90, here(e, { semi: -4 }))); G.on('full', () => p('stow', 1.3, 3000, { semi: -7 })); G.on('stalled', () => p('tick', 2, 900, { semi: -5 }));
  // The Moon throws. The whistle belongs to the stone that is falling, and starts when it is drawn (voices.js).
  G.on('moonfall', () => { S.duck(6, 3); p('moon_warn', 1, 2000); }); G.on('impact', e => { S.duck(4, .8); p('moon_land', 1, 60, here(e)); }); G.on('shard', () => p('shard', 1, 60));
  G.on('alarm', e => { if (e.on && !film() && ALARM[e.kind]) p('alarm', ALARM[e.kind], 4000, { semi: e.kind > 4 ? 5 : 0 }); });
  // Doors, keys and levers of brass and enamel. Opening pulls the world away; closing gives it back.
  const UI = { open: 'open', close: 'close', tab: 'tab', click: 'click', tick: 'tick', deny: 'deny', toggle: 'toggle', queue: 'queue', drop: 'taken' }; G.on('ui', e => p(UI[e.what], e.what === 'drop' ? .7 : 1, e.what === 'tick' ? 24 : 40, e.what === 'tick' && e.value !== undefined ? { semi: clamp(e.value, 0, 1) * 7 - 3 } : e.what === 'toggle' && e.on !== undefined ? { semi: e.on ? 2 : -3 } : undefined)); G.on('kept', e => { if (!e.quiet) p('stamp', .5); }); G.on('returned', () => p('best', .6));
  G.on('hidden', e => S.hide(e.on, G.opt('bgSound', false))); G.on('setting', e => S.set(e.key, e.value)); G.on('begin', e => { S.put.length = S.cut.length = 0; M.begin(e); }); G.on('quit', () => M.title());
  // The Ark leaves in a film with a score. Every ship after it leaves while the works runs on, and is only a very large sound to one side.
  G.on('launch', e => { if (!G.hud?.ships) return M.launch(); S.duck(6, 2.5); p('wind', 1); M.flourish('n_horn', 0, 4, .8); M.pad = here(e); }); G.on('built_ship', () => { if (G.hud?.ships > 1) { S.duck(6, 2); p('feat', .8, 500, { delay: .1 }); M.flourish('n_horn', 12, 3, .7); } });
  G.on('cine', e => M.film(e)); G.on('beat', e => M.cue(e));
}
const weigh = (a, line) => line ? ['place_s', 1] : a < 2 ? ['place_s', 1] : a < 7 ? ['place_m', .9] : a < 16 ? ['place_m', 1.1] : a < 40 ? ['place_l', 1] : ['place_xl', 1];
function batches(G) {
  const S = G.snd, now = S.ctx.currentTime;
  if (S.put.length) {
    const l = S.put; S.put = [];
    if (l.length === 1) {
      const e = l[0], it = G.item(e.a), a = it ? it.w * it.h : 1, line = it && (it.class === 1 || it.class === 11), o = { x: e.x, z: e.y, delay: a > 8 ? .075 : a > 1 ? .055 : .045 }, [name, v] = weigh(a, line); // seated as it is seen to land
      if (line) { const r = S.run; r.n = now - r.t < .5 ? r.n + 1 : 0; r.t = now; S.play(name, r.n ? .75 : 1, 20, { ...o, semi: RUN[r.n % 8] }); }
      else { S.play(name, v, 20, { ...o, semi: a < 7 ? 2 : a < 10 ? 0 : a < 16 ? -3 : 0 }); if (a > 3 && a < 40) S.play('bolt', .8, 20, { ...o, delay: .2 }); if (a >= 16) S.duck(a < 40 ? 3 : 7, a < 40 ? .5 : 1.6); }
    } else cascade(S, 'place_s', l, 1);
  }
  if (S.cut.length) { const l = S.cut; S.cut = []; const it = l.length === 1 && G.item(l[0].a); if (it && it.w * it.h > 8) S.play('lift_l', 1, 20, { x: l[0].x, z: l[0].y }); else cascade(S, 'lift', l, 0); }
}
function cascade(S, name, l, up) { const n = Math.min(l.length, 8); for (let i = 0; i < n; i++) { const e = l[Math.floor(i * l.length / n)]; S.play(name, n > 1 ? .95 - .07 * i : 1, 0, { x: e.x, z: e.y, delay: i * .028, semi: n > 1 ? FALL[up ? n - 1 - i : i] : 0 }); } if (l.length > 7) S.play(up ? 'place_l' : 'lift_l', up ? .7 : .8, 0, { delay: n * .028 + .02 }); }
// Every frame, with the lists the renderer is about to draw.
export function soundFrame(G, dt, f) {
  const S = G.snd; if (!S.n) { S.put.length = S.cut.length = 0; return; } const r = G.r, c = r.cam; S.ear.x = c.x; S.ear.z = c.y; S.ear.dist = c.dist; S.ear.half = Math.max(4, (r.pick(1, 0)[0] - r.pick(-1, 0)[0]) / 2);
  const open = G.playing && !G.cine && G.ui.open; S.stand(!open ? '' : G.ui.paused() ? 'pause' : document.querySelector('#panels .wide') ? 'window' : ''); if (!S.meta) return; batches(G); S.songs.frame(G); S.works.frame(G, dt, f);
}
