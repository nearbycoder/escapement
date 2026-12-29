import { G } from './state.js';
import { PLAYER, TAU, instant, unit, tileAt, soilAt, lastSeen, matter, glint, calmly, either } from './fxkit.js';
const { sin, cos, floor, abs, hypot, random, PI, exp } = Math;
// The diver and the ground: prints and a breath of dust under each boot, a skid when he stops hard, a brush with a plant.
const boots = { n: null, x: 0, z: 0, vx: 0, vz: 0, fast: 0, skid: 0, brush: 0 }, NAMES = ['salt', 'sand', 'silt', 'reef'];
const groundAt = (x, z) => { const m = tileAt(x, z); return m >= 20 && m < 40 ? 'metal' : m === 4 ? 'water' : NAMES[G.ground?.[floor(z) * 320 + floor(x)]] || 'sand'; };
function dustAt(x, z, n, vx, vz, size = .07, a = .4) { const c = soilAt(x, z); for (let j = 0; j < n; j++) matter({ x: x + either(.06), y: .04, z: z + either(.06), vx: vx + either(.35), vy: .22 + random() * .3, vz: vz + either(.35), size: size * (.8 + random() * .6), grow: .34, life: .42 + random() * .3, r: c[0], g: c[1], b: c[2], a, drag: .92, drift: .4 }); }
export function stepFrame(dt) {
  const T = instant.t, D = instant.d, o = T[PLAYER * 2]; if (!T[PLAYER * 2 + 1] || G.cine) return; const x = D[o], z = D[o + 2], yaw = D[o + 3], ph = D[o + 8], old = D[o + 4] === 1 && D[o + 5] === 1 && D[o + 6] === 1, walking = old ? ph !== 0 : D[o + 4] > .15, near = G.r.cam.dist < 60;
  const n = floor(ph / PI - (old ? .5 : 0)), fx = sin(yaw), fz = -cos(yaw), was = boots.n; boots.n = n;
  // Each boot as it lands: left on the even count, right on the odd.
  if (was !== null && n !== was && abs(n - was) < 3 && walking && !(G.hud.mine && old)) {
    const side = n & 1 ? 1 : -1, px = x - fz * .10 * side + fx * .07, pz = z + fx * .10 * side + fz * .07, ground = groundAt(px, pz); G.emit('step', { ground, x: px, z: pz });
    if (ground === 'metal') { if (near && random() < .5) glint(px, .24, pz, .35, [1, .85, .6], .1); } else if (ground !== 'water') { G.r.press(px, pz, yaw, .19, .95); if (near) { const soft = ground === 'salt' ? 2 : ground === 'reef' ? 1 : 3; dustAt(px, pz, soft, -fx * .55, -fz * .55); } }
  }
  if (!dt || !near) return; const vx = (x - boots.x) / dt, vz = (z - boots.z) / dt, v = hypot(vx, vz), jump = v > 40; boots.x = x; boots.z = z; if (jump) { boots.vx = boots.vz = boots.fast = 0; return; }
  // A hard stop or a sharp turn throws a little of the seabed forward.
  const k = 1 - exp(-dt * 22), dvx = boots.vx - vx, dvz = boots.vz - vz; if (boots.fast > 4.2 && hypot(dvx, dvz) > boots.fast * .8 && instant.now - boots.skid > .35 && groundAt(x, z) !== 'metal') { boots.skid = instant.now; dustAt(x + boots.vx * .03, z + boots.vz * .03, 6, boots.vx * .42, boots.vz * .42, .10, .46); G.r.press(x + boots.vx * .02, z + boots.vz * .02, Math.atan2(boots.vx, -boots.vz), .26, .6, 1); }
  boots.vx += (vx - boots.vx) * k; boots.vz += (vz - boots.vz) * k; boots.fast = hypot(boots.vx, boots.vz);
  // Riding the fast belt: lines of air behind the boots.
  if (v > 8.5 && groundAt(x, z) === 'metal' && random() < dt * 34 && !calmly()) { const s = either(.2); matter({ shape: 2, x: x - fz * s, y: .28 + random() * .5, z: z + fx * s, vx: vx * .35, vz: vz * .35, size: .02, long: 26, life: .22, r: 1, g: .97, b: .9, a: .30, drag: 1 }); }
  // Past a plant close enough to touch.
  if (v > 1.5 && instant.now - boots.brush > .4) { const g = tileAt(x, z) === 7 || tileAt(x + .5, z) === 7 || tileAt(x - .5, z) === 7 || tileAt(x, z + .5) === 7 || tileAt(x, z - .5) === 7 ? lastSeen(x, z, .62, 60, 63)[0] : null; if (g) { boots.brush = instant.now; G.emit('rustle', { x: g[1], y: g[3] }); for (let j = 0; j < 3; j++) matter({ shape: 1, x: g[1] + either(.3), y: .9 + random() * .6, z: g[3] + either(.3), vx: vx * .2 + either(.5), vy: .5, vz: vz * .2 + either(.5), fall: 2.4, drag: .96, drift: 1.4, spin: either(7), size: .10, life: 1.4, r: .78, g: .25, b: .17 }); } }
}
