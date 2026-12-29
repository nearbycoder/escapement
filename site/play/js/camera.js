import { pref } from './store.js';
import { G, TPS } from './state.js';
import { wireArk } from './launch.js';
import { wireEnding } from './ending.js';
import { wireCine, cineFrame, skip, roll, cineProps } from './cine.js';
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

// ---- Sights. Play is described by the ground it looks at; a glance and a film by an eye, two angles and a lens. Any two can be blended.
export const blend = (a, b, e) => ({ eye: a.eye.map((v, i) => mix(v, b.eye[i], e)), yaw: a.yaw + ((b.yaw - a.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * e, pitch: mix(a.pitch, b.pitch, e), fov: mix(a.fov, b.fov, e) });
export const towards = (eye, at, fov = .7) => { const x = at[0] - eye[0], y = at[1] - eye[1], z = at[2] - eye[2]; return { eye, yaw: Math.atan2(x, -z), pitch: Math.atan2(y, Math.hypot(x, z)), fov }; };
export function playing() { const c = G.r.cam, h = Math.cos(c.tilt) * c.dist; return { eye: [c.x, c.lift + Math.sin(c.tilt) * c.dist, c.y + h], yaw: 0, pitch: -c.tilt, fov: .5 }; }
let last = null, plain = true;
export function setView(p) { const c = Math.cos(p.pitch) * 10, e = p.eye; last = p; plain = false; G.r.cam.free = { eye: e, at: [e[0] + Math.sin(p.yaw) * c, e[1] + Math.sin(p.pitch) * 10, e[2] - Math.cos(p.yaw) * c], fov: p.fov, up: p.up }; }
// The Moon as it is now: nearer with every stage of the Ark and every hour. It always hangs just clear of the haze and looms out of the frame as it grows.
export const moonSize = () => .165 + .02 * (G.hud.era || 0) + .005 * Math.min(8, G.hud.tick / 216000);
export const moonAt = (yaw, up, radius, glow = 1) => ({ dir: [Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up)], radius, glow });
const HIGH = [-.1193, .8192, -.5611]; export const moonMix = (m, e) => ({ dir: HIGH.map((v, i) => mix(v, m.dir[i], e)), radius: mix(.088 + .012 * (G.hud.era || 0), m.radius, e), glow: m.glow });
export const sunAt = day => clamp((Math.cos(day * Math.PI * 2) * .5 + .5) * 2.2 - .25, 0, 1);
// When a film lets go, the view eases from its last picture to wherever the player is.
const R = { from: null, k: 1, ms: 400, light: null, moon: null };
export function release(ms = 420) { if (!last || !ms || calm.matches) { G.light = null; R.k = 1; return; } R.from = last; R.k = 0; R.ms = ms; R.light = G.light; R.moon = G.r.moonNow && { ...G.r.moonNow }; G.light = null; }
function home(dt) { if (R.k >= 1) return; R.k = Math.min(1, R.k + dt * 1000 / R.ms); const e = ease(R.k), day = G.hud.tick / 25200; setView(blend(R.from, playing(), e)); if (R.moon) G.r.moon = moonMix(R.moon, 1 - e); G.light = R.light && R.k < 1 ? { sun: mix(R.light.sun, G.hud.sun, e), day: R.light.day + ((day - R.light.day + 100.5) % 1 - .5) * e } : null; }

// ---- Looking up at the Moon over the works, for as long as the key is held.
const L = { p: 0, on: false, yaw: 0, mx: 0, my: 0, px: 0, py: 0 };
function look(on) { on = !!on && G.playing && !G.cine && !G.ui.open; if (on === L.on) return; L.on = on; if (on) { if (L.p <= 0) { L.yaw = calm.matches ? 0 : outlook(); L.px = L.py = 0; } L.mx = G.mx; L.my = G.my; } document.body.classList.toggle('looking', on); G.emit('look', { on }); }
// Turn a little, if that puts more of the player's own buildings under the Moon.
function outlook() { const m = G.map, x0 = F.x, y0 = F.y; if (!m) return 0; let best = 0, most = -1; for (let k = -3; k <= 3; k++) { const a = k * .2, s = Math.sin(a), c = -Math.cos(a); let n = 0; for (let d = 4; d < 72; d += 2) for (let w = -.5; w <= .5; w += .1) { const x = Math.floor(x0 + s * d - c * w * d), y = Math.floor(y0 + c * d + s * w * d), v = m[y * 320 + x] & 127; if (x >= 0 && y >= 0 && x < 320 && y < 320 && v >= 20 && v < 40) n += v === 21 ? .4 : 1; } n *= 1 - Math.abs(k) * .09; if (n > most + 1) { most = n; best = a; } } return best; }
function glance(dt) {
  if (L.on && (G.cine || !G.playing || G.ui.open)) look(false); L.p = calm.matches ? +L.on : clamp(L.p + dt / (L.on ? .35 : -.30), 0, 1); if (L.p <= 0) return; const e = L.on ? out(L.p) : 1 - out(1 - L.p);
  L.px += (clamp((G.mx - L.mx) / innerWidth, -.5, .5) - L.px) * (1 - Math.exp(-5 * dt)); L.py += (clamp((G.my - L.my) / innerHeight, -.5, .5) - L.py) * (1 - Math.exp(-5 * dt)); // the pointer turns the head
  const c = G.r.cam, w = L.yaw, size = moonSize(); setView(blend(playing(), { eye: [c.x - Math.sin(w) * 22, 7, c.y + Math.cos(w) * 22], yaw: w + L.px * .5, pitch: .035 - L.py * .25, fov: .75 }, e)); G.r.moon = moonMix(moonAt(w + .11, size * .94 + .035, size), e);
}

// ---- Knocks. A kick is one push that springs back; a rumble is a shudder that dies away. Neither is ever added to where the camera is.
const K = new Float64Array(6), Q = { t: 0, len: 1, a: 0, s: 0 }, HZ = 2 * Math.PI * 9, ZETA = .35, WD = HZ * Math.sqrt(1 - ZETA * ZETA);
function kick(x, y, amount = .05, down = 0) { if (!sway) return; const l = Math.hypot(x, y) || 1, v = amount * HZ / .635; K[3] += x / l * v; K[4] += y / l * v; K[5] -= (down || (x || y ? 0 : amount)) * HZ / .635; }
function rumble(amount = .4, seconds = .5) { if (amount * amount * .22 * (Q.t / Q.len) ** 2 > amount ** 2 * .22 && Q.t > seconds) return; Q.a = amount; Q.t = Q.len = seconds; }
const wave = (t, k) => Math.sin(t * 69 + k * 2.1) * .5 + Math.sin(t * 47.3 + k * 4.7) * .32 + Math.sin(t * 101.7 + k * 1.3) * .18;
function knocks(dt) {
  const c = G.r.cam, e = Math.exp(-ZETA * HZ * dt), co = Math.cos(WD * dt), si = Math.sin(WD * dt); for (let i = 0; i < 3; i++) { const o = K[i], v = K[i + 3]; K[i] = e * (o * co + (v + ZETA * HZ * o) / WD * si); K[i + 3] = e * (v * co - (HZ * HZ * o + ZETA * HZ * v) / WD * si); }
  let x = K[0], y = K[1], z = K[2]; const free = c.free; if (Q.t > 0) { Q.t = Math.max(0, Q.t - dt); Q.s += dt; const a = Q.a * Q.a * .22 * (Q.t / Q.len) ** 2; x += wave(Q.s, 0) * a; y += wave(Q.s, 5) * a; z += wave(Q.s, 9) * a * .6; }
  const s = sway * clamp(c.dist / 27, .4, 3); if (free) { for (const p of [free.eye, free.at]) { p[0] += x; p[1] += z; p[2] += y; } } else { c.x += x * s; c.y += y * s; c.lift += z * s; }
}

export function cameraFrame(dt, t) {
  const cam = G.r.cam, h = G.hud; cam.free = null; G.r.moon = null; plain = true;
  if (G.playing) {
    follow(dt); Z.d += (Math.log(G.zoom) - Z.d) * (1 - Math.exp(-11 * dt)); Z.b *= Math.exp(-9 * dt); const z = Math.exp(Z.d) * (1 + Z.b); cam.dist = z; trip(dt); cam.tilt = tiltAt(cam.dist); cam.lift = liftAt(cam.dist); cam.fov = .5; glance(dt); if (!G.cine) home(dt); cineFrame(dt, t); if (plain) last = null;
  } else { const a = t / 40000; cam.x = h.px + Math.sin(a) * 9; cam.y = h.py + Math.cos(a * .7) * 5; cam.dist = 30; cam.tilt = .8; cam.lift = 0; cam.fov = .5; }
  G.pose?.(cam, dt, t); knocks(dt);
}
// Close up, looking up and in films the picture is only the picture: badges, bars and marks fade away.
export function bareView(f, N) { cineProps(f); const a = G.cine || L.p > .15 ? 0 : clamp((Math.exp(Z.d) - 8.6) / 2.4, 0, 1) * (R.k < 1 ? ss(.6, 1, R.k) : 1); if (a >= 1 || !G.playing) return; const t = f.table, d = f.data; if (a <= 0) { t[N.mark * 2 + 1] = t[N.bar * 2 + 1] = 0; return; } for (let o = t[N.mark * 2], e = o + t[N.mark * 2 + 1]; o < e; o += 8) d[o + 6] *= a; }
G.cam = { kick, rumble, glide, look, zoom, skip, settle, roll, busy: () => !!(G.cine || L.p > 0 || T.on && !T.out && T.k < 1), looking: () => L.on };
export function wireCamera() {
  swaying(); G.on('setting', e => { if (e.key === 'shake') swaying(); }); calm.addEventListener?.('change', swaying); G.on('begin', settle);
  G.on('impact', e => { const m = G.me; if (e.near > .3) { kick((m?.x ?? 0) - e.x, (m?.z ?? 0) - e.y, .25 * e.near); rumble(.4 * e.near, .5); } }); G.on('felled', e => kick(G.me.x - e.x, G.me.z - e.y, .05));
  G.on('seated', e => { const w = Math.max(e.w || 1, e.h || 1); if (w > 1) kick(0, 0, .015 * w); }); wireCine(); wireArk(); wireEnding();
}
