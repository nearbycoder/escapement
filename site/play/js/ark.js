import { G } from './state.js';
import { ss, mix, blend, towards, setView, playing, moonAt, moonMix, moonSize } from './camera.js';
import { roll, cut, veil, beat } from './cine.js';
// ---- The Ark's own films: a section comes down and seats, and one day the whole of it goes up.
const ARK = 52, TOPS = [0, 2.96, 5.56, 8.12, 10.62, 12.28, 16.1], TAU = Math.PI * 2; // model of section n is ARK + n
export function cradleAt() { const id = G.hud.cradle; if (!id) return null; const e = G.e.json(2, id - 1); return e ? [e.x + 4.5, e.y + 4.5] : null; }
const instances = (f, model, move) => { for (let o = f.table[model * 2], e = o + f.table[model * 2 + 1] * 12; o < e; o += 12) move(f.data, o); };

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
  const at = cradleAt(); if (!at || G.cine || !G.playing) return; const [x, z] = at, s = G.d.stages[n - 1], from = playing(), far = Math.hypot(x - G.r.cam.x, z - G.r.cam.y) > 42, D = 10.6 + n * 1.9, a0 = stand(at, D), base = TOPS[n - 1], top = TOPS[n], R1 = moonSize() * 1.35, R0 = R1 * .86, SEAT = 1.62, tilt = .17 + n * .018; let hit = false, high = 4, loose = 0;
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
export function wireArk() { G.on('staged', e => section(e.a)); }
