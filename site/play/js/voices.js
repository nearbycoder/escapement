// The works itself. Every kind of machine is one endless texture heard from the left and from the right, as loud as the machines of that kind around the
// player; over it single strokes fall on the beat of the music, each machine on its own step and its own note of the chord. More machines, more music.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, { floor, max, min, hypot, sqrt, pow, random } = Math, STRIDE = 12;
// Textures, the machines that make them and how much of each. `free`: turns without electricity. Belts are counted by the tile.
const KINDS = {
  w_gears: { assembler1: .8, assembler2: 1, assembler3: 1.2 }, w_fire: { free: 1, furnace_stone: 1, furnace_steel: 1.1, boiler: 1.1, burner_drill: .3 }, w_arc: { furnace_arc: 1 }, w_drill: { burner_drill: .7, drill: 1, deep_drill: 1.6, pumpjack: .4 },
  w_steam: { free: 1, engine: 1, boiler: .4, autoclave: .8 }, w_bubble: { chem_plant: 1, refinery: 1.3 }, w_hum: { free: 1, reactor: 1.6, substation: .35, accumulator: .2, moon_catcher: .5 }, w_orrery: { lab: 1.1 },
  w_belt: { free: 1, belt_straight: .07, belt_curve: .07, belt_curve_l: .07, splitter: .12, tunnel_in: .05, tunnel_out: .05 }, w_whirl: { centrifuge: 1, liquefier: 1 }, w_fly: { drone: .8 }, w_lap: { free: 1, pump: .4 },
};
const STILL = /substation|belt|tunnel|splitter|drone|moon_catcher/; // these never light up, and sound all the same
// Strokes: how many times in a bar of sixteen steps, whether it takes a note of the chord, how loud, and semitones from where it was recorded.
const STROKE = { assembler1: ['t_pawl', 2, 1, .9], assembler2: ['t_pawl', 3, 1, 1], assembler3: ['t_pawl', 5, 1, 1], burner_drill: ['t_drill', 1, 0, .7, 3], drill: ['t_drill', 2, 0, .9], deep_drill: ['t_drill', 2, 0, 1.4, -6], pumpjack: ['t_pump', 1, 0, 1.1, -5], pump: ['t_pump', 2, 0, .6, 4], chem_plant: ['t_pump', 1, 0, .4, -8], lab: ['t_dial', 2, 1, 1], furnace_arc: ['t_spark', 1, 0, .6], centrifuge: ['t_press', 2, 0, .6, 5], autoclave: ['t_press', 1, 0, .9, -4] };
const STEPS = [[], [0], [0, 8], [0, 6, 11], [0, 4, 8, 12], [0, 3, 6, 10, 13]], ARM = /^inserter/;
const LEVEL = .8, LEAD = 2.6, REACH = 7, BUDGET = 1.5; // the whole layer; strokes over textures; tiles to half as loud; how much of it there can be at once
const hash = (x, z) => { let h = floor(x * 2) * 73856093 ^ floor(z * 2) * 19349663; h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };

export class Works {
  constructor(S) { this.S = S; this.arms = new Map(); this.turns = new Map(); this.near = []; this.run = 0; this.power = 1; this.slot = { t: 0, n: 0 }; this.fell = new Map(); this.hurry = 0; this.far = { t: 0, last: '' }; this.L = {}; }
  wake() {
    const S = this.S, c = S.ctx, n = this.n = {}, gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, pan = (p, to) => { if (!c.createStereoPanner) return to; const q = c.createStereoPanner(); q.pan.value = p; q.connect(to); return q; };
    n.tone = c.createBiquadFilter(); n.tone.type = 'lowpass'; n.tone.Q.value = .3; n.tone.frequency.value = 9000; n.tone.connect(S.n.works); n.all = gain(0, n.tone); n.hits = gain(0, n.tone); n.left = pan(-.72, n.all); n.right = pan(.72, n.all); n.out = gain(1, S.n.works);
    // Wind: two streams of noise, one for each ear, bent by the same gusts that lean the grass. And under a launch, the engines.
    const sr = c.sampleRate, b = c.createBuffer(2, sr * 7, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), N = d.length, F = sr >> 1; let p = 0; for (let i = 0; i < N; i++) { p += (random() * 2 - 1 - p) * .25; d[i] = p * 1.6; } for (let i = 0; i < F; i++) { const u = i / F; d[i] = d[i] * sqrt(u) + d[N - F + i] * sqrt(1 - u); } } this.loopAt = 6.5;
    const noise = (hz, q, p, rate, type = 'bandpass') => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = gain(0, pan(p, n.out)); s.buffer = b; s.loop = true; s.loopEnd = this.loopAt; s.playbackRate.value = rate; f.type = type; f.frequency.value = hz; f.Q.value = q; s.connect(f).connect(g); s.start(0, random() * 6); return { f: f.frequency, g: g.gain, hz }; };
    this.wind = [noise(330, .7, -.6, .9), noise(470, .8, .6, 1.07), noise(1250, 3.2, .25, .8), noise(6200, .6, -.2, 1)]; this.fire = [noise(130, .5, 0, .8, 'lowpass'), noise(900, .5, .1, 1.1)];
    // Shards that lie on the ground sing to themselves.
    n.hum = gain(0, n.out); n.humP = c.createStereoPanner ? c.createStereoPanner() : null; const to = n.humP || n.hum; n.humP?.connect(n.hum); for (const [hz, v, sw] of [[587.3, .5, .31], [590.1, .4, .23], [880, .25, .41], [1174.7, .12, .57]]) { const s = c.createOscillator(), g = gain(v, to), l = c.createOscillator(), a = gain(v * .5, g.gain); s.frequency.value = hz; l.frequency.value = sw; l.connect(a); s.connect(g); s.start(); l.start(); }
  }
  ids(G) { const at = {}; G.d.models.forEach((n, i) => at[n] = i); this.of = Object.entries(KINDS).map(([k, m]) => ({ k, free: m.free, rate: 1, l: 0, r: 0, sp: 0, list: Object.entries(m).filter(q => q[0] !== 'free' && at[q[0]] !== undefined).map(([n, w]) => ({ i: at[n], w, belt: /belt|splitter|tunnel/.test(n), still: STILL.test(n) })) })); this.beats = Object.entries(STROKE).filter(q => at[q[0]] !== undefined).map(([n, s]) => [at[n], s]); this.armIds = Object.keys(at).filter(n => ARM.test(n)).map(n => at[n]); this.engine = at.engine; this.tock = at.metronome; this.meteor = at.meteor; this.coral = [at.coral_1, at.coral_2, at.coral_3]; this.wreck = [at.wreck_1, at.wreck_2, at.wreck_3]; this.cradle = at.cradle; }
  // How loud a thing at x, z is from here: full strength beside the eye, falling with distance and with height.
  weight(x, z) { const e = this.S.ear, dx = x - e.x, dz = z - e.z; return 1 / (1 + (dx * dx + dz * dz + this.high) / (REACH * REACH)); }
  side(x) { return clamp((x - this.S.ear.x) / max(6, this.S.ear.half), -1, 1); }

  // Ten times a second: what is around, how loud, on which side.
  survey(G, f) {
    const S = this.S, D = f.data, T = f.table, now = S.ctx.currentTime, e = S.ear; this.high = pow(e.dist * .24, 2); const near = this.near; near.length = 0; let sum = 0; const lit = G.playing && G.ui.open === 'building' ? G.ui.o : null, it = lit && G.item(lit.kind), lx = it ? lit.x + it.w / 2 : 0, lz = it ? lit.y + it.h / 2 : 0; // the machine whose window is open leans in
    for (const q of this.of) {
      q.l = q.r = q.sp = 0; let sw = 0; for (const m of q.list) {
        const o = T[m.i * 2], n = T[m.i * 2 + 1] / STRIDE, skip = n > 500 ? 3 : 1; for (let j = 0; j < n; j += skip) { const p = o + j * STRIDE; if (D[p + 11] > .5 || !m.still && D[p + 7] < .15) continue; let w = this.weight(D[p], D[p + 2]) * m.w * skip * (m.still ? 1 : min(1, D[p + 7] + .3)); if (w < .004) continue; if (lit && Math.abs(D[p] - lx) < 1.1 && Math.abs(D[p + 2] - lz) < 1.1) w = w * 1.6 + .8; const s = this.side(D[p]) * .5 + .5; q.l += w * (1 - s); q.r += w * s; if (m.belt) { q.sp += w * D[p + 9]; sw += w; } }
      }
      if (q.k === 'w_lap' && G.map) { let k = 0; for (let j = 0; j < 20; j++) { const a = j * 2.4, d = 1.5 + j * .42, x = e.x + Math.cos(a) * d | 0, z = e.z + Math.sin(a) * d | 0; if ((G.map[z * 320 + x] & 127) === 4) k++; } const w = k / 20 * 1.6 / (1 + this.high / 60); q.l += w * .5; q.r += w * .5; }
      if (sw) q.rate = clamp(sqrt(max(.4, q.sp / sw) / 2.2), .7, 1.7); const s = q.l + q.r, k = s > 0 ? 1 / (1 + s / 1.8) : 0; q.l *= k; q.r *= k; sum += q.l * q.l + q.r * q.r;
    }
    const thin = sum > BUDGET ? sqrt(BUDGET / sum) : 1; for (const q of this.of) { q.l *= thin; q.r *= thin; this.L[q.k] = q.l + q.r; this.sound(q, now); }
    for (const [i, s] of this.beats) { const o = T[i * 2], n = min(400, T[i * 2 + 1] / STRIDE); for (let j = 0; j < n; j++) { const p = o + j * STRIDE; if (D[p + 11] > .5 || D[p + 7] < .15) continue; const w = this.weight(D[p], D[p + 2]); if (w > .06) near.push({ s, w, pan: this.side(D[p]) * .7, h: hash(D[p], D[p + 2]) }); } } near.sort((a, b) => b.w - a.w); if (near.length > 28) near.length = 28;
  }
  // One texture, two readings of it half a loop apart, so a hall of machines is wide and never a chorus of one.
  sound(q, now) {
    const S = this.S, m = S.meta[q.k], b = S.buf[q.k]; if (!m || !b) return; const loud = q.l + q.r > .003; if (!q.v) { if (!loud) return; const t = S.songs.line(1, .03); q.v = [this.n.left, this.n.right].map((to, i) => { const s = S.ctx.createBufferSource(), g = S.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = m.loopStart; s.loopEnd = m.loopEnd; g.gain.value = 0; s.connect(g).connect(to); s.start(t, m.loopStart + i * (m.loopEnd - m.loopStart) / 2); return { s, g: g.gain, r: s.playbackRate }; }); q.idle = 0; }
    if (loud) q.idle = 0; else if (++q.idle > 40) { for (const v of q.v) v.s.stop(); q.v = null; return; } q.v[0].g.setTargetAtTime(q.l * m.gain * 1.3, now, .14); q.v[1].g.setTargetAtTime(q.r * m.gain * 1.3, now, .14); const r = q.rate * (q.free ? 1 : .5 + .5 * this.power) * (.35 + .65 * this.run) * (1 + this.hurry * .38); if (Math.abs(r - (q.was ?? 1)) > .004) { q.was = r; for (const v of q.v) v.r.setTargetAtTime(r, now, .1); }
  }

  // ---- Strokes on the beat. When the power sags the machines fall behind the music, and catch it again when it returns.
  strokes(now) {
    const S = this.S, M = S.songs, P = this.hurry > .9 ? 8 : 4; if (now - (this.next ?? 0) > .3 || P !== this.per) { this.per = P; this.next = M.line(P, .01); this.step = Math.round(M.beat(this.next) * P); }
    while (this.next < now + .11) {
      const t = this.next, k = ((this.step % 16) + 16) % 16, bar = floor(this.step / 16), used = {}; let all = 0; const sag = this.power > .97 ? 0 : 1 - this.power;
      for (const q of this.near) { if (all > 3) break; const [name, n, tuned, v, semi = 0] = q.s, st = STEPS[n]; let on = false; for (const s of st) if ((s + q.h) % 16 === k) { on = true; break; } if (!on || (used[name] || 0) > 1 || ((q.h >>> 5 ^ Math.imul(bar, 0x9E37)) >>> 0) % 5 === 0 || !S.buf[name]) continue; used[name] = (used[name] || 0) + 1; all++; let s = semi; if (tuned) { const c = M.chord(t), m = c[(q.h >>> 8) % c.length], base = name === 't_dial' ? 86 : 74; s = ((m - base) % 12 + 18) % 12 - 6; } S.fire(name, t, v * pow(q.w, .7) * (k % 4 ? .8 : 1) * (.85 + random() * .3), s - sag * 5, q.pan, this.n.hits); }
      this.step++; this.next = sag ? t + 60 / P / M.clk.bpm * (1 + sag * 1.2) : M.at(this.step / P); if (this.next < t + .02) { this.step = Math.ceil(M.beat(t + .03) * P); this.next = M.at(this.step / P); }
    }
  }
  // A place on the fine grid for something the eye has just seen; no more than two share one.
  soon(now) { const t = this.S.songs.line(8, .004); if (Math.abs(t - this.slot.t) < .01) { if (++this.slot.n > 2) return 0; } else { this.slot.t = t; this.slot.n = 1; } return t; }
  watch(G, f, now) {
    const D = f.data, T = f.table, S = this.S, tick = this.pass = (this.pass || 0) + 1;
    for (const i of this.armIds) { const o = T[i * 2], n = min(600, T[i * 2 + 1] / STRIDE); for (let j = 0; j < n; j++) { const p = o + j * STRIDE; if (D[p + 11] > .5) continue; const w = this.weight(D[p], D[p + 2]); if (w < .12) continue; const k = floor(D[p] * 2) * 1024 + floor(D[p + 2] * 2), a = D[p + 9]; let q = this.arms.get(k); if (!q) { this.arms.set(k, { a, at: tick }); continue; } if (q.a < 3.05 && a >= 3.05) { const t = this.soon(now); if (t) S.fire('t_arm', t, pow(w, .7), 0, this.side(D[p]) * .7, this.n.hits); } else if (w > .3 && q.a < .02 && a > .02 && random() < .6) S.fire('t_servo', now, w, random() * 3 - 1.5, this.side(D[p]) * .7, this.n.hits); q.a = a; q.at = tick; } }
    for (const [i, name] of [[this.engine, 't_chuff'], [this.tock, 't_tock']]) { const o = T[i * 2], n = min(200, T[i * 2 + 1] / STRIDE); for (let j = 0; j < n; j++) { const p = o + j * STRIDE; if (D[p + 11] > .5) continue; const w = this.weight(D[p], D[p + 2]); if (w < .1) continue; const k = floor(D[p] * 2) * 1024 + floor(D[p + 2] * 2) + i * 1048576, h = name === 't_tock' ? floor(D[p + 8] / Math.PI + .5) : floor(D[p + 8] / 6.2832), was = this.turns.get(k); this.turns.set(k, h); if (was === undefined || was === h) continue; const t = this.soon(now); if (t) S.fire(name, t, pow(w, .7) * (name === 't_tock' ? .7 : 1), 0, this.side(D[p]) * .7, this.n.hits, name === 't_tock' ? h & 1 : undefined); } }
    if (tick % 600 === 0) { for (const [k, q] of this.arms) if (tick - q.at > 600) this.arms.delete(k); if (this.turns.size > 600) this.turns.clear(); }
  }

  // ---- The Moon's stones: a whistle for exactly the last three seconds of the fall, and a hum where they lie.
  stones(f, now) {
    const o = f.table[this.meteor * 2], n = f.table[this.meteor * 2 + 1] / STRIDE, D = f.data, S = this.S; let best = 0, side = 0; for (let j = 0; j < n; j++) { const p = o + j * STRIDE, x = D[p], y = D[p + 1], z = D[p + 2]; if (y > 1.2) { if (y > 47) continue; const k = floor(x) * 1024 + floor(z); if (now - (this.fell.get(k) ?? -99) < 8) continue; this.fell.set(k, now); if (this.fell.size > 40) this.fell.clear(); S.play('moon_fall', 1, 0, { x, z, offset: clamp((47 - y) / 47 * 3, 0, 2.5) || 0 }); } else { const w = this.weight(x, z); if (w > best) { best = w; side = this.side(x); } } }
    this.n.hum.gain.setTargetAtTime(best > .15 ? .02 * best : 0, now, .3); this.n.humP?.pan.setTargetAtTime(side * .7, now, .2);
  }

  // ---- Weather and far away
  air(G, now, dt) {
    const S = this.S, h = G.hud, sun = G.playing ? h?.sun ?? 1 : .6, e = S.ear, w = G.r.wind, g = w?.gust ? w.gust(e.x, e.z) : .3, T = S.songs.mode === 'launch' ? S.songs.T ?? 0 : -1, look = G.look ? 1.6 : 1, high = clamp(e.dist / 70, .3, 1), busy = clamp((this.L.w_gears || 0) + (this.L.w_fire || 0) + (this.L.w_drill || 0) + (this.L.w_steam || 0), 0, 2);
    const v = this.run * look * (.7 + .5 * high) * (1 - busy * .16) * (T < 0 ? 1 : T < 14 ? clamp(1 - T / 5.6, 0, 1) : 0), night = 1 - sun, [a, b, c, d] = this.wind, set = (p, x, s = .5) => p.setTargetAtTime(x, now, s);
    set(a.g, .034 * v * (.45 + g * (1 - night * .5))); set(b.g, .028 * v * (.35 + g * (1 - night * .4))); set(c.g, .012 * v * g * g * (1 + high)); set(d.g, .0035 * v * (.6 + night * .7)); set(a.f, a.hz * (.75 + g * .7 - night * .2)); set(b.f, b.hz * (.7 + g * .9 - night * .2)); set(c.f, c.hz * (.8 + g * .5));
    // The engines: they catch at 6.2, shout at 8, and thin away with the air.
    const F = T < 0 ? now - (S.songs.away ?? -99) : T, up = F > 6.2 && F < 24 ? min(1, (F - 6.2) / 1.6) * clamp(1 - (F - 11) / 11, 0, 1) * (T < 0 ? .5 : 1) : 0; set(this.fire[0].g, up * .5, .12); set(this.fire[1].g, up * up * .05, .12); if (up) { set(this.fire[0].f, 60 + 160 * up, .2); set(this.fire[1].f, 300 + 900 * up, .2); }
    // Something far off, seldom, and never the same thing twice running.
    if (now < this.far.t || this.run < .9 || G.cine) return; const first = !this.far.t; this.far.t = now + 16 + random() * 38; if (first) return; const l = sun > .5 ? ['gull', 'gull', 'chain', 'buoy'] : sun > .2 ? ['buoy', 'gull', 'chain'] : ['hullcall', 'buoy', 'hullcall', 'chain'], f = this.seen; let at = null;
    if (f) { const find = (ids, R) => { let b = R, r = null; for (const i of ids) { const o = f.table[i * 2], n = min(300, f.table[i * 2 + 1] / STRIDE); for (let j = 0; j < n; j++) { const p = o + j * STRIDE, d = hypot(f.data[p] - e.x, f.data[p + 2] - e.z); if (d < b) { b = d; r = { x: f.data[p], z: f.data[p + 2] }; } } } return r; }; const near = find(this.wreck, 16), reef = find(this.coral, 9); if (near) l.push('groan', 'groan', 'groan'); if (reef) l.push('reefs', 'reefs', 'reefs'); const k = l.filter(q => q !== this.far.last), name = k[random() * k.length | 0]; this.far.last = name; if (name === 'groan') at = near; if (name === 'reefs') at = reef; S.play(name, .7 + random() * .5, 0, { ...(at || { pan: random() * 1.6 - .8 }), bus: 'works' }); }
  }

  // Every frame.
  frame(G, dt, f) {
    if (!this.n) return; const S = this.S, now = S.ctx.currentTime, h = G.hud; if (!this.of) this.ids(G); this.seen = f; const still = G.playing && G.ui.paused?.() ? 0 : 1, M = S.songs, launch = M.mode === 'launch' || M.mode === 'after', T = M.T ?? 0;
    this.hurry = Math.log2(clamp(G.speed || 1, 1, 4)); this.run += (still - this.run) * (1 - Math.exp(-dt / (still ? .25 : .4))); const quiet = launch && !M.landed ? clamp(1 - T / 5.6, 0, 1) : !G.playing || M.fade ? .35 : 1; const a = LEVEL * this.run * quiet * (G.look ? .6 : 1), n = this.n; if (Math.abs(a - (this.was ?? -1)) > .003) { this.was = a; n.all.gain.setTargetAtTime(a, now, .06); n.hits.gain.setTargetAtTime(a * LEAD * (quiet < .6 ? quiet : 1), now, .06); }
    n.tone.frequency.setTargetAtTime(clamp(14000 - S.ear.dist * 115, 1800, 14000), now, .2);
    if (h && G.playing) { const p = h.want > 1 ? clamp(h.made / h.want, 0, 1) : 1; this.power += (p - this.power) * (1 - Math.exp(-dt / .5)); if (!launch && now - (this.told ?? -99) > 9) { if (this.power < .6 && !this.dark) { this.dark = true; this.told = now; S.play('power_down', 1, 500, { bus: 'works' }); } else if (this.power > .96 && this.dark) { this.dark = false; this.told = now; S.play('power_up', 1, 500, { bus: 'works' }); } } }
    if (now - (this.at ?? 0) > .1) { this.at = now; this.survey(G, f); this.air(G, now, dt); } if (this.run > .5 && quiet > .2) { this.strokes(now); if ((this.odd = !this.odd)) this.watch(G, f, now); } this.stones(f, now);
  }
}
