import { rnd } from './util.js';
// Small effects read straight from what the renderer was given: nothing extra is asked of the simulation.
const PLAYER = 59;

// Boots: a print and a breath of dust each time a leg reaches its full stride.
function tread(G, f) {
  const o = f.table[PLAYER * 2]; if (!f.table[PLAYER * 2 + 1]) return; const d = f.data, x = d[o], z = d[o + 2], yaw = d[o + 3], n = Math.floor(d[o + 8] / Math.PI - .5), s = G.boots ??= { n };
  if (n === s.n) return; const jump = Math.abs(n - s.n) > 3; s.n = n; if (jump || !d[o + 8] || G.hud.mine) return;
  const side = n & 1 ? 1 : -1, fx = Math.sin(yaw), fz = -Math.cos(yaw), px = x - fz * .10 * side + fx * .06, pz = z + fx * .10 * side + fz * .06, m = (G.map?.[Math.floor(pz) * 320 + Math.floor(px)] ?? 0) & 127;
  if (m >= 20 || m === 4) return; G.r.press(px, pz, yaw, .19, .95); G.onStep?.(m, px, pz);
  for (let j = 0; j < 3; j++) G.r.spark({ x: px + rnd(.06), y: .04, z: pz + rnd(.06), vx: -fx * .5 + rnd(.3), vy: .22 + Math.random() * .25, vz: -fz * .5 + rnd(.3), size: .07, grow: .32, life: .4 + Math.random() * .25, r: .87, g: .81, b: .70, a: .32, drag: .93 });
}

function puff(G, x, y, n, a, w) { for (let j = 0; j < n; j++) G.r.spark({ x: x + rnd(w), y: .1, z: y + rnd(w), vx: rnd(.9), vy: .3 + Math.random() * .4, vz: rnd(.9), size: .16, grow: .45, life: .55 + Math.random() * .3, r: .86, g: .80, b: .70, a: .5 * a, drag: .94 }); }
// Chimney smoke and steam come from what the renderer was given, so nothing extra is asked of the simulation.
const SMOKE = { burner_drill: [.35, 1.3, .3, .28], furnace_stone: [0, 1.7, .32, .5], furnace_steel: [0, 1.9, .35, .5], boiler: [0, 2.1, .5, .75], engine: [0, 2, .85, 1], refinery: [1.1, 3.6, .3, .6], reactor: [0, 3.4, .95, 1] };
let puffT = 0;
function dust(G, dt, f) {
  if (G.ui?.paused?.() || G.r.cam.dist > 85) return; puffT += dt; if (puffT < .13) return; puffT = 0; SMOKE.ids ??= G.d.models.map((n, i) => SMOKE[n] ? [i, SMOKE[n]] : 0).filter(Boolean);
  for (const [id, s] of SMOKE.ids) { const o = f.table[id * 2], n = f.table[id * 2 + 1] / 12; for (let j = 0; j < n; j++) { const p = o + j * 12; if (f.data[p + 7] < .5 || f.data[p + 11] > .5 || Math.random() > Math.min(.5, 26 / n)) continue; const g = s[2]; G.r.spark({ x: f.data[p] + rnd(.08), y: s[1], z: f.data[p + 2] + rnd(.08), vx: .32 + rnd(.1), vy: .75, vz: -.1 + rnd(.1), size: .13, grow: .30, life: 1.9, r: g, g, b: g * 1.02, a: .30 * s[3], drag: .995 }); } }
}

// ---- What the factory announces, in dust and chips
export function wireFx(G) {
  G.on('placed', ({ x, y, a }) => puff(G, x, y, 7, .8, G.item(a) ? Math.max(G.item(a).w, G.item(a).h) / 2 : .5));
  G.on('removed', ({ x, y }) => puff(G, x, y, 6, .7, .5));
  G.on('mined', ({ x, y, a }) => { const c = a === 1 ? [.45, .33, .2] : [.62, .56, .48]; for (let j = 0; j < 7; j++) G.r.spark({ x: x + rnd(.3), y: .3, z: y + rnd(.3), vx: rnd(2.2), vy: 1.6 + Math.random() * 2, vz: rnd(2.2), fall: 9, size: .05 + Math.random() * .05, life: .5, r: c[0], g: c[1], b: c[2] }); });
  G.on('impact', ({ x, y }) => { for (let j = 0; j < 16; j++) { const q = Math.random() * 6.3, s = 1 + Math.random() * 2.4; G.r.spark({ x, y: .2, z: y, vx: Math.cos(q) * s, vy: .6 + Math.random(), vz: Math.sin(q) * s, size: .22, grow: .5, life: .9 + Math.random() * .6, r: .84, g: .79, b: .69, a: .6, drag: .95 }); } });
}
// Every frame, from the lists the renderer is about to draw.
export function fxFrame(G, dt, f) { dust(G, dt, f); if (G.playing) tread(G, f); }
