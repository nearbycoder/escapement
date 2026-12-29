import { G } from './state.js';
import { tileAt, forget } from './aim.js';
import { lay } from './lay.js';
// Moving what already stands. The machines themselves come up off the ground and travel with the hand, contents and all;
// the simulation hears of it only when they are set down. Nothing is spent, and going back costs nothing.
const N = 320, S = 12, WIRE = 260, GLOW = 261, MARK = 262, BAR = 263, ME = 59, ARROW = 77, { min, max, abs, floor, exp, cos, sin, hypot, PI } = Math;
const easy = matchMedia('(prefers-reduced-motion: reduce)'), backOut = t => t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
let c = null, D = null, T = null, seen = 0;
const built = (x, y) => { const v = (G.map?.[y * N + x] ?? 0) & 127; return v >= 20; };
const busy = () => !!c && !c.home;

// Lifts everything that stands in a box, or says why it stays: 1 up, 0 nothing there, -1 the Ark is on it, -2 out of reach.
function take(x0, y0, x1, y1, tilt = false) {
  const set = new Map(); x0 = max(0, x0); y0 = max(0, y0); x1 = min(N - 1, x1); y1 = min(N - 1, y1); forget();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!built(x, y) && x1 - x0 > 2) continue; const t = tileAt(x, y); if (t?.ent && !set.has(t.ent)) set.set(t.ent, t.kind); }
  if (!set.size) return 0; const all = []; for (const [id, kind] of set) { const o = G.e.json(2, id - 1), f = G.foot(kind, o.d); if (G.item(kind).class === 23 && G.hud.stage > 0) return -1; all.push({ id, kind, x: o.x, y: o.y, d: o.d, w: f[0], h: f[1], bad: false }); }
  if (all.some(e => lay.beyond(e.x + e.w / 2, e.y + e.h / 2))) return -2;
  const X0 = min(...all.map(e => e.x)), Y0 = min(...all.map(e => e.y)), X1 = max(...all.map(e => e.x + e.w)), Y1 = max(...all.map(e => e.y + e.h)), own = new Set(); for (const e of all) for (let j = 0; j < e.h; j++) for (let i = 0; i < e.w; i++) own.add((e.y + j) * N + e.x + i);
  c = { all, own, x0: X0, y0: Y0, w: X1 - X0, h: Y1 - Y0, box: [x0, y0, x1, y1], one: all.length === 1, kind: all[0].kind, n: all.length, turned: 0, dx: 0, dy: 0, gx: G.wx, gy: G.wy, at: performance.now(), px: 0, pz: 0, bad: false, moved: false, home: 0, spin: 0, spinAt: -1e9, shot: null, sig: '', cx: X0 + (X1 - X0) / 2, cz: Y0 + (Y1 - Y0) / 2 };
  c.far = max(2, hypot(c.w, c.h)); return 1;
}
// Where it would go: the block keeps its place under the hand; a single machine is held by its middle.
function spot() {
  const o = c.all[0], f = c.one ? G.foot(o.kind, (o.d + c.turned) % 4) : null;
  if (c.one) return [floor(G.wx - f[0] / 2 + .5) - o.x, floor(G.wy - f[1] / 2 + .5) - o.y]; return [Math.round(G.wx - c.gx), Math.round(G.wy - c.gy)];
}
function aim() {
  const [dx, dy] = spot(), sig = dx + ':' + dy + ':' + c.turned + ':' + G.tileRev; if (sig === c.sig) return; c.sig = sig; c.dx = dx; c.dy = dy; c.moved = !!(dx || dy || c.turned % 4); const o = c.all[0];
  c.bad = c.moved && !(c.one ? G.do(43, o.id - 1, o.x + dx, o.y + dy, (o.d + c.turned) % 4, 1) : G.do(44, c.box[0] + c.box[1] * 512, c.box[2] + c.box[3] * 512, dx, dy, 1)); let any = false;
  for (const e of c.all) { e.bad = false; if (!c.bad || c.one) { e.bad = c.bad; continue; } for (let j = 0; j < e.h && !e.bad; j++) for (let i = 0; i < e.w && !e.bad; i++) { const x = e.x + i + dx, y = e.y + j + dy, v = (G.map?.[y * N + x] ?? 0) & 127; e.bad = x < 0 || y < 0 || x >= N || y >= N || v === 4 || (v >= 20 && !c.own.has(y * N + x)); } any ||= e.bad; }
  if (c.bad && !any) for (const e of c.all) e.bad = true;
}
function turn(back) { if (!c.one) return false; const o = c.all[0], t = performance.now(), left = spin(t); c.turned = (c.turned + (back ? 3 : 1)) % 4; c.spin = left - (back ? -1 : 1) * PI / 2; c.spinAt = t; c.yaw = (c.yaw || 0) + (back ? -1 : 1) * PI / 2; c.sig = ''; return o.kind; }
const spin = t => { const u = (t - c.spinAt) / 1000; return u > .5 || easy.matches ? 0 : c.spin * exp(-u / .05) * cos(u / .036); };
// Down again. Answers with how many moved; 0 when it does not fit there, and it stays in the hand.
function down() {
  aim(); if (!c.moved) { back(); return -1; } if (c.bad) return 0; const o = c.all[0], n = c.one ? G.do(43, o.id - 1, o.x + c.dx, o.y + c.dy, (o.d + c.turned) % 4) : G.do(44, c.box[0] + c.box[1] * 512, c.box[2] + c.box[3] * 512, c.dx, c.dy); if (!n) { c.bad = true; return 0; }
  const e = c.all; for (const q of e.length > 160 ? e.filter((_, i) => i % 3 === 0) : e) { const f = c.one ? G.foot(q.kind, (q.d + c.turned) % 4) : [q.w, q.h]; G.emit('placed', { x: q.x + c.dx + f[0] / 2, y: q.y + c.dy + f[1] / 2, a: q.kind, b: 0, near: 1, moved: true }); }
  c = null; forget(); G.refreshSoon = true; return n;
}
function back() { if (!c || c.home) return; c.home = performance.now(); c.fx = c.px; c.fz = c.pz; c.fy = c.yaw || 0; if (!c.shot || easy.matches) c = null; }

// ---- The picture
const mine = (x, z) => c.own.has(floor(z) * N + floor(x));
function snap() { // what each machine looked like as it left the ground, with everything riding on it
  const out = []; for (let m = 0; m < WIRE; m++) { if (m === ME || m === ARROW) continue; const o = T[m * 2], n = T[m * 2 + 1]; for (let p = o; p < o + n && out.length < 1900; p += S) if (mine(D[p], D[p + 2]) && !(D[p + 11] > .5 && D[p + 11] < 3.5)) out.push([m, ...D.subarray(p, p + S), c.all.find(e => D[p] >= e.x && D[p] < e.x + e.w && D[p + 2] >= e.y && D[p + 2] < e.y + e.h)]); } return out;
}
export function carryFrame(f) {
  D = f.data; T = f.table; const t = performance.now(), dt = min(.1, (t - (seen || t)) / 1000); seen = t; if (!c) return; if (!G.playing || !D.length) { c = null; return; }
  if (!c.home) aim(); c.shot ??= snap(); let k = 1; if (c.home) { k = 1 - (t - c.home) / 210; if (k <= 0) { G.emit('seated', { id: -1, kind: c.kind, x: c.cx, y: c.cz, w: c.w, h: c.h }); c = null; return; } }
  // Take the standing ones out of this frame, lamps and badges too; the copies in hand are drawn instead.
  for (let m = 0; m < WIRE; m++) { if (m === ME) continue; const o = T[m * 2], n = T[m * 2 + 1]; for (let p = o; p < o + n; p += S) if (mine(D[p], D[p + 2]) && !(D[p + 11] > .5 && D[p + 11] < 3.5)) D[p + 10] = 0; }
  for (const l of [GLOW, MARK, BAR]) { const o = T[l * 2], n = T[l * 2 + 1]; for (let p = o; p < o + n; p += 8) if (mine(D[p], D[p + 2]) && (l !== BAR || D[p + 5] < 9)) D[p + 3] = 0; }
  const g = easy.matches ? 1 : 1 - exp(-30 * dt), one = c.one, o = c.all[0], q = one ? G.foot(o.kind, (o.d + c.turned) % 4) : [c.w, c.h], tx = c.dx + (one ? (q[0] - o.w) / 2 : 0), tz = c.dy + (one ? (q[1] - o.h) / 2 : 0);
  if (c.home) { const e = k * k * (3 - 2 * k); c.px = c.fx * e; c.pz = c.fz * e; c.yaw = c.fy * e; } else { c.px += (tx - c.px) * g; c.pz += (tz - c.pz) * g; }
  const yaw = (c.yaw || 0) + (c.home ? 0 : spin(t)), ca = cos(yaw), sa = sin(yaw), age = (t - c.at) / 1000, sway = .02 * sin(t / 330), rise = e => { const u = easy.matches ? 1 : backOut(max(0, min(1, (age - hypot(e.x + e.w / 2 - c.gx, e.y + e.h / 2 - c.gy) / c.far * .16) / .18))); return (.42 * u + sway) * (c.home ? k : 1); };
  for (const e of c.all) e.up = rise(e);
  for (const s of c.shot) { const [m, x, y, z, a, r, gg, b, act, ph, aux, sc, fl, e] = s, X = x - c.cx, Z = z - c.cz; G.r.extra(m, c.cx + c.px + X * ca - Z * sa, y + (e?.up ?? .42), c.cz + c.pz + X * sa + Z * ca, a + yaw, r, gg, b, act, ph, aux, sc, e?.bad && m < 100 ? 3 : fl); }
  for (const e of c.all) if (G.item(e.kind).class === 19) { const x = e.x + e.w / 2, z = e.y + e.h / 2, w0 = T[WIRE * 2], n = T[WIRE * 2 + 1], X = x - c.cx, Z = z - c.cz; for (let p = w0; p < w0 + n; p += 3) if (abs(D[p] - x) < .1 && abs(D[p + 2] - z) < .1) { D[p] += c.px + X * (ca - 1) - Z * sa; D[p + 1] += e.up; D[p + 2] += c.pz + X * sa + Z * (ca - 1); } } // the cables come along
  if (c.home) return; G.r.area(c.cx, c.cz, c.w, c.h, 16, .45); G.r.area(c.cx + tx, c.cz + tz, q[0], q[1], 16, 1, c.bad ? 1 : 0); if (!c.bad) G.r.area(c.cx + tx, c.cz + tz, q[0], q[1], 9, .35);
}
G.on('begin', () => { c = null; });
export const carry = { take, turn, down, back, busy, get now() { return busy() ? c : null; } };
