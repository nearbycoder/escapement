import { G } from './state.js';
import { STRIDE, TAU, instant, unit, rise, dice, tileAt, soilAt, calmly, matter, room, puff, chips, sparks, glint, light, shed, cut, modelId, either, petals } from './fxkit.js';
const { sin, cos, exp, min, max, abs, floor, hypot, random, atan2, PI } = Math;
// What comes from above and goes about its own business: falling pieces of the Moon, gulls by day, moths by night, wind over the sand.
const METEOR = 76, LAMP = 51, GULL = 96, MOTH = 97, BACK = [.372, .850, -.372]; // the way a shard came
const craters = [];

// ---- Moonfall
function shards(dt) {
  const D = instant.d, T = instant.t, me = G.me; for (let p = T[METEOR * 2], e = p + T[METEOR * 2 + 1]; p < e; p += STRIDE) {
    const x = D[p], y = D[p + 1], z = D[p + 2]; if (!D[p + 10]) continue;
    if (y > .5) { // burning: white at the head, blue behind it, then orange where the glass is cooling, and a rope of smoke
      D[p + 10] *= 1.1; D[p + 7] = 2.4; D[p + 4] = 3.4; D[p + 5] = 3.0; D[p + 6] = 2.6; const r = room(), one = { shape: 2, glow: 1, x: x - BACK[0] * .3, y: y - BACK[1] * .3, z: z - BACK[2] * .3, vx: -BACK[0], vy: -BACK[1], vz: -BACK[2], drag: 1, life: dt * 1.4 }, w = .9 + .2 * random(); // drawn for one picture each: a tail without beads
      const E = G.r.eye, ex = E[0] - x, ey = E[1] - y, ez = E[2] - z, el = .75 / (hypot(ex, ey, ez) || 1), head = { glow: 1, x: x + ex * el, y: y + ey * el, z: z + ez * el, life: dt * 1.4 };
      matter({ ...one, size: 1.05 * w, long: 5, r: .42, g: .66, b: 1, a: .42 }); matter({ ...one, size: .55 * w, long: 13, r: .84, g: .93, b: 1, a: .85 }); matter({ ...one, size: .62, long: 19 * w, r: 1, g: .58, b: .24, a: .34 }); matter({ ...head, size: .95 * w, r: .45, g: .72, b: 1, a: .45 }); matter({ ...head, size: .55 * w, r: .95, g: .98, b: 1, a: 1 });
      if (r > .3) for (let j = 0; j < 2; j++) { const b = random() * 19 * dt; if (random() < dt * 46) matter({ glow: 1, x: x + BACK[0] * b + either(.22), y: y + BACK[1] * b, z: z + BACK[2] * b + either(.22), vx: either(1.3), vy: either(1.3), vz: either(1.3), size: .03 + random() * random() * .13, grow: -.04, life: .8 + random() * .9, r: 1, g: .52, b: .20, a: .7, drag: .98, drift: .4 }); }
      if (r > .25 && random() < dt * 62) { const b = random() * 19 * dt; matter({ x: x + BACK[0] * b, y: y + BACK[1] * b, z: z + BACK[2] * b, vx: either(.2), vy: .1, vz: either(.2), size: .24, grow: .42, life: 2.4, r: .62, g: .63, b: .68, a: .17, drag: .99, drift: .7, delay: .16 }); }
      if (random() < dt * 16) sparks(x, y, z, 1, { out: 1.5, up: .6, size: .03, life: .5, fall: 4 });
    } else { // lying there: it breathes light, and a mote climbs from it now and then so that it can be found by day
      const h = dice(x, z), b = .5 + .5 * sin(instant.now * 2.2 + h * 6); D[p + 7] = .8 + .7 * b; G.r.glow(x, .3, z, 2.6, .55, .86, 1, -(.35 + .4 * b)); if (random() < dt * 2.2) matter({ glow: 1, x: x + either(.18), y: .25, z: z + either(.18), vy: .7, size: .045, grow: -.015, life: 1.9, r: .6, g: .9, b: 1, a: .7, drag: 1, drift: .2 }); if (random() < dt * .7) glint(x + either(.15), .42, z + either(.15), 1.3, [.75, .93, 1], .3);
    }
  }
}
function strike({ x, y: z, near }) {
  const wet = tileAt(x, z) === 4, c = soilAt(x, z); G.r.flash(.4 * near * near); light(x, 1.2, z, 10, [.62, .84, 1], -2.6, .55); light(x, .8, z, 3.2, [1, .72, .42], 1.3, .30); matter({ glow: 1, x, y: .4, z, size: .7, grow: 8, life: .10, r: .85, g: .95, b: 1, a: .7 }); for (let j = 0; j < 14; j++) { const q = random() * TAU, s = 6 + random() * 9; matter({ shape: 2, glow: 1, x, y: .3, z, vx: cos(q) * s, vy: 2 + random() * 6, vz: sin(q) * s, fall: 9, drag: .93, size: .05, long: 14, life: .22 + random() * .25, r: 1, g: .86, b: .66 }); }
  if (wet) { for (let j = 0; j < 30; j++) { const q = random() * TAU, s = .5 + random() * 1.6; matter({ x, y: .1, z, vx: cos(q) * s, vy: 3 + random() * 3.4, vz: sin(q) * s, fall: 9, size: .05 + random() * .06, grow: .06, life: .9 + random() * .3, r: .88, g: .96, b: 1, a: .8, drag: .99 }); } for (let k = 0; k < 3; k++) for (let j = 0; j < 26; j++) { const q = j / 26 * TAU, s = 3.2 - k * .7; matter({ x: x + cos(q) * .3, y: .04, z: z + sin(q) * .3, vx: cos(q) * s, vz: sin(q) * s, size: .10, grow: .10, life: .9, delay: k * .16, r: .92, g: .98, b: 1, a: .40, drag: .965 }); } puff(x, z, 14, .5, .5, [.95, .98, 1]); return; }
  // A shockwave along the ground, a column that hangs, stones thrown out, and hot glass that bounces.
  for (let j = 0; j < 44; j++) { const q = (j + random()) / 44 * TAU, s = 6.5 + random() * 3; matter({ x: x + cos(q) * .4, y: .06, z: z + sin(q) * .4, vx: cos(q) * s, vy: .15 + random() * .4, vz: sin(q) * s, size: .16 + random() * .14, grow: 1.1, life: .7 + random() * .5, r: c[0], g: c[1], b: c[2], a: .42, drag: .90 }); }
  for (let j = 0; j < 34; j++) { const q = random() * TAU, h = random(), s = (1 - h) * 1.8 + .2, k = 1.02 + random() * .14; matter({ x: x + cos(q) * .25, y: .15, z: z + sin(q) * .25, vx: cos(q) * s, vy: .8 + h * 3.6, vz: sin(q) * s, size: .16 + random() * .22, grow: .6 + random() * .7, life: 1.1 + random() * 1.7, r: c[0] * k, g: c[1] * k, b: c[2] * k, a: .14 + random() * .22, drag: .95, drift: .8 }); }
  chips(x, .2, z, c.map(v => v * .72), 16, { out: 4.4, up: 5.4, size: .11, life: 1.1 }); for (let j = 0; j < 9; j++) { const q = random() * TAU, s = 1.6 + random() * 2.6; matter({ shape: 1, glow: 1, x, y: .25, z, vx: cos(q) * s, vy: 3 + random() * 2.6, vz: sin(q) * s, fall: 9.5, bounce: .42, spin: either(16), size: .055 + random() * .04, life: 1.5 + random(), r: .55, g: .86, b: 1, a: .8, drag: .99 }); }
  for (let j = 0; j < 3; j++) { const q = random() * TAU; shed(68, x, .2, z, cos(q) * 2.2, 3 + random(), sin(q) * 2.2, { size: .3 + random() * .2, life: 2.4 }); } G.r.press(x, z, random() * TAU, 1.15, 1, 3); if (craters.length > 24) craters.shift(); craters.push({ x, z, t: 0 });
}
// The hole keeps smoking for a while.
function smoulder(dt) { for (let i = craters.length - 1; i >= 0; i--) { const q = craters[i]; q.t += dt; const k = 1 - q.t / 9; if (k <= 0) { craters.splice(i, 1); continue; } if (random() < dt * 5 * k) matter({ x: q.x + either(.2), y: .1, z: q.z + either(.2), vy: .7, size: .14, grow: .42, life: 2.2, r: .72, g: .74, b: .78, a: .34 * k, drag: .99, drift: .8 }); G.r.glow(q.x, .3, q.z, 2.6, 1, .55, .25, -.8 * k * k * (.8 + .2 * sin(instant.now * 13 + q.x))); } }
// The warning: the sky blinks before anything has fallen.
let blink = 0; function warned() { blink = 1.5; }
function blinking(dt) { if (blink <= 0) return; blink -= dt; const t = 1.5 - blink; for (const [at, s] of [[.05, .30], [.32, .14], [.95, .40]]) if (t > at) { const v = exp(-(t - at) * 9) * s; if (v > .01 && !calmly()) G.r.flash(v); } }

// ---- Gulls. A flock keeps to its own stretch of sky; what is noticed is the shadows sliding over the works.
let made = false; function hatch() {
  made = true; const C = [.93, .91, .86, 0, .8], B = [.52, .58, .66, 0, .8], T = [.20, .23, .28, 0, .8], O = [.86, .55, .20, 0, .6]; const wing = s => { const a = [.05 * s, .02, -.11], b = [.05 * s, .02, .10], c = [.33 * s, .05, -.13], d = [.33 * s, .05, .03], t = [.62 * s, .02, .05], f = (p, q, r, k) => s > 0 ? [p, r, q, k] : [p, q, r, k]; return [f(a, c, b, C), f(c, d, b, B), f(c, t, d, T)]; };
  const nose = [0, .01, -.30], tail = [0, .02, .24], body = [[nose, [.055, .03, -.05], [0, .07, -.06], C], [nose, [0, .07, -.06], [-.055, .03, -.05], C], [[0, .07, -.06], [.055, .03, -.05], tail, C], [[0, .07, -.06], tail, [-.055, .03, -.05], C], [nose, [-.055, .03, -.05], [.055, .03, -.05], C], [[-.055, .03, -.05], tail, [.055, .03, -.05], C], [tail, [.09, .02, .36], [-.09, .02, .36], B], [[0, .015, -.36], [.02, .02, -.28], [-.02, .02, -.28], O]];
  cut(GULL, 'gull', [{ faces: body }, { faces: wing(1), anim: 4, pivot: [.05, .02, 0], axis: [0, 0, 1], amp: .62 }, { faces: wing(-1), anim: 4, pivot: [-.05, .02, 0], axis: [0, 0, -1], amp: .62 }]);
  const P = [.96, .90, .74, 0, .6, .55], M = [.5, .42, .32, 0, .8]; const leaf = s => [[[0, 0, -.03], [.13 * s, 0, -.10], [.11 * s, 0, .03], P], [[0, 0, -.03], [.11 * s, 0, .03], [.13 * s, 0, -.10], P], [[0, 0, -.01], [.09 * s, 0, .02], [.05 * s, 0, .10], P], [[0, 0, -.01], [.05 * s, 0, .10], [.09 * s, 0, .02], P]];
  cut(MOTH, 'moth', [{ faces: [[[0, .01, -.07], [.014, 0, .05], [-.014, 0, .05], M], [[0, -.01, -.07], [-.014, 0, .05], [.014, 0, .05], M]] }, { faces: leaf(1), anim: 4, axis: [0, 0, 1], amp: 1.0 }, { faces: leaf(-1), anim: 4, axis: [0, 0, -1], amp: 1.0 }], { noShadow: true });
}
const CELL = 56; function gulls() {
  if (G.r.night > .55 || G.cine) return; const r = G.r.rect, t = instant.run; if (!r) return; const fade = 1 - unit((G.r.night - .35) / .2);
  for (let j = floor(r[1] / CELL) - 1; j <= floor(r[3] / CELL) + 1; j++) for (let i = floor(r[0] / CELL) - 1; i <= floor(r[2] / CELL) + 1; i++) {
    if (dice(i, j, 1) < .34) continue; const n = 3 + floor(dice(i, j, 2) * 3), way = dice(i, j, 3) < .5 ? 1 : -1, cx = (i + .5) * CELL + sin(t * .021 + dice(i, j, 4) * 9) * 20, cz = (j + .5) * CELL + cos(t * .017 + dice(i, j, 5) * 9) * 20;
    for (let k = 0; k < n; k++) { const h = dice(i * 7 + k, j, 6), a = way * (t * (.13 + .02 * h) + k * .33 + h * .3) + dice(i, j, 7) * TAU, R = 13 + 3 * sin(t * .19 + h * 9) + k * .9, x = cx + cos(a) * R, z = cz + sin(a) * R, y = 7.6 + h * 2.4 + sin(t * .31 + h * 20) * .7; if (x < r[0] - 9 || x > r[2] + 12 || z < r[1] - 12 || z > r[3] + 12) continue;
      const u = (t / (5 + 3 * h) + h) % 1, flap = u < .34 ? rise(0, .06, u) * rise(.34, .26, u) : 0, ph = .34 + (flap > 0 ? (sin(t * 15 + h * 40) * .9 - .1) * flap : sin(t * 1.3 + h * 7) * .12); G.r.extra(GULL, x, y, z, atan2(-sin(a) * way, -cos(a) * way), 1, 1, 1, 0, ph, 0, 1.25 * fade, 0); } }
}
// ---- Moths keep to the lamps, and to the diver's own.
function moths() {
  if (G.r.night < .35 || G.r.cam.dist > 48) return; const T = instant.t, D = instant.d, t = instant.run, s = unit((G.r.night - .35) * 4); let left = 45;
  const round = (x, y, z, n, k, wide) => { for (let j = 0; j < n && left > 0; j++, left--) { const h = dice(k, j, 3), g = dice(k, j, 4), a = t * (1.5 + h * 1.7) * (j & 1 ? 1 : -1) + g * TAU, R = wide * (.45 + .4 * sin(t * (.7 + g) + h * 9) + .25 * sin(t * 2.9 + g * 20)), px = x + cos(a) * R, pz = z + sin(a) * R * .8; G.r.extra(MOTH, px, y + .32 * sin(t * (2.1 + h) + g * 9), pz, a + (j & 1 ? PI : 0), 1, 1, 1, .8, t * (31 + 9 * h), 0, s * (.62 + .3 * h), 0); } };
  for (let p = T[LAMP * 2], e = p + T[LAMP * 2 + 1]; p < e; p += STRIDE) if (D[p + 7] > .1) round(D[p], 1.15, D[p + 2], 2 + floor(dice(D[p], D[p + 2]) * 3), D[p] * 3 + D[p + 2], .62); const me = G.me; if (me && G.playing && !G.cine) round(me.x, 1.15, me.z, 2, 5, .7);
}

// ---- Wind over the seabed: dust in the light, sand that runs with a gust, once in a while a dust devil. At night the pools breathe sparks.
let devil = null, next = 40; function air(dt) {
  const r = G.r.rect, far = G.r.cam.dist, w = G.r.wind; if (!r || far > 60 || !instant.going || G.cine) return; const k = calmly() ? .35 : 1, wide = r[2] - r[0], deep = r[3] - r[1], any = () => [r[0] - 3 + random() * (wide + 4), r[1] + random() * deep], free = room(); if (free < .35) return;
  if (random() < dt * 7 * k) { const [x, z] = any(), m = tileAt(x, z); if (m < 20 && m !== 4) matter({ x, y: .3 + random() * 1.6, z, vx: w.x, vy: either(.08), vz: w.z, size: .025 + random() * .02, life: 4 + random() * 2, r: 1, g: .96, b: .86, a: .38, drag: 1, drift: 1.1 }); }
  if (random() < dt * 26 * k) { const [x, z] = any(), g = w.gust(x, z), m = tileAt(x, z); if (m < 20 && m !== 4 && random() < g) { const c = soilAt(x, z), v = 3 + 3 * g; matter({ shape: 2, x, y: .06, z, vx: w.x * v * 2.6, vy: 0, vz: w.z * v * 2.6, size: .035, long: 34, life: .7 + random() * .5, r: c[0], g: c[1], b: c[2], a: .20, drag: 1 }); } }
  if (G.r.night > .5 && random() < dt * 9 * k) { const [x, z] = any(); if (tileAt(x, z) === 4 || tileAt(x + 1, z) === 4) matter({ glow: 1, x, y: .1, z, vx: either(.1), vy: .22 + random() * .2, vz: either(.1), size: .035, grow: -.006, life: 3 + random() * 2, r: .36, g: .95, b: .82, a: .45, drag: 1, drift: .3 }); }
  next -= dt; if (!devil && next < 0 && far < 45 && G.playing) { next = 5; const [x, z] = any(), m = tileAt(x, z); if (m < 3 && w.gust(x, z) > .25) { devil = { x, z, t: 0 }; next = 60 + random() * 40; } }
  if (devil) { const d = devil; d.t += dt; if (d.t > 6.5) devil = null; else { const s = rise(0, .8, d.t) * rise(6.5, 5, d.t); d.x += (w.x * 2.4 + sin(d.t * 1.7) * .5) * dt; d.z += (w.z * 2.4 + cos(d.t * 1.3) * .5) * dt; const c = soilAt(d.x, d.z); for (let j = 0; j < 2; j++) if (random() < s) { const h = random() ** 1.4 * 2.8, R = .10 + h * .20, a = d.t * 9 + h * 2.4 + j * PI, q = 3.2 + h; matter({ x: d.x + cos(a) * R, y: .05 + h, z: d.z + sin(a) * R, vx: -sin(a) * q * .5 + w.x, vy: .9, vz: cos(a) * q * .5 + w.z, size: .09 + h * .05, grow: .28, life: .55 + random() * .3, r: c[0], g: c[1], b: c[2], a: .34 * s, drag: .95 }); } if (random() < dt * 8 * s) { const a = random() * TAU; petals(d.x + cos(a) * .3, .3, d.z + sin(a) * .3, 1, { vx: -sin(a) * 2, vy: 2.6, vz: cos(a) * 2 }); } } }
}
export function wireSky() { G.on('impact', strike); G.on('moonfall', warned); }
export function skyFrame(dt) { if (!made && G.r.add && G.r.models) hatch(); shards(dt); smoulder(dt); blinking(dt); gulls(); moths(); air(dt); }
export function skyClear() { craters.length = 0; devil = null; next = 40; blink = 0; }
