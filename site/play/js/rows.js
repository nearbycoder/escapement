// A step of the plan as a row ready to stamp: machines shoulder to shoulder, their parts on belts along one side and what they make on a belt along the other.
// Pure, like planner.js. The result is a list of buildings in the shape the simulation keeps a blueprint in.
import { speedOf, yieldOf } from './planner.js';
const ARMS = [108, 110, 111], LONG = 109, POLES = [144, 145], BELTS = [100, 101, 102], COAL = 3;
const handOf = (kind, bon) => { const b = bon?.b || []; return kind === 111 ? 3 + (b[7] || 0) : kind === 107 ? 1 : 1 + (b[6] || 0); };
// The share of its time one arm needs to carry `flows`, [rate a minute, most the other end has room for]: out and back, and a moment for every piece it picks up or lays down.
export const armLoad = (d, kind, bon, flows, piece = 2) => flows.reduce((s, [rate, room]) => { const h = Math.max(1, Math.min(handOf(kind, bon), room)); return s + rate / h * (2 * d.items[kind].speed + 4 + h * piece); }, 0) / 3600;
export const lanePace = (d, belt) => d.items[belt].speed * 56.25;

/* ask: { r recipe, kind machine, n how many, bon, can(kind) whether it can be built, max machines in one row }
   Gives { list, w, h, n machines in this row, rows how many such rows, each output a minute of this row, pace the share of its time the arms can keep a machine busy, feeds [[y, [items]]] the belts to fill, out y of the belt it fills, parts [[kind, n]] }
   or { no } with the reason in a word: pipes, many (too many parts), long (needs long arms), arms. */
export function rowOf(d, { r, kind, n, bon, can = () => true, max = 12 }) {
  const q = d.recipes[r], k = d.items[kind]; if (q.fin.length || q.fout.length) return { no: 'pipes' }; if (q.out.length > 1) return { no: 'many' };
  const burns = !!k.burner, runs = 60 / q.secs * speedOf(d, kind, bon), eats = q.in.map(([i, c]) => [i, c * runs]); if (burns && !eats.some(e => e[0] === COAL)) eats.push([COAL, k.kw * .06 / d.items[COAL].fuel]); if (eats.length > 4) return { no: 'many' };
  const gives = runs * yieldOf(q, q.out[0][0], bon), far = eats.length > 2; if (far && !can(LONG)) return { no: 'long' };
  // The busiest two parts ride the near belt, where the quicker arms are.
  eats.sort((a, b) => b[1] - a[1]); const near = eats.slice(0, 2), off = eats.slice(2), sum = l => l.reduce((s, e) => s + e[1], 0), W = k.w, H = k.h, own = ARMS.filter(can), belts = BELTS.filter(can); if (!own.length || !belts.length) return { no: 'arms' };
  // An arm that carries two parts often stands with one the machine has no room for yet, so it never brings a full hand of either.
  const FULL = .84, speed = speedOf(d, kind, bon), deep = Math.max(2, Math.floor(speed * 1.2 / q.secs) + 1), room = ([i, f], _, l) => { const c = q.in.find(x => x[0] === i), top = c ? c[1] * deep + 1 : 5; return [f, l.length > 1 ? Math.max(c?.[1] || 1, top * .4) : top]; };
  const pick = (flows, most, piece) => { const load = own.map(a => armLoad(d, a, bon, flows, piece)), i = load.findIndex(l => l <= FULL); if (i >= 0) return [own[i], 1, 1]; const j = load.indexOf(Math.min(...load)), c = Math.min(most, Math.ceil(load[j] / FULL)); return [own[j], c, Math.min(1, c * FULL / load[j])]; };
  const lf = far ? armLoad(d, LONG, bon, off.map(room)) : 0, slow = far ? Math.min(W - 1, Math.ceil(lf / FULL)) : 0, [ia, ic, ip] = pick(near.map(room), W - slow), [oa, oc, op] = pick([[gives, 99]], W, 5400 / lanePace(d, belts[belts.length - 1])), pace = Math.min(ip, op, far ? slow * FULL / lf : 1);
  // One pole does for two machines when a tile is free beside their arms. Otherwise the machines stand a tile apart.
  const gap = Math.max(ic + slow, oc) >= W, pole = can(145) && gap ? 145 : 144, step = gap ? W + 1 : W;
  // An arm lays down on one side of a belt only, and each part has one side to itself.
  const load = Math.max(gives, ...eats.map(e => eats.length === 1 || off.length === 1 && e === off[0] ? e[1] / 2 : e[1])), fit = b => Math.max(1, Math.floor(lanePace(d, b) * .8 / (load * pace) + 1e-6)), whole = Math.max(1, Math.ceil(n - 1e-6)), belt = belts.find(b => fit(b) >= Math.min(whole, max)) || belts[belts.length - 1];
  const rows = Math.ceil(whole / Math.min(max, fit(belt))), N = Math.ceil(whole / rows), list = [], put = (kind, x, y, dir, recipe = 0) => list.push({ kind, x, y, d: dir, recipe });
  const y0 = far ? 1 : 0, ya = y0 + 1, ym = ya + 1, yo = ym + H, yb = yo + 1, from = gap && pole === 144 ? 1 : 0, stand = [];
  if (from) for (let i = 0; i <= N; i++) stand.push(i * step); else for (let i = 0; i < N; i += 2) stand.push(i * step + (gap ? W : W - 1));
  const len = Math.max(from + N * step - (gap ? 1 : 0), stand[stand.length - 1] + 1); for (let x = 0; x < len; x++) { if (far) put(belt, x, 0, 1); put(belt, x, y0, 1); put(belt, x, yb, 1); }
  for (let i = 0; i < N; i++) { const x = from + i * step; put(kind, x, ym, 0, r); for (let j = 0; j < ic; j++) put(ia, x + j, ya, 2); for (let j = 0; j < slow; j++) put(LONG, x + ic + j, ya, 2); for (let j = 0; j < oc; j++) put(oa, x + j, yo, 2); }
  for (const x of stand) { put(pole, x, ya, 0); put(pole, x, yo, 0); }
  const parts = new Map(); for (const b of list) parts.set(b.kind, (parts.get(b.kind) || 0) + 1);
  return { list, w: len, h: yb + 1, n: N, rows, each: gives * N * pace, pace, feeds: far ? [[0, off.map(e => e[0])], [y0, near.map(e => e[0])]] : [[y0, near.map(e => e[0])]], out: yb, make: q.out[0][0], kind, belt, parts: [...parts].sort((a, b) => a[0] - b[0]), arms: [ia, ic, slow, oa, oc], loose: gap };
}
// Eight 16-bit numbers a building: what, where, which way, recipe, filter, mode, pace.
export function rowBytes(list) { const v = new DataView(new ArrayBuffer(list.length * 16)); list.forEach((b, i) => [b.kind, b.x, b.y, b.d, b.recipe, 0, 0, 100].forEach((n, j) => v.setUint16(i * 16 + j * 2, n, true))); return new Uint8Array(v.buffer); }
