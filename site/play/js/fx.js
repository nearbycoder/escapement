// Small effects read straight from what the renderer was given: nothing extra is asked of the simulation.
const PLAYER = 59, rnd = s => (Math.random() * 2 - 1) * s;

// Boots: a print and a breath of dust each time a leg reaches its full stride.
export function tread(G, f) {
  const o = f.table[PLAYER * 2]; if (!f.table[PLAYER * 2 + 1]) return; const d = f.data, x = d[o], z = d[o + 2], yaw = d[o + 3], n = Math.floor(d[o + 8] / Math.PI - .5), s = G.boots ??= { n };
  if (n === s.n) return; const jump = Math.abs(n - s.n) > 3; s.n = n; if (jump || !d[o + 8] || G.hud.mine) return;
  const side = n & 1 ? 1 : -1, fx = Math.sin(yaw), fz = -Math.cos(yaw), px = x - fz * .10 * side + fx * .06, pz = z + fx * .10 * side + fz * .06, m = (G.map?.[Math.floor(pz) * 320 + Math.floor(px)] ?? 0) & 127;
  if (m >= 20 || m === 4) return; G.r.press(px, pz, yaw, .19, .95); G.onStep?.(m, px, pz);
  for (let j = 0; j < 3; j++) G.r.spark({ x: px + rnd(.06), y: .04, z: pz + rnd(.06), vx: -fx * .5 + rnd(.3), vy: .22 + Math.random() * .25, vz: -fz * .5 + rnd(.3), size: .07, grow: .32, life: .4 + Math.random() * .25, r: .87, g: .81, b: .70, a: .32, drag: .93 });
}
