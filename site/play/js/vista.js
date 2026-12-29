import { G } from './state.js';
import { ease, blend, towards, setView, moonAt, moonMix, release } from './camera.js';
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
  const eye = [ex, up, ey], at = [ex + 13 * k + side, up + rise * k, ey - 40 * k]; return towards(eye, at, .78);
}

let up = false, age = 0, acc = 0, seen = 0, slow = 0;
// The works turn behind the title, but nothing they do is kept. `gone` is called if this machine cannot carry the picture;
// `rise` climbs here from wherever the camera is.
export function stand(v, { gone = null, rise = false } = {}) {
  const r = G.r, e = r.eye, from = rise && !still() && e && Math.hypot(e[0] - v.eye[0], e[2] - v.eye[2]) < 150 ? towards([...e], e.map((q, i) => q + r.fwd[i] * 10), r.fov) : null; let k = from ? 0 : 1;
  // In a narrow window the Moon goes up into the corner, clear of the words.
  up = G.bare = true; age = acc = seen = slow = 0; G.pose = (cam, dt, t) => {
    age += dt; try { acc += dt * 60; const n = Math.min(3, Math.floor(acc)); acc -= n; if (acc > 3) acc = 0; if (n) G.e.tick(n, 0, 0, 0); G.acc = acc % 1; if (t - seen > 250) { seen = t; G.e.events(); G.refresh(); } } catch { stepOff(); gone?.(); return; } G.simTime = ((G.simTime ?? 0) + dt) % 64; G.light = { sun: G.hud.sun, day: G.hud.tick / 25200 };
    const s = still() ? 0 : Math.sin(age * .07), at = { ...v, eye: [v.eye[0] + s * 2.2, v.eye[1] + s * s * .5, v.eye[2]], yaw: v.yaw - s * .05 }, n = Math.min(1, Math.max(0, 2.7 - 2 * innerWidth / innerHeight)), moon = moonAt(v.yaw + .085 + n * .125, .252 + n * .12, .17 - n * .045); if (k < 1) k = Math.min(1, k + dt / 2.6); const e = ease(k); setView(k < 1 ? blend(from, at, e) : at); G.r.moon = k < 1 ? moonMix(moon, e) : moon; cam.x = at.eye[0]; cam.y = at.eye[2] - 30; cam.dist = 48;
    if (G.fps > 32) G.slowAt = 0; slow = age > 5 && G.fps < 21 ? slow + dt : 0; if (slow > 3 && gone) { stepOff(); gone(); }
  };
}
export function stepOff() { up = false; G.pose = G.light = null; G.bare = false; document.body.classList.remove('arriving'); }
// From here down to where the diver is, without a cut. The light goes from this hour to the game's own on the way.
export function descend() { const e = G.r.eye, D = e ? Math.hypot(e[0] - G.hud.px, e[2] - G.hud.py) : 1e9; if (!up || still() || D > 150) stepOff(); else land(1500 + D * 11); }
export function land(ms) { const b = document.body.classList; up = false; G.pose = null; release(ms); b.add('arriving'); setTimeout(() => { G.bare = false; b.remove('arriving'); b.add('arrive'); setTimeout(() => b.remove('arrive'), 1400); }, still() ? 0 : ms * .7); }
