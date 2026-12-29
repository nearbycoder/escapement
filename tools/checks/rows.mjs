// A row taken from the planner is stamped into the real simulation, fed and powered: it has to make what the plan says it makes.
import fs from 'fs'; import assert from 'assert'; import { Engine } from '../../site/play/js/engine.js'; import { rowOf, rowBytes } from '../../site/play/js/rows.js'; import { bonuses } from '../../site/play/js/planner.js';
const bin = fs.readFileSync(new URL('../../site/play/escapement.wasm', import.meta.url)), e = await Engine.load(bin); e.start(7); const d = e.json(0), id = k => d.items.findIndex(i => i.key === k);
// Stands the row in open ground with chests at the head of every belt, a chest at the end of the last one, and sunlight.
function field(tech) {
  e.start(7); if (tech) e.do(90, 0); else for (const k of ['blueprint', ...EARLY]) e.do(90, 5, d.techs.findIndex(t => t.key === k)); for (let i = 1; i < 160; i++) e.do(90, 1, i, 60000); e.do(90, 3, 6000);
  const free = (x, y, w, h) => { for (let j = 0; j < h; j += 9) for (let i = 0; i < w; i += 9) if (e.json(12, 150, Math.min(x + i, x + w - 9) | Math.min(y + j, y + h - 9) << 9)?.code) return false; return true; };
  for (let y = 4; y < 270; y += 3) for (let x = 4; x < 270; x += 3) if (free(x, y, 64, 45)) return [x, y]; return null;
}
const EARLY = d.techs.filter(t => !t.stat.length).map(t => t.key);
export function trial(r, kind, n, spot, bon, can, secs = 120) {
  const w = rowOf(d, { r, kind, n, bon, can }); if (w.no) return w; const [X, Y] = spot, L = [], put = (k, x, y, dir = 0, filter = 0) => { L.push({ kind: k, x, y, d: dir, recipe: 0, filter }); }, chests = [];
  const ox = 14, oy = 8, belt = w.belt, st = id('inserter_stack'), box = id('chest_steel'), head = [];
  // Each feed comes in on a belt of its own, loaded from both sides.
  w.feeds.forEach(([y, items], q) => {
    const up = q === 0 && w.feeds.length > 1, x = up ? ox - 1 : ox - 7, end = oy + y, at = j => up ? end - 7 + j : end + 7 - j; for (let i = x; i < ox; i++) put(belt, i, end, 1); for (let j = 0; j < 7; j++) put(belt, x, at(j), up ? 2 : 0);
    for (let j = 0; j < 5; j++) for (const s of [-1, 1]) { put(st, x + s, at(j), s < 0 ? 1 : 3); put(box, x + 2 * s, at(j)); chests.push([X + x + 2 * s, Y + at(j), items[s < 0 ? 0 : items.length - 1]]); }
  });
  for (let j = 0; j < 8; j++) put(belt, ox + w.w + j, oy + w.out, 1); for (let j = 1; j < 8; j++) { put(st, ox + w.w + j, oy + w.out - 1, 0); put(box, ox + w.w + j, oy + w.out - 2); }
  for (let row = 0; row < 6; row++) for (let i = 0; i < 20; i++) put(141, i * 3, 24 + row * 3 + (row > 2 ? 2 : 0)); for (let i = 0; i < 4; i++) put(146, 6 + i * 16, 33); for (const [x, y] of [[ox - 10, 17], [ox - 10, 5], [ox + w.w + 9, 20], [ox + w.w + 9, 5], [ox + 4, 20], [ox + 4, 5]]) put(146, x, y);
  assert.equal(e.clip(rowBytes(w.list)), w.list.length); e.do(6, X + ox, Y + oy); const miss = e.json(1).ghosts; const bytes = rowBytes(L), v = new DataView(bytes.buffer); L.forEach((b, i) => v.setUint16(i * 16 + 10, b.filter || 0, true)); e.clip(bytes); e.do(6, X, Y);
  for (const [x, y, item] of chests) { const o = e.json(3, x, y); if (o?.ent) e.do(30, o.ent - 1, item, 4800); } const top = () => { for (const [x, y, item] of chests) { const o = e.json(3, x, y); if (o?.ent) e.do(30, o.ent - 1, item, 4800); } };
  let made = 0; for (let s = 0; s < secs; s += 10) { e.tick(600, 0, 0, 0); if (s % 40 === 0) top(); e.do(90, 3, 6000); } const j = e.json(5), row = j.rate.find(q => q[0] === w.make);
  const got = row?.[1] || 0, use = w.list.filter(b => b.recipe).map(b => { const o = e.json(3, X + ox + b.x, Y + oy + b.y); return o?.ent ? e.json(2, o.ent - 1).use : 0; }), why = w.list.filter(b => b.recipe || process.argv[2] && b.kind < 112 && b.kind > 106).slice(0, 14).map(b => { const o = e.json(3, X + ox + b.x, Y + oy + b.y), q = o?.ent && e.json(2, o.ent - 1); return q ? d.items[b.kind].key.slice(0, 12) + ':' + q.status + '/' + (q.use * 100 | 0) + (q.why?.[0] ? '<' + q.why[0] : '') : '?'; }).join(' '); e.do(2, X, Y, X + 63, Y + 44); return { ...w, got, busy: use.reduce((a, b) => a + b, 0) / use.length, why, ghosts: miss, power: j.power };
}
const bon0 = () => bonuses(d, e.json(4)); const rec = k => d.recipes.findIndex(r => r.key === k), t0 = Date.now(), rowsOf = process.env.TECH === '1';
const spot = field(rowsOf), bon = bon0(), known = new Set(e.json(7).map(q => q[0])); let bad = 0, tried = 0; const LIST = process.argv[2] ? [[process.argv[2], process.argv[3], +process.argv[4] || 4]] : d.recipes.flatMap((q, i) => known.has(i) && q.in.length && !q.fin.length && !q.fout.length && (q.out[0][0] < 100 || q.out[0][0] === 108) ? d.items.filter(k => k.class === 8 && k.cats & q.cat).map(k => [q.key, k.key, 4]) : []);
for (const [k, m, n] of LIST) { const w = trial(rec(k), id(m), n, spot, bon); if (w.no) continue; tried++; let f = w.busy / w.pace; if (f < .97) { Object.assign(w, trial(rec(k), id(m), n, spot, bon, undefined, 300)); f = w.busy / w.pace; } if (f < .92) { bad++; console.log(k.padEnd(16), m.padEnd(14), w.n + 'x' + w.rows, 'plan', w.each.toFixed(1), 'got', w.got, 'busy', f.toFixed(2), 'arms', w.arms.join(), 'belt', w.belt, w.feeds.map(q => q[1].length).join('+'), 'secs', d.recipes[rec(k)].secs, JSON.stringify(d.recipes[rec(k)].in), w.why || ''); } }
assert(tried && !bad, `${bad} of ${tried} rows make less than the planner says`); console.log('row checks pass', tried, 'rows make what the planner says');
