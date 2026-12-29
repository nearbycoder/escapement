import { G } from './state.js';
import { ITEM, STRIDE, TAU, instant, unit, rise, calmly, matter, sparks, glint, light, hop, soilAt, modelId, either } from './fxkit.js';
const { sin, cos, exp, min, max, abs, floor, hypot, random, PI } = Math;
// Good news, told by the works themselves: a wave of light that every machine rides as it passes, and the Ark's own moments.
const waves = [], GOLD = [1, .80, .42], MINT = [.45, .95, .86], ROSE = [1, .55, .36], BRASS = [.88, .66, .30];
export function wave(x, z, { reach = 40, speed = 24, c = GOLD, lift = .08, strength = 1, delay = 0 } = {}) { if (waves.length < 8) waves.push({ x, z, reach, speed, c, lift: calmly() ? 0 : lift, strength, t: -delay }); }
function running(dt) {
  const T = instant.t, D = instant.d, near = G.r.cam.dist < 60; for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; w.t += dt; if (w.t < 0) continue; const R = w.t * w.speed, left = 1 - R / w.reach; if (left <= 0) { waves.splice(i, 1); continue; } const band = 1.9, k = min(1, left * 2.2) * w.strength;
    for (let m = 0; m < 59; m++) for (let p = T[m * 2], e = p + T[m * 2 + 1]; p < e; p += STRIDE) { const f = D[p + 11]; if (f > .3) continue; const d = abs(hypot(D[p] - w.x, D[p + 2] - w.z) - R); if (d > band) continue; const u = (1 - d / band) ** 2 * k; D[p + 1] += w.lift * u; D[p + 4] *= 1 + w.c[0] * u; D[p + 5] *= 1 + w.c[1] * u; D[p + 6] *= 1 + w.c[2] * u; D[p + 7] = max(D[p + 7], u * 1.7); D[p + 11] = .25; if (near && m > 2 && u > .45 && random() < .10) glint(D[p] + either(.4), (G.r.models[m]?.height || .5) * .9, D[p + 2] + either(.4), .9, w.c, .22); }
    // The light itself is laid on the ground, so that it runs over sand and belts alike.
    const n = min(56, 8 + floor(TAU * R / 1.7)), a0 = w.t; for (let j = 0; j < n; j++) { const a = a0 + j / n * TAU; G.r.glow(w.x + cos(a) * R, .5, w.z + sin(a) * R, 2.5, w.c[0], w.c[1], w.c[2], -.75 * k * (.6 + .4 * G.r.night)); }
  }
}
// A ring of bright dust, for a moment too small to shake the works.
function crown(x, z, n, c, v = 2.6) { for (let j = 0; j < n; j++) { const a = j / n * TAU; matter({ glow: 1, x: x + cos(a) * .3, y: .12, z: z + sin(a) * .3, vx: cos(a) * v, vy: .7, vz: sin(a) * v, fall: 1.2, size: .06, grow: -.05, life: .6, r: c[0], g: c[1], b: c[2], a: .7, drag: .93 }); } }
// Turnings of brass thrown up like confetti: they flash as they spin, fall slowly and lie a while.
function turnings(x, y, z, n, out = 2, up = 5) { for (let j = 0; j < n; j++) { const a = random() * TAU, s = out * (.3 + random()), k = .75 + random() * .6, red = random() < .18; matter({ shape: 1, x, y, z, vx: cos(a) * s, vy: up * (.5 + random() * .7), vz: sin(a) * s, fall: 3.6, drag: .975, drift: .5, bounce: .2, spin: either(20), size: .04 + random() * .045, life: 2.2 + random() * 1.6, r: (red ? .80 : BRASS[0]) * k, g: (red ? .24 : BRASS[1]) * k, b: (red ? .17 : BRASS[2]) * k }); } }

// ---- Learned: every observatory answers with a shaft of light, and the news runs out from the nearest one.
function learned() {
  const me = G.me || { x: G.hud.px, z: G.hud.py }, id = modelId('lab'), T = instant.t, D = instant.d; let best = null, bd = 1e9, n = 0; for (let p = T[id * 2], e = p + T[id * 2 + 1]; p < e; p += STRIDE) { const d = hypot(D[p] - me.x, D[p + 2] - me.z); if (n++ < 12) shaft(D[p], D[p + 2], MINT, 1, d * .012); if (d < bd) { bd = d; best = [D[p], D[p + 2]]; } }
  const [x, z] = best || [me.x, me.z]; wave(x, z, { reach: best ? 46 : 14, c: MINT }); wave(x, z, { reach: best ? 40 : 10, c: GOLD, delay: .16, strength: .7, lift: 0 }); if (!best) crown(x, z, 18, MINT);
}
function shaft(x, z, c, s = 1, delay = 0) { for (let j = 0; j < 22; j++) matter({ shape: 2, glow: 1, x: x + either(.35) * s, y: .8 + random() * 1.2, z: z + either(.35) * s, vy: (5 + random() * 9) * s, size: .045 * s, long: 16, life: .45 + random() * .5, delay: delay + j * .012, r: c[0], g: c[1], b: c[2], a: .7, drag: 1 }); light(x, 1.4, z, 5 * s, c, 1.6, .9, delay); }

// ---- A ring of the Ark is finished.
function staged({ x, y: z, a }) {
  const h = [0, 3, 5.6, 8.2, 10.7, 12.4, 16.2][a] || 6; G.r.flash(.6); for (let k = 0; k < 3; k++) wave(x, z, { reach: 70 - k * 12, speed: 26, c: [GOLD, ROSE, GOLD][k], delay: k * .3, lift: k ? .05 : .12 });
  for (let j = 0; j < 150; j++) { const q = random() * TAU, R = 2.7 + random() * .7, s = .6 + random() * 2.2; matter({ x: x + cos(q) * R, y: .15 + random() * .5, z: z + sin(q) * R, vx: cos(q) * s, vy: .5 + random() * 2.4, vz: sin(q) * s, size: .22 + random() * .2, grow: .8 + random() * .7, life: 1.2 + random() * 1.6, delay: random() * .7, r: .93, g: .92, b: .90, a: .10 + random() * .16, drag: .955, drift: .7 }); }
  turnings(x, h, z, 70, 3.4, 5); sparks(x, h, z, 46, { out: 5, up: 5, size: .045, life: .9, long: 6 }); for (let j = 0; j < 14; j++) { const q = random() * TAU; glint(x + cos(q) * 1.6, h * (.4 + random() * .6), z + sin(q) * 1.6, 2, GOLD, .35, random() * 1.6); } light(x, h * .5, z, 16, GOLD, 2, 1.6);
}

// ---- The first of its kind: it rises over the diver, turns once in the light, and goes into the pack.
const shows = []; function first(e) { if (shows.length < 5 && G.d.items[e.a]?.key) shows.push({ m: ITEM + e.a, t: 0 }); }
function showing(dt) {
  const s = shows[0], me = G.me; if (!s || !me || G.cine) return; s.t += dt * (shows.length > 2 ? 1.8 : 1); const t = s.t, L = 1.5; if (t > L || calmly()) { shows.shift(); if (!calmly()) hop(s.m, me.x, 1.75, me.z, null, { from: 1.7, to: .5, up: .1, ms: 260, spin: 9 }); return; }
  const y = 1.15 + .6 * rise(0, .3, t) + .03 * sin(t * 6), k = 1.7 * (1 - exp(-t * 9) * cos(t * 14)); G.r.extra(s.m, me.x, y, me.z, t * 3.4, 1, 1, 1, 1, 0, 0, k, .25); G.r.glow(me.x, y, me.z, 3.4, 1, .86, .55, .8 * unit(t * 5) * unit((L - t) * 4)); if (t - dt <= 0) crown(me.x, me.z, 14, GOLD, 2); if (random() < dt * 14) glint(me.x + either(.3), y + either(.25), me.z + .1, .7, [1, .9, .66], .2);
}

// ---- The Ark leaves. exhaust(): where it stands, how high it is, and seconds since the count began.
let roared = false; export function exhaust(x, z, lift, t, dt) {
  if (t < 5.2) { if (t > 1 && random() < dt * 12) { const q = random() * TAU; matter({ x: x + cos(q) * 2.6, y: .4, z: z + sin(q) * 2.6, vx: cos(q) * .8, vy: .5, vz: sin(q) * .8, size: .3, grow: .7, life: 2.4, r: .96, g: .97, b: .98, a: .36, drag: .97, drift: .6 }); } return; }
  if (!roared) { roared = true; G.r.flash(.9); wave(x, z, { reach: 90, speed: 34, c: ROSE, lift: .16, strength: 1.3 }); for (let j = 0; j < 90; j++) { const q = j / 90 * TAU, s = 11 + random() * 4; matter({ x: x + cos(q) * 2, y: .1, z: z + sin(q) * 2, vx: cos(q) * s, vy: .3 + random(), vz: sin(q) * s, size: .35, grow: 1.9, life: 1.5 + random() * .8, r: .95, g: .88, b: .76, a: .42, drag: .93 }); } }
  const on = Math.round(dt * 60); for (let i = 0; i < on; i++) {
    if (lift < 26) for (let j = 0; j < 7; j++) { const q = random() * TAU, s = (5 + random() * 8) * (1 - lift / 40); matter({ x: x + cos(q) * 1.2, y: .4, z: z + sin(q) * 1.2, vx: cos(q) * s, vy: .5 + random() * 1.6, vz: sin(q) * s, size: .6, grow: 1.7, life: 2.6 + random(), r: 1, g: .93, b: .83, a: .42, drag: .962, drift: .3 }); }
    for (let j = 0; j < 11; j++) { const q = random() * TAU, s = random() ** .7 * .95, k = 1 - s; matter({ glow: 1, x: x + cos(q) * s, y: max(.3, 1.5 + lift - random() * 1.2), z: z + sin(q) * s, vx: cos(q) * (.7 + s), vy: -8 - random() * 10 + min(18, lift * .5), vz: sin(q) * (.7 + s), size: .44, grow: .9, life: .26 + random() * .40, r: 1, g: .50 + .38 * k, b: .14 + .5 * k * k, a: .55, drag: .97 }); }
    if (lift > 6 && random() < .7) matter({ x: x + either(.6), y: lift - 3 - random() * 3, z: z + either(.6), vx: either(1), vy: -2, vz: either(1), size: .8, grow: 1.4, life: 3.4, r: .92, g: .88, b: .84, a: .34, drag: .98, drift: .5 });
    if (random() < .5) sparks(x + either(1), max(.4, lift + .5), z + either(1), 1, { out: 6, up: lift > 3 ? -2 : 4, size: .05, life: 1.1, long: 6 });
  }
  if (lift < 40) for (let j = 0; j < 6; j++) { const q = t * 2 + j / 6 * TAU, R = 5 + 3 * sin(t * 9 + j); G.r.glow(x + cos(q) * R, 1, z + sin(q) * R, 9, 1, .58, .24, -(1.2 - lift / 40) * (.8 + random() * .4)); }
}
export function wireJoy() {
  G.on('researched', learned); G.on('staged', staged); G.on('first', first); G.on('launch', () => { roared = false; });
  G.on('goal', () => { const m = G.me; if (m) { crown(m.x, m.z, 20, GOLD); wave(m.x, m.z, { reach: 13, speed: 17, strength: .8 }); } }); G.on('feat', () => { const m = G.me; if (m) { turnings(m.x, .8, m.z, 26, 1.6, 4.4); wave(m.x, m.z, { reach: 20, speed: 19, c: ROSE }); } }); G.on('best', () => { const m = G.me; if (m) crown(m.x, m.z, 16, MINT); });
  G.on('alternate', () => { const m = G.me; if (m) { shaft(m.x, m.z, MINT, .8); wave(m.x, m.z, { reach: 16, c: MINT }); } }); G.fx = { wave, exhaust };
}
export function joyFrame(dt) { running(dt); showing(dt); }
export function joyClear() { waves.length = shows.length = 0; roared = false; }
