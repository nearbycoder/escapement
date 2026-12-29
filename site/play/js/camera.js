import { pref } from './store.js';
import { G, TPS } from './state.js';
import { wireCine, cineFrame, skip, roll } from './cine.js';
// Where the picture is taken from. The walk, the wheel, a trip across the map, a glance at the Moon, a knock and a film
// are each worked out on their own and added up once a frame, so none of them ever leaves a trace in another.
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out = t => 1 - (1 - t) ** 3;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let sway = 1; const swaying = () => { sway = calm.matches ? 0 : clamp(+pref.get('shake', 1), 0, 1); };

// ---- Following. The diver's last drawn place is carried forward by the ticks that have run since, so the camera is never a
// picture behind, and the lag is solved exactly, so an uneven frame rate cannot make the ground surge.
const F = { me: null, x: 0, y: 0, vx: 0, vy: 0, ran: 0, acc: 0, lx: 0, ly: 0, ex: 0, ey: 0, ox: 0, oy: 0 };
function diver(dt) {
  const step = dt * TPS * G.speed, cap = 6 * G.speed, whole = Math.floor(F.acc + step), ran = G.ui.paused() ? 0 : Math.min(whole, cap) + (G.acc % 1) - F.acc; F.acc = G.acc % 1;
  const m = G.me; if (m && m !== F.me) { if (F.me && F.ran > .05) { const vx = (m.x - F.me.x) / F.ran, vy = (m.z - F.me.z) / F.ran, jump = Math.hypot(vx, vy) > .8; F.vx = jump ? 0 : vx; F.vy = jump ? 0 : vy; } F.me = m; } else F.vx = F.vy = 0;
  F.ran = ran; const x = m ? m.x + F.vx * ran : G.hud.px, y = m ? m.z + F.vy * ran : G.hud.py; return [x, y, ran];
}
function follow(dt) {
  const cam = G.r.cam, [x, y, ran] = diver(dt), near = clamp(G.zoom / 27, .28, 1.35), hand = G.sel || G.tool ? .5 : 1, sv = ran > .05 ? TPS : 0, vx = F.vx * sv, vy = F.vy * sv;
  // Look a little ahead of the walk. The lead is slow to build, so a tap never swings the view.
  const want = v => clamp(v * .36, -3.4, 3.4) * near * hand * sway, k = 1 - Math.exp(-3.2 * dt); F.lx += (want(vx) - F.lx) * k; F.ly += (want(vy) * .8 - F.ly) * k;
  const far = Math.hypot(x - F.x, y - F.y) > 14; if (far) { F.ex = F.ey = F.lx = F.ly = 0; } F.ox += ((G.offx || 0) - F.ox) * (1 - Math.exp(-12 * dt)); F.oy += ((G.offy || 0) - F.oy) * (1 - Math.exp(-12 * dt));
  // The error of a first-order chase after something that moved in a straight line during this frame.
  const R = 11, d = Math.exp(-R * dt), ux = far || !dt ? 0 : (x - F.x) / dt / R, uy = far || !dt ? 0 : (y - F.y) / dt / R; F.ex = (F.ex + ux) * d - ux; F.ey = (F.ey + uy) * d - uy; F.x = x; F.y = y;
  cam.x = x + F.ex + F.lx + F.ox; cam.y = y + F.ey + F.ly + F.oy;
}
export function settle() { F.me = null; F.x = G.hud.px; F.y = G.hud.py; F.vx = F.vy = F.lx = F.ly = F.ex = F.ey = F.ox = F.oy = F.ran = 0; G.offx = G.offy = 0; Z.d = Math.log(G.zoom); Z.b = 0; T.on = null; T.k = 0; L.p = 0; L.on = false; K.fill(0); Q.t = 0; }

// ---- Distance. Close in, the camera swoops down until the sky shows; far out it is a map.
export const NEAR = 7.5, FAR = 105; const Z = { d: Math.log(27), b: 0 };
export const tiltAt = z => z < 22 ? mix(.20, .95, ss(NEAR, 21, z)) : mix(.95, 1.28, ss(20, FAR, z)), liftAt = z => 1.15 * (1 - ss(NEAR, 19, z));
function zoom(d) { const z = G.zoom * 1.13 ** d; G.zoom = clamp(z, NEAR, FAR); if (z !== G.zoom && !calm.matches) Z.b = z > G.zoom ? .045 : -.045; pref.set('zoom', G.zoom); }

// ---- A trip to somewhere else on the map, until the player walks again.
const T = { on: null, k: 0, from: 0, ms: 700 };
function glide(x, y, { dist = 0, ms = 0 } = {}) { const c = G.r.cam, D = Math.hypot(x - c.x, y - c.y); T.on = { x, y, fx: T.k > 0 ? c.x : null, fy: c.y, dist, D }; T.k = 0; T.ms = calm.matches ? 1 : ms || clamp(320 + D * 9, 380, 1100); T.out = 0; G.offx = G.offy = 0; }
function trip(dt) {
  const t = T.on, c = G.r.cam; if (!t) return; if (!T.out && G.keys.size && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some(k => G.keys.has(k)) || G.held) T.out = 1;
  T.k = clamp(T.k + dt * 1000 / (T.out ? Math.min(420, T.ms) : T.ms) * (T.out ? -1 : 1), 0, 1); if (T.out) t.fx = null; const e = T.out ? 1 - ease(1 - T.k) : ease(T.k), fx = t.fx ?? c.x, fy = t.fx === null ? c.y : t.fy;
  c.x = mix(fx, t.x, e); c.y = mix(fy, t.y, e); if (t.dist) c.dist = mix(c.dist, t.dist, e); if (!T.out) c.dist *= 1 + .55 * Math.sin(Math.PI * e) * clamp((t.D - 18) / 90, 0, 1); if (T.out && T.k <= 0) T.on = null;
}

// ---- Looking up at the Moon, for as long as the key is held.
const L = { p: 0, on: false };
function look(on) { on = !!on && G.playing && !G.cine; if (on === L.on) return; L.on = on; document.body.classList.toggle('looking', on); G.emit('look', { on }); }
function glance(dt) {
  if (L.on && (G.cine || !G.playing)) look(false); L.p = calm.matches ? +L.on : clamp(L.p + dt / (L.on ? .35 : -.30), 0, 1); const c = G.r.cam; c.fov = .5; if (L.p <= 0) return; const e = L.on ? out(L.p) : 1 - out(1 - L.p);
  c.tilt = mix(c.tilt, .035, e); c.lift = mix(c.lift, 5.5, e); c.dist = mix(c.dist, 46, e); c.fov = mix(.5, .6, e);
}

// ---- Knocks. A kick is one push that springs back; a rumble is a shudder that dies away. Neither is ever added to where the camera is.
const K = new Float64Array(6), Q = { t: 0, len: 1, a: 0, s: 0 }, HZ = 2 * Math.PI * 9, ZETA = .35, WD = HZ * Math.sqrt(1 - ZETA * ZETA);
function kick(x, y, amount = .05, down = 0) { if (!sway) return; const l = Math.hypot(x, y) || 1, v = amount * HZ / .635; K[3] += x / l * v; K[4] += y / l * v; K[5] -= (down || (x || y ? 0 : amount)) * HZ / .635; }
function rumble(amount = .4, seconds = .5) { if (amount * amount * .22 * (Q.t / Q.len) ** 2 > amount ** 2 * .22 && Q.t > seconds) return; Q.a = amount; Q.t = Q.len = seconds; }
const wave = (t, k) => Math.sin(t * 69 + k * 2.1) * .5 + Math.sin(t * 47.3 + k * 4.7) * .32 + Math.sin(t * 101.7 + k * 1.3) * .18;
function knocks(dt) {
  const c = G.r.cam, e = Math.exp(-ZETA * HZ * dt), co = Math.cos(WD * dt), si = Math.sin(WD * dt); for (let i = 0; i < 3; i++) { const o = K[i], v = K[i + 3]; K[i] = e * (o * co + (v + ZETA * HZ * o) / WD * si); K[i + 3] = e * (v * co - (HZ * HZ * o + ZETA * HZ * v) / WD * si); }
  let x = K[0], y = K[1], z = K[2]; if (Q.t > 0) { Q.t = Math.max(0, Q.t - dt); Q.s += dt; const a = Q.a * Q.a * .22 * (Q.t / Q.len) ** 2; x += wave(Q.s, 0) * a; y += wave(Q.s, 5) * a; z += wave(Q.s, 9) * a * .6; }
  const s = sway * clamp(c.dist / 27, .4, 3); c.x += x * s; c.y += y * s; c.lift += z * s;
}

export function cameraFrame(dt, t) {
  const cam = G.r.cam, h = G.hud; cam.free = null; G.r.moon = null;
  if (G.playing) {
    follow(dt); Z.d += (Math.log(G.zoom) - Z.d) * (1 - Math.exp(-11 * dt)); Z.b *= Math.exp(-9 * dt); const z = Math.exp(Z.d) * (1 + Z.b); cam.dist = z; trip(dt); cam.tilt = tiltAt(cam.dist); cam.lift = liftAt(cam.dist); glance(dt); cineFrame(dt, t);
  } else { const a = t / 40000; cam.x = h.px + Math.sin(a) * 9; cam.y = h.py + Math.cos(a * .7) * 5; cam.dist = 30; cam.tilt = .8; cam.lift = 0; cam.fov = .5; }
  knocks(dt);
}
G.cam = { kick, rumble, glide, look, zoom, skip, settle, roll, busy: () => !!(G.cine || L.p > 0 || T.on && !T.out && T.k < 1), looking: () => L.on };
export function wireCamera() {
  swaying(); G.on('setting', e => { if (e.key === 'shake') swaying(); }); calm.addEventListener?.('change', swaying); G.on('begin', settle);
  G.on('staged', () => rumble(.55, 1.6)); G.on('impact', e => { const m = G.me; if (e.near > .3) { kick((m?.x ?? 0) - e.x, (m?.z ?? 0) - e.y, .25 * e.near); rumble(.4 * e.near, .5); } }); G.on('felled', e => kick(G.me.x - e.x, G.me.z - e.y, .05));
  G.on('seated', e => { const w = Math.max(e.w || 1, e.h || 1); if (w > 1) kick(0, 0, .015 * w); }); wireCine();
}
