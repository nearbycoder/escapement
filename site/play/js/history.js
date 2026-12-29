// What was made and used lately, finer than the simulation keeps it: a reading every five seconds of play for eleven minutes, and its own minutes before that.
// Every reading is the last sixty seconds, so an unfinished minute is never drawn as a fall.
const N = 132, STEP = 300;
export class History {
  constructor(G) { this.G = G; this.ring = Array.from({ length: N }, () => ({ tick: -1, made: new Float32Array(160), used: new Float32Array(160) })); this.clear(); G.on('begin', () => this.clear()); }
  clear() { this.at = 0; this.last = -1e9; this.n = 0; for (const r of this.ring) r.tick = -1; this.back = new Map(); }
  note(rate, tick) {
    if (tick < this.last) this.clear(); if (tick - this.last < STEP) return false; if (tick - this.last > STEP * 3) { this.n = 0; this.back.clear(); } this.last = tick; const r = this.ring[this.at]; this.at = (this.at + 1) % N; this.n = Math.min(N, this.n + 1); r.tick = tick; r.made.fill(0); r.used.fill(0); for (const [i, a, u] of rate) { r.made[i] = a; r.used[i] = u; } return true;
  }
  // The simulation's minutes, oldest first, as [minutes ago, made, used]: only finished ones.
  minutes(item) { const j = this.G.e.json(6, item), v = j?.v || [], u = j?.u || [], late = (j?.partial || 0) / 60, o = []; for (let q = 0; q < v.length - 1; q++) o.push([late + v.length - 2 - q, v[q], u[q] || 0]); return o; }
  // Up to `span` minutes of one item as [ago, made, used], ending now with the last sixty seconds. `now` is that item's row from the ledger's own figures.
  line(item, span, now, fresh) {
    const tick = this.G.hud.tick, fine = []; if (span <= 11) for (let q = this.n - 1; q >= 0; q--) { const r = this.ring[(this.at - 1 - q + N * 2) % N], t = (tick - r.tick) / 3600; if (r.tick >= 0 && t <= span && t > .02) fine.push([t, r.made[item], r.used[item]]); }
    let old = this.back.get(item); if (!old || fresh || tick - old.tick > 3600) { old = { tick, p: this.minutes(item) }; this.back.set(item, old); } const shift = (tick - old.tick) / 3600, from = fine.length ? fine[0][0] + .4 : 0, p = []; for (const [t, a, u] of old.p) { const x = t + shift; if (x <= span && x > Math.max(from, .02)) p.push([x, a, u]); } p.push(...fine, [0, now?.[1] || 0, now?.[2] || 0]); return p;
  }
}
