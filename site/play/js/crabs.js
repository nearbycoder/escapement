import { G } from './state.js';
const { sin, cos, min, max, floor, hypot, random, PI } = Math;
// Hermit crabs. They live by the pools and in the lee of wrecks, dig in when boots come near, and come out to look at anyone who
// stands still. Once there is a works about, some of them have found something better to live in than a shell.
const CRAB = 94, SHELL = 95, SEE = 46, MOST = 30;
const ITEM = 100, TAU = PI * 2, slow = matchMedia('(prefers-reduced-motion: reduce)'), calmly = () => slow.matches || G.opt('motion', true) === false;
const unit = v => v < 0 ? 0 : v > 1 ? 1 : v, rise = (a, b, v) => { const t = unit((v - a) / (b - a)); return t * t * (3 - 2 * t); }, either = v => (random() * 2 - 1) * v, heading = (dx, dz) => Math.atan2(dx, -dz);
const dice = (x, z, k = 0) => { const v = sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return v - floor(v); }, tileAt = (x, z) => (G.map?.[floor(z) * 320 + floor(x)] ?? 0) & 127; // 4 water, 9 to 18 ore, 20 and up something built
const SOIL = [[.95, .93, .90], [.93, .85, .72], [.76, .69, .61], [.88, .76, .70]]; const soilAt = (x, z) => SOIL[G.ground?.[floor(z) * 320 + floor(x)]] || SOIL[1];
function puff(x, z, n, a = .4, w = .3, c = soilAt(x, z), y = .1) { for (let j = 0; j < n; j++) G.r.spark({ x: x + either(w), y: y + random() * .1, z: z + either(w), vx: either(.8), vy: .25 + random() * .4, vz: either(.8), size: .12 + random() * .12, grow: .5, life: .5 + random() * .5, r: c[0], g: c[1], b: c[2], a, drag: .93 }); }
// A model cut from a few triangles: parts of { faces: [[a, b, c, colour]…], anim… }; colour [r, g, b, metal, rough, glow].
function cut(id, name, parts, o) {
  const n = parts.reduce((s, p) => s + p.faces.length * 3, 0), v = new ArrayBuffer(n * 32), F = new Float32Array(v), B = new Int8Array(v), U = new Uint8Array(v); let i = 0; const P = [];
  for (const p of parts) { P.push({ from: i, n: p.faces.length * 3, ...p }); for (const [a, b, c, k] of p.faces) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...N) || 1;
    for (const q of [a, b, c]) { F.set(q, i * 8); for (let j = 0; j < 3; j++) { B[i * 32 + 12 + j] = N[j] / l * 127; U[i * 32 + 16 + j] = k[j] * 255; } U[i * 32 + 19] = 255; U[i * 32 + 20] = (k[3] || 0) * 255; U[i * 32 + 21] = (k[4] ?? .7) * 255; U[i * 32 + 22] = (k[5] || 0) * 255; i++; } } }
  G.r.add(id, name, v, P, o);
}
let homes = null, about = new Map(), made = false;

function hatch() {
  made = true; const R = [.80, .30, .17, 0, .55], D = [.60, .20, .13, 0, .6], C = [.95, .84, .70, 0, .6], K = [.05, .05, .07, 0, .2], flip = f => f.map(([a, b, c, k]) => [a, c, b, k]), both = f => [...f, ...flip(f)];
  const ring = (n, x, y, z, rx, rz = rx) => Array.from({ length: n }, (_, i) => [x + sin(i / n * TAU) * rx, y, z + cos(i / n * TAU) * rz]), wall = (a, b, k) => a.flatMap((p, i) => { const j = (i + 1) % a.length, c = Array.isArray(k[0]) ? k[i % k.length] : k; return [[p, a[j], b[j], c], [p, b[j], b[i], c]]; }), cap = (a, t, k) => a.map((p, i) => [p, a[(i + 1) % a.length], t, k]);
  const low = ring(9, 0, .045, 0, .125, .10), mid = ring(9, 0, .085, 0, .135, .105), top = ring(9, 0, .118, .01, .085, .062), body = [...wall(low, mid, C), ...wall(mid, top, R), ...cap(top, [0, .128, .01], R)];
  for (const s of [-1, 1]) { const a = [.034 * s, .10, -.085], e = [.046 * s, .185, -.115], w = .010; body.push(...both([[[a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], e, D], [[a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], e, D]])); const o = ring(5, e[0], e[1], e[2], .021); body.push(...cap(o, [e[0], e[1] + .026, e[2]], K), ...flip(cap(o, [e[0], e[1] - .022, e[2]], K))); }
  const leg = (s, z, f) => { const h = [.10 * s, .07, z], k = [.205 * s, .125, z * 1.5 + f], t = [.27 * s, .0, z * 1.9 + f], w = .017; return both([[[h[0], h[1], h[2] - w], [h[0], h[1], h[2] + w], [k[0], k[1], k[2] + w], R], [[h[0], h[1], h[2] - w], [k[0], k[1], k[2] + w], [k[0], k[1], k[2] - w], R], [[k[0], k[1], k[2] - w], [k[0], k[1], k[2] + w], t, D]]); };
  const claw = s => { const q = [[.085 * s, .075, -.085], [.155 * s, .085, -.145], [.125 * s, .10, -.27], [.080 * s, .085, -.20], [.10 * s, .135, -.17]], [a, b, c, d, u] = q; return both([[a, b, u, R], [b, c, u, R], [c, d, u, C], [d, a, u, R], [[.085 * s, .09, -.19], [.045 * s, .09, -.255], [.070 * s, .115, -.20], C]]); };
  const parts = [{ faces: body }]; for (const s of [-1, 1]) { const g = { anim: 4, pivot: [.10 * s, .07, 0], axis: [0, 0, 1] }; parts.push({ faces: [...leg(s, -.045, -.03), ...leg(s, .07, .02)], amp: .30, ...g }, { faces: leg(s, .015, 0), amp: -.30, ...g }, { faces: claw(s), anim: 3, pivot: [.085 * s, .08, -.09], axis: [1, 0, 0], rate: s < 0 ? 1 : .8 }); }
  cut(CRAB, 'crab', parts);
  const A = [.93, .86, .76, 0, .45], B = [.80, .56, .47, 0, .5], E = [.88, .72, .62, 0, .45], r = [[0, .05, .04, .085], [0, .085, .042, .114], [.004, .118, .046, .118], [.010, .142, .052, .096], [.014, .152, .055, .098], [.024, .182, .065, .080], [.030, .194, .070, .062], [.034, .204, .074, .062], [.042, .226, .084, .044], [.048, .240, .092, .026]].map(q => ring(12, ...q));
  cut(SHELL, 'shell', [{ faces: [...r.slice(1).flatMap((q, i) => wall(r[i], q, [A, E, B, B, A, E, B, A, E][i])), ...cap(r[9], [.056, .258, .102], B)] }]);
}
// Found once for a world: dry sand within two steps of water, or against a hull.
function settle() {
  homes = []; about.clear(); const m = G.map; if (!m) { homes = null; return; }
  for (let y = 8; y < 312; y++) for (let x = 8; x < 312; x++) {
    if (dice(x, y, 77) < .90 || (m[y * 320 + x] & 127) > 3) continue; let wet = 0, hull = 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { const v = m[(y + j) * 320 + x + i] & 127; if (v === 4) wet++; else if (v === 40) hull++; } if (wet || hull && dice(x, y, 78) > .4) homes.push([x + .5 + (dice(x, y, 5) - .5) * .7, y + .5 + (dice(x, y, 6) - .5) * .7]);
  }
}
const dry = (x, z) => { const v = tileAt(x, z); return v !== 4 && v < 20; };
// What it lives in: a shell, or something the works has let fall. It only ever changes underground.
const FOUND = [20, 24, 20, 49, 23, 49]; const house = c => { const n = G.hud?.built || 0, k = random(); return !G.playing || k > min(.62, n / 160) ? 0 : FOUND[floor(random() * (n > 60 ? 6 : 3))]; };
const born = (x, z) => ({ hx: x, hz: z, x, z, yaw: random() * TAU, to: null, wait: random() * 4, hide: random() < .4 ? 1 : 0, dig: false, gait: random() * 9, claw: 0, wave: 0, size: .56 + random() * .26, shell: -1, peek: 0, calm: 0, run: 0 });

function live(c, dt, me) {
  const dx = me ? me.x - c.x : 99, dz = me ? me.z - c.z : 99, d = hypot(dx, dz) || 1, still = me ? me.aux : 0, going = me ? me.walk > .15 || me.work > 0 : false, curious = still > 6 && !going && d < 7.5;
  if (c.shell < 0) c.shell = house(c);
  if (going && d < (c.met ? 1.9 : 2.7) && !c.dig) { c.dig = true; c.to = null; c.met = false; puff(c.x, c.z, 5, .42, .09); if (d > 1.1) { c.run = .26; c.yaw = heading(-dx, -dz) + PI / 2; } }
  if (c.run > 0) { c.run -= dt; step(c, -dx / d, -dz / d, 2.6, dt); }
  if (c.dig) { c.hide = min(1, c.hide + dt * (c.run > 0 ? .5 : 5.5)); c.calm = d > 3.5 || still > 3 && d > .8 ? c.calm + dt : 0; if (c.hide >= 1 && c.calm > 1.6 + c.size) { c.dig = false; c.shell = house(c); c.peek = 1.3; } return; }
  // Eyes first; the rest of it when nothing has happened.
  if (c.hide > 0) { const eyes = .46; if (c.peek > 0 && c.hide <= eyes + .02) { c.peek -= dt; c.hide = eyes; } else { const was = c.hide; c.hide = max(c.peek > 0 ? eyes : 0, c.hide - dt * .9); if (was > .8 && c.hide <= .8) puff(c.x, c.z, 2, .25, .06); } return; }
  c.wave = max(0, c.wave - dt); c.claw += ((c.wave > 0 ? .55 + .45 * sin(c.wave * 13) : 0) - c.claw) * min(1, dt * 14);
  if (c.to) {
    const x = c.to[0] - c.x, z = c.to[1] - c.z, l = hypot(x, z); c.to[2] -= dt; if (l < .06 || c.to[2] < 0) { c.to = null; c.wait = c.met ? .5 + random() * 1.4 : .5 + random() * random() * 6; if (random() < .4 || c.met) c.wave = .5 + random() * .9; return; }
    // Sideways, in dashes.
    const go = sin(c.gait * .45 + c.size * 9) > -.5 ? 1.15 : .1, want = heading(x, z) + PI / 2, turn = ((want - c.yaw) % PI + PI * 1.5) % PI - PI / 2; c.yaw += turn * min(1, dt * 9); c.gait += dt * 3; if (!step(c, x / l, z / l, go, dt)) c.to = null; return;
  }
  if ((c.wait -= dt) > 0) { if (c.met && me) { const want = heading(dx, dz), turn = ((want - c.yaw) % TAU + TAU * 1.5) % TAU - PI; c.yaw += turn * min(1, dt * 5); } return; }
  c.met = curious; const a = random() * TAU, near = 1 + dice(c.hx, c.hz) * .7; let x = c.hx + cos(a) * random() * 1.3, z = c.hz + sin(a) * random() * 1.3; if (curious) { if (d < near + .35) { c.wait = .8 + random() * 2; c.wave = .6 + random(); return; } const k = min(1.6, d - near) / d; x = c.x + dx * k + either(.35); z = c.z + dz * k + either(.35); } if (dry(x, z)) c.to = [x, z, 4]; else c.wait = .3;
}
function step(c, ux, uz, v, dt) { const x = c.x + ux * v * dt, z = c.z + uz * v * dt; if (!dry(x, z)) return false; c.x = x; c.z = z; c.phase = (c.phase || 0) + v * dt * 26; return true; }

function draw(c) {
  const down = c.hide, s = c.size; if (down >= 1) return; const y = -.29 * s * rise(0, 1, down), f = .25; G.r.extra(CRAB, c.x, y, c.z, c.yaw, 1, 1, 1, 0, c.phase || 0, -c.claw, s, f);
  const bx = c.x - sin(c.yaw) * .035 * s, bz = c.z + cos(c.yaw) * .035 * s; if (!c.shell) G.r.extra(SHELL, bx, y, bz, c.yaw, 1, 1, 1, 0, 0, 0, s, f); else G.r.extra(ITEM + c.shell, bx, y + .125 * s, bz, c.yaw, 1, 1, 1, PI, 0, .85, 1.1 * s, 6);
  if (G.r.night > .4 && dice(c.hx, c.hz, 9) < .34) G.r.glow(c.x, .2, c.z, .9, .30, .95, .85, -.7 * (1 - down) * unit((G.r.night - .4) * 4));
}
export function crabFrame(dt) {
  if (!made) { if (!G.r?.add || !G.r.models) return; hatch(); } if (!homes) settle(); const cam = G.r.cam, r = G.r.rect; if (!homes || !r || cam.dist > SEE || G.cine) return;
  const going = !G.ui?.paused?.(), me = G.playing ? G.me : null, x0 = r[0] - 2, x1 = r[2] + 2, z0 = r[1] - 2, z1 = r[3] + 2; let n = 0;
  for (const h of homes) { if (h[0] < x0 || h[0] > x1 || h[1] < z0 || h[1] > z1) { if (about.size > 200) about.delete(h); continue; } if (++n > MOST) break; let c = about.get(h); if (!c) about.set(h, c = born(...h)); if (going && dt) live(c, min(dt * (calmly() ? .6 : 1), .05) , me); if (tileAt(c.x, c.z) < 20) draw(c); }
}
export function wireCrabs() { G.on('begin', () => { homes = null; about.clear(); }); }
export const crabs = () => [...about.values()];
