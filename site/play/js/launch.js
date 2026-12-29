import { G } from './state.js';
import { ss, mix, ease, blend, towards, setView, playing, moonAt, moonMix, moonSize, sunAt } from './camera.js';
import { roll, cut, veil, beat } from './cine.js';
import { keepsake } from './ending.js';
// ---- The Ark's own films: a section comes down and seats, and one day the whole of it goes up.
const ARK = 52, TAU = Math.PI * 2, topOf = n => n ? G.r.models[ARK + n].height : 0; // model of section n is ARK + n
export function cradleAt() { const id = G.hud.cradle; if (!id) return null; const e = G.e.json(2, id - 1); return e ? [e.x + 4.5, e.y + 4.5] : null; }
const instances = (f, model, move) => { for (let o = f.table[model * 2], e = o + f.table[model * 2 + 1]; o < e; o += 12) move(f.data, o); };

// Hoist lines, added to the wires the works drew.
function cables(f, list) {
  const n = list.length * 6, w = 260 * 2, t = f.table, had = t[w + 1]; if (f.n + had + n > G.e.fcap) return; const d = new Float32Array(G.e.mem, G.e.fp, f.n + had + n);
  d.copyWithin(f.n, t[w], t[w] + had); for (let i = 0; i < list.length; i++) d.set(list[i], f.n + had + i * 6); t[w] = f.n; t[w + 1] = had + n; f.n += had + n; f.data = d;
}

// Where to stand: in front of the dial, with nothing tall between the lens and the Ark.
function stand([x, z], d, best = .12) {
  const m = G.map; let at = best, least = 1e9; if (!m) return at;
  for (let a = -.5; a <= .95; a += .05) { let bad = Math.abs(a - best) * 5; const s = Math.sin(a), c = Math.cos(a); for (let r = 6.5; r < d + 3; r += .5) for (let w = -2.5; w <= 2.5; w += .5) { const near = (r - 5) / d, X = Math.floor(x - s * r + c * w), Z = Math.floor(z + c * r + s * w), v = m[Z * 320 + X] & 127; if (Math.abs(w) > .6 + 1.9 * near) continue; if (X < 0 || Z < 0 || X > 319 || Z > 319) bad += .4; else if (v === 7 || v >= 20) bad += (v === 21 || v === 24 ? .25 : 1) * near * near * (Math.abs(w) < 1 ? 1.6 : .7); } if (bad < least) { least = bad; at = a; } }
  return at;
}
const ORD = ['', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
const NEARER = ['', 'The Moon is nearer than it was this morning.', 'The Moon fills a window now.', 'The Moon has stopped setting.', 'At night you can hear the Moon.', 'The Moon no longer fits the sky.', 'It is ready when you are.'];

// Six seconds for an hour's work. The section comes down on its hoist, seats, and the Moon behind it is nearer than before.
function section(n) {
  const at = cradleAt(); if (!at || G.cine || !G.playing) return; const [x, z] = at, s = G.d.stages[n - 1], from = playing(), far = Math.hypot(x - G.r.cam.x, z - G.r.cam.y) > 42, D = 10.6 + n * 1.9, a0 = stand(at, D), base = topOf(n - 1), top = topOf(n), R1 = moonSize() * 1.35, R0 = R1 * .86, SEAT = 1.62, tilt = .17 + n * .018; let hit = false, high = 4, loose = 0;
  const lines = [[1.75, `${s.name} ${/Tanks$/.test(s.name) ? 'are' : 'is'} finished.`], [3.55, NEARER[n] || ''], [5.75, '']];
  roll('stage', { len: 6.3, out: far ? 0 : 950, tap: true, wait: 1, lines, frame(T) {
    const e = far ? 1 : ss(0, 1.05, T), a = a0 + mix(-.13, .07, T / 6.3), d = D + mix(1.6, -1.6, ss(.2, 6.3, T)), eye = [x - Math.sin(a) * d, mix(1.9, 2.4, T / 6.3), z + Math.cos(a) * d], w = a + mix(.09, .13, T / 6.3), pitch = mix(Math.max(.10, Math.atan2(base + 1.5, d) - .03), tilt, ss(1.5, 4.2, T));
    const v = { eye, yaw: w, pitch, fov: .92 }; if (far) veil(T < .16 ? ss(0, .14, T) : Math.max(1 - ss(.18, .55, T), ss(6.0, 6.25, T))); if (far && T < .16) return; setView(e < 1 ? blend(from, v, e) : v);
    const R = mix(R0, R1, ss(2.6, 5.4, T)); G.r.moon = moonMix(moonAt(w + .30, tilt + mix(.17, .14, ss(2.6, 5.4, T)), R, 1.1), e);
    // The last hand's breadth is a drop, not a landing.
    high = T < 1.3 ? mix(4, .5, ss(.1, 1.3, T)) : Math.max(0, .5 * (1 - ((T - 1.3) / (SEAT - 1.3)) ** 2)); loose = T < SEAT + .35 ? 0 : (T - SEAT - .35) ** 2 * 7; const warm = T < SEAT ? 0 : Math.max(.22, Math.exp(-(T - SEAT) * 2.2));
    if (T >= SEAT && !hit) { hit = true; beat('seat'); G.cam.kick(0, 0, .13, .13); G.cam.rumble(.5, .7); seam(x, base + .35, z); }
    if (warm > .02) { G.r.glow(x, base + .4, z + 1.9, 9, 1, .72, .38, 1.5 * warm); G.r.glow(x, (base + top) / 2, z + 2.2, 5, 1, .9, .7, .9 * warm); }
  }, props(f) { instances(f, ARK + n, (d, o) => { d[o + 1] += high; if (hit) d[o + 7] = 1; }); if (n < 6) instances(f, ARK + n + 1, (d, o) => { d[o + 10] = 0; }); if (loose < 40) { const y = top + .3 + high + loose, h = y + 2.4; cables(f, [[x, h, z, x, h + 60, z], ...[.6, 2.7, 4.8].map(q => [x + Math.cos(q) * 1.1, y - (loose ? .3 : .5), z + Math.sin(q) * 1.1, x, h, z])]); } } });
}
// Dust is shaken out of the joint all the way round, and a few hot chips with it.
function seam(x, y, z) {
  for (let i = 0; i < 46; i++) { const q = i / 46 * TAU, c = Math.cos(q), s = Math.sin(q), v = 2.2 + Math.random() * 2; G.r.spark({ x: x + c * 1.5, y, z: z + s * 1.5, vx: c * v, vy: .3 + Math.random() * .5, vz: s * v, size: .3, grow: 1.1, life: 1.1 + Math.random() * .7, r: 1, g: .95, b: .86, a: .34, drag: .93 }); }
  for (let i = 0; i < 40; i++) { const q = Math.random() * TAU, c = Math.cos(q), s = Math.sin(q), v = 3 + Math.random() * 4; G.r.spark({ x: x + c * 1.6, y, z: z + s * 1.6, vx: c * v, vy: 1.5 + Math.random() * 4, vz: s * v, size: .05, life: .7 + Math.random() * .7, r: 1, g: .7, b: .3, a: 1, drag: .985, fall: 9, glow: 1, shape: 2 }); }
}

// ---- Fire. What comes out of the bells, what it does to the ground, and what hangs in the air behind it.
let owed = 0; const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
export function exhaust(x, z, up, T, dt, power = 1) {
  const r = G.r; if (T < 6.2) return; const y = .7 + up, on = ss(6.2, 6.6, T) * power, near = Math.max(0, 1 - up / 16); owed += dt * 60; const n = Math.min(3, Math.floor(owed)); owed -= n; const flick = .85 + .15 * Math.sin(T * 61) * Math.sin(T * 37);
  r.glow(x, Math.max(.6, y - 1.5), z, 20 + 8 * near, 1, .60, .26, 1.5 * on * flick); r.glow(x, y - .5, z, 4.5, 1, .86, .62, 1.6 * on * flick);
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < 9; i++) { const q = rnd(TAU), s = rnd(1.3), c = 1 - s * .6, v = rnd(20, 11) * on; r.spark({ x: x + Math.cos(q) * s, y: Math.max(.25, y - rnd(.4)), z: z + Math.sin(q) * s, vx: Math.cos(q) * s * 1.4, vy: -v, vz: Math.sin(q) * s * 1.4, size: rnd(.62, .34), grow: 1.1, life: rnd(.40, .16) * (up > 6 ? 1.6 : 1), r: 1, g: .46 + .42 * c, b: .12 + .55 * c * c, a: .62, drag: .985, glow: 1 }); }
    for (let i = 0; i < 2; i++) { const q = rnd(TAU); r.spark({ x: x + Math.cos(q) * .5, y: Math.max(.3, y - 1), z: z + Math.sin(q) * .5, vx: Math.cos(q) * rnd(3), vy: -rnd(16, 8), vz: Math.sin(q) * rnd(3), size: .05, life: rnd(.8, .3), r: 1, g: .72, b: .34, a: 1, drag: .98, glow: 1, shape: 2 }); }
    // It strikes the pad and rolls out in every direction, bright near the fire and grey beyond it.
    if (near > 0) for (let i = 0; i < 4; i++) { const q = rnd(TAU), v = rnd(17, 9) * near; r.spark({ x: x + Math.cos(q) * 1.6, y: rnd(.5, .15), z: z + Math.sin(q) * 1.6, vx: Math.cos(q) * v, vy: rnd(.9, .1), vz: Math.sin(q) * v, size: rnd(1.0, .5), grow: rnd(1.5, .8), life: rnd(3.6, 2), r: .95, g: .82, b: .70, a: .15 * near, drag: .957, drift: .12 }); }
    if (up > 3) { const q = rnd(TAU); r.spark({ x: x + Math.cos(q) * .8, y: y - rnd(7, 3), z: z + Math.sin(q) * .8, vx: Math.cos(q) * rnd(1.6), vy: -rnd(3), vz: Math.sin(q) * rnd(1.6), size: rnd(1.5, .9), grow: rnd(1.6, .8), life: rnd(6, 3.5), r: .92, g: .84, b: .78, a: .26, drag: .985, drift: .08 }); }
  }
}

// ---- The launch. Thirty-four seconds on the works' own clock: wound, held, let go; up, away, past the Moon, and one look back.
const LINES = [[.9, 'Winding.'], [4.5, 'All dials agree.'], [6.15, 'Release the escapement.'], [8.6, ''], [14, 'The seabed falls away.'], [17.2, ''], [20, 'The Moon goes past the window.'], [23.6, ''], [26, 'You are not looking at the Moon.'], [31.2, '']];
const climb = T => T < 8 ? 0 : T < 13 ? (T - 8) ** 2 * .55 : 13.75 + 5.5 * (T - 13) + 3.4 * (T - 13) ** 2, ABOVE = 3000; // the last shots are taken where nothing else is drawn
const aim = (yaw, up) => [Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up)], v3 = (a, b, e) => a.map((v, i) => mix(v, b[i], e));
// Across the works towards the Ark: where the machines would stand if they wanted to watch.
function gallery([x, z]) { const m = G.map; let n = 0, sx = 0, sz = 0; if (m) for (let j = 0; j < 320; j += 2) for (let i = 0; i < 320; i += 2) { const v = m[j * 320 + i] & 127, d = Math.hypot(i - x, j - z); if (v >= 20 && v < 40 && v !== 21 && d > 9 && d < 90) { n++; sx += i; sz += j; } } if (n < 12) return null; sx = sx / n - x; sz = sz / n - z; const d = Math.hypot(sx, sz) || 1; return { a: Math.atan2(-sx, sz), d: Math.max(38, Math.min(64, d + 16)) }; }

function launch() {
  const at = cradleAt(); if (!at) return; const [x, z] = at, a0 = stand(at, 26), hall = gallery(at) || { a: a0, d: 44 }, day0 = G.hud.tick / 25200 % 1, mid = Math.hypot(160 - x, 160 - z), vista = mid > 45 ? Math.atan2(160 - x, z - 160) : hall.a, dusk = day0 + ((.352 - day0 + 1) % 1); let T = G.hud.launch || 0, last = -1, ark = [x, .25, z], lit = 0, shake = 0; const once = {}, cue = (t, name, f) => { if (T >= t && !once[name]) { once[name] = 1; beat(name); f?.(); } };
  roll('launch', { lines: LINES, hold: true, clock: () => T, skip: () => { G.r.space = null; G.e.tick(Math.ceil((34.2 - T) * 60), 0, 0, 0); G.refresh(); }, end: () => { G.r.space = null; }, frame(_, dt) {
    const L = G.hud.launch; T = Math.min(Math.max(T + dt * G.speed, L), L + .3); G.refreshSoon = true; const r = G.r, up = climb(T); r.space = null; shake = T > 5 && T < 18.2 ? .02 : 0; ark = [x + Math.sin(T * 71) * shake, .25 + up, z + Math.sin(T * 83) * shake]; lit = T < 5 ? Math.floor((T - .15) / .62) : 6;
    for (let i = 1; i <= 6; i++) cue(.15 + i * .62, 'lamp' + i); cue(4.4, 'hush'); cue(6.2, 'fire', () => { G.cam.kick(0, 0, .2); r.flash(.5); }); cue(8, 'lift'); cue(13.2, 'away'); cue(17, 'clouds'); cue(18.2, 'moon'); cue(24, 'home');
    if (T > 6.2 && T < 18.2) { G.cam.rumble(T < 9.5 ? .95 : T < 13.2 ? .6 : .34, .4); exhaust(x, z, up, T, dt); } if (T < 18.2) G.light = light(mix(day0, dusk, ss(.2, 4.3, T)));
    if (T < 4.4) wind(T); else if (T < 6.2) held(T); else if (T < 8) fire(T); else if (T < 13.2) lift(T); else if (T < 18.2) away(T, dt); else if (T < 24) moon(T, dt); else home(T, dt);
  }, props(f) {
    for (let i = 1; i <= 6; i++) instances(f, ARK + i, (d, o) => { d[o] = ark[0]; d[o + 1] = ark[1]; d[o + 2] = ark[2]; d[o + 7] = i <= lit ? 1 : 0; });
    for (const m in G.r.models) if (m == 16 || m >= 100) instances(f, m, (d, o) => { if (d[o + 1] > 2.4) d[o + 10] = 0; }); // couriers and what they carry keep out of the picture
    for (let o = f.table[261 * 2], e = o + f.table[261 * 2 + 1]; o < e; o += 8) if (f.data[o + 3] === 22) f.data[o + 7] = 0; // our own fire lights the ground
    // Nothing grows on the pad, whatever the map says.
    for (const m in G.r.models) if (/^(tree|coral|kelp|bush|rock)/.test(G.r.models[m].name)) instances(f, m, (d, o) => { if (Math.abs(d[o] - x) < 5.2 && Math.abs(d[o + 2] - z) < 5.2) d[o + 10] = 0; });
  } });
  const light = d => ({ sun: sunAt(d % 1), day: d }), shot = (eye, to, fov, o) => setView({ ...towards(eye, to, fov), ...o });
  // One crane move up the hull, and the lamps come on ahead of it.
  function wind(T) { const e = ease(Math.min(1, T / 4.4)), a = a0 + mix(-.80, -.12, e), d = mix(4.9, 10.5, e), y = mix(1.0, 14.2, e), w = a + mix(.05, .10, e); setView({ eye: [x - Math.sin(a) * d, y, z + Math.cos(a) * d], yaw: w, pitch: mix(.16, .10, e), fov: .9 }); G.r.moon = moonAt(w + .34, .20, .40, 1.1); }
  // Nothing moves. The whole works looks at one thing.
  function held(T) { const { a, d } = hall, k = (T - 4.4) / 1.8, D = d - k * .8, eye = [x - Math.sin(a) * D, 9.5, z + Math.cos(a) * D]; setView({ eye, yaw: a + .06, pitch: .045, fov: .58 }); G.r.moon = moonAt(a + .20, .31, .29, 1.1); if (T > 5.5 && !once.photo) { once.photo = 1; requestAnimationFrame(() => keepsake(G.r.photo())); } }
  function fire(T) { const k = (T - 6.2) / 1.8, a = a0 - .55 + k * .05, d = 7.4 + k * .5; shot([x - Math.sin(a) * d, .75 + k * .15, z + Math.cos(a) * d], [x + .5, 1.9, z], .86); G.r.moon = moonAt(a + .5, .5, .3, 1); }
  // From the ground, all the way up, across the face of the Moon.
  function lift(T) { const a = a0 + .02 + (T - 8) * .012, d = 25, eye = [x - Math.sin(a) * d, 1.6, z + Math.cos(a) * d], h = climb(T - .1), p = Math.atan2(mix(7.2, 8.6 + h, ss(8, 9.6, T)) + .25 - 1.6, d); setView({ eye, yaw: a + .05, pitch: p + mix(.05, -.02, ss(8, 12, T)), fov: mix(.86, .78, ss(8, 13, T)) }); G.r.moon = moonAt(a + .10, .62, .37, 1.15); }
  // Riding beside the nose, looking back down the hull at everything that was built.
  function away(T, dt) {
    const k = (T - 13.2) / 5, u = climb(T), a = vista + mix(-.22, .16, k), d = mix(6.4, 9, k), eye = [x - Math.sin(a) * d, u + mix(19, 25, k), z + Math.cos(a) * d]; G.r.cam.dist = Math.max(30, u * 1.3); setView({ eye, yaw: a, pitch: mix(-1.20, -1.10, ss(0, .8, k)), fov: 1.02 }); G.r.moon = moonAt(0, .9, .3, 1);
    if (T > 15.4) for (let i = 0; i < 2; i++) { const q = rnd(TAU), s = rnd(60, 6), y = climb(T + rnd(1.3, .5)); G.r.spark({ x: x + Math.cos(q) * s, y, z: z + Math.sin(q) * s, size: rnd(24, 11), grow: 1, life: 2.6, r: .56, g: .55, b: .68, a: .22, drag: 1 }); } mist(ss(17.5, 18.15, T));
  }
  function moon(T, dt) {
    mist(1 - ss(18.2, 18.75, T)); const k = (T - 18.2) / 5.8, e = ss(-.25, 1.25, k), Y = ABOVE; ark = [0, Y, 0]; const eye = [mix(5.2, 3.2, e), Y + mix(10.6, 7.6, e), mix(9.8, 15.5, e)], roll_ = mix(.16, -.06, e); setView({ eye, yaw: mix(.02, .12, e), pitch: mix(.05, .02, e), fov: .80, up: [Math.sin(roll_), Math.cos(roll_), 0] });
    G.r.moon = moonAt(mix(.80, .02, e), mix(.16, .10, e), mix(.40, .56, Math.sin(Math.PI * Math.min(1, k * .8 + .1))), 1); G.r.space = { k: 1, earth: aim(.25, mix(-1.06, -1.14, e)), size: mix(1.0, .92, e), sun: aim(-2.2, .32), turn: k * .02, lights: 0 }; G.light = { sun: 0, day: .5 }; plume(dt, 1);
  }
  // The Sun comes over the edge of the Earth with the tune. Then the only lights on the dark side.
  function home(T, dt) {
    const e = ss(25.6, 30.5, T), k = (T - 24) / 10, Y = ABOVE, far_ = mix(0, 1, ss(24, 31, T)); ark = [mix(-9, -30, far_), Y + mix(2, 44, far_), mix(0, -70, far_)]; setView({ eye: [0, Y + 9, 42], yaw: mix(0, .02, e), pitch: mix(-.09, -.42, e), fov: mix(.80, .60, ss(26, 34, T)) });
    G.r.moon = moonAt(2.6, .3, .3, 1); G.r.space = { k: 1, earth: aim(0, mix(-1.06, -.90, e)), size: mix(.95, .80, e), sun: aim(mix(.36, .60, k), mix(-.118, .02, ss(24, 27, T))), shine: ss(24, 25.2, T), turn: .3, lights: ss(24.6, 26.6, T), at: [mix(.02, .0, e), mix(.36, .155, e)], town: mix(.18, .25, e) }; G.light = { sun: 0, day: .5 }; plume(dt, 1 - far_ * .5); veil(ss(31.6, 33.7, T));
  }
  function plume(dt, a) { const [X, Y, Z] = ark; G.r.glow(X, Y - .6, Z, 5, .75, .86, 1, 1.1 * a); for (let i = 0; i < 5; i++) { const q = rnd(TAU), s = rnd(1.2); G.r.spark({ x: X + Math.cos(q) * s, y: Y - .1, z: Z + Math.sin(q) * s, vx: Math.cos(q) * s * 2, vy: -rnd(26, 14), vz: Math.sin(q) * s * 2, size: rnd(.5, .28), grow: 1.6, life: rnd(.45, .2), r: .72, g: .84, b: 1, a: .5 * a, drag: 1, glow: 1 }); } }
}
function mist(v) { veil(v, 'radial-gradient(circle at 32% 38%, #b4b3c6, #8789a2 46%, #6d7190)'); }
export function wireArk() { G.on('staged', e => section(e.a)); G.on('launch', () => { if (!G.hud.ships) launch(); }); }
