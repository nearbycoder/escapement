// Builds the works anyone can visit, site/play/works.esc: every kind of machine, all seven dials, and an Ark a few loads short of leaving.
// Parts and a levelled site are granted; everything standing on it obeys the rules of the game. Speeds are worked out backwards from
// what the observatories read, a little more at every step up, so nothing waits. Then it is run for an hour and must still be busy.
//   node tools/showcase.mjs          builds, checks, writes        DRY=1 does not write      LONG=1 also checks four hours
import fs from 'fs'; import zlib from 'zlib'; import { Engine } from '../site/play/js/engine.js';
const wasm = fs.readFileSync(new URL('../site/play/escapement.wasm', import.meta.url)), e = await Engine.load(wasm), OUT = new URL('../site/play/works.esc', import.meta.url);
const SEED = 37, CX = 82, CY = 72, RATE = 16;                              // a stretch of seabed without wrecks; dials of each colour a minute
e.start(SEED); const d = e.json(0), N = 0, E = 1, S = 2, W = 3, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], say = (...a) => console.log(...a);
const id = k => { const i = d.items.findIndex(x => x.key === k); if (i < 1) throw Error('no item ' + k); return i; }, rec = k => { const i = d.recipes.findIndex(r => r.key === k); if (i < 1) throw Error('no recipe ' + k); return i; }, kind = k => d.items[id(k)];
const grant = (k, n) => e.do(90, 1, typeof k === 'string' ? id(k) : k, n), land = (what, x, y, r, rich = 0) => { if (!e.do(90, 8, what, (CX + x) | (CY + y) << 9, r, rich)) throw Error('land ' + what); };
const ORE = { stone: 2, coal: 3, iron_ore: 4, copper_ore: 5, quartz: 6, bauxite: 7, rutile: 8, uranium_ore: 9 };

// ---- Hands
const all = [], miss = [], at = (x, y) => (e.json(3, CX + x, CY + y)?.ent || 0) - 1;
function put(k, x, y, dir = N, f = {}) {
  grant(k, 1); e.do(90, 4, CX + x, CY + y + 3); if (e.do(1, id(k), CX + x, CY + y, dir, 2) !== 1) { miss.push(`${k} ${x},${y}`); return -1; }
  const i = at(x, y), m = { i, k, x, y, dir, ...f }; if (f.recipe) { if (!e.do(20, i, rec(f.recipe))) miss.push(`recipe ${f.recipe} ${x},${y}`); m.r = rec(f.recipe); } if (f.want) { e.do(21, i, id(f.want)); fill(i, f.want, f.n ?? 200); } if (f.hold) fill(i, f.hold, f.n ?? 400);
  for (const j of f.jewels || []) { grant(j, 1); e.do(24, i, id(j)); } all.push(m); return i;
}
const fill = (i, k, n) => { while (n > 0 && i >= 0) { const q = Math.min(n, 1000); grant(k, q); if (!e.do(30, i, id(k), q)) break; n -= q; } };
// A belt, or a pipe, through a list of corners. A belt's last tile turns `last` when given; pipes dive under whatever is in the way.
const steps = (...p) => p.slice(1).flatMap(([x, y], i) => { const [a, b] = p[i], n = Math.max(Math.abs(x - a), Math.abs(y - b)), sx = Math.sign(x - a), sy = Math.sign(y - b); return Array.from({ length: n }, (_, q) => [a + sx * q, b + sy * q, sx ? (sx > 0 ? E : W) : sy > 0 ? S : N]); });
function belt(k, last, ...p) { const t = steps(...p), z = p.at(-1); t.push([...z, last ?? t.at(-1)[2]]); for (const [x, y, dir] of t) put(k, x, y, dir); }
function pipe(...p) {
  const t = steps(...p), z = p.at(-1); t.push([...z, t.at(-1)[2]]); const free = t.map(([x, y]) => { const q = e.json(3, CX + x, CY + y); return !q.ent; }), mine = t.map(([x, y]) => { const i = at(x, y); return i >= 0 && all.find(m => m.i === i)?.k === 'pipe'; });
  t.forEach(([x, y, dir], i) => { if (mine[i] || !free[i]) return; const next = i + 1 < t.length && !free[i + 1] && !mine[i + 1], back = i > 0 && !free[i - 1] && !mine[i - 1]; if (next && t[i + 1][2] === dir && i + 2 < t.length) put('pipe_tunnel', x, y, dir); else if (back && i > 1) put('pipe_tunnel', x, y, (dir + 2) % 4); else put('pipe', x, y); });
}
const tunnel = (k, x, y, dir, n) => { put(k, x, y, dir); put(k, x + DX[dir] * n, y + DY[dir] * n, dir); };
const dive = (x, y, dir, n) => { put('pipe_tunnel', x, y, dir); put('pipe_tunnel', x + DX[dir] * n, y + DY[dir] * n, (dir + 2) % 4); };   // a pipe under n - 1 tiles
// A machine with its chests: each part is [side, place along the side, item, 'in' or 'out', arm]. Drones fill the ins and empty the outs.
function cell(k, recipe, x, y, dir, parts, f = {}) {
  const { w, h } = kind(k), i = put(k, x, y, dir, { recipe, ...f });
  for (const [side, o, item, way = 'in', arm = k === 'furnace_arc' ? 'inserter_fast' : 'inserter'] of parts) {
    const ax = side === E ? x + w : side === W ? x - 1 : x + o, ay = side === S ? y + h : side === N ? y - 1 : y + o; put(arm, ax, ay, way === 'in' ? (side + 2) % 4 : side);
    const cx = ax + DX[side], cy = ay + DY[side]; if (at(cx, cy) < 0) way === 'in' ? put('chest_demand', cx, cy, N, { want: item }) : put('chest_supply', cx, cy, N, { hold: item });
  } return i;
}
const both = f => { f(1); f(-1); }, mx = (s, x, w = 1) => s > 0 ? x : 1 - x - w;                                                      // mirrors about the middle of the site

// ---- What is known, and the ground
const hold = d.techs.map((t, i) => t.era === 7 && t.key !== 'escape' ? i : -1).filter(i => i >= 0); d.techs.forEach((t, i) => { if (t.era <= 6) e.do(90, 5, i); }); e.do(90, 2, 5);
land(202, 0, -6, 69, 53); both(s => land(s < 0 ? ORE.iron_ore : ORE.copper_ore, s * 49, -28, 11, 220));
for (const [o, x, y, r, rich] of [['uranium_ore', -26, 40, 4, 130], ['rutile', -18, 40, 4, 130], ['bauxite', -10, 40, 5, 250], ['quartz', -1, 41, 6, 250], ['coal', 11, 41, 6, 180], ['stone', 22, 41, 6, 180], ['coal', 61, 27, 6, 220]]) land(ORE[o], x, y, r, rich);
land(201, -22, -44, 6); land(201, 43, 39, 5); for (const x of [15, 21, 27]) land(200, x, -42, 1, 150);
e.do(90, 9, (CX - 69) | (CY - 59) << 9, (CX + 69) | (CY + 47) << 9);

// ---- The observatories, and the four belts of dials
const fast = 'inserter_fast', long = 'inserter_long', stack = 'inserter_stack', arm = 'inserter';
for (let k = 0; k < 11; k++) {
  const x = -21 + k * 4, a = k === 0 ? 1 : 0, b = k === 10 ? 1 : 2; put('lab', x, 0, N, { jewels: ['sapphire2', 'emerald2'] });
  for (const [y, dir] of [[-1, S], [3, N]]) { put(fast, x + a, y, dir); put(long, x + b, y, dir); } if (k < 10) put([0, 2, 4, 5, 7, 9].includes(k) ? 'pole_medium' : 'lamp', x + 3, 1);
}
belt('belt3', E, [-22, -3], [20, -3]); belt('belt3', W, [22, -2], [-20, -2]); belt('belt3', W, [22, 4], [-20, 4]); belt('belt3', E, [-22, 5], [20, 5]);
belt('belt3', S, [-5, -4], [-22, -4]); belt('belt3', S, [5, -4], [22, -4], [22, -3]); belt('belt3', N, [-5, 6], [-22, 6]); belt('belt3', N, [5, 6], [22, 6], [22, 5]);
belt('belt3', N, [-22, -1], [-22, -2]); belt('belt3', N, [22, -1], [22, -1]); belt('belt3', S, [-22, 3], [-22, 4]); belt('belt3', S, [22, 3], [22, 3]);
const dial = (k, x, north, items) => { cell('assembler3', k, x, north ? -8 : 8, north ? N : S, items.map((q, i) => i < 3 ? [north ? N : S, i, q, 'in', fast] : [E, 1, q, 'in', fast])); put(fast, x + 1, north ? -5 : 7, north ? S : N); };
for (const x of [-21, -15, -9]) { dial('dial_blue', x, true, ['adv_circuit', 'bearing', 'glass', 'sulfur']); dial('dial_violet', x, false, ['processor', 'composite', 'spring']); }
for (const x of [7, 13, 19]) { dial('dial_amber', x, true, ['battery', 'frame', 'aluminium']); dial('dial_white', x, false, ['chronochip', 'superalloy', 'heat_tile']); }

// ---- The wings. West: iron, then steel, gears and rods, then bearings, springs, frames and motors. East: copper, then wire, then circuits.
both(s => {
  const east = s > 0, out = east ? W : E, away = east ? E : W, X = (x, w = 1) => mx(s, x, w), plate = east ? 'copper_plate' : 'iron_plate', line = (y, dir, a, b, k = 'belt3') => belt(k, dir, [X(a), y], [X(b), y]);
  belt('belt3', S, [X(49), -39], [X(49), -15]); put('splitter', X(49), -14, S); line(-14, away, 50, 67); line(-14, out, 48, 32);       // the mine: a belt between two files of drills
  for (let q = 0; q < 5; q++) { const y = -39 + q * 5; put('drill', X(50, 3), y, out); put('drill', X(46, 3), y, away); put('pole_medium', X(50), y + 3); put('lamp', X(48), y + 3); }
  for (const y of [-8, -2, 5]) { line(y, out, 67, 30); put(stack, X(29), y, out); }
  put('chest_supply', X(28), -8, N, { hold: plate, n: 1500 }); put('chest_supply', X(28), -2, N, { hold: east ? 'copper_wire' : 'gear', n: 900 }); put('chest_supply', X(28), 5, N, { hold: east ? 'circuit' : 'spring', n: 900 });
  for (const [y, dir] of east ? [] : [[-3, N], [-1, S], [6, S]]) { put(stack, X(31), y, dir); put('chest_supply', X(31), y + (dir === N ? -1 : 1), N, { hold: y === 6 ? 'spring' : 'gear', n: 100 }); }
  put('chest_demand', X(28), 1, N, { want: east ? 'iron_plate' : 'copper_wire' }); put(stack, X(29), 1, away); belt('belt3', away, [X(30), 1], [X(30), 4], [X(67), 4]); put('chest_demand', X(31), 2, N, { want: east ? 'iron_plate' : 'iron_rod' }); put(stack, X(31), 3, S);
  const row2 = east ? Array(8).fill('copper_wire') : ['steel', 'steel', 'steel', 'gear', 'steel', 'steel', 'steel', 'steel'], row3 = east ? Array(8).fill('circuit') : ['bearing', 'bearing', 'motor', 'motor', 'spring', 'frame', 'spring', null];
  [32, 36, 40, 44, 52, 56, 60, 64].forEach((c, q) => {
    const x = X(c, 3); put(stack, x + 1, -13, S); put('furnace_arc', x, -12, N, { recipe: plate }); put(stack, x + 1, -9, S);
    put(stack, x + 1, -7, S); put(row2[q] === 'steel' ? 'furnace_arc' : east ? 'assembler2' : 'assembler1', x, -6, N, { recipe: row2[q] }); put(stack, x + 1, -3, S); if (!row3[q]) return;
    put(fast, x, -1, S); put(fast, x + 2, -1, S); put('assembler1', x, 0, N, { recipe: row3[q] }); if (east || ['motor', 'frame'].includes(row3[q])) put(fast, x, 3, N); put(long, x + 2, 3, S);
  });
  for (const y of [-12, -6, 0]) put('metronome', X(48, 3), y, N, { jewels: ['ruby2', 'ruby2'] });
  put('assembler3', X(24, 3), -2, N, { recipe: east ? 'dial_green' : 'dial_red' }); put(fast, X(23), -1, out);
  if (!east) put(fast, X(27), -2, out); for (const [k, y] of east ? [['motor', -1], ['circuit', 0]] : [['copper_plate', -1]]) { put(fast, X(27), y, out); put('chest_demand', X(28), y, N, { want: k }); }
  put('assembler3', X(24, 3), 2, N, { recipe: 'dial_black' }); put(fast, X(23), 3, out); ['astrolabe', 'fuel_rod', 'moonshard'].forEach((k, q) => { put(fast, X(27), 2 + q, out); put('chest_demand', X(28), 2 + q, N, { want: k, n: k === 'moonshard' ? 200 : 40 }); });
  // The Ark's own Moon catchers.
  for (const y of [-27, -21]) { put('moon_catcher', X(7, 5), y); put(arm, X(6), y + 2, out); put('chest_supply', X(5), y + 2, N, { hold: 'moonshard', n: 200 }); }
});

// ---- The Ark, with propellant on its way
const ark = put('cradle', -4, -25), loads = [-2, 2].map(x => put('chest_demand', x, -15, N, { want: 'propellant', n: 0 }));

// ---- Water and light, north west: reactors, then what is made of seawater, then what is made with acid
const shore = (x, y, dy) => { while (e.json(3, CX + x, CY + y).ground === 4 && Math.abs(y) < 60) y += dy; return y; };
const y0 = shore(-22, -44, 1); put('pump', -22, y0, S); pipe([-22, y0 + 1], [-22, -34]);
put('reactor', -24, -33, N, { hold: 'fuel_rod', n: 5 }); pipe([-22, -28], [-22, -24]); put('chest_steel', -26, -31, N, { hold: 'fuel_rod', n: 960 }); put(arm, -25, -31, E); for (const y of [-29, -33]) put('tank', -34, y); pipe([-31, -28], [-31, -24]); pipe([-31, -32], [-31, -29]);
pipe([-31, -24], [13, -24]); put('tank', -34, -25);
cell('chem_plant', 'lithium', -28, -23, S, [[S, 0, 'stone'], [S, 2, 'lithium', 'out']]); cell('chem_plant', 'lithium', -24, -23, S, [[S, 0, 'stone'], [S, 2, 'lithium', 'out']]);
cell('chem_plant', 'acid', -20, -23, S, [[S, 0, 'sulfur'], [S, 1, 'iron_plate']]); put('liquefier', -16, -23, S, { recipe: 'electrolysis' });
pipe([-18, -20], [-18, -17], [-31, -17]); put('tank', -34, -18); for (const x of [-16, -14]) pipe([x, -20], [x, -17]);
cell('chem_plant', 'battery', -28, -16, S, [[S, 0, 'lithium'], [S, 1, 'iron_plate'], [S, 2, 'battery', 'out'], [E, 1, 'copper_plate']]);
cell('assembler3', 'processor', -21, -16, S, [[S, 0, 'circuit'], [S, 1, 'adv_circuit'], [S, 2, 'silicon'], [W, 1, 'processor', 'out']], { jewels: ['ruby2', 'ruby2', 'ruby', 'ruby'] });
cell('liquefier', 'propellant', -16, -16, S, [[S, 0, 'aluminium'], [S, 1, 'solid_fuel'], [S, 2, 'propellant', 'out']]);

// ---- Oil, north east: jacks, refineries, a cracking plant for the residue, then plastics
for (const x of [14, 20, 26]) { put('pumpjack', x, -43, S); put('refinery', x, -39, S, { recipe: 'crude_basic' }); pipe([x + 2, -34], [x + 2, -32]); } pipe([15, -40], [31, -40]); put('tank', 32, -41);
put('pipe', 18, -34); dive(19, -34, E, 4); put('pipe', 24, -34); dive(25, -34, E, 4); pipe([30, -34], [31, -34], [31, -25], [16, -25]); put('pipe', 32, -25); put('tank', 28, -31);
pipe([16, -32], [28, -32]); dive(29, -32, E, 4); pipe([34, -32], [34, -18], [23, -18]); put('tank', 18, -31); put('tank', 22, -31); put('chem_plant', 14, -31, S, { recipe: 'cracking' }); pipe([16, -28], [16, -26]);
pipe([13, -32], [13, -25]); put('pipe', 14, -32); put('pipe', 14, -25);
cell('chem_plant', 'sulfur', 14, -24, S, [[S, 1, 'sulfur', 'out']]); for (const x of [18, 22]) cell('chem_plant', 'plastic', x, -24, S, [[S, 0, 'coal'], [S, 2, 'plastic', 'out']]);
cell('chem_plant', 'aerogel', 26, -24, S, [[S, 0, 'silicon'], [S, 2, 'aerogel', 'out']]); cell('chem_plant', 'solid_fuel', 30, -24, S, [[S, 1, 'solid_fuel', 'out']]);
cell('chem_plant', 'rubber', 27, -17, S, [[S, 0, 'coal'], [S, 2, 'rubber', 'out']]); put('chem_plant', 23, -17, S, { recipe: 'lubricant' }); pipe([25, -14], [18, -14]);
cell('assembler3', 'turbopump', 17, -17, N, [[N, 0, 'bearing'], [N, 1, 'motor'], [N, 2, 'titanium'], [W, 1, 'turbopump', 'out']]);

// ---- Fine work, south
const fine = (k, r, x, low, items, f) => cell(k, r, x, low ? 29 : 21, low ? S : N, items.map((q, i) => i < 3 ? [low ? S : N, i, q] : [low ? N : S, 0, q]).concat([[low ? N : S, items.length > 3 ? 2 : Math.min(1, kind(k).w - 1), d.recipes[rec(r)].out.map(o => d.items[o[0]].key)[0], 'out']]), f);
[['furnace_arc', 'aluminium', ['bauxite', 'coal']], ['furnace_arc', 'titanium', ['rutile', 'coal']], ['furnace_arc', 'silicon', ['quartz', 'coal']], ['furnace_arc', 'silicon', ['quartz', 'coal']], ['furnace_arc', 'superalloy', ['titanium', 'steel', 'aluminium']], ['centrifuge', 'fuel_rod', ['uranium_ore', 'aluminium']]].forEach(([k, r, i], q) => fine(k, r, -27 + q * 4, false, i));
[['assembler3', 'adv_circuit', ['circuit', 'plastic', 'copper_wire']], ['assembler3', 'adv_circuit', ['circuit', 'plastic', 'copper_wire']], ['assembler3', 'adv_circuit', ['circuit', 'plastic', 'copper_wire']], ['assembler3', 'chronochip', ['processor', 'moonshard', 'battery', 'spring']], ['assembler3', 'astrolabe', ['chronochip', 'glass', 'spring', 'processor']], ['centrifuge', 'fuel_rod', ['uranium_ore', 'aluminium']]].forEach(([k, r, i], q) => fine(k, r, 5 + q * 4, false, i));
[['autoclave', 'sapphire', ['aluminium', 'glass', 'adv_circuit']], ['autoclave', 'ruby', ['aluminium', 'quartz', 'adv_circuit']], ['autoclave', 'emerald', ['aluminium', 'silicon', 'adv_circuit']], ['assembler1', 'concrete', ['stone', 'iron_rod']], ['autoclave', 'heat_tile', ['aerogel', 'brick', 'silicon']], ['autoclave', 'heat_tile', ['aerogel', 'brick', 'silicon']]].forEach(([k, r, i], q) => fine(k, r, -27 + q * 4, true, i));
[['autoclave', 'composite', ['carbon_fiber', 'rubber', 'titanium']], ['autoclave', 'carbon_fiber', ['plastic', 'coal']], ['autoclave', 'carbon_fiber', ['plastic', 'coal']], ['furnace_steel', 'glass', ['quartz', 'coal']], ['assembler1', 'cryotank', ['aluminium', 'steel', 'aerogel']], ['assembler2', 'hull_section', ['aluminium', 'frame', 'composite']]].forEach(([k, r, i], q) => fine(k, r, 5 + q * 4, true, i));
for (const y of [21, 29]) put('metronome', -1, y, N, { jewels: ['sapphire2', 'emerald2'] });

cell('assembler1', 'iron_rod', -31, 21, N, [[N, 1, 'iron_plate'], [S, 1, 'iron_rod', 'out']]);
cell('assembler2', 'solar', 29, 21, N, [[N, 0, 'steel'], [N, 1, 'silicon'], [N, 2, 'circuit'], [S, 0, 'glass'], [S, 2, 'solar', 'out']]);

// ---- The southern diggings, and the first camp: burner drills straight into stone furnaces
for (const [x, k] of [[-27, 'uranium_ore'], [-19, 'rutile'], [-11, 'bauxite'], [-4, 'quartz'], [0, 'quartz'], [8, 'coal'], [12, 'coal'], [18, 'stone']]) { put('drill', x, 37, N, { ore: k }); put('chest_supply', x + 1, 36, N, { hold: k, n: 1200 }); }
for (const y of [38, 43]) { put('burner_drill', 22, y, E, { hold: 'coal', n: 5, ore: 'stone' }); put('furnace_stone', 24, y, N, { recipe: 'brick', hold: 'coal', n: 5 }); put('inserter_burner', 26, y, E); for (const x of [22, 24]) put('inserter_burner', x, y === 38 ? 40 : 42, y === 38 ? N : S); }
for (const x of [22, 24]) put('chest_demand', x, 41, N, { want: 'coal' }); belt('belt1', S, [27, 37], [27, 39]); tunnel('tunnel1', 27, 40, S, 2); belt('belt1', S, [27, 43], [27, 44]); put('inserter_burner', 28, 44, E); put('chest_supply', 29, 44, N, { hold: 'brick', n: 400 });

// ---- The plaza: a ring of dials and jewels that only goes round, under the path twice
belt('belt3', E, [-10, 13], [-5, 13]); tunnel('tunnel3', -4, 13, E, 8); belt('belt3', S, [5, 13], [10, 13]); belt('belt3', W, [10, 14], [10, 17]); belt('belt3', W, [9, 17], [5, 17]); tunnel('tunnel3', 4, 17, W, 8); belt('belt3', N, [-5, 17], [-10, 17]); belt('belt3', N, [-10, 16], [-10, 14]);
const gems = put('chest_wood', 8, 15); put('inserter_burner', 9, 15, E); const faces = put('chest_iron', -12, 15); put('inserter_burner', -11, 15, E);
for (const k of ['ruby2', 'sapphire2', 'emerald2', 'ruby', 'sapphire', 'emerald']) fill(gems, k, 15); for (const k of ['red', 'green', 'blue', 'amber', 'violet', 'white', 'black']) fill(faces, 'dial_' + k, 14);

// ---- Ports
for (const [x, y] of [[-1, -8], [-1, 7], [-7, 14], [5, 14], [-7, -13], [5, -13]]) put('drone_port', x, y, N, { hold: 'drone', n: 40 });

// ---- Steam, south east, fed by one deep drill whose coal goes on to the drones. South west: panels and accumulators.
put('deep_drill', 58, 25, W, { ore: 'coal' }); belt('belt2', W, [57, 27], [51, 27]); tunnel('tunnel2', 50, 27, W, 6); belt('belt2', W, [43, 27], [30, 27]); put(stack, 29, 27, W); put('chest_supply', 28, 27, N, { hold: 'coal', n: 1500 });
for (const x of [40, 44, 48, 52]) { put('engine', x, 19); put('engine', x, 14); } for (const x of [40, 52]) { put('boiler', x, 24, N, { hold: 'coal', n: 5 }); put(fast, x + 1, 26, N); } pipe([41, 13], [45, 13]); pipe([49, 13], [53, 13]); pipe([43, 25], [51, 25]);
const y1 = shore(43, 39, -1); put('pump', 43, y1, N); pipe([43, y1 - 1], [43, 29]); dive(43, 28, N, 2);
for (let j = 0; j < 6; j++) for (const x of [-66, -63, -60, -47, -44, -41]) put('solar', x, 14 + j * 3); for (let j = 0; j < 9; j++) for (const x of [-55, -53, -51]) put('accumulator', x, 14 + j * 2);
for (const x of [-57, -49]) for (const y of [18, 27]) put('substation', x, y);

both(s => { for (const [x, y] of [[4, 7], [4, 10], [4, -6], [4, -14], [9, -14], [9, 14], [9, 16], [26, 13], [18, 16], [22, 16], [31, 6], ...[8, 16, 24].flatMap(x => [[x, 22], [x, 30]]), ...[35, 43, 55, 63].flatMap(x => [[x, -11], [x, -5], [x, 1]]), [38, 18], [38, 27], [57, 18], [12, -29], [12, -20]]) if (at(mx(s, x), y) < 0) put('lamp', mx(s, x), y); });

// ---- Wires. Substations stand where the streets cross; a pole is then set wherever something is still dark, and until all of it is one network.
both(s => { for (const [x, y] of [[23, -7], [23, 8], [3, -10], [29, -11], [31, 11], [13, 14], [31, 34], [49, 9], [10, -29]]) put('substation', mx(s, x, 2), y); });
const foot = m => { const { w, h } = kind(m.k); return m.dir % 2 ? [h, w] : [w, h]; }, POLE = { pole_small: [2, 7], pole_medium: [3, 9], substation: [8, 18] }, needs = m => { const k = kind(m.k); return (k.kw > 0 && !k.burner) || ['engine', 'solar', 'accumulator', 'reactor'].includes(m.k); };
const taken = new Set(all.flatMap(m => { const [w, h] = foot(m); return Array.from({ length: w * h }, (_, i) => `${m.x + i % w},${m.y + (i / w | 0)}`); })), lit = (p, m) => { const [r] = POLE[p.k], w = kind(p.k).w / 2, [a, b] = foot(m); return m.x < p.x + w * 2 + r && m.y < p.y + w * 2 + r && m.x + a > p.x - r && m.y + b > p.y - r; };
const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) <= Math.min(POLE[p.k][1], POLE[q.k][1]); let added = 0;
for (;;) {
  const poles = all.filter(m => POLE[m.k]), group = new Map(); let g = 0; for (const p of poles) if (!group.has(p)) { const q = [p]; group.set(p, g); while (q.length) { const a = q.pop(); for (const b of poles) if (!group.has(b) && near(a, b)) { group.set(b, g); q.push(b); } } g++; }
  const dark = all.filter(m => needs(m) && !poles.some(p => lit(p, m))); if (!dark.length && g === 1) break; if (added > 200) throw Error('wires');
  const reach = new Map(), gain = new Map(), each = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(`${x},${y}`, x, y); };   // per tile: the networks a pole there would join, and what it would light
  for (const p of poles) each(p.x - 9, p.y - 9, p.x + 9, p.y + 9, (t, x, y) => { if (!taken.has(t) && Math.hypot(x - p.x, y - p.y) <= Math.min(9, POLE[p.k][1])) (reach.get(t) || reach.set(t, new Set()).get(t)).add(group.get(p)); });
  for (const m of dark) { const [w, h] = foot(m); each(m.x - 3, m.y - 3, m.x + w + 2, m.y + h + 2, t => gain.set(t, (gain.get(t) || 0) + 1)); }
  let best = null; for (const [t, s] of reach) { const [x, y] = t.split(',').map(Number), v = (gain.get(t) || 0) * 4 + (s.size - 1) * 6; if (v > 0 && (!best || v - Math.abs(x) * .01 > best[0])) best = [v - Math.abs(x) * .01, x, y]; }
  if (!best) { // nothing within reach: one step from the nearest pole toward it
    const from = poles.filter(p => group.get(p) === 0), to = dark.length ? dark : poles.filter(p => group.get(p)); let c = null; for (const p of from) for (const q of to) { const l = Math.hypot(p.x - q.x, p.y - q.y); if (!c || l < c[0]) c = [l, p, q]; }
    for (const [t] of reach) { const [x, y] = t.split(',').map(Number), l = Math.hypot(x - c[2].x, y - c[2].y); if (l < c[0] && near(c[1], { k: 'pole_medium', x, y }) && (!best || l < best[0])) best = [l, x, y]; } if (!best) throw Error('wires stuck at ' + JSON.stringify(c)); }
  put('pole_medium', best[1], best[2]); taken.add(`${best[1]},${best[2]}`); added++;
}

// ---- Speeds. Work back from the dials: every maker gets what its users can eat and a little over, and never less than a regulator allows.
const J = m => e.json(2, m.i), by = k => all.filter(m => m.k === k), fl = n => 200 + d.fluids.findIndex(f => f[0].toLowerCase().startsWith(n)), clock = (m, c) => { m.c = Math.round(Math.max(25, Math.min(250, c * 100))); e.do(23, m.i, m.c); };
e.do(90, 3, 2600); e.tick(240, 0, 0, 0);
function tune(rate, over = 1.05, used = null) {
  const make = new Map();                                                  // product -> { units a minute at full speed, machines, recipe, units a craft }
  for (const m of all) { const k = kind(m.k), p = m.r ? (d.recipes[m.r].out[0]?.[0] ?? 200 + d.recipes[m.r].fout[0][0]) : m.ore ? id(m.ore) : m.k === 'moon_catcher' ? id('moonshard') : m.k === 'pumpjack' ? fl('crude') : k.class === 6 ? (m.x < 0 ? 4 : 5) : 0; if (!p) continue;
    const j = J(m), full = j.full / (j.clock / 100), g = make.get(p) || make.set(p, { p, full: 0, ms: [] }).get(p); g.full += full; g.ms.push(m); if (m.r) { const r = d.recipes[m.r]; g.r = r; g.per = full / (60 * j.sp / (j.clock / 100) / r.secs); } }
  const goal = new Map(), naph = fl('naph'), res = fl('resid'); let want;
  for (let q = 0; q < 60; q++) {
    const was = want || new Map(); want = new Map(); const eat = (i, n) => want.set(i, (want.get(i) || 0) + n);
    for (const g of make.values()) if (g.r && g.p !== naph) { const c = (g.p >= 200 ? Math.min(goal.get(g.p) || 0, was.get(g.p) || 0) : goal.get(g.p) || 0) / g.per; for (const [i, n] of g.r.in) eat(i, n * c); for (const [f, n] of g.r.fin) eat(200 + f, n * c); }
    for (const x of [49, 50, 51, 52, 53, 54, 55]) eat(x, rate);
    // Oil: whatever residue is not drunk is cracked into more naphtha.
    const drunk = want.get(res) || 0, c = ((want.get(naph) || 0) * 1.03 + .75 * drunk) / 75, k = c - drunk / 40; goal.set('refine', c); goal.set('crack', k);
    for (const g of make.values()) if (g.p !== naph) goal.set(g.p, Math.max((want.get(g.p) || 0) * (g.p < 200 && g.p > 48 && g.p < 56 ? 1.03 : over), g.full * (g.r?.key === 'propellant' ? 1.2 : .25)));
    goal.set(fl('crude'), c * 104);
  }
  const slow = []; for (const g of make.values()) if (g.p !== naph) { const c = goal.get(g.p) / g.full; for (const m of g.ms) clock(m, c); if (c > 2.5) slow.push(`${name(g.p)} ${c.toFixed(2)}`); g.c = c; }
  const each = (ms, crafts, over = 1) => { const f = ms.reduce((a, m) => { const j = J(m); return a + 60 * j.sp / (j.clock / 100) / d.recipes[m.r].secs; }, 0); ms.forEach(m => clock(m, crafts * over / f)); return crafts * over / f; };
  const cr = each(by('refinery'), goal.get('refine')), ck = each(by('chem_plant').filter(m => d.recipes[m.r].key === 'cracking'), goal.get('crack'), 1.15);
  return { slow, table: [...make.values()].map(g => `${name(g.p)} ${g.ms.length}x ${(g.c * 100 || 0).toFixed(0)}% ${(goal.get(g.p) || 0).toFixed(0)}`).concat(`refineries ${(cr * 100).toFixed(0)}%`, `cracking ${(ck * 100).toFixed(0)}%`) };
}
const name = p => p >= 200 ? d.fluids[p - 200][0] : d.items[p].key;
let t = tune(RATE); say(t.table.join(', ')); if (t.slow.length) say('TOO SLOW', t.slow.join(', '));

// ---- Run in: the dial belts fill before the observatories open their eyes
const dials = all.filter(m => m.r && d.recipes[m.r].key.startsWith('dial_')), run = min => { for (let i = 0; i < min * 60; i++) e.tick(60, 0, 0, 0); };
dials.forEach(m => e.do(23, m.i, 250)); run(5); dials.forEach(m => e.do(23, m.i, m.c)); run(3);
hold.forEach(i => e.do(12, i)); { const l = by('lab'), q = e.json(1).queue, secs = d.techs[q[0]].secs, f = l.reduce((a, m) => { const j = J(m); return a + 60 * j.sp / (j.clock / 100) / secs; }, 0); l.forEach(m => clock(m, RATE / f)); say('labs at', (RATE / f * 100).toFixed(0) + '%', 'queue', q.length, [...new Set(q.map(i => d.techs[i].secs))]); }
const crafty = m => { const c = kind(m.k).class; return [6, 7, 8, 9, 14, 18, 21, 10].includes(c); }, words = 'idle work starved full nopower nofuel norecipe lowpower nofluid noore wrongfluid'.split(' ');
function check(label) { const ms = all.filter(crafty), js = ms.map(J), on = js.filter(j => j.status === 1).length, use = js.reduce((a, j) => a + j.use, 0) / js.length, h = e.json(1), off = ms.map((m, i) => [m, js[i]]).filter(([, j]) => j.use < .8).map(([m, j]) => `${m.k}${m.r ? ':' + d.recipes[m.r].key : m.ore ? ':' + m.ore : ''} ${m.x},${m.y} ${words[j.status]}${j.why[0] ? '(' + name(j.why[0]) + ')' : ''} ${(j.use * 100).toFixed(0)}`); say(label, `${on}/${ms.length} working, mean use ${(use * 100).toFixed(1)}%, power ${(h.made / 1000).toFixed(1)} of ${(h.cap / 1000).toFixed(1)} MW, ark ${h.ark}, alarms ${JSON.stringify(h.alarms)}`); if (off.length) say('   ' + off.slice(0, 40).join(' | ')); return on / ms.length; }
run(12);

// ---- What the visitor carries, and when they arrive: an hour before dusk, so the lamps are the second thing they see
for (const i of [...loads, at(-14, -12)]) e.do(33, i); e.do(90, 6); for (const [k, n] of [['belt1', 200], ['belt2', 200], ['belt3', 200], ['tunnel3', 20], ['splitter', 20], ['inserter', 50], ['inserter_fast', 50], ['inserter_stack', 20], ['pole_medium', 20], ['substation', 4], ['assembler3', 10], ['furnace_arc', 5], ['chem_plant', 2], ['refinery', 2], ['drill', 10], ['lab', 2], ['pipe', 100], ['pipe_tunnel', 10], ['tank', 2], ['solar', 10], ['accumulator', 5], ['chest_supply', 10], ['chest_demand', 10], ['drone_port', 1], ['lamp', 20], ['metronome', 2], ['ruby', 4], ['sapphire', 4], ['emerald', 4], ['memory_core', 1], ['moonshard', 40], ['iron_plate', 100], ['copper_plate', 100], ['circuit', 100]]) grant(k, n);
for (const [k, n] of [['seed_vault', 6], ['cryo_pod', 24], ['reactor_core', 2], ['propellant', 60]]) fill(ark, k, n); for (const x of [-2, 2]) put(arm, x, -16, N);   // the rest of the propellant takes about twenty minutes
e.do(90, 4, CX, CY - 11); e.do(90, 3, 5600); e.tick(2, 0, 0, 0); e.events(); const save = e.bytes(8);
check('at the door'); say('placed', all.length, 'missed', miss.length, miss.slice(0, 30).join(' | ')); say('tick', e.json(1).tick, 'ark', JSON.stringify(e.json(1).ark), 'inv', e.json(1).inv.length);
fs.writeFileSync(new URL('../.shots/draft.esc', import.meta.url), zlib.deflateRawSync(save, { level: 9 }));

// ---- Does it last? The same file, opened as a visitor would, and left alone.
if (!e.load(save)) throw Error('the save does not open'); let last = 0, bad = 0; for (const m of [1, 5, 20, 60, ...(process.env.LONG ? [120, 240] : [])]) { run(m - last); last = m; if (check(`after ${m} min`) < .9) bad++; }
if (bad || miss.length) { say('NOT GOOD ENOUGH'); process.exitCode = 1; } else if (!process.env.DRY) { fs.writeFileSync(OUT, zlib.deflateRawSync(save, { level: 9 })); say('written', fs.statSync(OUT).size); }
