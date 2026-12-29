import { rnd } from './util.js';
import { G } from './state.js';
import { brush } from './input.js';
// Everything that moves for a moment. It reads the lists the renderer is about to draw and what the factory announces,
// nudges a few of those instances, and adds its own: nothing here is asked of the simulation, and nothing is saved.
const PLAYER = 59, ITEM = 100, ARROW = 77, MARK = 262, BAR = 263, STRIDE = 12, TAU = Math.PI * 2, { sin, cos, exp, min, max, abs, floor, hypot, random, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easy = matchMedia('(prefers-reduced-motion: reduce)');
let D, T, shot = 0; // the last lists drawn, and the time since the page opened

// ---- Reading the picture
const tile = (x, z) => (G.map?.[floor(z) * 320 + floor(x)] ?? 0) & 127; // 4 water, 9 to 18 ore, 20 and up something built
const SOIL = [[.93, .91, .87], [.87, .80, .68], [.68, .61, .53], [.82, .71, .66]], soil = (x, z) => SOIL[G.ground?.[floor(z) * 320 + floor(x)]] || SOIL[1];
// Copies of the building-sized instances last drawn at a spot: what a thing looked like just before it went.
function grab(x, z, r = .3, from = 0, to = ITEM) {
  const out = []; if (!D?.length) return out;
  for (let m = from; m < to; m++) { if (m === PLAYER || m === ARROW) continue; const o = T[m * 2], n = T[m * 2 + 1]; for (let p = o; p < o + n; p += STRIDE) if (abs(D[p] - x) < r && abs(D[p + 2] - z) < r && !(D[p + 11] > .5 && D[p + 11] < 3.5)) out.push([m, ...D.subarray(p, p + STRIDE)]); }
  return out;
}

// ---- Small matter
const spark = o => G.r.spark(o);
// Dust pushed out from under the edge of a footprint.
function skirt(x, z, w, h, n, v = 1, a = .24) {
  const c = soil(x, z), wet = tile(x, z) === 4; if (wet) return;
  for (let j = 0; j < n; j++) { const q = random() * TAU, cx = cos(q), cz = sin(q), k = 1 / max(abs(cx) / (w / 2), abs(cz) / (h / 2)), s = (1.4 + random() * 1.4) * v; spark({ x: x + cx * k, y: .06, z: z + cz * k, vx: cx * s, vy: .12 + random() * .25, vz: cz * s, size: .13 + random() * .12, grow: .95, life: .34 + random() * .32, r: c[0] * .92, g: c[1] * .89, b: c[2] * .87, a, drag: .90 }); }
}
function puff(x, z, n, a, w, c = soil(x, z)) { for (let j = 0; j < n; j++) spark({ x: x + rnd(w), y: .1, z: z + rnd(w), vx: rnd(.9), vy: .3 + random() * .4, vz: rnd(.9), size: .16, grow: .45, life: .55 + random() * .3, r: c[0], g: c[1], b: c[2], a: .5 * a, drag: .94 }); }

// ---- Seating: a machine in hand floats over its place; put down, it drops, sinks a hair, comes back and clicks round home.
const seats = [], fresh = [], held = { k: 0, x: 0, z: 0, a: 0, t: 9, d: 0 };
const BELT = c => c === 1 || c === 2 || c === 11 || c === 12; // belts, tunnels and pipes land like a zip, without the twist
function footAt(it, x, z) { const odd = v => abs(v - floor(v) - .5) < .1; return it.w !== it.h && (it.w & 1) !== (it.h & 1) && odd(x) !== !!(it.w & 1) ? [it.h, it.w] : [it.w, it.h]; }
function place(e) { const it = G.item(e.a); if (!it) return; const [w, h] = footAt(it, e.x, e.y); fresh.push({ kind: e.a, x: e.x, z: e.y, w, h, t: 0, wait: 0, belt: w * h === 1 && BELT(it.class), y: 0, a: 0, s: 1, hit: false }); }
function seating(dt, f) {
  if (fresh.length) {
    // Many at once, from a print or an undo, ripple out from the hand.
    const o = G.drag?.belt ? fresh[0] : { x: G.wx, z: G.wy }, far = fresh.reduce((m, s) => max(m, hypot(s.x - o.x, s.z - o.z)), 0), step = min(.016, .5 / max(1, far)), thin = clamp(14 / fresh.length, .3, 1);
    for (const s of fresh) { s.thin = thin; if (fresh.length > 1) s.wait = hypot(s.x - o.x, s.z - o.z) * step; if (seats.length < 400) seats.push(s); } fresh.length = 0;
  }
  if (!seats.length) return; const at = new Map();
  for (let i = seats.length - 1; i >= 0; i--) {
    const s = seats[i]; s.t += dt; const lift = s.belt ? .16 : s.w > 2 ? .38 : .30, fall = s.belt ? .05 : s.w > 2 ? .075 : .06, t = s.t - s.wait, v = (t - fall) * 1000;
    if (t < 0) { s.s = 0; } else if (v < 0) { const u = t / fall; s.s = 1; s.y = lift * (1 - u * u); s.a = s.belt ? 0 : .10 * u; }
    else { if (!s.hit) { s.hit = true; land(s); } const heavy = s.w > 2 ? 1.35 : 1; s.s = 1; s.y = (s.belt ? -.02 : -.05) * exp(-v / (38 * heavy)) * cos(v / (26 * heavy)); s.a = s.belt ? 0 : .10 * exp(-v / (70 * heavy)) * cos(v / (34 * heavy)); }
    if (v > 420) { seats.splice(i, 1); continue; } if (easy.matches) { s.y = s.a = 0; s.s = 1; } at.set(floor(s.x * 2) * 1024 + floor(s.z * 2), s);
  }
  for (let m = 0; m < ITEM; m++) { const o = f.table[m * 2], n = f.table[m * 2 + 1]; for (let p = o; p < o + n; p += STRIDE) { const s = at.get(floor(D[p] * 2 + .02) * 1024 + floor(D[p + 2] * 2 + .02)); if (!s || (D[p + 11] > .5 && D[p + 11] < 3.5)) continue; D[p + 1] += s.y; D[p + 3] -= s.a; D[p + 10] *= s.s; } }
  // Its badge waits until it has settled.
  const o = f.table[MARK * 2], n = f.table[MARK * 2 + 1]; for (let p = o; p < o + n; p += 8) for (const s of seats) if (abs(D[p] - s.x) < s.w * .6 && abs(D[p + 2] - s.z) < s.h * .6) D[p + 3] *= clamp((s.t - s.wait - .28) / .12);
}
function land(s) {
  const big = s.w * s.h; skirt(s.x, s.z, s.w, s.h, Math.ceil((s.belt ? 5 : 12 + (s.w + s.h) * 5) * s.thin), s.belt ? .8 : 1 + big * .015, s.belt ? .18 : .26);
  if (big >= 9) G.cam?.kick?.(0, 1, min(.1, big * .004)); if (big >= 25) G.cam?.rumble ? G.cam.rumble(.12, .3) : G.shake = max(G.shake || 0, .12);
  const e = s.belt || s.thin < 1 ? 0 : G.e.json(3, floor(s.x), floor(s.z)); G.emit('seated', { id: e?.ent ? e.ent - 1 : -1, kind: s.kind, x: s.x, y: s.z, w: s.w, h: s.h });
}
// What is in hand hangs a little above the ground, glides from tile to tile and swings round when it is turned.
function holding(dt, f) {
  const b = G.playing ? brush() : { mode: 0 }; if (b.mode !== 1 && b.mode !== 2) { held.k = 0; return; }
  const q = b.mode === 1 ? G.foot(b.kind, G.dir) : [G.hud.clipW, G.hud.clipH], x = b.x + q[0] / 2, z = b.y + q[1] / 2, k = b.mode === 2 ? -1 : b.kind, belt = b.mode === 1 && BELT(G.item(b.kind).class);
  if (held.k !== k || G.drag || hypot(held.x - x, held.z - z) > 6 || easy.matches) { held.x = x; held.z = z; if (held.k !== k) { held.d = G.dir; held.a = 0; } held.k = k; } else { const g = 1 - exp(-35 * dt); held.x += (x - held.x) * g; held.z += (z - held.z) * g; }
  held.t += dt; let a = held.a * exp(-held.t / .05) * cos(held.t / .036); if (held.d !== G.dir) { let turn = (G.dir - held.d + 4) % 4; if (turn === 3) turn = -1; held.a = easy.matches || G.drag ? 0 : a - turn * PI / 2; held.t = 0; held.d = G.dir; a = held.a; }
  const up = (belt ? .10 : .26) + .025 * sin(shot * 3.1), c = cos(a), s = sin(a), dx = held.x - x, dz = held.z - z;
  for (let m = 0; m < ITEM; m++) { const o = f.table[m * 2], n = f.table[m * 2 + 1]; for (let p = o; p < o + n; p += STRIDE) if (D[p + 11] > 1.5 && D[p + 11] < 3.5) { const X = D[p] - x, Z = D[p + 2] - z; D[p] = x + dx + X * c - Z * s; D[p + 2] = z + dz + X * s + Z * c; D[p + 1] += up; D[p + 3] += a; } }
}

// ---- Boots: a print and a breath of dust each time a leg reaches its full stride.
const boots = { n: 0, on: false };
function tread() {
  const o = T[PLAYER * 2]; if (!T[PLAYER * 2 + 1]) return; const x = D[o], z = D[o + 2], yaw = D[o + 3], ph = D[o + 8], n = floor(ph / PI - .5);
  if (n === boots.n) return; const jump = abs(n - boots.n) > 3; boots.n = n; if (jump || !ph || G.hud.mine) return;
  const side = n & 1 ? 1 : -1, fx = sin(yaw), fz = -cos(yaw), px = x - fz * .10 * side + fx * .06, pz = z + fx * .10 * side + fz * .06, m = tile(px, pz), ground = m >= 20 && m < 40 ? 'metal' : m === 4 ? 'water' : ['salt', 'sand', 'silt', 'reef'][G.ground?.[floor(pz) * 320 + floor(px)]] || 'sand';
  G.emit('step', { ground, x: px, z: pz }); if (ground === 'metal' || ground === 'water') return; G.r.press(px, pz, yaw, .19, .95); const c = soil(px, pz);
  for (let j = 0; j < 3; j++) spark({ x: px + rnd(.06), y: .04, z: pz + rnd(.06), vx: -fx * .5 + rnd(.3), vy: .22 + random() * .25, vz: -fz * .5 + rnd(.3), size: .07, grow: .32, life: .4 + random() * .25, r: c[0], g: c[1], b: c[2], a: .32, drag: .93 });
}

// ---- Chimney smoke and steam
const SMOKE = { burner_drill: [.35, 1.3, .3, .28], furnace_stone: [0, 1.7, .32, .5], furnace_steel: [0, 1.9, .35, .5], boiler: [0, 2.1, .5, .75], engine: [0, 2, .85, 1], refinery: [1.1, 3.6, .3, .6], reactor: [0, 3.4, .95, 1] };
let puffT = 0;
function dust(dt) {
  if (G.ui?.paused?.() || G.r.cam.dist > 85) return; puffT += dt; if (puffT < .13) return; puffT = 0; SMOKE.ids ??= G.d.models.map((n, i) => SMOKE[n] ? [i, SMOKE[n]] : 0).filter(Boolean);
  for (const [id, s] of SMOKE.ids) { const o = T[id * 2], n = T[id * 2 + 1] / 12; for (let j = 0; j < n; j++) { const p = o + j * 12; if (D[p + 7] < .5 || D[p + 11] > .5 || random() > min(.5, 26 / n)) continue; const g = s[2]; spark({ x: D[p] + rnd(.08), y: s[1], z: D[p + 2] + rnd(.08), vx: .32 + rnd(.1), vy: .75, vz: -.1 + rnd(.1), size: .13, grow: .30, life: 1.9, r: g, g, b: g * 1.02, a: .30 * s[3], drag: .995 }); } }
}

// ---- What the factory announces
export function wireFx() {
  G.on('placed', place); G.on('begin', () => { seats.length = fresh.length = 0; held.k = 0; });
  G.on('removed', ({ x, y }) => puff(x, y, 6, .7, .5));
  G.on('mined', ({ x, y, a }) => { const c = a === 1 ? [.45, .33, .2] : [.62, .56, .48]; for (let j = 0; j < 7; j++) spark({ x: x + rnd(.3), y: .3, z: y + rnd(.3), vx: rnd(2.2), vy: 1.6 + random() * 2, vz: rnd(2.2), fall: 9, size: .05 + random() * .05, life: .5, r: c[0], g: c[1], b: c[2] }); });
  G.on('impact', ({ x, y }) => { for (let j = 0; j < 16; j++) { const q = random() * TAU, s = 1 + random() * 2.4; spark({ x, y: .2, z: y, vx: cos(q) * s, vy: .6 + random(), vz: sin(q) * s, size: .22, grow: .5, life: .9 + random() * .6, r: .84, g: .79, b: .69, a: .6, drag: .95 }); } });
}
// Every frame, from the lists the renderer is about to draw.
export function fxFrame(g, dt, f) { D = f.data; T = f.table; shot += dt; seating(dt, f); holding(dt, f); dust(dt); if (G.playing) tread(); }
