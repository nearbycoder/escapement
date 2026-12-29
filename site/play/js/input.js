import { $ } from './util.js';
import { pref } from './store.js';
import { G } from './state.js';
import { aimMouse, pointAt, tileAt, forget, digs, wayTo, walkable } from './aim.js';
import { lay } from './lay.js';
import { carry } from './carry.js';
import { wear, hoopAt } from './pointer.js';
import { springFrame } from './spring.js';
import './keys.js';
export { aimMouse };
// What hands do. Every press gets its answer in the same frame: something moves, sounds, or says why not beside the pointer.
const now = () => performance.now(), say = t => G.ui.say(t), swap = b => G.opt('hand', 'right') === 'left' ? (b === 0 ? 2 : b === 2 ? 0 : b) : b;
const at = () => [G.me?.x ?? G.hud.px, G.me?.z ?? G.hud.py], mid = e => { const o = G.e.json(2, e - 1), f = G.foot(o.kind, o.d); return [o.x + f[0] / 2, o.y + f[1] / 2, o]; };
let work = null, wipe = null, sweep = null, grip = -1, note = null, noted = false, last = 0, seen = '';

// ---- Words beside the pointer
const flash = (text, tone = 'bad', ms = 1100) => { note = { text, tone, till: now() + ms }; if (!G.ui.cursor) say(text); };
function deny(code, text, x = G.wx, y = G.wy) { G.emit('denied', { x, y, code }); if (text) flash(text); }
const FAR = 'Too far. Walk closer.';
// Why a piece will not go there, in as few words as will do.
function why(q, k, d, x, y) {
  const it = G.item(k); if (q.code === 0) return q.dive ? 'Carry on to go under' : ''; if (q.code === 2) return 'Needs ore under it'; if (q.code === 3) return 'Needs the edge of a brine pool'; if (q.code === 5) return 'Needs a black seep'; if (q.code === 6) return FAR; if (q.code === 7) return 'None left'; if (q.code === 8) return 'Not on water'; if (q.code === 9) return 'You are standing there';
  const f = G.foot(k, d); let over = null; for (let j = 0; j < f[1] && !over; j++) for (let i = 0; i < f[0] && !over; i++) { const t = tileAt(x + i, y + j); if (t?.wreck) return 'A wreck is in the way'; if (t?.ent) over = t; else if (t?.ground > 3) return 'Not on water'; }
  if (q.code === 4) return !over || over.kind === k ? '' : `Replaces the ${G.item(over.kind).name}`; const what = over ? G.item(over.kind).name : 'Something'; return over?.kind === k ? 'Already here' : `${what} in the way` + (q.tip ? `. ${q.tip}s would pass under` : q.wide ? '. Too wide to pass under' : it.class ? '' : '');
}
// The tag that rides with the pointer: what is in hand, how many are left, and the reason when it will not fit.
function tag(t) {
  let s = null; const g = lay.drawing(), k = G.sel;
  if (k && !G.ui.open) {
    const [x, y] = lay.centre(k, G.dir), n = G.has(k), q = g ? g.why : G.lastPut && over(k, x, y) ? null : asked, e = g?.path[g.path.length - 1], w = q && (n || G.hud.bp || q.code) ? why(q, k, G.dir, e?.x ?? x, e?.y ?? y) : '', set = G.from?.kind === k && G.from.recipe;
    s = { icon: k, n, text: w || (n ? set ? `Set to make ${G.d.recipes[set].name}` : '' : G.hud.bp ? 'Plan only. Parts to follow.' : 'None left'), tone: w ? q.code === 4 || !q.code ? 'ok' : g && q.end ? 'warn' : 'bad' : n ? 'ok' : G.hud.bp ? 'warn' : 'bad' };
  } else if (carry.inHand()) { const c = carry.inHand(); if (c.bad || !c.one) s = { icon: 0, n: c.one ? undefined : c.n, text: c.bad ? stuck(c) : 'machines in hand', tone: c.bad ? 'bad' : 'ok' }; }
  else if (G.tool === 'paste') { const b = bill(), q = b.short[0]; s = { icon: q ? q[0] : 0, n: q ? q[1] : b.all, text: q ? (b.short.length > 1 ? `more, and ${b.short.length - 1} other ${b.short.length > 2 ? 'kinds' : 'kind'}` : 'more needed') : 'pieces, all in your pack', tone: q ? 'warn' : 'ok' }; }
  if (note && t < note.till) s = { icon: 0, ...s, text: note.text, tone: note.tone }; else note = null;
  if (s || noted) G.ui.cursor?.(G.inView === false && !g ? null : s); noted = !!s;
}

// What a print in hand asks for that the pack does not have.
let billed = null;
function bill() { const n = G.hud.clip + ':' + G.hudAt; if (billed?.n === n) return billed; const z = G.e.bytes(9), need = new Map(); for (let i = 0; i + 15 < z.length; i += 16) { const k = z[i] | z[i + 1] << 8; need.set(k, (need.get(k) || 0) + 1); } const short = [...need].map(([k, q]) => [k, q - G.has(k)]).filter(q => q[1] > 0).sort((a, b) => b[1] - a[1]); return billed = { n, short, all: z.length / 16 }; }
function mirror() {
  const z = G.e.bytes(9), v = new DataView(z.buffer, z.byteOffset); for (let i = 0; i + 15 < z.length; i += 16) { const k = v.getUint16(i, true), d = v.getUint16(i + 6, true), f = G.foot(k, d); v.setUint16(i + 2, G.hud.clipW - v.getUint16(i + 2, true) - f[0], true); v.setUint16(i + 6, d % 2 ? 4 - d : d, true); } G.e.clip(z); G.refresh(); G.emit('turned', { clip: true, mirror: true });
}
// What stops a machine in hand from going down here.
function stuck(c) {
  if (!c.one) return 'Something is in the way'; const o = c.all[0], d = (o.d + c.turned) % 4, x = o.x + c.dx, y = o.y + c.dy, f = G.foot(o.kind, d); for (let j = 0; j < f[1]; j++) for (let i = 0; i < f[0]; i++) { const t = tileAt(x + i, y + j); if (t?.ent && t.ent !== o.id) return `${G.item(t.kind).name} in the way`; }
  const q = lay.fits(o.kind, d, x, y); return q.code > 1 && q.code !== 4 && q.code !== 7 && why(q, o.kind, d, x, y) || 'No room here';
}

// ---- Gathering: hold either button (or tap) on a tree, rock, ore or wreck. Out of reach, the diver walks over first.
const REACH = { wreck: 7 }, STOP = { wreck: 1.5 }, GO = { wreck: 2.6 };
function begin(p, b) {
  const [px, py] = at(), w = { is: p.is, x: p.x, y: p.y, cx: p.x + .5, cy: p.y + .5, w: 0, h: 0, ore: p.is === 'ore' ? p.t.ore : 0, b, t: now(), mx: G.mx, my: G.my, walk: false, own: false, path: null, seen: [px, py, now()], hits: 0, stuck: 0, tap: false };
  if (p.is === 'wreck') { let x0 = p.x, x1 = p.x, y0 = p.y, y1 = p.y; for (let j = -3; j < 4; j++) for (let i = -5; i < 6; i++) if (tileAt(p.x + i, p.y + j)?.wreck === p.t.wreck) { x0 = Math.min(x0, p.x + i); x1 = Math.max(x1, p.x + i); y0 = Math.min(y0, p.y + j); y1 = Math.max(y1, p.y + j); } w.cx = x0; w.cy = y0; w.w = x1 - x0 + 1; w.h = y1 - y0 + 1; }
  if (off(w) > 20) { deny(6, FAR, p.x + .5, p.y + .5); return false; } work = w; G.mine = true; return true;
}
const off = w => { const [x, y] = at(); return Math.hypot(Math.max(w.cx - x, 0, x - w.cx - w.w), Math.max(w.cy - y, 0, y - w.cy - w.h)); };
const rest = () => { work = null; G.mine = false; };
const gone = w => { const t = tileAt(w.x, w.y); return !t || (w.is === 'ore' ? t.ore !== w.ore || !!t.ent : w.is === 'wreck' ? !!t.open || !t.wreck : !t.deco); };
// Finished one and still holding: on to the next of the same sort close by.
function onward(w) {
  if (w.is === 'ore' || w.is === 'wreck' || grip < 0) { rest(); return; } let best = null, d0 = 4.2; const [px, py] = at();
  for (let j = -4; j < 5; j++) for (let i = -4; i < 5; i++) { const t = tileAt(w.x + i, w.y + j); if (!t?.deco || t.ent || (t.deco < 4 ? 'tree' : t.deco < 7 ? 'coral' : 'rock') !== w.is) continue; const d = Math.hypot(i, j) * .6 + Math.hypot(w.x + i + .5 - px, w.y + j + .5 - py) * .4; if (d < d0) { d0 = d; best = { is: w.is, x: w.x + i, y: w.y + j, t }; } }
  const b = w.b; rest(); if (best) begin(best, b);
}
// One frame of it. Answers with the bits the simulation wants.
function toil(keys) {
  let w = work; if (gone(w)) { onward(w); w = work; if (!w) return keys; }
  if (keys & 15) { if (w.tap) { rest(); return keys; } w.own = true; w.walk = false; } // a walk key always wins
  const d = off(w), reach = REACH[w.is] || 5; let bits = keys;
  if (!w.own) {
    if (!w.walk && d > (w.stuck ? reach : GO[w.is] || 2.1)) { w.walk = true; w.path = null; w.seen = [...at(), now()]; } else if (w.walk && d <= (STOP[w.is] || 1.3)) { w.walk = false; w.path = null; }
    if (w.walk) { const a = steer(w); if (a === null) { w.walk = false; w.stuck = 1; if (d > reach) { deny(6, 'No way there on foot', w.x + .5, w.y + .5); rest(); return keys; } } else bits = head(a, 1); }
  } else if (d > reach && !(keys & 15)) { rest(); return keys; }
  if (d <= reach && !w.walk) bits |= 16; G.ax = w.x; G.ay = w.y; return bits;
}
const head = (a, pace) => 32 | (Math.round(a / Math.PI * 128) & 255) << 8 | Math.round(255 * pace / Math.max(1, G.speed)) << 16;
// Which way to walk now: straight there if nothing stands between, else along the found way, cutting corners it can see past.
function steer(w) {
  const [x, y] = at(), t = now(); if (t - w.seen[2] > 500) { if (Math.hypot(x - w.seen[0], y - w.seen[1]) < .25) { if (w.lost) return null; w.lost = true; w.path = null; } w.seen = [x, y, t]; }
  if (!w.path) { w.path = !w.w && !w.lost && walkable(x, y, w.cx, w.cy) ? [[w.cx, w.cy]] : wayTo(x, y, w.cx, w.cy, STOP[w.is] || 1.3, w.w, w.h); if (!w.path) return null; if (!w.path.length) return w.w ? Math.atan2(w.cx + w.w / 2 - x, y - w.cy - w.h / 2) : Math.atan2(w.cx - x, y - w.cy); }
  let i = 0; while (i < w.path.length - 1 && walkable(x, y, ...w.path[i + 1])) i++; if (i) w.path.splice(0, i); const p = w.path[0]; return Math.atan2(p[0] - x, y - p[1]);
}
// Moving the hand while holding takes the work along, tree to tree or across the ore.
function regrip() { if (grip < 0 || sweep || wipe || lay.drawing() || (work && Math.hypot(G.mx - work.mx, G.my - work.my) < 9)) return; const p = pointAt(G.mx, G.my); if (!digs(p) || (work && p.x === work.x && p.y === work.y)) { if (work) { work.mx = G.mx; work.my = G.my; } return; } const o = work; if (begin(p, grip) && o) { work.own = o.own; work.stuck = o.stuck; } }

// ---- Taking apart: hold the right button, then sweep. One press is one step for Z.
function pry(p) { if (lay.beyond(p.x, p.y)) return deny(6, FAR, p.x + .5, p.y + .5); wipe = { t: now(), q: [], met: new Set(), n: 0, due: 0, seen: [G.mx, G.my], armed: false, hand: !!(G.sel || G.tool) }; meet(p); }
const HOLD = 175;
function meet(p) { if (p.is !== 'ent') { if (G.hud.ghosts && wipe.armed) G.do(2, p.x, p.y, p.x, p.y, wipe.n ? 1 : 0); return; } if (wipe.met.has(p.t.ent) || lay.beyond(p.x, p.y)) return; wipe.met.add(p.t.ent); wipe.q.push([p.t.ent, p.x, p.y, p.t.kind]); }
const px = () => $('view').clientHeight / (2 * G.r.cam.dist * Math.tan(G.r.cam.fov / 2)); // how wide a tile looks
function along(from, f) { const n = Math.min(80, Math.max(1, Math.ceil(Math.hypot(G.mx - from[0], G.my - from[1]) / Math.max(5, px() * .4)))); for (let i = 1; i <= n; i++) f(pointAt(from[0] + (G.mx - from[0]) * i / n, from[1] + (G.my - from[1]) * i / n)); from[0] = G.mx; from[1] = G.my; }
function prying(t) {
  const w = wipe; if (!w.armed) { if (t - w.t < HOLD) { ring((t - w.t) / HOLD, 'red'); return; } w.armed = true; ring(0); }
  while (w.q.length && t >= w.due) {
    const [e, x, y, k] = w.q.shift(), s = G.item(k); if (tileAt(x, y)?.ent !== e) { w.n++; w.met.delete(e); continue; } if (!G.do(2, x, y, x, y, w.n ? 1 : 0)) { deny(1, 'The Ark stands on it', x, y); continue; }
    w.n++; w.met.delete(e); forget(); G.refreshSoon = true; G.lastPut = null; w.due = t > 1e11 ? 0 : t + (s.w * s.h > 1 ? 80 : 12);
  }
}

// ---- Going over machines with a button held: filling and emptying, or passing on settings
function cross(p) {
  if (p.is !== 'ent' || sweep.met.has(p.t.ent)) return; sweep.met.add(p.t.ent); const [x, y, o] = mid(p.t.ent); if (lay.beyond(x, y)) return deny(6, FAR, x, y); const e = p.t.ent - 1;
  if (sweep.settings) { if (G.do(41, G.copied - 1, e)) { G.emit('pasted', { ent: e, x, y }); flash('Settings applied', 'ok', 700); } else if (sweep.met.size < 2) deny(1, `Those settings do not suit ${an(G.item(o.kind).name)}`, x, y); return; }
  const it = G.item(o.kind), was = { ...G.inv }; let v = sweep.verb; if (v !== 'fill' && G.do(33, e)) v = 'take'; else if (v !== 'take') v = 'fill'; if (v === 'fill' || it.burner) if (!G.do(32, e) && v === 'fill') v = '';
  G.refresh(); const got = [], gave = []; for (const i of new Set([...Object.keys(was), ...Object.keys(G.inv)])) { const n = (G.inv[i] || 0) - (was[i] || 0); if (n > 0) got.push([+i, n]); else if (n < 0) gave.push([+i, -n]); }
  if (got.length) G.emit('taken', { ent: e, items: got, x, y, i: sweep.n }); for (const [i, n] of gave) G.emit('fed', { ent: e, item: i, n, x, y, i: sweep.n }); if (got.length || gave.length) { sweep.verb ??= v; sweep.n++; note = null; } else if (!sweep.mild && (sweep.met.size < 2 || !sweep.n)) deny(1, idle(o, it), x, y);
}
const an = n => (/^[AEIOU]/.test(n) ? 'an ' : 'a ') + n;
function idle(o, it) { if (it.class === 5) return 'Empty'; if (it.class === 8 || it.class === 9 || it.class === 14) { const r = G.d.recipes[o.recipe]; if (it.class === 8 && !o.recipe && !(it.cats & 2)) return 'Choose what it makes first'; if (r?.in.some(q => !G.has(q[0]))) return `No ${G.item(r.in.find(q => !G.has(q[0]))[0]).name} in your pack`; return o.fuelN || !it.burner ? 'It has all it can hold' : 'Nothing to burn in your pack'; } return 'Nothing to give or take'; }

// ---- Pressing
function press(ev) {
  G.snd.wake(); if (!G.playing || G.cine || !G.r.eye) return; G.ui.typing()?.blur(); G.mx = ev.clientX; G.my = ev.clientY; G.inView = true; forget(); aimMouse(); if (work?.tap) rest(); note = null; const b = swap(ev.button);
  if (ev.button === 1) { ev.preventDefault(); G.pan = [ev.clientX, ev.clientY]; return; } if (b === 2 && !(ev.button === 0 || !ev.ctrlKey)) return handle(ev); if (b === 2) return lift(ev); if (b === 0) handle(ev);
}
// The right button: take apart what is there, put away what is in hand, or gather.
function lift(ev) {
  const p = pointAt(G.mx, G.my); if (ev.shiftKey) { if (p.is === 'ent') { G.copied = p.t.ent; G.emit('copied', { ent: p.t.ent - 1, kind: p.t.kind }); flash(`${G.item(p.t.kind).name} settings copied. Shift-click others.`, 'ok', 1800); } return; }
  if (carry.busy()) return putBack(); if (G.tool) { G.clear(); return; } if (p.is === 'ent') return pry(p); if (G.sel) { G.clear(); return; } if (digs(p)) { grip = 2; begin(p, 2); return; } if (p.is === 'wreck') flash('Picked clean', 'ok'); else if (G.hud.ghosts) { pry(p); if (wipe) wipe.t = -1e9; }
}
function handle(ev) {
  if (carry.busy()) return setDown(); if (G.tool === 'cut' || G.tool === 'copy' || G.tool === 'move') { G.drag = { box: [G.tx, G.ty] }; return; }
  if (G.tool === 'paste') { const n = G.do(6, ...pasteAt()); if (n) { G.refreshSoon = true; forget(); G.emit('stamped', { n }); } else deny(1, 'Nothing fits here'); return; }
  const p = pointAt(G.mx, G.my); if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey) { G.sel && G.clear(); sweep = { met: new Set(), verb: null, n: 0, seen: [G.mx, G.my] }; cross(p); return; }
  if (ev.shiftKey && !G.sel) { if (!G.copied) { if (p.is === 'ent') flash('Shift-right-click a machine to copy its settings', 'warn', 1800); return; } sweep = { met: new Set(), settings: true, n: 0, seen: [G.mx, G.my] }; cross(p); return; }
  if (G.sel && !G.has(G.sel) && !G.hud.bp) { if (p.is === 'ent' || digs(p)) G.clear(); else return deny(7, `No ${G.item(G.sel).name} in your pack`); }
  if (G.sel) return set(p);
  if (p.is === 'ent') return open(p); if (digs(p)) { G.ui.closeAll(); grip = 0; begin(p, 0); return; } if (p.is === 'wreck') flash('Picked clean', 'ok'); G.ui.closeAll();
}
function open(p) { if (Math.hypot(p.x - G.hud.px, p.y - G.hud.py) > G.hud.reach + 14) return deny(6, FAR, p.x + .5, p.y + .5); G.ui.building(p.t.ent - 1, p.t.kind); }
// Puts down what is in hand. A click on something it cannot replace opens that instead.
function set(p) {
  const k = G.sel, d = G.dir, [x, y] = lay.centre(k, d), was = tileAt(x, y), q = lay.fits(k, d, x, y); G.do(7); const r = q.code > 5 && q.code !== 9 ? 0 : lay.put(k, x, y, d), fresh = G.lastPut && over(k, x, y) && now() - (G.lastAt || 0) < 700;
  if (r) { G.lastAt = now(); dress(x, y); } else if (fresh && q.code === 1) return; else if (p.is === 'ent' && q.code === 1) return open(p); else deny(q.code || 1, why(q.code ? q : { code: 1 }, k, d, x, y), x + .5, y + .5);
  lay.start(k, d, x, y, { r, was, why: q }); if (G.item(k).class === 23) G.clear();
}
// A piece picked up with Q goes down set up like the one it was taken from.
function dress(x, y) {
  const f = G.from, t = f && tileAt(x, y); if (!f || f.kind !== G.sel || !t?.ent || !(f.recipe || f.filter || f.mode || f.clock !== 100)) return; const e = t.ent - 1; if (t.ent === f.ent) return;
  if (tileAt(f.x, f.y)?.ent !== f.ent || !G.do(41, f.ent - 1, e)) { if (f.recipe) G.do(20, e, f.recipe); if (f.filter) G.do(21, e, f.filter); if (f.mode) G.do(22, e, f.mode); if (f.clock !== 100) G.do(23, e, f.clock); } G.emit('dressed', { ent: e, recipe: f.recipe }); forget();
}
function release(ev) {
  const b = swap(ev.button); if (ev.button === 1) { G.pan = null; return; }
  if (sweep) { sweep = null; return; } if (wipe && b === 2) { const w = wipe; if (w.armed && w.q.length) { w.due = 0; prying(1e12); } wipe = null; ring(0); if (!w.armed) { if (w.hand) G.clear(); else flash('Hold to take apart', 'ok', 900); } return; }
  if (grip === b) { grip = -1; const w = work; if (w) { if (now() - w.t < 260 && !w.hits && Math.hypot(G.mx - w.mx, G.my - w.my) < 9) w.tap = true; else rest(); } return; }
  if (b !== 0) return; if (lay.drawing()) { lay.finish(); if (!G.has(G.sel) && !G.hud.bp) G.clear(); return; } const g = G.drag; G.drag = null; if (g?.box) box(...g.box);
}
function box(a, b) {
  const x0 = Math.min(a, G.tx), y0 = Math.min(b, G.ty), x1 = Math.max(a, G.tx), y1 = Math.max(b, G.ty);
  if (G.tool === 'cut') { const n = G.do(2, x0, y0, x1, y1); if (n) flash(`${n} taken apart. ${G.keyName('undo')} puts them back`, 'ok', 1800); else deny(1, 'Nothing there'); G.refreshSoon = true; forget(); }
  else if (G.tool === 'move') pickUp(x0, y0, x1, y1);
  else { const n = G.do(4, x0, y0, x1, y1); G.refresh(); if (n) { G.tool = 'paste'; G.emit('copied', { n }); flash(`${n} copied`, 'ok'); } else deny(1, 'Nothing there to copy'); }
}
const pasteAt = () => [Math.floor(G.wx - G.hud.clipW / 2 + .5), Math.floor(G.wy - G.hud.clipH / 2 + .5)], over = (k, x, y) => { const q = G.lastPut, f = G.foot(k, G.dir); return q && x < q.x + q.w && y < q.y + q.h && x + f[0] > q.x && y + f[1] > q.y; };

// ---- What is in hand
G.clear = () => { const had = G.sel || G.tool || carry.busy(); carry.back(); G.sel = 0; G.tool = ''; G.drag = null; G.from = null; G.smart = true; G.lastPut = null; lay.drop(); if (had) G.emit('hold', { kind: 0 }); };
G.hold = i => { if (!i || !G.item(i)?.class) return; carry.back(); const same = G.sel === i; G.tool = ''; G.from = null; G.smart = true; G.lastPut = null; G.sel = same ? 0 : i; if (work) rest(); G.emit('hold', { kind: G.sel }); };
const BP = 'Research the Drafting Table first';
const tool = t => { carry.back(); G.sel = 0; G.tool = G.tool === t ? '' : t; if (work) rest(); G.emit('hold', { kind: 0, tool: G.tool }); }; G.setTool = tool;
function turn(back) {
  if (carry.busy()) { const k = carry.turn(back); if (k) G.emit('turned', { back, held: true, kind: k }); else deny(1, 'A block moves the way it stands'); return; } if (G.tool === 'paste') { for (let i = back ? 3 : 1; i; i--) G.do(5); G.refresh(); G.emit('turned', { back, clip: true }); return; } if (lay.bend(back)) { G.emit('turned', { back, held: true }); return; }
  if (G.sel) { G.smart = false; G.lastPut = null; G.dir = (G.dir + (back ? 3 : 1)) % 4; G.emit('turned', { back, held: true, kind: G.sel }); return; }
  const p = pointAt(G.mx, G.my); if (p.is !== 'ent') return; const [x, y, o] = mid(p.t.ent); if (lay.beyond(x, y)) return deny(6, FAR, x, y); if (G.do(26, p.t.ent - 1, back ? 3 : 1)) { forget(); G.emit('turned', { back, ent: p.t.ent - 1, kind: o.kind, x, y }); } else deny(1, 'That does not turn', x, y);
}
// Q takes a copy of what is under the pointer into the hand, settings and all; on ore, the best drill in the pack.
function pick() {
  if (G.sel || G.tool || carry.busy()) return G.clear(); const p = pointAt(G.mx, G.my); let k = 0, o = null; if (p.is === 'ent') { o = mid(p.t.ent)[2]; k = o.kind; if (G.item(k).class === 23) return deny(1, 'There is only one'); } else if (p.is === 'ore') { k = p.t.ore === 200 ? 122 : [121, 120, 119].find(i => G.has(i)) || 0; if (!k) return deny(7, 'No drill in your pack'); } else return;
  if (!G.has(k) && !G.hud.bp) return deny(7, `No ${G.item(k).name} in your pack`); G.sel = 0; G.hold(k); if (!o) return; G.dir = o.d; G.smart = false; G.from = { kind: k, ent: p.t.ent, x: o.x, y: o.y, recipe: o.lock ? o.recipe : 0, filter: o.filter, mode: G.item(k).class === 2 ? 0 : o.mode, clock: o.clock };
}
// Undo and redo say where, when it happened out of sight.
let marks = null; for (const k of ['placed', 'removed']) G.on(k, e => marks?.at.push([e.x, e.y]));
function whereabouts(t) { if (!marks || t - marks.t < 160) return; const m = marks; marks = null; if (!m.at.length) return; const on = m.at.some(q => { const p = G.r.project(q[0], 0, q[1]); return p[0] > 0 && p[1] > 0 && p[0] < innerWidth && p[1] < innerHeight; }); if (on) return; const q = m.at[0], a = Math.atan2(q[0] - G.hud.px, G.hud.py - q[1]); flash(`${m.word} ${Math.round(Math.hypot(q[0] - G.hud.px, q[1] - G.hud.py))} m to the ${['north', 'north east', 'east', 'south east', 'south', 'south west', 'west', 'north west'][(Math.round(a / Math.PI * 4) + 8) % 8]}`, 'ok', 2200); }
const undo = () => { const n = G.do(3); G.lastPut = null; forget(); if (n) { marks = { t: now(), at: [], word: 'Undone' }; G.refreshSoon = true; G.emit('undone', { n }); } else deny(0, 'Nothing to undo'); };
const redo = () => { const n = G.do(8); G.lastPut = null; forget(); if (n) { marks = { t: now(), at: [], word: 'Redone' }; G.refreshSoon = true; G.emit('redone', { n }); } else deny(0, 'Nothing to redo'); };
const paste = () => { if (!G.hud.bp) return say(BP); if (G.hud.clip) { G.clear(); tool('paste'); } else say(`Copy something first with ${G.keyName('copy')}`); };
const zoom = d => G.cam.zoom(d);

// ---- Moving things that already stand
// G with the pointer on a machine lifts it; G over bare ground asks for a box. A click sets it down, the right button puts it back.
function pickUp(x0, y0, x1, y1) {
  const n = carry.take(x0, y0, x1, y1); if (n < 1) { deny(n === -2 ? 6 : 1, n === -2 ? FAR : n ? 'The Ark stands on it' : 'Nothing there to move'); return; }
  G.tool = 'carry'; const c = carry.inHand(); G.emit('lifted', { n: c.n, kind: c.kind, x: c.cx, y: c.cz }); G.emit('hold', { kind: c.kind, move: true });
}
function setDown() { const c = carry.inHand(), n = carry.down(); if (!n) return deny(1, stuck(c)); if (n > 0) G.emit('moved', { n, kind: c.kind, x: c.cx + c.dx, y: c.cz + c.dy }); G.tool = ''; G.emit('hold', { kind: 0 }); G.lastPut = null; }
function putBack() { carry.back(); G.tool = ''; G.emit('hold', { kind: 0 }); }
function move(ev, box) { if (carry.busy()) return putBack(); const p = pointAt(G.mx, G.my); G.sel = 0; if (work) rest(); if (p.is === 'ent' && !box && G.tool !== 'move') { const [x, y] = mid(p.t.ent); return pickUp(Math.floor(x), Math.floor(y), Math.floor(x), Math.floor(y)); } tool('move'); }

// ---- Keys
const held1 = {}, DO = {
  turn: ev => turn(ev?.shiftKey), pick, undo: ev => ev?.shiftKey ? redo() : undo(), redo, move: ev => move(ev), copy: () => G.hud.bp ? tool('copy') : say(BP), paste, prints: () => G.hud.bp ? G.ui.toggle('prints') : say(BP), info: () => { G.info = !G.info; pref.set('info', G.info); G.emit('ui', { what: 'toggle', name: 'info', on: G.info }); }, near: () => zoom(-1), far: () => zoom(1),
  escape: () => { if (G.sel || G.tool || carry.busy()) G.clear(); else if (work?.tap) rest(); else if (!G.ui.closeAll()) G.ui.show('menu'); }, look: (ev, on = true) => { G.cam?.look?.(on); },
};
for (const k of ['pack', 'tree', 'ledger', 'chart', 'planner', 'help']) DO[k] = () => G.ui.toggle(k);
// The two holds a trackpad hand needs: F works on whatever is under the pointer, X swept over machines takes them apart. No button to keep down.
const KEYED = 9;
DO.sweep = (ev, on) => {
  if (on && G.tool === 'paste') return mirror();
  if (!on) { if (grip === KEYED) { grip = -1; if (work) rest(); } if (sweep?.keyed) sweep = null; return; }
  const p = pointAt(G.mx, G.my); if (G.sel || G.tool || G.inView === false || G.ui.open) return; if (digs(p)) { grip = KEYED; begin(p, KEYED); } else if (p.is === 'ent') { sweep = { met: new Set(), verb: 'take', n: 0, seen: [G.mx, G.my], keyed: true, mild: true }; cross(p); }
};
DO.cut = (ev, on) => { if (on === false) { if (wipe?.keyed) { wipe = null; ring(0); G.tool = ''; G.emit('hold', { kind: 0 }); } return; } tool('cut'); };
const scythe = t => { if (wipe || G.tool !== 'cut' || G.drag || !G.keys.has(G.codeOf('cut')) || t - (held1.cut || t) < 220) return; const p = pointAt(G.mx, G.my); if (p.is !== 'ent' || lay.beyond(p.x, p.y)) return; pry(p); if (wipe) { wipe.t = -1e9; wipe.keyed = true; } };
// Runs an action by name, as if its key were pressed. Holds take `on`.
G.act = (name, on, ev) => DO[name]?.(ev, on);
const WALK = { up: 1, down: 2, left: 4, right: 8 }, ARROW = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8 };
let altOnly = false, keepTill = 0, kept = 0;
function key(ev) {
  const c = ev.code, ctl = ev.ctrlKey || ev.metaKey, letter = ev.key?.toLowerCase(); if (G.ui?.typing() && c !== 'Escape') return; if (!G.playing) { if (c === 'Escape') G.ui?.closeAll(); return; }
  if (G.cine) { if (c === 'Escape' || c === 'Space') { G.skip = true; ev.preventDefault(); } return; }
  const act = G.actionOf(c), walk = WALK[act] || ARROW[c]; altOnly = /^Alt/.test(c);
  if (ctl) { // by the letter on the key, so Ctrl Z is the key marked Z everywhere. The browser's own shortcuts are kept from stealing the page.
    if ('adefghjkpsuyz'.includes(letter)) ev.preventDefault(); if (ev.repeat && letter !== 'z' && letter !== 'y') return;
    if (letter === 'z') ev.shiftKey ? redo() : undo(); else if (letter === 'y') redo(); else if (letter === 'c') DO.copy(); else if (letter === 'x') { ev.preventDefault(); move(null, true); } else if (letter === 'v') paste(); else if (letter === 's') G.save(); else if (walk && !ev.metaKey) G.keys.add(c); return;
  }
  if (walk) { ev.preventDefault(); G.keys.add(c); return; } if (ev.repeat) { if (act || c === 'Tab') ev.preventDefault(); if (act !== 'near' && act !== 'far') return; }
  const n = /^Digit(\d)$/.exec(c); if (n) { const i = (+n[1] + 9) % 10; if (G.ui.over) { G.bar[i] = G.bar[i] === G.ui.over ? 0 : G.ui.over; G.ui.bar(); } else G.bar[i] ? G.hold(G.bar[i]) : say('Empty. Point at something in your pack and press a number.'); return; }
  if (c === 'Escape') { ev.preventDefault(); return DO.escape(); } G.keys.add(c); if (!act) return; ev.preventDefault(); held1[act] = now(); if (act !== 'info') DO[act]?.(ev, true);
}
function keyUp(ev) {
  const c = ev.code, act = G.actionOf(c); G.keys.delete(c); if (/^Alt/.test(c)) { if (G.playing) ev.preventDefault(); if (altOnly && act === 'info' && !G.cine && !G.ui.typing()) DO.info(); altOnly = false; }
  if (/^Meta/.test(c)) { kept = bits(); keepTill = now() + 130; for (const k of G.keys) if (!/^Shift|^Alt/.test(k)) G.keys.delete(k); } // a Mac never says that a letter let go under Cmd came up; keys still down say so again at once
  if (act === 'look' || act === 'sweep' || act === 'cut') DO[act](ev, false);
}
const bits = () => { let b = 0; for (const c of G.keys) b |= WALK[G.actionOf(c)] || ARROW[c] || 0; return b; };

// The keys and buttons held this frame, as the simulation wants them: 1 up, 2 down, 4 left, 8 right, 16 work on (G.ax, G.ay), 32 a heading.
export function held() {
  forget(); G.ax = G.tx; G.ay = G.ty; if (!G.playing || G.cine || G.ui.typing()) { if (work) rest(); return 0; } let k = bits() || (now() < keepTill ? kept : 0); if (k & 15) G.offx = G.offy = 0;
  if (G.stick && !(k & 15)) { G.offx = G.offy = 0; k = head(G.stick[0], G.stick[1]); } else if ((k & 15) && G.speed > 1.01) k = head(Math.atan2((k & 8 ? 1 : 0) - (k & 4 ? 1 : 0), (k & 1 ? 1 : 0) - (k & 2 ? 1 : 0)), (k & 5) && (k & 10) && !((k & 3) === 3 || (k & 12) === 12) || true ? 1 : 0) | (k & 15);
  G.held = k & 47; if (work) k = toil(k); else if (wipe && !wipe.armed && wipe.q[0]) { G.ax = wipe.q[0][1]; G.ay = wipe.q[0][2]; k |= 16; } return k;
}
let asked = null, pinch = 1;
export function inputFrame(t) {
  const dt = Math.min(.1, (t - (last || t)) / 1000); last = t; springFrame(dt, (G.keys.has(G.codeOf('wind')) || !!G.winding) && !G.ui.typing(), !!G.cine || G.ui.paused()); if (G.cine) { stop(); tag(t); return; } if (!G.r.eye) return;
  scythe(t); if (wipe) prying(t); if (lay.drawing()) lay.move(t);
  if (G.keys.has(G.codeOf('sweep')) && t - (G.sweep || 0) > 120) { G.sweep = t; if (G.do(40)) { G.emit('swept', {}); G.refreshSoon = true; } }
  whereabouts(t); look(t); tag(t); pointer(); fingers?.fingerFrame?.(t);
}
// What the pointer is on, for the tooltip and the brackets on the ground.
function look(t) {
  const busy = G.sel || G.tool || carry.busy() || G.inView === false; if (busy && !work) { G.hit = null; if (G.hover) G.hover = null; return; }
  const p = G.hit = work ? { is: work.is, x: work.x, y: work.y, t: tileAt(work.x, work.y) || {} } : pointAt(G.mx, G.my); G.hx = p.x; G.hy = p.y; G.hover = p.t; if (!G.r.area || G.ui.open && !work) return;
  if (p.is === 'ent') { const [x, y, o] = mid(p.t.ent), f = G.foot(o.kind, o.d); G.r.area(x, y, f[0], f[1], 16, 1, wipe ? 1 : 0); if (G.item(o.kind).class === 4) { const s = G.item(o.kind).size, a = o.d * Math.PI / 2, dx = Math.round(Math.sin(a)) * s, dy = -Math.round(Math.cos(a)) * s; G.r.area(x - dx, y - dy, 1, 1, 14, 1); G.r.area(x + dx, y + dy, 1, 1, 15, 1); } }
  else if (digs(p) && p.is !== 'wreck') G.r.area(p.x + .5, p.y + .5, 1, 1, 16, .8);
}
// What is in hand, for the outline the simulation draws: mode 1 build, 2 paste, 3 dismantle, 4 copy. `grid` keeps the grid on without an outline.
export function brush() {
  let mode = 0, kind = 0, x = G.tx, y = G.ty, x1 = 0, y1 = 0, grid = false; const show = G.playing && !G.cine && G.inView !== false, g = lay.drawing(); asked = null;
  if (show && carry.busy()) grid = true; else if (show && G.sel) {
    kind = G.sel; grid = true; if (G.smart !== false && !g) { const s = kind + ':' + G.tx + ':' + G.ty; if (s !== seen) { seen = s; G.dir = lay.smart(kind, G.tx, G.ty); } } else seen = '';
    [x, y] = lay.centre(kind, G.dir); if (g) mode = g.c === 2 || g.c === 12 ? 1 : 0; else if (G.lastPut && over(kind, x, y)) mode = 0; else { G.lastPut = null; mode = 1; asked = lay.fits(kind, G.dir, x, y); }
  } else if (show && G.tool === 'paste') { mode = 2;[x, y] = pasteAt(); } else if (show && G.tool === 'cut') { mode = 3; const b = G.drag?.box || [x, y]; x1 = Math.max(b[0], x); y1 = Math.max(b[1], y); x = Math.min(b[0], G.tx); y = Math.min(b[1], G.ty); } else if (show && (G.tool === 'copy' || G.tool === 'move')) mode = 4;
  return { mode, kind, x, y, x1, y1, grid };
}
// Everything let go at once: the window lost focus, a film began.
function stop() { grip = -1; wipe = sweep = null; G.pan = null; G.stick = null; ring(0); if (work) rest(); if (lay.drawing()) lay.finish(); G.drag = null; }

// ---- The pointer itself, and the ring that closes round it while a hold counts down
const ring = (p, tone) => hoopAt(p, tone);
function pointer() {
  const p = G.hit, t = G.pan ? 'grab' : wipe || G.tool === 'cut' ? 'bar' : carry.busy() ? 'grab' : G.sel || G.tool === 'paste' ? 'tweezers' : G.tool === 'copy' || G.tool === 'move' ? 'arrow' : work || digs(p) ? 'pick' : p?.is === 'ent' ? 'hand' : 'arrow'; wear(t, $('view'));
}

// The hand as something that can be driven: by the mouse here, by fingers in touch.js.
function slide(e) {
  if (lay.drawing()) { aimMouse(); lay.move(); } else if (wipe) along(wipe.seen, meet); else if (sweep) along(sweep.seen, cross); else if (grip >= 0) regrip();
}
const hands = { press, release, slide, stop, prime: () => swap(0), right: () => swap(2), pry: p => { pry(p); if (wipe) wipe.t = -1e9; } }; let fingers = null;
const reachFor = e => { fingers ??= import('./touch.js').then(m => { fingers = m; m.fingers(hands, e); }).catch(() => { fingers = null; }); };

export function wireInput() {
  const v = $('view'); wear('arrow', v); v.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; v.setPointerCapture?.(e.pointerId); press(e); }); addEventListener('pointerup', e => G.playing && e.pointerType !== 'touch' && release(e)); addEventListener('pointercancel', e => e.pointerType !== 'touch' && stop());
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return; G.mx = e.clientX; G.my = e.clientY; G.inView = e.target === v || !!(wipe || sweep || grip >= 0 || lay.drawing()); if (altOnly) altOnly = false; if (!G.playing) return;
    if (G.pan) { G.offx = (G.offx || 0) - (e.clientX - G.pan[0]) * G.zoom / 900; G.offy = (G.offy || 0) - (e.clientY - G.pan[1]) * G.zoom / 750; G.pan = [e.clientX, e.clientY]; } if (!G.r?.eye) return;
    slide(e);
  });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !fingers) reachFor(e); }, true); if (matchMedia('(hover:none) and (pointer:coarse)').matches) setTimeout(() => fingers || reachFor(), 1500);
  for (const k of ['gesturestart', 'gesturechange', 'gestureend']) addEventListener(k, e => { e.preventDefault(); if (fingers?.fingerFrame && document.body.classList.contains('fingers')) return; if (k === 'gesturestart') pinch = 1; else if (G.playing && G.inView !== false && !G.ui.open) { zoom(Math.log(pinch / e.scale) / Math.log(1.13)); pinch = e.scale; } }, { passive: false }); // a trackpad pinch in Safari
  v.addEventListener('wheel', e => { e.preventDefault(); if (G.playing) zoom(Math.max(-3, Math.min(3, e.deltaY / (e.ctrlKey ? 12 : 90)))); }, { passive: false });
  addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false }); // a pinch over a panel must not blow up the page
  addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); }); addEventListener('keydown', key); addEventListener('keyup', keyUp); addEventListener('blur', () => { G.keys.clear(); altOnly = false; keepTill = 0; DO.look(null, false); stop(); });
  G.on('mined', () => { if (work) { work.hits++; if (work.tap && work.is === 'ore') rest(); } }); G.on('full', () => { if (work) { const t = work.tap; if (t) rest(); flash('Your pack is full'); } }); G.on('begin', () => { stop(); G.clear(); });
}
