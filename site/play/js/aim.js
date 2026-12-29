import { $ } from './util.js';
import { G } from './state.js';
// What the pointer is on, and how the diver gets there. Two answers: the bare ground (for placing), and the thing itself, anywhere on its height.
const N = 320, MODEL = k => /^belt/.test(k) ? 'belt_straight' : /^tunnel/.test(k) ? 'tunnel_in' : k === 'pipe' ? 'pipe_x' : k === 'inserter_fast' ? 'inserter' : k;
let memo = new Map(), tall = null, tallOf = null;
// One tile, asked of the simulation once a frame at most.
export function tileAt(x, y) { if (x < 0 || y < 0 || x >= N || y >= N) return null; const k = y * N + x; let t = memo.get(k); if (t === undefined) memo.set(k, t = G.e.json(3, x, y)); return t; }
export const forget = () => memo.clear();
// The same scatter the simulation draws plants and rocks with, so the pointer meets the trunk where it stands.
const M = (1n << 64n) - 1n, bits = new Map();
function jitter(x, y, s) { const k = (y * N + x) * 64 + s; let v = bits.get(k); if (v !== undefined) return v; let h = (BigInt(x) * 0x9E3779B97F4A7C15n & M) ^ (BigInt(y) * 0xC2B2AE3D27D4EB4Fn & M) ^ BigInt(s); h ^= h >> 29n; h = h * 0xBF58476D1CE4E5B9n & M; h ^= h >> 32n; v = Number(h % 65536n) / 65535; if (bits.size > 9000) bits.clear(); bits.set(k, v); return v; }
function heights() { if (tallOf === G.r.models) return; tallOf = G.r.models; const by = {}; for (const m of tallOf) if (m) by[m.name] = m.height; tall = { kind: G.d.items.map(i => i.class ? Math.min(i.class === 23 ? .4 : 3, (by[MODEL(i.key)] ?? 1.4) * .9) : 0), deco: [0, 1, 2, 3].map(i => by['tree_' + i] ?? 2).concat([1, 2, 3].map(i => by['coral_' + i] ?? .9), [1, 2, 3].map(i => by['rock_' + i] ?? .7)) }; }
const THIN = { 19: .3, 22: .3 }; // poles and lamps: do not hide what stands behind them

const A = [0, 0], B = [0, 0];
function ray(mx, my) { const c = $('view'), nx = mx / c.clientWidth * 2 - 1, ny = 1 - my / c.clientHeight * 2, p = G.r.pick(nx, ny), q = G.r.pick(nx, ny, 1); A[0] = p[0]; A[1] = p[1]; B[0] = q[0] - p[0]; B[1] = q[1] - p[1]; }
// The first thing the line of sight meets: { is: 'ent' | 'wreck' | 'tree' | 'coral' | 'rock' | 'ore' | '', x, y, t }.
export function pointAt(mx, my) {
  heights(); ray(mx, my); let best = null, near = 9;
  for (let h = 3; h > -.01; h -= .15) {
    const x = A[0] + B[0] * h, y = A[1] + B[1] * h, tx = Math.floor(x), ty = Math.floor(y), t = tileAt(tx, ty); if (!t) continue;
    if (t.ent && h <= tall.kind[t.kind]) { const r = THIN[G.item(t.kind).class]; if (!r || h < .3 || Math.hypot(x - tx - .5, y - ty - .5) < r + .1 && G.item(t.kind).w < 2 || G.item(t.kind).w > 1) return best && near < .32 ? best : { is: 'ent', x: tx, y: ty, t }; }
    if (t.wreck && h < 1.5) return best || { is: 'wreck', x: tx, y: ty, t };
    // Plants and rocks have no straight sides: the nearest one the line passes close to wins.
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const q = tileAt(tx + i, ty + j), d = q?.deco; if (!d || q.ent) continue; const a = jitter(tx + i, ty + j, 13), s = d < 4 ? .85 + .4 * a : .75 + .45 * a; if (h > tall.deco[d] * s) continue;
      const w = Math.hypot(x - tx - i - .5 - (a - .5) * .4, y - ty - j - .5 - (jitter(tx + i, ty + j, 31) - .5) * .4) / (d < 4 ? .52 : .62); if (w < 1 && w < near) { near = w; best = { is: d < 4 ? 'tree' : d < 7 ? 'coral' : 'rock', x: tx + i, y: ty + j, t: q }; }
    }
  }
  const x = Math.floor(A[0]), y = Math.floor(A[1]), t = tileAt(x, y); return best || { is: t?.ore && !t.ent ? 'ore' : '', x, y, t: t || {} };
}
export function aimMouse() { ray(G.mx, G.my); G.wx = A[0]; G.wy = A[1]; G.tx = Math.floor(A[0]); G.ty = Math.floor(A[1]); }
export const digs = p => !!p && (p.is === 'tree' || p.is === 'coral' || p.is === 'rock' || (p.is === 'ore' && p.t.ore !== 200) || (p.is === 'wreck' && !p.t.open));

// ---- Finding a way on foot
const R = 26, S = R * 2 + 1, cost = new Float32Array(S * S), from = new Int32Array(S * S), WALK = new Set([1, 2, 3, 4, 11, 12, 19, 22, 23]);
const open = v => { v &= 127; return v >= 40 ? false : v >= 20 ? WALK.has(v - 20) : v < 4 || v >= 7; };
const free = (x, y) => x > 3 && y > 3 && x < N - 4 && y < N - 4 && open(G.map[y * N + x]);
// Straight line on foot, with room for shoulders.
export function walkable(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .2), r = .28; for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (!free(Math.floor(x - r), Math.floor(y - r)) || !free(Math.floor(x + r), Math.floor(y - r)) || !free(Math.floor(x - r), Math.floor(y + r)) || !free(Math.floor(x + r), Math.floor(y + r))) return false; } return true; }
// The way to within `ring` of a spot (or of a box w by h), as points to walk to in turn. Null when there is none nearby.
export function wayTo(px, py, x, y, ring, w = 0, h = 0) {
  const ox = Math.floor(px) - R, oy = Math.floor(py) - R; cost.fill(1e9); from.fill(-1); const heap = [[0, R * S + R]]; cost[R * S + R] = 0; let end = -1; const off = (a, b) => Math.hypot(Math.max(x - a, 0, a - x - w), Math.max(y - b, 0, b - y - h));
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }, pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  while (heap.length) {
    const [, k] = pop(), cx = k % S, cy = k / S | 0, wx = ox + cx, wy = oy + cy; if (off(wx + .5, wy + .5) <= ring) { end = k; break; }
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { if (!i && !j) continue; const nx = cx + i, ny = cy + j, q = ny * S + nx; if (nx < 0 || ny < 0 || nx >= S || ny >= S || !free(wx + i, wy + j) || (i && j && (!free(wx + i, wy) || !free(wx, wy + j)))) continue; const c = cost[k] + (i && j ? 1.415 : 1); if (c < cost[q] - 1e-4) { cost[q] = c; from[q] = k; push([c + off(wx + i + .5, wy + j + .5), q]); } }
  }
  if (end < 0) return null; const p = []; for (let k = end; k !== -1 && k !== R * S + R; k = from[k]) p.unshift([ox + k % S + .5, oy + (k / S | 0) + .5]); return p;
}
