import { G } from './state.js';
import { STRIDE, TAU, instant, between, unit, rise, dice, chimneys, tips, modelId, oreAt, soilAt, matter, room, sparks, glint, either, light, lastSeen } from './fxkit.js';
const { sin, cos, min, max, abs, floor, random, PI } = Math;
// What working machines give off: smoke that leaves the real chimney and leans with the wind, steam, sparks, drill dust, spray.
// Each machine keeps its own time, worked out from where it stands, so nothing is remembered and nothing beats in step.
let X = 0, Z = 0, H = 1, C = 1, S = 0, pace = 1, wide = 1, hid = 0, phase = 0, geo = [], top = []; // the machine being looked at
const beat = (rate, k = 0) => { const q = instant.run * rate * pace + dice(X, Z, k) * 97; return floor(q) !== floor(q - instant.dt * rate * pace); };
const spot = (x, z) => [X + C * x - S * z, Z + S * x + C * z];
function plume(q, rate, o) { if (!q || !beat(rate)) return; const [x, z] = spot(q[0], q[2]), v = .85 + random() * .3; matter({ x: x + either(.05), y: q[1] + .02, z: z + either(.05), vx: either(.06), vy: (o.up ?? .95) * v, vz: either(.06), size: (o.size ?? .15) * wide, grow: (o.grow ?? .40) * wide * v, life: (o.life ?? 2.7) * v, r: o.c[0], g: o.c[1], b: o.c[2], a: o.a * (.75 + random() * .5), drag: .995, drift: o.drift ?? 1.25, fall: o.fall ?? -.04 }); }
const SOOT = [.58, .55, .51], GREY = [.66, .65, .64], STEAM = [.84, .85, .87];
const hot = (q, rate, c = [1, .58, .2]) => { if (q && beat(rate, 5)) { const [x, z] = spot(q[0], q[2]); matter({ shape: 2, glow: 1, x, y: q[1], z, vx: either(.35), vy: 1.1 + random() * .9, vz: either(.35), drift: 1.6, drag: .99, size: .024, long: 3.5, life: .7 + random() * .5, r: c[0], g: c[1], b: c[2] }); } };
// Dust and chips from under a drill, in the colour of what it is cutting.
function dig(half, rate, up = 1.6) { if (beat(rate, 2)) { const q = random() * TAU, x = X + cos(q) * half, z = Z + sin(q) * half, c = oreAt(X, Z); matter({ x, y: .08, z, vx: cos(q) * .7, vy: .35, vz: sin(q) * .7, size: .11 * wide, grow: .45, life: .9, r: c[0] * .35 + .55, g: c[1] * .35 + .50, b: c[2] * .35 + .43, a: .34, drag: .94, drift: .5 }); } if (beat(rate * 1.3, 3) && wide < 1.4) { const q = random() * TAU, c = oreAt(X, Z), k = .8 + random() * .5; matter({ shape: 1, x: X + cos(q) * half, y: .15, z: Z + sin(q) * half, vx: cos(q) * (.7 + random()), vy: up * (.6 + random() * .7), vz: sin(q) * (.7 + random()), fall: 9, bounce: .3, spin: either(14), size: .05 + random() * .045, life: .6, r: c[0] * k, g: c[1] * k, b: c[2] * k }); } }
// Three beats of a welding arc, then a rest.
function weld(x, y, z, every, len = .42, c = [.62, .80, 1]) { const q = instant.run / every + dice(X, Z, 9), u = (q - floor(q)) * every; if (u > len || sin(u * 47) < -.35 || wide > 1.45) return; const [a, b] = spot(x, z); matter({ glow: 1, x: a, y, z: b, size: .05 + random() * .06, life: .04, r: c[0], g: c[1], b: c[2], a: 1 }); G.r.glow(a, y, b, 1.5 + random() * .7, c[0], c[1], c[2], .35 + random() * .5); if (random() < .55) sparks(a, y, b, 1, { out: 1.6, up: 1.9, size: .022, life: .38 }); }
const mote = (x, y, z, c, o = {}) => { const [a, b] = spot(x, z); matter({ glow: 1, x: a, y, z: b, vx: either(.1), vy: o.vy ?? .3, vz: either(.1), size: o.size ?? .035, grow: -.012, life: o.life ?? 1.7, r: c[0], g: c[1], b: c[2], a: o.a ?? .6, drag: 1, drift: o.drift ?? .15 }); };

const WORK = {
  burner_drill() { plume(geo[0], 3.6, { c: SOOT, a: .42, size: .11, grow: .32, life: 2 }); dig(.78, 3); },
  drill() { dig(1.15, 5); },
  deep_drill() { dig(1.8, 8, 2.2); if (beat(.5, 4)) hot([0, .6, 1.2], 99); },
  furnace_stone() { plume(geo[0], 5, { c: SOOT, a: .46, size: .15, grow: .42 }); hot(geo[0], .5); },
  furnace_steel() { plume(geo[0], 5, { c: GREY, a: .42, size: .15, grow: .44 }); hot(geo[0], .4); },
  furnace_arc() { weld(-.44, 1.55, -.1, 1.7, .5, [.55, .78, 1]); weld(.44, 1.55, -.1, 2.3, .4, [.55, .78, 1]); if (beat(.9, 6)) { const [a, b] = spot(either(.5), .6); sparks(a, .9, b, 3, { up: 2.4, out: 1.4 }); } plume([either(.3), H * .74, either(.3)], 2, { c: STEAM, a: .16, size: .2, life: 1.6 }); },
  boiler() { plume(geo[0], 5.5, { c: STEAM, a: .44, size: .17, grow: .50, up: 1.15 }); hot([-.1, .35, 1.05], .35); },
  // An engine breathes out once a turn of its wheel.
  engine() { const n = floor(phase / TAU), k = X * 512 + Z, o = turns.get(k); if (o !== n) { turns.set(k, n); if (o !== undefined && top[0]) for (let j = 0; j < 2; j++) { const [x, z] = spot(top[0][0], top[0][2]); matter({ x, y: top[0][1], z, vx: either(.12), vy: 1.7 - j * .5, vz: either(.12), size: .17 * wide, grow: .62 * wide, life: 2.3 + random() * .5, r: .86, g: .87, b: .89, a: .42, drag: .99, drift: .8, fall: .25 }); } } },
  refinery() { const q = top.reduce((a, b) => !a || abs(b[0]) + abs(b[2]) > abs(a[0]) + abs(a[2]) ? b : a, null); plume(geo[0], 3.4, { c: SOOT, a: .5, size: .20, grow: .52, life: 3.2 }); if (q) { const [x, z] = spot(q[0], q[2]); if (beat(26, 7)) matter({ glow: 1, x: x + either(.03), y: q[1] + .06, z: z + either(.03), vx: 0, vy: 1.5 + random() * .7, vz: 0, drift: 2.4, size: .12 + random() * .05, grow: -.16, life: .34 + random() * .2, r: 1, g: .55 + random() * .2, b: .18, a: .55, drag: 1 }); G.r.glow(x, q[1] + .4, z, 4.6, 1, .58, .22, .30 + .16 * G.r.night + random() * .10); } },
  chem_plant() { const k = floor(instant.run * .5 + dice(X, Z)) & 1; const q = top.filter(q => q[1] > H - .1); plume(q[k % q.length], 2.6, { c: k ? [.78, .90, .72] : [.86, .78, .93], a: .32, size: .10, grow: .34, life: 1.9, up: .7 }); },
  // The liquefier spills cold air that runs down its sides and along the ground.
  liquefier() { if (beat(5, 1)) { const q = random() * TAU, x = X + cos(q) * 1.15, z = Z + sin(q) * 1.15; matter({ x, y: .5, z, vx: cos(q) * .5, vy: -.3, vz: sin(q) * .5, size: .17 * wide, grow: .5, life: 1.9, r: .84, g: .93, b: 1, a: .32, drag: .975, drift: .4 }); } if (beat(1.2, 6)) mote(either(1), 1.2, either(1), [.7, .9, 1], { vy: -.25, size: .03 }); },
  // Four seconds of cooking, then the lid lets go.
  autoclave() { const q = instant.run / 4 + dice(X, Z), u = (q - floor(q)) * 4; if (u < .7 && top[0]) for (const sd of [-1, 1]) if (random() < instant.dt * 30) { const [x, z] = spot(top[0][0] * .5, top[0][2]), [vx, vz] = [C * sd, S * sd]; matter({ x, y: top[0][1] - .1, z, vx: vx * (2.6 - u * 2), vy: .5, vz: vz * (2.6 - u * 2), size: .10, grow: 1.0, life: .8, r: .97, g: .98, b: 1, a: .5 * (1 - u), drag: .90, drift: .4 }); } },
  reactor() { for (const q of geo) plume(q, 2.6, { c: STEAM, a: .26, size: .26, grow: .52, life: 3.6, up: 1.1 }); if (beat(3, 8)) mote(either(.8), 2.4, either(.8), [.45, 1, .92], { vy: .8, size: .05 }); },
  assembler1() { weld(0, .95, .1, 3.4, .16, [1, .72, .38]); if (beat(.7, 4)) { const [a, b] = spot(.3, .3); sparks(a, .9, b, 2, { out: 1, up: 1.4, size: .018, c: [1, .78, .42], life: .3 }); } },
  assembler2() { weld(.4, 1.0, .5, 2.9); }, assembler3() { weld(0, 1.1, -.45, 2.2, .5); if (beat(.8, 5)) { const [a, b] = spot(.5, -.04); sparks(a, 1, b, 2, { out: 1.2, up: 1.6, size: .02 }); } },
  centrifuge() { if (beat(3, 1)) { const q = instant.run * 5 + dice(X, Z) * 6; mote(cos(q) * .9, 1.0, sin(q) * .9, [.5, .95, .85], { life: .7, vy: .15, size: .04 }); } },
  lab() { if (beat(1.6, 1)) { const q = random() * TAU; mote(cos(q) * .8, 1.2, sin(q) * .8, [.45, .95, .88], { vy: .45, life: 2 }); } },
  moon_catcher() { if (beat(3, 1)) { const q = random() * TAU, r = 1.1; mote(cos(q) * r, 4.2, sin(q) * r, [.78, .88, 1], { vy: -.85, life: 1.6, size: .045, drift: 0 }); } },
  accumulator() { if (beat(.8, 1)) { const q = random() * TAU, [x, z] = spot(cos(q) * .5, sin(q) * .5); matter({ shape: 2, glow: 1, x, y: 1.2, z, vx: -sin(q) * 2.4, vy: .3, vz: cos(q) * 2.4, size: .025, long: 9, life: .12, r: .6, g: .82, b: 1 }); } },
  pump() { if (beat(7, 1)) { const [x, z] = spot(either(.25), -.55), k = random(); matter({ x, y: .1, z, vx: either(.5), vy: 1 + k, vz: either(.5), fall: 7, size: .03 + random() * .03, grow: .1, life: .45, r: .88, g: .96, b: 1, a: .75, drag: .99 }); } if (beat(2.4, 2)) { const [x, z] = spot(either(.3), -.6); matter({ x, y: .03, z, size: .12, grow: .55, life: .9, r: .9, g: .97, b: 1, a: .22, drag: 1 }); } },
  pumpjack() { if (beat(.55, 1)) { const [x, z] = spot(0, -1.05); for (let j = 0; j < 4; j++) matter({ shape: 1, x, y: .2, z, vx: either(.9), vy: 1 + random(), vz: either(.9), fall: 9, spin: 9, bounce: .1, size: .055, life: .6, r: .16, g: .13, b: .15 }); } },
};
// A fire catches: light from the mouth, a few embers, and the first black breath out of the chimney.
export function lit({ x, y: z }) {
  const q = lastSeen(x, z, .3, 0, 59)[0]; if (!q || G.r.cam.dist > 70) return; const c = cos(q[4]), s = sin(q[4]), h = G.r.models[q[0]]?.height || 1.4, fx = x - s * .9, fz = z + c * .9; light(fx, .45, fz, 3.4, [1, .56, .2], 1.5, .7); sparks(fx, .4, fz, 7, { dir: q[4] + PI / 2, wide: 1.8, out: 1.7, up: 1.6, size: .024, life: .6, fall: 4 });
  const v = chimneys(q[0])[0]; if (v) for (let j = 0; j < 7; j++) matter({ x: x + c * v[0] - s * v[2] + either(.06), y: v[1], z: z + s * v[0] + c * v[2] + either(.06), vx: either(.25), vy: 1.6 - j * .12, vz: either(.25), size: .16, grow: .55, life: 1.8 + random() * .8, delay: .08 + j * .045, r: .34, g: .32, b: .31, a: .62, drag: .985, drift: .8 }); }
const turns = new Map(); let list = null;
// Where the sun stands over glass and brass, now and then something catches it.
const SHINY = ['solar', 'tank', 'chest_steel', 'splitter', 'metronome', 'lab', 'substation'];
export function worksFrame() {
  if (!instant.going || !G.d) return; const far = G.r.cam.dist; if (far > 100) return; const T = instant.t, D = instant.d; list ??= Object.keys(WORK).map(n => [modelId(n), WORK[n], n]).filter(q => q[0] >= 0); wide = between(1, 1.75, unit((far - 34) / 46)); const thinned = between(1, .4, unit((far - 34) / 46)) * unit(room() * 4 - .5); if (thinned < .03) return; if (turns.size > 900) turns.clear();
  for (const [id, f] of list) { const o = T[id * 2], n = T[id * 2 + 1] / STRIDE; if (!n) continue; geo = chimneys(id); top = tips(id); H = G.r.models[id]?.height || 1; pace = thinned * min(1, 34 / n);
    for (let p = o, e = o + n * STRIDE; p < e; p += STRIDE) { const on = D[p + 7]; if (on < .05 || (D[p + 11] > .5 && D[p + 11] < 3.5)) continue; X = D[p]; Z = D[p + 2]; C = cos(D[p + 3]); S = sin(D[p + 3]); phase = D[p + 8]; const keep = pace; pace *= .35 + .65 * on; f(); pace = keep; } }
  if (G.r.night < .4 && far < 60) for (const n of SHINY) { const id = modelId(n), o = T[id * 2], k = T[id * 2 + 1] / STRIDE; if (!k || random() > instant.dt * min(1.1, k * .09)) continue; const p = o + floor(random() * k) * STRIDE; if (D[p + 11] > .5) continue; const h = (G.r.models[id]?.height || 1) * .82; glint(D[p] + either(.3), h, D[p + 2] + either(.3), 1.1, [1, .95, .82], .32); }
}
