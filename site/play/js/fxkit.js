import { G } from './state.js';
// What every effect shares: the picture about to be drawn, small matter to throw, things that hop, and pieces that fall.
export const PLAYER = 59, ITEM = 100, STRIDE = 12, TAU = Math.PI * 2, MARKS = 262; const { sin, cos, min, max, abs, floor, hypot, random, atan2 } = Math;
export const instant = { d: null, t: null, dt: 0, now: 0, run: 0, going: false }; // the lists, the time since the page opened, and the time the works have run
export const between = (a, b, t) => a + (b - a) * t, unit = v => v < 0 ? 0 : v > 1 ? 1 : v, rise = (a, b, v) => { const t = unit((v - a) / (b - a)); return t * t * (3 - 2 * t); }, either = v => (random() * 2 - 1) * v;
const slow = matchMedia('(prefers-reduced-motion: reduce)'); export const calmly = () => slow.matches || G.opt('motion', true) === false;
export const dice = (x, z, k = 0) => { const v = sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return v - floor(v); };
export function look(f, dt) { instant.d = f.data; instant.t = f.table; instant.dt = dt; instant.now += dt; instant.going = !G.ui?.paused?.(); if (instant.going) instant.run += dt; }

// ---- The ground: what it is made of, and the colour of the dust it gives.
export const tileAt = (x, z) => (G.map?.[floor(z) * 320 + floor(x)] ?? 0) & 127; // 4 water, 9 to 18 ore, 20 and up something built
const SOIL = [[.79, .74, .67], [.71, .64, .52], [.59, .53, .43], [.64, .49, .41]]; export const soilAt = (x, z) => SOIL[G.ground?.[floor(z) * 320 + floor(x)]] || SOIL[1];
const LODE = [0, 0, [.80, .76, .68], [.20, .20, .23], [.48, .54, .63], [.88, .48, .30], [.93, .89, .97], [.74, .35, .26], [.40, .26, .36], [.50, .82, .32]]; export const oreAt = (x, z) => LODE[G.lode?.[floor(z) * 320 + floor(x)]] || LODE[2];

// ---- Reading the picture. What was last drawn at a spot, as copies: how a thing looked just before it went.
// Two pictures are kept: an event can arrive a frame after the thing it speaks of was last drawn.
const kept = [0, 1].map(() => ({ d: new Float32Array(1 << 17), t: new Uint32Array(520), n: 0 }));
export function remember() { const D = instant.d, T = instant.t, o = kept.pop(), n = min(D.length, T[518] + T[519]); kept.unshift(o); if (n > o.d.length) o.d = new Float32Array(n * 1.5 | 0); o.d.set(n === D.length ? D : D.subarray(0, n)); o.t.set(T.subarray(0, 520)); o.n = n; }
export function lastSeen(x, z, r = .3, from = 0, to = ITEM) {
  const out = []; for (const { d: D, t: T, n } of kept) { if (!n) continue;
    for (let m = from; m < to; m++) { if (m === PLAYER || m === 77) continue; for (let p = T[m * 2], e = p + T[m * 2 + 1]; p < e; p += STRIDE) if (abs(D[p] - x) < r && abs(D[p + 2] - z) < r && !(D[p + 11] > .5 && D[p + 11] < 3.5)) out.push([m, ...D.subarray(p, p + STRIDE)]); }
    if (out.length) break; }
  return out;
}
const ids = {}; export const modelId = name => ids[name] ??= G.d.models.indexOf(name);
// Chimneys are found in the geometry itself, so that a new model smokes from the right place: a hoop of points, all at one height,
// hollow, with nothing above it. A model may also name them (`vents`: [[x, y, z]…]). Each is [x, y, z, radius].
const stacks = {}, peaks = {}; const shape = id => { const g = G.r.geo, m = g?.json.models[G.d.models[id]]; return m && [m, g.points ??= new Float32Array(g.bin, 0, g.json.vertexBytes / 4)]; };
export function chimneys(id) {
  if (stacks[id]) return stacks[id]; const o = shape(id); if (!o) return []; const [m, F] = o, out = [], level = new Map(); if (m.vents) return stacks[id] = m.vents;
  for (let i = m.vbase, e = i + m.vcount; i < e; i++) { const y = F[i * 8 + 1]; if (y < .6) continue; const k = Math.round(y * 50); (level.get(k) || level.set(k, []).get(k)).push(i * 8); }
  const mid = (L, j) => { let a = 1e9, b = -1e9; for (const q of L) { a = min(a, F[q + j]); b = max(b, F[q + j]); } return (a + b) / 2; };
  for (const k of [...level.keys()].sort((a, b) => b - a)) { let left = [...level.get(k), ...(level.get(k - 1) || [])]; while (left.length > 90) {
    const s = left[0]; let g = left.filter(q => hypot(F[q] - F[s], F[q + 2] - F[s + 2]) < .9), x = 0, z = 0; for (let t = 0; t < 4 && g.length; t++) { x = mid(g, 0); z = mid(g, 2); g = left.filter(q => hypot(F[q] - x, F[q + 2] - z) < .5); }
    const R = g.reduce((r, q) => max(r, hypot(F[q] - x, F[q + 2] - z)), 0), y = F[s + 1], hoop = g.length > 90 && R > .1 && R < .5 && g.every(q => hypot(F[q] - x, F[q + 2] - z) > R * .7) && new Set(g.map(q => Math.round(atan2(F[q + 2] - z, F[q] - x) * 1.91) & 11)).size > 7; const used = new Set(hoop ? g : []); left = left.filter(q => !used.has(q) && hypot(F[q] - F[s], F[q + 2] - F[s + 2]) > .12);
    if (!hoop || out.some(o => hypot(o[0] - x, o[2] - z) < .35)) continue; let open = true; for (let i = m.vbase, e = i + m.vcount; i < e && open; i++) if (F[i * 8 + 1] > y + .04 && hypot(F[i * 8] - x, F[i * 8 + 2] - z) < R * .9) open = false; if (open) out.push([x, y, z, R]); } }
  return stacks[id] = out;
}
// The highest points of a model, a stride apart, the thinnest first: spires, valves, the tip of a flare.
export function tips(id) {
  if (peaks[id]) return peaks[id]; const o = shape(id); if (!o) return []; const [m, F] = o, best = new Map(); for (let i = m.vbase, e = i + m.vcount; i < e; i++) { const x = F[i * 8], y = F[i * 8 + 1], z = F[i * 8 + 2], k = Math.round(x * 8) * 4096 + Math.round(z * 8), q = best.get(k); if (!q || q[1] < y) best.set(k, [x, y, z]); }
  const L = [...best.values()].sort((a, b) => b[1] - a[1]), out = []; for (const p of L) { if (out.length > 3) break; if (!out.some(q => hypot(q[0] - p[0], q[2] - p[2]) < .5)) out.push([...p, L.filter(q => hypot(q[0] - p[0], q[2] - p[2]) < .3 && q[1] > p[1] - .5).length]); }
  return peaks[id] = out.sort((a, b) => a[3] - b[3]);
}

// ---- Small matter
export const matter = o => G.r.spark(o), room = () => 1 - G.r.particles.length / 2300;
// Dust pushed out from under the edge of a footprint.
export function skirt(x, z, w, h, n, v = 1, a = .3) {
  if (tileAt(x, z) === 4) return; const c = soilAt(x, z);
  for (let j = 0; j < n; j++) { const q = (j + random()) / n * TAU, cx = cos(q), cz = sin(q), k = 1 / max(abs(cx) / (w / 2), abs(cz) / (h / 2)), s = (1.2 + random() * 1.9) * v; matter({ x: x + cx * k * .96, y: .05, z: z + cz * k * .96, vx: cx * s, vy: .10 + random() * .35, vz: cz * s, size: .13 + random() * .20, grow: .9 + random() * .7, life: .38 + random() * .5, r: c[0], g: c[1], b: c[2], a: a * (.35 + random() * .5), drag: .89 }); }
}
export function puff(x, z, n, a = .4, w = .3, c = soilAt(x, z), y = .1) { for (let j = 0; j < n; j++) matter({ x: x + either(w), y: y + random() * .1, z: z + either(w), vx: either(.8), vy: .25 + random() * .4, vz: either(.8), size: .12 + random() * .12, grow: .5, life: .5 + random() * .5, r: c[0], g: c[1], b: c[2], a, drag: .93 }); }
// Sharp bits that leave a blow, spin, land and bounce once. `dir` is where most of them go, `wide` how far they stray from it.
export function chips(x, y, z, c, n, { dir = 0, wide = TAU, out = 2.4, up = 2.8, size = .055, life = .75, fall = 11, bounce = .35 } = {}) { for (let j = 0; j < n; j++) { const q = dir + either(wide / 2), s = out * (.45 + random() * .8), k = .72 + random() * .45; matter({ shape: 1, x: x + either(.08), y: y + either(.08), z: z + either(.08), vx: cos(q) * s, vy: up * (.5 + random() * .75), vz: sin(q) * s, fall, bounce, spin: either(18), size: size * (.6 + random() * .9), life: life * (.7 + random() * .6), r: c[0] * k, g: c[1] * k, b: c[2] * k, drag: .985 }); } }
// Petals of the pink trees: thin, light, and the wind's.
export const FROND = [.66, .43, .46]; export function petals(x, y, z, n, o = {}) { for (let j = 0; j < n; j++) { const k = .7 + random() * .55; matter({ shape: 1, leaf: 1, x: x + either(.32), y: y * (.72 + random() * .5), z: z + either(.32), vx: either(.9), vy: .4 + random(), vz: either(.9), fall: 2.6, drag: .95, drift: 1.4, spin: either(8), size: .035 + random() * .04, life: 1.2 + random(), r: FROND[0] * k, g: FROND[1] * k, b: FROND[2] * k, ...o }); } }
// Hot metal: streaks along their flight.
export function sparks(x, y, z, n, { dir = 0, wide = TAU, out = 2.6, up = 2.2, c = [1, .62, .24], size = .030, life = .42, long = 5, fall = 9 } = {}) { for (let j = 0; j < n; j++) { const q = dir + either(wide / 2), s = out * (.3 + random()); matter({ shape: 2, glow: 1, x, y, z, vx: cos(q) * s, vy: up * (.2 + random()), vz: sin(q) * s, fall, bounce: .4, size: size * (.7 + random() * .7), long, life: life * (.5 + random()), r: c[0], g: c[1], b: c[2], drag: .985 }); } }
// A star on polished brass: a point and four short rays.
export function glint(x, y, z, s = 1, c = [1, .86, .55], life = .2, delay = 0) {
  matter({ glow: 1, x, y, z, size: .05 * s, grow: .12 * s, life, delay, r: c[0], g: c[1], b: c[2], a: .8 }); const R = G.r.right, U = G.r.up; if (!R) return;
  for (const [k, l] of [[R, 1], [R, -1], [U, 1], [U, -1]]) matter({ shape: 2, glow: 1, x, y, z, vx: k[0] * l * .02, vy: k[1] * l * .02, vz: k[2] * l * .02, drag: 1, size: .022 * s, long: 9, life, delay, r: c[0], g: c[1], b: c[2], a: .7 });
}
// Light that lives for a moment: { x, y, z, radius, colour, strength, seconds }.
const lights = []; export function light(x, y, z, radius, c, strength = 1, len = .3, delay = 0) { if (lights.length < 60) lights.push({ x, y, z, radius, c, strength, len, t: -delay }); }

// ---- Hops: a small model on an arc from one place to another, or to the diver wherever he is by then.
const hops = [], waist = { x: 0, y: .5, z: 0 };
export function hop(m, x, y, z, to, o = {}) { if (hops.length > 200 || calmly()) { o.done?.(); return; } hops.push({ m, x, y, z, to, t: -(o.delay || 0), T: (o.ms || 380) / 1000, up: o.up ?? 1, a: o.from ?? 1.2, b: o.to ?? .5, yaw: o.yaw ?? random() * TAU, spin: o.spin ?? 5, c: o.c || [1, 1, 1], done: o.done }); }
function hopping(dt) {
  const me = G.me; if (me) { waist.x = me.x; waist.z = me.z; }
  for (let i = hops.length - 1; i >= 0; i--) { const h = hops[i]; h.t += dt; if (h.t < 0) continue; const u = h.t / h.T, q = h.to || waist; if (u >= 1) { hops.splice(i, 1); h.done ? h.done(q) : caught(q); continue; } const e = u * u * (3 - 2 * u), s = between(h.a, h.b, 1 - (1 - u) ** 3); G.r.extra(h.m, between(h.x, q.x, e), between(h.y, q.y, e) + 4 * h.up * u * (1 - u), between(h.z, q.z, e), h.yaw + h.spin * h.t, h.c[0], h.c[1], h.c[2], 1, 0, 0, s, .25); }
}
let catchAt = 0; function caught(q) { if (instant.now - catchAt < .05) return; catchAt = instant.now; glint(q.x, q.y + .12, q.z, .5, [1, .9, .7], .12); }

// ---- Scrap: pieces with weight that tumble, bounce, lie a while and sink into the sand.
const scrap = [];
export function shed(m, x, y, z, vx, vy, vz, o = {}) { if (scrap.length > 90) scrap.shift(); scrap.push({ m, x, y, z, vx, vy, vz, yaw: random() * TAU, tilt: 0, w: o.spin ?? either(9), s: o.size ?? .4, c: o.c || [1, 1, 1], t: 0, len: o.life ?? 1.6, low: o.low ?? .02 }); }
function falling(dt) {
  for (let i = scrap.length - 1; i >= 0; i--) { const p = scrap[i]; p.t += dt; if (p.t > p.len) { scrap.splice(i, 1); continue; } p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.tilt += p.w * dt;
    if (p.y < p.low) { p.y = p.low; if (p.vy < -1.2) { puff(p.x, p.z, 2, .3, .08); p.vy *= -.3; p.vx *= .55; p.vz *= .55; p.w *= .5; } else { p.vy = 0; p.vx *= .8; p.vz *= .8; p.w = 0; } } const k = unit((p.len - p.t) / .45); G.r.extra(p.m, p.x, p.y - (1 - k) * .15, p.z, p.yaw, p.c[0], p.c[1], p.c[2], 0, 0, p.tilt, p.s * (.4 + .6 * k), 6); }
}
export function kitFrame(dt) { hopping(dt); falling(dt); for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i]; l.t += dt; if (l.t < 0) continue; if (l.t > l.len) { lights.splice(i, 1); continue; } const k = 1 - l.t / l.len; G.r.glow(l.x, l.y, l.z, l.radius, l.c[0], l.c[1], l.c[2], l.strength * k * k); } }
export function kitClear() { hops.length = scrap.length = lights.length = 0; if (G.r) G.r.particles.length = 0; }

// ---- Models cut from a few triangles. Each part is { faces: [[a, b, c, colour]…], anim… }; colour [r, g, b, metal, rough, glow].
export function cut(id, name, parts, o) {
  const n = parts.reduce((s, p) => s + p.faces.length * 3, 0), v = new ArrayBuffer(n * 32), F = new Float32Array(v), B = new Int8Array(v), U = new Uint8Array(v); let i = 0; const P = [];
  for (const p of parts) { P.push({ from: i, n: p.faces.length * 3, ...p }); for (const [a, b, c, k] of p.faces) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...N) || 1;
    for (const q of [a, b, c]) { F.set(q, i * 8); for (let j = 0; j < 3; j++) { B[i * 32 + 12 + j] = N[j] / l * 127; U[i * 32 + 16 + j] = k[j] * 255; } U[i * 32 + 19] = 255; U[i * 32 + 20] = (k[3] || 0) * 255; U[i * 32 + 21] = (k[4] ?? .7) * 255; U[i * 32 + 22] = (k[5] || 0) * 255; i++; } } }
  G.r.add(id, name, v, P, o);
}
export const heading = (dx, dz) => atan2(dx, -dz); // yaw as the models use it: 0 is north, clockwise
