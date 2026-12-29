import { G } from './state.js';
import { ITEM, STRIDE, TAU, instant, unit, calmly, lastSeen, oreAt, soilAt, puff, chips, sparks, glint, light, matter, hop, shed, heading, either } from './fxkit.js';
import { nudge } from './fxseat.js';
const { sin, cos, exp, abs, floor, hypot, random, atan2, PI } = Math;
// Work by hand: every blow leaves chips and a flinch, the last one brings the thing down, and what it gave hops into the pack.
const WOOD = [.80, .66, .47], BARK = [.50, .39, .29], FROND = [.66, .43, .46], STONE = [.72, .68, .60], CORAL = [.86, .42, .36], TEAL = [.35, .86, .76];
const TREE = [60, 63], REEF = [63, 66], ROCK = [66, 69], ORE = [69, 72]; // where each stands in the model list
const flinches = [], felled = []; let blows = false, falls = false, pops = false;

// ---- One blow. material: 1 wood, 2 stone, 3 ore, 4 a wreck, 5 a building
function hit(x, z, material, left) {
  const me = G.me; if (!me) return; const dx = x - me.x, dz = z - me.z, l = hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, back = atan2(-uz, -ux), px = x - ux * .22, pz = z - uz * .22;
  if (material < 4) { const o = flinches.find(q => q.x === x && q.z === z); if (o) { o.t = 0; o.yaw = heading(ux, uz); } else flinches.push({ x, z, t: 0, yaw: heading(ux, uz), lean: material === 1 ? .15 : material === 2 ? .035 : .02 }); }
  if (material === 1) { chips(px, .48, pz, WOOD, 7, { dir: back, wide: 3.4 }); chips(px, .48, pz, BARK, 4, { dir: back, wide: 4.4, size: .10 }); leaves(x, z, 1.35, 3); puff(px, pz, 2, .28, .15); }
  else if (material === 2) { const reef = lastSeen(x, z, .5, ...REEF).length; chips(px, .30, pz, reef ? CORAL : STONE, 9, { dir: back, wide: 3.6 }); sparks(px, .34, pz, reef ? 0 : 3, { dir: back, wide: 3, out: 2 }); puff(px, pz, 3, .36, .16, reef ? CORAL : STONE); if (reef) glint(px, .4, pz, .5, TEAL, .18); }
  else if (material === 3) { const c = oreAt(x, z); chips(px, .16, pz, c, 9, { dir: back, wide: 3.8, up: 3.1 }); sparks(px, .2, pz, 4, { dir: back, wide: 3, out: 2.2 }); puff(px, pz, 3, .34, .16, c.map(v => v * .5 + .42)); }
  else if (material === 4) { sparks(px, .6, pz, 10, { dir: back, wide: 3, out: 3 }); light(px, .7, pz, 2.6, [1, .7, .4], .9, .2); }
  else { sparks(x, .4, z, 5, { out: 1.8, size: .022, c: [1, .8, .45] }); nudge(x, z); }
  if (left === 0 && material === 3) puff(x, z, 5, .4, .3);
}
function leaves(x, z, y, n, c = FROND) { for (let j = 0; j < n; j++) { const k = .7 + random() * .5; matter({ shape: 1, x: x + either(.35), y: y * (.7 + random() * .5), z: z + either(.35), vx: either(1), vy: .5 + random(), vz: either(1), fall: 3.4, drag: .95, drift: 1.4, spin: either(8), size: .045 + random() * .05, life: 1.1 + random() * .8, r: c[0] * k, g: c[1] * k, b: c[2] * k }); } }
// Plants and rocks lean away from the blow and swing back once past upright.
function flinch(dt) {
  const T = instant.t, D = instant.d; for (let i = flinches.length - 1; i >= 0; i--) { const q = flinches[i]; q.t += dt; if (q.t > .55 || calmly()) { flinches.splice(i, 1); continue; } const lean = q.lean * exp(-q.t * 8.5) * cos(q.t * 20), dip = 1 - .05 * exp(-q.t * 15);
    for (let m = TREE[0]; m < ORE[1]; m++) for (let p = T[m * 2], e = p + T[m * 2 + 1]; p < e; p += STRIDE) if (abs(D[p] - q.x) < .5 && abs(D[p + 2] - q.z) < .5 && D[p + 11] < .5) { D[p + 7] = D[p + 3] - q.yaw; D[p + 3] = q.yaw; D[p + 9] = lean; D[p + 10] *= dip; D[p + 11] = 6; } }
}

// ---- The last blow
function fell(x, z) {
  const me = G.me || { x, z: z + 1 }, yaw = heading(x - me.x, z - me.z), got = lastSeen(x, z, .5, TREE[0], ROCK[1]), p = got[0]; if (!p) { puff(x, z, 6); return; } const m = p[0], own = p[12] === 6 ? p[8] + p[4] - yaw : p[4] - yaw, s = p[11];
  if (m < TREE[1]) { felled.push({ m, x: p[1], z: p[3], own, yaw, s, t: 0, a: .02, w: .55, tall: (G.r.models[m]?.height || 1.8) * s, down: 0 }); leaves(x, z, 1.5, 6); chips(x, .3, z, WOOD, 6, { up: 2 }); }
  else if (m < REEF[1]) { chips(p[1], .25, p[3], CORAL, 12, { up: 3 }); chips(p[1], .25, p[3], TEAL, 5, { up: 3.4, size: .05 }); puff(p[1], p[3], 6, .4, .25, CORAL); for (let j = 0; j < 3; j++) { const q = random() * TAU; shed(m, p[1], .15, p[3], cos(q) * 1.3, 2 + random(), sin(q) * 1.3, { size: s * .36, life: 1.1 }); } glint(p[1], .4, p[3], .9, TEAL, .25); }
  else { chips(p[1], .3, p[3], STONE, 14, { up: 3.2, out: 2.8, size: .09 }); puff(p[1], p[3], 10, .5, .4); for (let j = 0; j < 4; j++) { const q = yaw - PI / 2 + either(1.9), k = .8 + random() * .8; shed(m, p[1] + cos(q) * .15, .25, p[3] + sin(q) * .15, cos(q) * k, 1.6 + random() * 1.4, sin(q) * k, { size: s * (.34 + random() * .2), c: [p[5], p[6], p[7]], life: 1.3 + random() * .5 }); } }
}
// A tree goes over slowly, then all at once; its trunk raises a line of dust, lies a moment, and the sand takes it.
function toppling(dt) {
  for (let i = felled.length - 1; i >= 0; i--) {
    const q = felled[i]; q.t += dt; if (!q.down) { q.w += (1.5 + 13 * sin(q.a)) * dt; q.a += q.w * dt; if (random() < dt * 22) leaves(q.x + sin(q.yaw) * q.tall * .7 * sin(q.a), q.z - cos(q.yaw) * q.tall * .7 * sin(q.a), .3 + q.tall * cos(q.a), 1); }
    else { q.w -= 16 * dt * (q.a < 1.5 ? -1 : 1); q.a += q.w * dt; }
    if (q.a > 1.5) { q.a = 1.5; if (!q.down) { q.down = q.t; thud(q); q.w = calmly() ? 0 : -1.5; } else q.w = 0; }
    const lie = q.down ? q.t - q.down : 0, k = unit((lie - .45) / .4); if (k >= 1) { felled.splice(i, 1); continue; } G.r.extra(q.m, q.x, -k * .22, q.z, q.yaw, 1, 1, 1, q.own, 0, q.a, q.s * (1 - .25 * k), 6);
  }
}
function thud(q) {
  const ux = sin(q.yaw), uz = -cos(q.yaw), c = soilAt(q.x, q.z); for (let j = 0; j < 16; j++) { const k = .15 + j / 16, x = q.x + ux * q.tall * k, z = q.z + uz * q.tall * k, side = j & 1 ? 1 : -1; matter({ x, y: .05, z, vx: -uz * side * (.8 + random()) + either(.3), vy: .2 + random() * .4, vz: ux * side * (.8 + random()) + either(.3), size: .13 + random() * .12, grow: .8, life: .5 + random() * .5, r: c[0], g: c[1], b: c[2], a: .42, drag: .91 }); }
  leaves(q.x + ux * q.tall * .85, q.z + uz * q.tall * .85, .25, 8); chips(q.x + ux * q.tall * .6, .1, q.z + uz * q.tall * .6, BARK, 6, { up: 2.2 }); G.r.press(q.x + ux * q.tall * .55, q.z + uz * q.tall * .55, q.yaw, q.tall * .5, .5, 1); if (q.tall > 1.9) G.cam?.kick?.(0, 0, .03);
}

// ---- What it gave
let streak = 0, last = 0; function give(item, n, x, z) { streak = instant.now - last < 1.2 ? streak + 1 : 0; last = instant.now; for (let j = 0; j < Math.min(3, n || 1); j++) hop(ITEM + item, x + either(.12), .35, z + either(.12), null, { delay: j * .06, up: .75 + random() * .3, ms: 360 }); }

// ---- The torch. While a wreck is being cut there is a bright bead at the seam and a fan of hot metal.
function torch() { const me = G.me; if (!me || me.pose < 2.5 || me.pose > 3.5 || !(me.work > 0)) return; const x = me.x + sin(me.yaw) * .62, z = me.z - cos(me.yaw) * .62, y = .46; if (random() < .8) sparks(x, y, z, 1, { dir: me.yaw + PI / 2, wide: 2.6, out: 2.4, up: 2.4 }); matter({ glow: 1, x, y, z, size: .05 + random() * .05, life: .05, r: .8, g: .92, b: 1, a: .9 }); G.r.glow(x, y, z, 2.4 + random() * .6, .75, .88, 1, .5 + random() * .4); }
function opened({ x, y: z }) {
  puff(x, z, 18, .5, 1.3); chips(x, .8, z, [.50, .36, .24], 16, { out: 3.4, up: 3.6, size: .10 }); chips(x, .8, z, [.80, .60, .30], 8, { out: 2.8, up: 4, size: .07 }); sparks(x, .8, z, 14, { out: 3.4, up: 3.4 });
  for (let j = 0; j < 10; j++) matter({ x: x + either(1), y: .4, z: z + either(.6), vx: either(.5), vy: 1.2 + random(), vz: either(.5), size: .25, grow: .7, life: 1.4 + random(), drift: .8, r: .95, g: .96, b: .97, a: .35, drag: .97 }); light(x, 1.2, z, 5, [.5, .95, .85], 1.2, 1.4); glint(x, 1.5, z, 2.4, TEAL, .5);
}

export function wireHarvest() {
  G.on('blow', e => { blows = true; hit(e.x, e.y, e.a, e.b); }); G.on('felled', e => { falls = true; fell(e.x, e.y); }); G.on('popped', () => { pops = true; }); G.on('core', opened);
  G.on('mined', e => { const tile = blows && falls ? null : G.e.json(3, floor(e.x), floor(e.y)); if (!blows) hit(e.x, e.y, e.a === 1 ? 1 : tile?.ore ? 3 : 2, 1); if (!falls && !tile?.deco && !tile?.ore) fell(e.x, e.y); if (!pops) give(e.a, e.b, e.x, e.y); });
  // Fed by hand, the parts fly in one after another; taken out, they come back the same way.
  const top = q => { const g = lastSeen(q.x, q.y, .3)[0]; return g ? Math.min(1.5, (G.r.models[g[0]]?.height || 1) * .7) : .7; };
  G.on('fed', e => { const y = top(e), k = Math.min(5, Math.ceil(Math.sqrt(e.n || 1))), me = G.me; if (!me) return; for (let j = 0; j < k; j++) hop(ITEM + e.item, me.x, .6, me.z, { x: e.x + either(.15), y, z: e.y + either(.15) }, { delay: j * .055, from: .7, to: .95, ms: 300, up: .8, done: q => { glint(q.x, q.y, q.z, .6); if (!j) nudge(e.x, e.y); } }); });
  G.on('taken', e => { const y = top(e); let n = 0; for (const [i, c] of e.items || []) for (let j = 0; j < Math.min(3, Math.ceil(Math.sqrt(c))) && n < 8; j++) hop(ITEM + i, e.x, y, e.y, null, { delay: n++ * .05, from: 1.1, ms: 330 }); nudge(e.x, e.y); });
  G.on('turned', e => { if (e.ent !== undefined) nudge(e.x, e.y, e.back ? -PI / 2 : PI / 2); });
  // Made by hand: it leaves the bench at his feet for the pack.
  G.on('crafted', e => { const me = G.me; if (me && G.r.cam.dist < 50) hop(ITEM + e.a, me.x + sin(me.yaw) * .45, .35, me.z - cos(me.yaw) * .45, null, { from: .5, to: .6, up: .6, ms: 420 }); });
}
export function harvestFrame(dt) { flinch(dt); toppling(dt); torch(); }
export function harvestClear() { flinches.length = felled.length = 0; }
