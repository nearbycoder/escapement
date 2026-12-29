import { G } from './state.js';
import { brush } from './input.js';
import { ITEM, STRIDE, MARKS, instant, unit, calmly, lastSeen, matter, skirt, puff, hop } from './fxkit.js';
const { sin, cos, exp, min, max, abs, floor, hypot, ceil, PI } = Math;
// Building by hand. What is held floats over its place; put down, it drops, sinks a hair, comes back and clicks round home.
// Taken apart, it lifts out, folds up and hops into the pack with everything that was in it.
const seats = [], fresh = [], nudges = [], held = { k: 0, x: 0, z: 0, a: 0, t: 9, d: 0 };
const flat = c => c === 1 || c === 2 || c === 11 || c === 12; // belts, tunnels and pipes land like a zip, without the twist
const key = (x, z) => floor(x * 2 + .02) * 1024 + floor(z * 2 + .02);
function footAt(it, x, z) { const odd = v => abs(v - floor(v) - .5) < .1; return it.w !== it.h && (it.w & 1) !== (it.h & 1) && odd(x) !== !!(it.w & 1) ? [it.h, it.w] : [it.w, it.h]; }

// ---- Down
export function setDown(e) { const it = G.item(e.a); if (!it) return; const [w, h] = footAt(it, e.x, e.y); fresh.push({ kind: e.a, x: e.x, z: e.y, w, h, t: 0, wait: 0, belt: w * h === 1 && flat(it.class), y: 0, a: 0, s: 1, hit: false }); }
// Many at once, from a print or an undo, ripple out from the hand.
function ripple(list) { const o = G.drag?.belt || G.drag?.at ? list[0] : { x: G.wx, z: G.wy }, far = list.reduce((m, s) => max(m, hypot(s.x - o.x, s.z - o.z)), 0), step = min(.016, .5 / max(1, far)); for (const s of list) if (list.length > 1) s.wait = hypot(s.x - o.x, s.z - o.z) * step; }
function seating(dt) {
  if (fresh.length) { ripple(fresh); const thin = max(.3, min(1, 14 / fresh.length)); for (const s of fresh) { s.thin = thin; if (seats.length < 400) seats.push(s); } fresh.length = 0; }
  if (!seats.length && !nudges.length) return; const at = new Map(), T = instant.t, D = instant.d, calm = calmly();
  for (let i = nudges.length - 1; i >= 0; i--) { const s = nudges[i]; s.t += dt; const v = s.t * 1000; if (v > 420) { nudges.splice(i, 1); continue; } s.y = s.s = 0; s.a = 0; if (s.turn) s.a = s.turn * exp(-v / 50) * cos(v / 36); else { s.y = -.035 * exp(-v / 60) * cos(v / 34); s.s = .03 * exp(-v / 70) * sin(v / 40); } s.s += 1; if (!calm) at.set(key(s.x, s.z), s); }
  for (let i = seats.length - 1; i >= 0; i--) {
    const s = seats[i]; s.t += dt; const big = max(s.w, s.h) > 2, lift = s.belt ? .16 : big ? .38 : .30, fall = s.belt ? .05 : big ? .075 : .06, t = s.t - s.wait, v = (t - fall) * 1000;
    if (t < 0) s.s = 0; else if (v < 0) { const u = t / fall; s.s = 1; s.y = lift * (1 - u * u); s.a = s.belt ? 0 : .10 * u; }
    else { if (!s.hit) { s.hit = true; landed(s); } const k = big ? 1.35 : 1; s.s = 1; s.y = (s.belt ? -.02 : -.05) * exp(-v / (38 * k)) * cos(v / (26 * k)); s.a = s.belt ? 0 : .10 * exp(-v / (70 * k)) * cos(v / (34 * k)); }
    if (v > 420) { seats.splice(i, 1); continue; } if (calm) { s.y = s.a = 0; s.s = 1; } at.set(key(s.x, s.z), s);
  }
  for (let m = 0; m < ITEM; m++) for (let p = T[m * 2], e = p + T[m * 2 + 1]; p < e; p += STRIDE) { const s = at.get(key(D[p], D[p + 2])), f = D[p + 11]; if (!s || (f > .5 && f < 3.5)) continue; D[p + 1] += s.y; D[p + 3] -= s.a; D[p + 10] *= s.s; if (f < .5) D[p + 11] = .25; }
  // Its badge waits until it has settled.
  for (let p = T[MARKS * 2], e = p + T[MARKS * 2 + 1]; p < e; p += 8) for (const s of seats) if (abs(D[p] - s.x) < s.w * .6 && abs(D[p + 2] - s.z) < s.h * .6) D[p + 3] *= unit((s.t - s.wait - .28) / .12);
}
function landed(s) {
  const big = s.w * s.h; skirt(s.x, s.z, s.w, s.h, ceil((s.belt ? 4 : 10 + (s.w + s.h) * 6) * s.thin), s.belt ? .7 : 1 + big * .015, s.belt ? .2 : .34);
  // The last light of the drop runs along the brass.
  if (!s.belt && s.thin > .5) { const y = min(.9, .17 + .02 * big), T = .13 + s.w * .03, v = s.w * .96 / T, o = { glow: 1, x: s.x - s.w * .48, y, z: s.z + s.h * .47, vx: v, drag: 1, life: T, delay: .05, r: 1, g: .84, b: .5 }; matter({ ...o, shape: 2, size: .05 + s.w * .012, long: 12, a: .9 }); matter({ ...o, size: .10 + s.w * .02, a: .8 }); }
  const e = s.belt || s.thin < 1 ? 0 : G.e.json(3, floor(s.x), floor(s.z)); G.emit('seated', { id: e?.ent ? e.ent - 1 : -1, kind: s.kind, x: s.x, y: s.z, w: s.w, h: s.h });
}
// A machine that is fed gulps, and one that is turned swings round like an escapement: too far, back, home.
export function nudge(x, z, turn = 0) { if (nudges.length < 60) nudges.push({ x, z, turn, t: 0, y: 0, a: 0, s: 1 }); }

// ---- In hand: a little above the ground, gliding from tile to tile, swinging round when it is turned.
function holding(dt) {
  const b = G.playing ? brush() : { mode: 0 }; if (b.mode !== 1 && b.mode !== 2) { held.k = 0; return; } const T = instant.t, D = instant.d;
  const q = b.mode === 1 ? G.foot(b.kind, G.dir) : [G.hud.clipW, G.hud.clipH], x = b.x + q[0] / 2, z = b.y + q[1] / 2, k = b.mode === 2 ? -1 : b.kind, belt = b.mode === 1 && flat(G.item(b.kind).class), calm = calmly();
  if (held.k !== k || G.drag || hypot(held.x - x, held.z - z) > 6 || calm) { held.x = x; held.z = z; if (held.k !== k) { held.d = G.dir; held.a = 0; } held.k = k; } else { const g = 1 - exp(-35 * dt); held.x += (x - held.x) * g; held.z += (z - held.z) * g; }
  held.t += dt; let a = held.a * exp(-held.t / .05) * cos(held.t / .036); if (held.d !== G.dir) { let turn = (G.dir - held.d + 4) % 4; if (turn === 3) turn = -1; held.a = calm || G.drag ? 0 : a - turn * PI / 2; held.t = 0; held.d = G.dir; a = held.a; }
  const up = (belt ? .10 : .26) + (calm ? 0 : .025 * sin(instant.now * 3.1)), c = cos(a), s = sin(a), dx = held.x - x, dz = held.z - z;
  for (let m = 0; m < ITEM; m++) for (let p = T[m * 2], e = p + T[m * 2 + 1]; p < e; p += STRIDE) if (D[p + 11] > 1.5 && D[p + 11] < 3.5) { const X = D[p] - x, Z = D[p + 2] - z; D[p] = x + dx + X * c - Z * s; D[p + 2] = z + dz + X * s + Z * c; D[p + 1] += up; D[p + 3] += a; }
}

// ---- Up
const lifts = [], gone = []; let was = null; // was: what the pack held before the last thing happened
export function removed(e) {
  const it = G.item(e.a); if (!it) return; const [w, h] = footAt(it, e.x, e.y), parts = lastSeen(e.x, e.y, .3); gone.push({ kind: e.a, x: e.x, z: e.y, w, h, parts, t: 0, wait: 0 });
  if (flat(it.class) || it.class === 3) for (const p of lastSeen(e.x, e.y, .52, ITEM, 260).slice(0, 3)) hop(p[0], p[1], p[2], p[3], null, { from: p[11], delay: gone.length * .012 });
}
function lifting(dt) {
  if (gone.length) {
    ripple(gone); for (const s of gone) if (s.parts.length && lifts.length < 200) lifts.push(s); const first = gone[0];
    // Everything that was inside comes too, one kind after another.
    if (was) { const own = {}; for (const s of gone) own[s.kind] = 1; let n = 0; for (const i in G.inv) { const more = G.inv[i] - (was[i] || 0); if (more > 0 && !own[i] && n < 6) { hop(ITEM + +i, first.x + (n % 3 - 1) * .25, .7, first.z, null, { delay: .10 + n * .05, up: 1.3, from: 1.3, ms: 420 }); n++; } } } gone.length = 0;
  }
  was = G.inv; const D = .12;
  for (let i = lifts.length - 1; i >= 0; i--) {
    const s = lifts[i]; s.t += dt; const t = s.t - s.wait, u = unit(t / D), up = calmly() ? 0 : .42 * u * u; if (t > 0 && !s.off) { s.off = true; skirt(s.x, s.z, s.w * .9, s.h * .9, 3 + s.w * 3, .45, .22); }
    if (t >= D) { lifts.splice(i, 1); const k = max(s.w, s.h) / .3, p = s.parts[0]; if (calmly()) { puff(s.x, s.z, 5); continue; } hop(ITEM + s.kind, s.x, .42, s.z, null, { from: .92 * k, to: 1, ms: 300 + min(140, hypot(s.x - G.hud.px, s.z - G.hud.py) * 9), up: .7, yaw: p[4] + .12, spin: 3, c: [p[5], p[6], p[7]] }); continue; }
    for (const p of s.parts) G.r.extra(p[0], p[1], p[2] + up, p[3], p[4] + .12 * u, p[5], p[6], p[7], 0, p[9], p[10], p[11] * (1 - .08 * u), .25);
  }
}
export function seatFrame(dt) { seating(dt); holding(dt); lifting(dt); }
export function seatClear() { seats.length = fresh.length = nudges.length = lifts.length = gone.length = 0; held.k = 0; was = null; }
