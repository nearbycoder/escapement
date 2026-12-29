// The arithmetic of flows. Pure functions over the recipe data `d` the simulation hands out: no page, no game state.
// Things are numbers here: 1 to 159 an item, 200 + f a fluid. Rates are per minute, power is kW.
export const FLUID = 200;
export const titleOf = (d, id) => id >= FLUID ? d.fluids[id - FLUID][1] : d.items[id]?.name || '';
const outs = r => r.fout.length ? [...r.out, ...r.fout.map(([f, n]) => [FLUID + f, n])] : r.out, ins = r => r.fin.length ? [...r.in, ...r.fin.map(([f, n]) => [FLUID + f, n])] : r.in;
export { outs as outputs, ins as inputs };

// What comes out of the ground, and what brings it up: a drill at 100% ground, a pumpjack on a 100% seep, a tide pump, a moon catcher.
const DRILLS = [121, 120, 119], RAW = { 202: 122, 201: 135, 10: 148 };
export const isRaw = id => id <= 10 || id === 201 || id === 202;

// Research so far as bonuses. `t` is the simulation's research list, [state, times done, …] for each.
export function bonuses(d, t) {
  const b = Array(40).fill(0), prod = {};
  d.techs.forEach((x, i) => { const n = t?.[i]?.[1] || 0; if (n) x.stat.forEach((s, q) => { const a = x.amount[q] * n; if (s >= 1000) prod[s - 1000] = (prod[s - 1000] || 0) + a; else b[s] += a; }); });
  return { b, prod };
}
// The same order of tests as refresh_mods in build.blood.
const statOf = k => k.class === 6 || k.class === 7 ? 0 : k.class === 9 ? 8 : k.class === 21 ? 20 : k.cats & 2 ? 9 : k.cats & 1 ? 10 : k.cats & 12 ? 11 : 24;
export const speedOf = (d, kind, bon) => { const k = d.items[kind]; return k.speed * (1 + (bon?.b[statOf(k)] || 0) / 100); };
export const powerOf = (d, kind, bon) => { const k = d.items[kind]; return k.burner ? k.kw : k.kw * (1 - (bon?.b[14] || 0) / 100); };
// How much one run of a recipe gives of `id`, free output included.
export const yieldOf = (r, id, bon) => { let n = 0; for (const [o, k] of outs(r)) if (o === id) n += k; return n * (1 + (r.out.length ? bon?.prod[r.out[0][0]] || 0 : 0) / 100); };
// One machine at full speed, items a minute.
export const perMachine = (d, ri, id, kind, bon) => { const r = d.recipes[ri]; return 60 / r.secs * speedOf(d, kind, bon) * yieldOf(r, id, bon); };
const digs = (d, kind, bon) => { const k = d.items[kind]; return k.class === 10 ? k.speed * 60 : speedOf(d, kind, bon) * 60 * (k.class === 21 ? 5 : 1); };

// Every recipe that gives `id`, the sensible first choice first: known before unknown, ordinary before alternate,
// from raw stuff before from by-products (so naphtha comes from a refinery, not from cracking), and a better refinery run before a basic one.
export function makersOf(d, id, known) {
  const score = (r, i) => (known && !known.has(i) ? 1e4 : 0) + (r.alt ? 1e3 : 0) + (r.fin.some(([f]) => !isRaw(FLUID + f)) && id >= FLUID ? 100 : 0) + (id >= FLUID ? 20 * Math.max(0, r.fout.findIndex(([f]) => FLUID + f === id)) - r.fout.length : 0);
  return d.recipes.map((r, i) => [r, i]).filter(([r]) => outs(r).some(([o]) => o === id)).map(([r, i]) => [score(r, i), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[1]);
}
// The machines that can run a recipe, slowest first. `can` says which the player can build.
export const machinesFor = (d, ri, can) => { const c = d.recipes[ri].cat, all = d.items.filter(k => k.class === 8 && k.cats & c).sort((a, b) => a.speed - b.speed || a.id - b.id), ok = can ? all.filter(k => can(k.id)) : all; return (ok.length ? ok : all.slice(0, 1)).map(k => k.id); };
// Turns surplus residue back into naphtha: takes only fluids, and one of them is something another recipe leaves over.
const crackers = d => d.recipes.map((r, i) => i).filter(i => { const r = d.recipes[i]; return !r.in.length && r.fout.length && r.fin.some(([f]) => !isRaw(FLUID + f)) && !r.fout.some(([f]) => r.fin.some(x => x[0] === f)) && r.fout.length === 1 && d.recipes.some(q => q.fout.length > 1 && q.fout.some(x => x[0] === r.fout[0][0])); });

/* What it takes to make every [id, rate] in `want`.
   o: known  Set of recipe ids that are researched (all of them if left out)
      bon    bonuses(), can(kind) whether a building can be built
      alt    {id: recipe} the recipe the player picked
      kind   {recipe: building} and {c123: building} per group, the machine the player picked
      crack  false to leave spare residue alone, drill the building that digs
   Gives rows [{ r, id, rate, kind, n, per, kw, depth, locked, uses, gives }], raw [{ id, rate, kind, n, per, kw }], spare [[id, rate]],
   links [[from row or -id, to row, id, rate]], kw of electricity, burn in MJ a minute, and `endless` if a loop eats all it makes. */
export function makePlan(d, want, o = {}) {
  const { known, bon, can, alt = {}, kind = {} } = o, asked = new Map(); for (const [id, n] of want) if (id && Number.isFinite(n) && n > 0) asked.set(id, (asked.get(id) || 0) + n);
  const pick = new Map(), order = [], crack = o.crack === false ? [] : crackers(d).filter(i => !known || known.has(i));
  const choose = id => {
    if (pick.has(id)) return; if (isRaw(id)) { pick.set(id, 0); return; }
    const list = makersOf(d, id, known), own = alt[id]; let r = own && list.includes(own) ? own : list[0] || 0;
    pick.set(id, r); if (r) { order.push(id); for (const [i] of ins(d.recipes[r])) choose(i); }
  };
  for (const id of asked.keys()) choose(id);
  const active = crack.filter(c => { const q = d.recipes[c]; const r = pick.get(FLUID + q.fout[0][0]); return r && r !== c && outs(d.recipes[r]).some(([i]) => q.fin.some(([f]) => FLUID + f === i)); });
  for (const c of active) for (const [i] of ins(d.recipes[c])) if (isRaw(i)) choose(i);
  // How far each thing is from what was asked, at the longest: working outward in that order settles a plan without loops in one pass.
  const depth = new Map(), walk = (id, at, path) => { if (path.has(id) || (depth.get(id) ?? -1) >= at) return; depth.set(id, at); const r = pick.get(id); if (r) { path.add(id); for (const [i] of ins(d.recipes[r])) walk(i, at + 1, path); path.delete(id); } }; for (const id of asked.keys()) walk(id, 0, new Set());
  // By-products come first from whatever already runs: go round until every need is met by its chosen recipe after taking what the others leave.
  // A cracker is only ever given what is left over, so what it takes is never a reason to run the refinery harder.
  const runs = new Map(), used = new Map(), made = new Map(); const tally = () => { used.clear(); made.clear(); for (const [r, n] of runs) { const q = d.recipes[r]; for (const [i, k] of ins(q)) used.set(i, (used.get(i) || 0) + n * k); for (const [i] of outs(q)) made.set(i, (made.get(i) || 0) + n * yieldOf(q, i, bon)); } };
  const steps = [...new Set(order.map(id => pick.get(id)))].map(r => { const ids = order.filter(id => pick.get(id) === r); return [r, ids, Math.max(...ids.map(id => depth.get(id)))]; }).sort((a, b) => a[2] - b[2]); let top = 0; let endless = false, move = 1; const set = (r, n) => { const was = runs.get(r) || 0; if (n > 1e-12) runs.set(r, n); else { runs.delete(r); n = 0; } top = Math.max(top, n); if (n !== was) move = Math.max(move, Math.abs(n - was) / Math.max(n, was, top * 1e-5)); };
  for (let pass = 0; move > 1e-10; pass++) {
    move = 0; if (pass > 600) { endless = true; break; }
    for (const c of active) { tally(); let n = Infinity; for (const [f, k] of d.recipes[c].fin) if (!isRaw(FLUID + f)) n = Math.min(n, ((made.get(FLUID + f) || 0) - (used.get(FLUID + f) || 0) - (asked.get(FLUID + f) || 0)) / k + (runs.get(c) || 0)); set(c, n); }
    for (const [r, ids] of steps) { tally(); let n = 0; for (const id of ids) { const y = yieldOf(d.recipes[r], id, bon); let use = used.get(id) || 0; for (const c of active) if (c !== r) use -= (runs.get(c) || 0) * (ins(d.recipes[c]).find(x => x[0] === id)?.[1] || 0); n = Math.max(n, ((asked.get(id) || 0) + use - (made.get(id) || 0)) / y + (runs.get(r) || 0)); } set(r, n); }
    if (![...runs.values()].every(n => n < 1e30)) { endless = true; break; }
  }
  tally();
  const rows = []; let kw = 0, burn = 0;
  for (const [r, n] of runs) {
    if (n <= 1e-12) continue; const q = d.recipes[r], here = order.filter(i => pick.get(i) === r), id = here.sort((a, b) => depth.get(a) - depth.get(b))[0] ?? FLUID + q.fout[0][0], list = machinesFor(d, r, can), k = list.includes(kind[r]) ? kind[r] : list.includes(kind['c' + q.cat]) ? kind['c' + q.cat] : list[list.length - 1];
    const per = perMachine(d, r, id, k, bon), rate = n * yieldOf(q, id, bon), m = n / (60 / q.secs * speedOf(d, k, bon)), w = powerOf(d, k, bon) * m; if (d.items[k].burner) burn += w * .06; else kw += w;
    rows.push({ r, id, rate, kind: k, n: m, per, kw: w, burner: !!d.items[k].burner, depth: depth.get(id) ?? 1, locked: !!known && !known.has(r), cracks: active.includes(r), uses: ins(q).map(([i, c]) => [i, n * c]), gives: outs(q).map(([i]) => [i, n * yieldOf(q, i, bon)]) });
  }
  rows.sort((a, b) => a.depth - b.depth || a.id - b.id);
  const raw = [], spare = []; for (const [id, r] of pick) if (!r) { const n = (used.get(id) || 0) + (asked.get(id) || 0) - (made.get(id) || 0); if (n <= 1e-9) continue; const k = RAW[id] || (id > 1 && id < 10 ? o.drill || DRILLS.find(x => !can || can(x)) || 119 : 0), m = k ? n / digs(d, k, bon) : 0, w = k ? powerOf(d, k, bon) * m : 0; if (k && d.items[k].burner) burn += w * .06; else kw += w; raw.push({ id, rate: n, kind: k, n: m, per: k ? digs(d, k, bon) : 0, kw: w, depth: depth.get(id) ?? 1 }); }
  for (const [id, n] of made) { const left = n - (used.get(id) || 0) - (asked.get(id) || 0); if (left > Math.max(1e-6, n * 1e-7)) spare.push([id, left]); }
  raw.sort((a, b) => a.id - b.id);
  const from = new Map(); rows.forEach((w, i) => w.gives.forEach(([id, n]) => { if (!from.has(id)) from.set(id, []); from.get(id).push([i, n]); })); for (const w of raw) { if (!from.has(w.id)) from.set(w.id, []); from.get(w.id).push([-w.id, w.rate]); }
  const links = []; rows.forEach((w, i) => w.uses.forEach(([id, n]) => { const s = from.get(id) || [], all = s.reduce((a, x) => a + x[1], 0) || 1; for (const [f, m] of s) links.push([f, i, id, n * m / all]); }));
  return { rows, raw, spare, links, kw, burn, endless };
}

// ---- Building it
// What is still missing once the player's machines are counted. `have(row)` gives { n, rate }: how many are set to this and what they can make.
export const stillShort = (w, h) => { const left = w.rate - (h?.rate || 0); return left <= w.rate * 1e-6 ? 0 : Math.max(1, Math.ceil(left / w.per - 1e-6)); };
// Everything a list of [item, n] takes to craft beyond what is carried: machines first, then the parts for the ones that are short.
export function shopping(d, list, inv = {}, known) {
  const left = { ...inv }, out = []; for (const [id, n] of list) { const have = Math.min(n, left[id] || 0); left[id] = (left[id] || 0) - have; out.push({ id, n, have, parts: [] }); }
  const need = new Map(); for (const w of out) { const short = w.n - w.have; if (short <= 0) continue; const r = makersOf(d, w.id, known)[0]; if (!r) continue; const q = d.recipes[r], y = yieldOf(q, w.id); for (const [i, k] of q.in) { const c = Math.ceil(short / y) * k; w.parts.push([i, c]); need.set(i, (need.get(i) || 0) + c); } }
  return { items: out, parts: [...need].map(([id, n]) => ({ id, n, have: Math.min(n, left[id] || 0) })).sort((a, b) => a.id - b.id) };
}
// Belts for a flow: lanes of this belt, two to a belt.
export const lanesFor = (d, rate, belt = 100) => rate / (d.items[belt].speed * 56.25);

// ---- Why is it slow?
const SHARE = { 1: 'work', 7: 'power', 4: 'power', 5: 'fuel', 2: 'wait', 8: 'wait', 3: 'full', 6: 'setup', 9: 'ore', 10: 'wrong', 0: 'idle' };
// Splits a machine's time: `use` is its measured share of time working, the rest goes to whatever it was last seen stopped by.
export function shares(m) { const o = { work: Math.min(1, m.use), wait: 0, full: 0, power: 0, fuel: 0, setup: 0, ore: 0, wrong: 0, idle: 0 }, rest = 1 - o.work; if (m.seen) { let t = 0; for (const k in m.seen) if (k !== 'work') t += m.seen[k]; if (t > 0) { for (const k in m.seen) if (k !== 'work') o[k] += rest * m.seen[k] / t; return o; } } const k = SHARE[m.status]; if (k && k !== 'work') o[k] += rest; else o.idle += m.status === 1 ? rest : 0; return o; }
// What a set of machines would eat of `id` a minute if they never had to wait for it. One whose own output is full asks for nothing meanwhile.
const appetite = (l, id) => l.reduce((s, m) => { const n = m.need?.find(x => x[0] === id)?.[1]; if (!n) return s; const q = shares(m); return s + n * Math.min(1, q.work + q.wait); }, 0);
/* Walks from a slow thing to what holds it up. ask(id) gives { makers, users }, each [{ i, kind, status, x, y, use, miss, full, made, seen, need: [[id, rate at full speed]…] }].
   Gives a chain of { id, want, cap, made, n, busy, share, say, miss, also, more, at }. `say` is one word:
   none nothing makes it, flat all of them are busy, waits for `miss`, stuck made but not arriving, glut made faster than it is taken away, power, fuel, setup no recipe, ore bare ground, wrong the wrong fluid, enough nothing is short of it. */
export function traceCause(d, ask, id, want = 0, deep = 12) {
  const chain = [], seen = new Set();
  while (id && !seen.has(id) && chain.length < deep) {
    seen.add(id); const { makers: mk, users: U } = ask(id), cap = mk.reduce((s, m) => s + (m.full || 0), 0), made = mk.reduce((s, m) => s + (m.made || 0), 0);
    const asks = appetite(U, id), goal = want || asks, hungry = U.filter(m => m.miss === id && (m.status === 2 || m.status === 8)), c = { id, want: goal, cap, made, n: mk.length, busy: 0, share: {}, miss: 0, also: [], more: 0, at: [] }; chain.push(c);
    if (!mk.length) { c.say = 'none'; break; }
    const w = m => m.full || 1, all = mk.reduce((s, m) => s + w(m), 0); for (const m of mk) { const q = shares(m); for (const k in q) c.share[k] = (c.share[k] || 0) + q[k] * w(m) / all; } c.busy = c.share.work;
    const by = k => mk.map(m => [shares(m)[k], m]).filter(x => x[0] > .02).sort((a, b) => b[0] - a[0]).map(x => x[1]), top = ['wait', 'full', 'power', 'fuel', 'setup', 'ore', 'wrong'].map(k => [c.share[k] || 0, k]).sort((a, b) => b[0] - a[0])[0];
    const per = cap / mk.length || 1, short = goal > cap * 1.02; if (short) c.more = Math.max(1, Math.ceil((goal - cap) / per - 1e-6));
    if (c.busy >= .85 || top[0] < .08) { c.say = short || hungry.length ? 'flat' : 'enough'; c.at = mk.slice(); if (c.say === 'flat' && !c.more) c.more = 1; break; }
    if (top[1] === 'full') { if (hungry.length > U.length * .1 && hungry.length) { c.say = 'stuck'; c.at = by('full'); c.to = hungry; } else { c.say = goal > made * 1.05 && want ? 'glut' : 'enough'; c.at = by('full'); } break; }
    c.at = by(top[1]); if (top[1] !== 'wait') { c.say = top[1]; break; }
    const lack = new Map(); for (const m of c.at) if (m.miss) lack.set(m.miss, (lack.get(m.miss) || 0) + shares(m).wait * w(m)); const list = [...lack].sort((a, b) => b[1] - a[1]); if (!list.length) { c.say = 'waits'; break; }
    c.say = 'waits'; c.miss = list[0][0]; c.also = list.slice(1).map(x => x[0]);
    // The next link needs what this one would eat at the pace wanted of it, and what everything else eats at full speed.
    const mine = appetite(mk, c.miss), every = appetite(ask(c.miss).users, c.miss); want = every - mine + mine * (goal && cap ? Math.min(1, goal / cap) : 1); id = c.miss;
  }
  return chain;
}

// ---- Reading a list of complications: [{ i, v, n, f }] nearest first, unearned only.
export const nearestFeats = (feats, live) => live.map(([on, v], i) => ({ i, on, v: Math.min(v, feats[i].n), n: feats[i].n, f: Math.min(1, v / feats[i].n) })).filter(q => !q.on).sort((a, b) => b.f - a.f || a.n - b.n || a.i - b.i);
// Round axis steps: 1, 2 or 5 times a power of ten, `n` or fewer of them to reach past `max`.
export function roundSteps(max, n = 4, whole = true) { if (!(max > 0)) max = 1; let p = Math.pow(10, Math.floor(Math.log10(max / n))); let s = p; for (const k of [1, 2, 5, 10]) { s = p * k; if (s * n >= max * .999) break; } if (whole && s < 1) s = 1; const o = []; for (let v = 0; ; v += s) { o.push(+v.toPrecision(12)); if (v >= max * .999) break; } return o; }

// ---- Night
// The sun as machines.blood has it: seven minutes a day, 0 to 1.
export const DAY = 25200, daylight = tick => Math.max(0, Math.min(1, (Math.cos(tick / DAY * Math.PI * 2) * .5 + .5) * 2.2 - .25));
// The next stretch in which panels giving `sun` kW at noon and `rest` kW of other generators fall short of `want`: { from, to } in ticks from now, and the energy it asks for in kJ. Null when they never do.
export function nightAhead(tick, want, sun, rest) { let from = -1, need = 0; for (let t = 0; t < DAY * 2; t += 60) { const lack = want - rest - sun * daylight(tick + t); if (lack > .5) { if (from < 0) from = t; need += lack; } else if (from >= 0) return { from, to: t, need }; if (from >= 0 && t - from >= DAY) return { from, to: from + DAY, need, all: true }; } return null; }
