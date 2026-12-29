import { G } from './state.js';
import { mix, ease } from './camera.js';
// ---- The works seen from the seabed: low down, past the Ark, with the Moon in front of you. The title stands here, a postcard
// can, and a game that opens behind the title is walked into from here instead of cut to.
const N = 320, calm = matchMedia('(prefers-reduced-motion: reduce)'), still = () => calm.matches || G.opt('motion', true) === false;
// Where to stand for the works now in the engine. The cradle anchors the picture; without one, the busiest ground does.
export function vantage(side = 0) {
  const m = G.map, h = G.hud; let fx, fy, dx = 20, dy = 30, up = 7.5, rise = 5.5, k = 1; const c = h.cradle ? G.e.json(2, h.cradle - 1) : null;
  if (c) { fx = c.x; fy = c.y; } else {
    const S = new Int32Array((N + 1) ** 2), W = 26, H = 18; let best = -1; dx = 17; dy = 37; up = 8.4; rise = 2.7; k = .8; for (let y = 0; y < N; y++) for (let x = 0, r = 0; x < N; x++) { const v = m[y * N + x] & 127; r += v >= 20 && v < 40 ? 1 : 0; S[(y + 1) * (N + 1) + x + 1] = S[y * (N + 1) + x + 1] + r; }
    for (let y = 0; y + H < N; y += 2) for (let x = 0; x + W < N; x += 2) { const n = S[(y + H) * (N + 1) + x + W] - S[y * (N + 1) + x + W] - S[(y + H) * (N + 1) + x] + S[y * (N + 1) + x]; if (n > best) { best = n; fx = x + W * .72; fy = y + H * .5; } }
  }
  // Coral close to the lens would fill the picture, so step along until there is little of it.
  const near = (x, y) => { let n = 0; for (let j = -9; j < 3; j++) for (let i = -5; i < 7; i++) { const v = m[(y + j | 0) * N + (x + i | 0)] & 127; if (v >= 20 || v === 7) n += (v < 20 ? 1 : .4) * (Math.hypot(i, j) < 4 ? 3 : 1); } return n; };
  let ex = 0, ey = 0, low = 1e9; for (const q of [0, -3, 3, -6, 6, -9]) for (const s of [0, 3, 6]) { const x = fx - dx + q, y = fy + dy + s, n = near(x, y) + Math.abs(q) * .8 + s; if (n < low) { low = n; ex = x; ey = y; } }
  const eye = [ex, up, ey], at = [ex + 13 * k + side, up + rise * k, ey - 40 * k]; return { eye, at, fov: .78, aim: Math.atan2(at[0] - ex, ey - at[2]) };
}

let V = null, age = 0, acc = 0, seen = 0, sun = null, H = null, real = 0, K = 0, slow = 0; const F = { eye: [0, 0, 0], at: [0, 0, 0], fov: .8 }, A = { eye: [0, 0, 0], at: [0, 0, 0], fov: .8 }, M = { dir: [0, 0, 0], radius: .17, glow: 1 };
function frame(cam) { const v = V, s = still() ? 0 : Math.sin(age * .07), w = v.aim + .085; for (let i = 0; i < 3; i++) { F.eye[i] = v.eye[i]; F.at[i] = v.at[i]; } F.eye[0] += s * 2.2; F.eye[1] += s * s * .5; F.fov = v.fov; M.dir[0] = Math.sin(w) * .97; M.dir[1] = .25; M.dir[2] = -Math.cos(w) * .97; M.radius = v.moon || .17; cam.x = v.at[0]; cam.y = v.at[2]; cam.dist = 48; cam.free = F; G.r.moon = M; }
// The works turn behind the title, but nothing they do is kept. `gone` is called if this machine cannot carry the picture;
// `rise` climbs here from wherever the camera is.
export function stand(v, { tick = true, gone = null, rise = false } = {}) {
  const r = G.r, up = rise && !still() && r.eye && Math.hypot(r.eye[0] - v.eye[0], r.eye[2] - v.eye[2]) < 150 ? { eye: [...r.eye], at: r.eye.map((q, i) => q + r.fwd[i] * r.cam.dist), fov: r.fov, dist: r.cam.dist } : null;
  V = v; G.bare = true; age = acc = seen = slow = 0; K = 0; G.pose = (cam, dt, t) => {
    age += dt; if (tick) { try { acc += dt * 60; const n = Math.min(3, Math.floor(acc)); acc -= n; if (acc > 3) acc = 0; if (n) G.e.tick(n, 0, 0, 0); G.acc = acc % 1; if (t - seen > 250) { seen = t; G.e.events(); G.refresh(); } } catch { stepOff(); gone?.(); return; } G.simTime = ((G.simTime ?? 0) + dt) % 64; }
    frame(cam); if (up && K < 1) { K = Math.min(1, K + dt / 2.6); const e = ease(K), e2 = ease(Math.max(0, Math.min(1, K * 1.1 - .1))); for (let i = 0; i < 3; i++) { F.eye[i] = mix(up.eye[i], F.eye[i], e); F.at[i] = mix(up.at[i], F.at[i], e2); } F.fov = mix(up.fov, F.fov, e); cam.dist = mix(up.dist, cam.dist, e); if (e < .5) G.r.moon = null; }
    sun = G.hud.sun; if (G.fps > 32) G.slowAt = 0; slow = age > 5 && G.fps < 21 ? slow + dt : 0; if (slow > 3 && gone) { stepOff(); gone(); }
  };
}
export function stepOff() { V = null; G.pose = null; G.bare = false; document.body.classList.remove('arriving'); }
// From here down to where the diver is, without a cut. The light goes from this hour to the game's own on the way.
export function descend() { const D = Math.hypot(F.eye[0] - G.hud.px, F.eye[2] - G.hud.py); if (!V || still() || D > 150) stepOff(); else land(F, 1.5 + D / 90, Math.min(9, D * .1), sun, M, 48); }
export function land(at, secs, over = 0, light = null, moon = null, dist = 0) {
  const from = { eye: at.eye.slice(), at: at.at.slice(), fov: at.fov }, R = moon?.radius, md = moon?.dir.slice(), b = document.body.classList; V = null; K = 0; H = null; b.add('arriving');
  G.pose = (cam, dt) => {
    K = Math.min(1, K + dt / secs); const e = ease(K), h = Math.cos(cam.tilt) * cam.dist, w = cam.yaw || 0; A.eye[0] = cam.x - Math.sin(w) * h; A.eye[1] = cam.lift + Math.sin(cam.tilt) * cam.dist; A.eye[2] = cam.y + Math.cos(w) * h; A.at[0] = cam.x; A.at[1] = cam.lift; A.at[2] = cam.y;
    // The look comes down later than the feet move, so the Ark is passed and not swung at.
    const e2 = ease(Math.max(0, Math.min(1, K * 1.12 - .06))), up = Math.sin(Math.PI * e) * over; for (let i = 0; i < 3; i++) { F.eye[i] = mix(from.eye[i], A.eye[i], e); F.at[i] = mix(from.at[i], A.at[i], e2); } F.eye[1] += up; F.fov = mix(from.fov, cam.fov, e);
    if (light !== null) { if (G.hud !== H) { H = G.hud; real = H.sun; } H.sun = mix(light, real, e); } if (dist) cam.dist = mix(dist, cam.dist, e); const a = G.r.moonAuto; if (md && a) { for (let i = 0; i < 3; i++) M.dir[i] = mix(md[i], a.dir[i], e); M.radius = mix(R, a.radius, e); G.r.moon = M; }
    cam.free = F; if (K > .72 && G.bare) { b.remove('arriving'); G.bare = false; } if (K >= 1) { if (H) H.sun = real; b.remove('arriving'); G.bare = false; cam.free = null; G.r.moon = null; G.pose = null; }
  };
}
