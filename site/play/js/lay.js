import { G } from './state.js';
import { tileAt, forget } from './aim.js';
// Drawing with a held button. A drag keeps the list of what it has laid, so coming back takes it up again, a wandering hand stays on the line,
// and something in the way is passed underneath.
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], BELT = 1, TUNNEL = 2, SPLIT = 3, PIPE = 11, PTUN = 12, POLE = 19, CRADLE = 23, HOLD = 140;
let g = null;
const cls = k => G.item(k).class, beltish = t => !!t?.ent && cls(t.kind) <= SPLIT, left = k => G.has(k) || (G.hud.bp ? 1e9 : 0);
const drawing = () => g;
const centre = (k, d) => { const f = G.foot(k, d); return [Math.floor(G.wx - f[0] / 2 + .5), Math.floor(G.wy - f[1] / 2 + .5)]; };
const beyond = (x, y) => !G.hud.bp && Math.hypot(x - G.hud.px, y - G.hud.py) > G.hud.reach + 14;

// Will it go there, and if not, why? The simulation answers: 0 fits, 4 replaces, anything else is a reason (see json 12).
function fits(k, d, x, y) { return G.e.json(12, k | d << 8, x | y << 9) || guess(k, d, x, y); }
function guess(k, d, x, y) { const f = G.foot(k, d); if (beyond(x, y)) return { code: 6 }; let over = 0; for (let j = 0; j < f[1]; j++) for (let i = 0; i < f[0]; i++) { const t = tileAt(x + i, y + j); if (!t || t.ground > 3) return { code: 8 }; if (t.wreck) return { code: 1 }; if (t.ent) over = t; } if (over) return { code: cls(over.kind) === cls(k) && !(over.kind === k && over.d === d) ? 4 : 1 }; return { code: left(k) ? 0 : 7 }; }

// Puts one down in this drag's undo step. Counts what is left without waiting for the next report.
function put(k, x, y, d, mode = 2) { const was = tileAt(x, y), r = G.do(1, k, x, y, d, mode); if (!r) return 0; if (r === 1 && !(was?.ent && was.kind === k) && G.inv[k]) G.inv[k]--; forget(); G.refreshSoon = true; if (r === 1) { const f = G.foot(k, d); G.lastPut = { x, y, w: f[0], h: f[1] }; } return r; }
function take(x, y) { const t = tileAt(x, y); if (!t?.ent) return; if (G.do(2, x, y, x, y, 1)) G.inv[t.kind] = (G.inv[t.kind] || 0) + 1; forget(); G.refreshSoon = true; }

function start(k, d, x, y, got) {
  const c = cls(k), f = G.foot(k, d), it = G.item(k); if (c === CRADLE) return g = null; G.drag = { belt: true };
  g = { k, c, d, run: -1, w: c === POLE ? it.size : f[0], h: c === POLE ? it.size : f[1], line: c === BELT || c === PIPE, tk: c === BELT ? k + 3 : 137, path: [{ x, y, d, own: !!got.r && !got.was?.ent, was: got.was, hole: !got.r }], still: performance.now(), rest: performance.now(), mx: 0, my: 0, why: got.r ? null : got.why, told: got.r ? 0 : got.why?.code, seen: [G.wx, G.wy] };
  if (c === TUNNEL && got.r) { const e = tileAt(x, y)?.ent; if (e && G.e.json(2, e - 1).mode) g.path[0].tun = 'out'; } return g;
}
const last = () => g.path[g.path.length - 1];
// What already lies there and must not be cut: a belt that is part of someone else's line, met from the side.
const crosses = (t, x, y, d) => g.c === BELT && beltish(t) && cls(t.kind) === BELT && t.d % 2 !== d % 2 && !g.path.some(p => p.x === x && p.y === y) && (beltish(tileAt(x + DX[t.d], y + DY[t.d])) || beltish(tileAt(x - DX[t.d], y - DY[t.d])));
function face(p, d) { if (g.c !== BELT || p.d === d || p.tun) return; G.do(1, g.k, p.x, p.y, d, 2); p.d = d; forget(); G.refreshSoon = true; }

// One tile on. True if the line now ends there.
function step(d, far) {
  const p = last(), x = p.x + DX[d], y = p.y + DY[d], t = tileAt(x, y), same = t?.ent && t.kind === g.k && (g.c === PIPE || t.d === d), cut = crosses(t, x, y, d); if (p.tun === 'in' || (p.tun === 'out' && p.d !== d)) return false;
  if (!cut && (same || !t?.ent || cls(t.kind) === g.c)) {
    const q = same ? { code: 0 } : fits(g.k, d, x, y); if (same || q.code === 0 || q.code === 4) { face(p, d); const r = same || put(g.k, x, y, d); if (r) { g.path.push({ x, y, d, in: d, own: !same && !t?.ent, was: t }); g.why = null; return true; } }
    g.why = left(g.k) ? { ...q, end: far < 2 } : { code: 7 }; if (g.why.code > 5 && g.why.code < 8) return false;
  } else g.why = { code: 1, cut, end: far < 2 };
  return dive(d, far, t);
}
// Under whatever is in the way, if a pair of tunnels will reach and the hand has already gone past it.
function dive(d, far, over) {
  const p = last(), it = G.item(g.tk), n = g.path.length; if (!it?.class || left(g.tk) < 2) { g.why.tip = it?.name; return false; } if (n > 1 && p.in !== d || p.tun || (g.c === BELT && !p.own && p.was?.ent)) return false;
  for (let s = 2; s <= it.size; s++) {
    const x = p.x + DX[d] * s, y = p.y + DY[d] * s, t = tileAt(x, y); if (!t || t.ent || t.wreck || fits(g.k, d, x, y).code !== 0) continue; if (far < s) { g.why = { code: 0, dive: true }; return false; }
    const back = { ...p }; take(p.x, p.y); if (!put(g.tk, p.x, p.y, d, 0)) { put(g.k, p.x, p.y, p.d); return false; } if (!put(g.tk, x, y, g.c === PIPE ? (d + 2) % 4 : d, g.c === PIPE ? 0 : 1)) { take(p.x, p.y); put(g.k, p.x, p.y, p.d); return false; }
    p.tun = 'in'; p.back = back; p.d = d; g.path.push({ x, y, d, in: d, own: true, tun: 'out' }); g.why = null; G.emit('dived', { x, y, n: s }); return true;
  }
  g.why.wide = true; return false;
}
// Takes up the end of the line.
function reel() {
  const p = g.path.pop(), q = last(); if (p.own) take(p.x, p.y); else if (p.was?.ent && !p.hole) { G.do(1, p.was.kind, p.x, p.y, p.was.d, 2); forget(); G.refreshSoon = true; }
  if (p.tun === 'out' && q?.tun === 'in') { take(q.x, q.y); put(g.k, q.x, q.y, q.back.d); delete q.tun; delete q.back; }
  if (q) { g.run = q.in ?? -1; if (g.run >= 0) face(q, g.run); } g.why = null; G.lastPut = q ? { x: q.x, y: q.y, w: 1, h: 1 } : null;
}

// Belts and pipes: follow the hand to (wx, wy).
function follow(wx, wy, t, force) {
  const cx = Math.floor(wx), cy = Math.floor(wy), hit = g.path.findIndex(p => p.x === cx && p.y === cy); if (hit >= 0) { while (g.path.length - 1 > hit) reel(); g.still = t; return; }
  for (let guard = 0; guard < 400; guard++) {
    const p = last(), ax = cx - p.x, ay = cy - p.y; if (!ax && !ay) return;
    if (g.run < 0) {
      const flat = G.dir % 2 ? ax !== 0 : ay === 0, h = ax > 0 ? 1 : 3, v = ay > 0 ? 2 : 0; let d = -1; if (step(flat ? h : v, Math.abs(flat ? ax : ay))) d = flat ? h : v; else if (flat ? ay : ax) { if (step(flat ? v : h, Math.abs(flat ? ay : ax))) d = flat ? v : h; }
      if (d < 0) return; g.run = G.dir = d; continue;
    }
    const d = g.run, wide = d % 2 === 1, on = ax * DX[d] + ay * DY[d], off = wide ? wy - p.y - .5 : wx - p.x - .5, side = Math.abs(off), to = wide ? (off > 0 ? 2 : 0) : (off > 0 ? 1 : 3);
    if (on < 0 && side < .8) { if (p.in === d && g.path.length > 1) { reel(); if (g.run !== d) return; continue; } }
    const blocked = on > 0 && !step(d, on); if (on > 0 && !blocked) { g.still = t; continue; }
    if (blocked && g.why?.code > 5) return;
    // Turn when the hand has plainly gone sideways, or has stopped. While it runs slantwise the line only grows, so a slant ends as one clean corner.
    const across = Math.abs(wide ? g.my : g.mx) > Math.abs(wide ? g.mx : g.my) * 1.3, idle = force || t - g.rest > HOLD;
    if ((side >= 1.5 && (across || idle || blocked)) || (side >= .95 && ((idle && t - g.still > HOLD) || force || on < 0)) || (blocked && side >= .8)) { if (!step(to, Math.abs(wide ? ay : ax))) return; g.run = to; G.dir = to; g.still = t; continue; }
    return;
  }
}
// Everything else goes down in a row, edge to edge, or poles as far apart as their wires reach.
function row(wx, wy) {
  const f = G.foot(g.k, g.d), x = Math.floor(wx - f[0] / 2 + .5), y = Math.floor(wy - f[1] / 2 + .5);
  for (let guard = 0; guard < 80; guard++) {
    const p = last(), ax = x - p.x, ay = y - p.y; if (g.run < 0) { if (Math.abs(ax) < g.w && Math.abs(ay) < g.h) return; g.run = Math.abs(ax) / g.w >= Math.abs(ay) / g.h ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0); }
    const d = g.run, wide = d % 2 === 1, s = wide ? g.w : g.h, on = ax * DX[d] + ay * DY[d], off = wide ? ay : ax;
    if (on <= 0 && g.path.length > 1 && p.in === d && Math.abs(off) < (wide ? g.h : g.w)) { const q = g.path[g.path.length - 2]; if ((x - q.x) * DX[d] + (y - q.y) * DY[d] > s / 2) return; g.path.pop(); if (p.own) take(p.x, p.y); g.run = last().in ?? -1; continue; }
    if (on >= s) {
      let nx = p.x + DX[d] * s, ny = p.y + DY[d] * s, ok = 0, q = null; if (g.c === POLE) { for (let r = s; r > 1 && !ok; r--) { nx = p.x + DX[d] * r; ny = p.y + DY[d] * r; q = fits(g.k, g.d, nx, ny); ok = q.code === 0; } }
      else { q = fits(g.k, g.d, nx, ny); ok = q.code === 0 || q.code === 4; } const was = tileAt(nx, ny), r = ok ? put(g.k, nx, ny, g.d) : 0; if (!r) { g.why = left(g.k) ? q : { code: 7 }; if (g.why.code === 7 || g.why.code === 6 || g.c === POLE) return; } else g.why = null;
      g.path.push({ x: nx, y: ny, in: d, own: r === 1 && !was?.ent, hole: !r }); continue;
    }
    if (Math.abs(off) >= (wide ? g.h : g.w) && (on < s)) { g.run = wide ? (off > 0 ? 2 : 0) : (off > 0 ? 1 : 3); continue; }
    return;
  }
}
// Tunnels by themselves: in, out at full reach, in again on the next tile.
function burrow(wx, wy, end) {
  const cx = Math.floor(wx), cy = Math.floor(wy), size = G.item(g.k).size, pipe = g.c === PTUN;
  for (let guard = 0; guard < 60; guard++) {
    const p = last(), ax = cx - p.x, ay = cy - p.y; if (!ax && !ay) return; if (g.run < 0) { g.run = Math.abs(ax) >= Math.abs(ay) ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0); if (p.own && p.tun !== 'out') { take(p.x, p.y); put(g.k, p.x, p.y, g.run, 0); p.tun = 'in'; G.dir = g.run; } else p.tun = 'out'; }
    const d = g.run, on = ax * DX[d] + ay * DY[d]; if (on <= 0) { if (g.path.length > 1 && on < 0) { g.path.pop(); if (p.own) take(p.x, p.y); continue; } return; }
    const out = p.tun === 'in'; let s = out ? size : 1; if (out && on < size) { if (!end || on < 2) return; s = on; } let ok = false; for (; s > 0 && !ok; s--) { const x = p.x + DX[d] * s, y = p.y + DY[d] * s, q = fits(g.k, out && pipe ? (d + 2) % 4 : d, x, y); if (q.code === 0 && put(g.k, x, y, out && pipe ? (d + 2) % 4 : d, out && !pipe ? 1 : 0)) { g.path.push({ x, y, in: d, own: true, tun: out ? 'out' : 'in' }); g.why = null; ok = true; break; } g.why = left(g.k) ? q : { code: 7 }; if (!out) break; } if (!ok) return; if (end) return;
  }
}

// The hand moved, or a frame passed. Walks the whole stroke, so a fast hand leaves no gaps.
function move(t = performance.now()) {
  if (!g) return; const [x0, y0] = g.seen, n = Math.max(1, Math.ceil(Math.hypot(G.wx - x0, G.wy - y0) / .5)); const dx = (G.wx - x0) / n, dy = (G.wy - y0) / n, fade = Math.exp(-Math.hypot(dx, dy) / 1.1); g.seen = [G.wx, G.wy]; if (Math.hypot(dx * n, dy * n) > .06) g.rest = t;
  for (let i = 1; i <= Math.min(n, 120); i++) { g.mx = g.mx * fade + dx; g.my = g.my * fade + dy; const x = x0 + (G.wx - x0) * i / n, y = y0 + (G.wy - y0) * i / n; g.line ? follow(x, y, t) : g.c === TUNNEL || g.c === PTUN ? burrow(x, y) : row(x, y); }
  if (g.why?.code && !g.why.end && g.why.code !== g.told) { g.told = g.why.code; const p = last(); G.emit('denied', { x: p.x + .5, y: p.y + .5, code: g.why.code, soft: true }); } else if (!g.why) g.told = 0;
}
// R in mid-drag: turn the line here and now.
function bend(back) { if (!g?.line) return false; const p = last(), d = ((g.run < 0 ? G.dir : g.run) + (back ? 3 : 1)) % 4; face(p, d); g.run = d; G.dir = d; g.still = performance.now(); return true; }
function finish() {
  if (!g) return; if (g.c === TUNNEL || g.c === PTUN) { burrow(G.wx, G.wy, true); const p = last(); if (g.path.length > 2 && p.tun === 'in' && p.own) take(p.x, p.y); }
  else if (g.line) { g.still = -1e9; follow(G.wx, G.wy, performance.now(), true); }
  const p = last(), f = g.line ? [1, 1] : G.foot(g.k, g.d); if (!p.hole) G.lastPut = { x: p.x, y: p.y, w: f[0], h: f[1] }; g = G.drag = null;
}
const drop = () => { g = G.drag = null; };

// ---- Which way round? Until the player turns it by hand, a piece looks at its neighbours.
function smart(k, x, y) {
  const c = cls(k), n = d => tileAt(x + DX[d], y + DY[d]);
  if (c === BELT || c === SPLIT) { for (const d of [G.dir, 0, 1, 2, 3]) { const b = n((d + 2) % 4); if (beltish(b) && b.d === d) return d; } return G.dir; }
  if (c === TUNNEL) { const s = G.item(k).size; for (const d of [G.dir, 0, 1, 2, 3]) for (let i = 1; i <= s; i++) { const t = tileAt(x - DX[d] * i, y - DY[d] * i); if (t?.ent && t.kind === k && t.d === d) { const o = G.e.json(2, t.ent - 1); if (o && !o.mode && !paired(t.ent, k, d, x - DX[d] * i, y - DY[d] * i, s)) return d; break; } } for (const d of [G.dir, 0, 1, 2, 3]) { const b = n((d + 2) % 4); if (beltish(b) && b.d === d) return d; } return G.dir; }
  if (c === 4) return arm(k, x, y);
  return G.dir;
}
const paired = (e, k, d, x, y, s) => { for (let i = 1; i <= s; i++) { const t = tileAt(x + DX[d] * i, y + DY[d] * i); if (t?.ent && t.kind === k && t.d === d) return true; } return false; };
// An arm between two things: from the belt or chest to the machine if that machine can still use a feeder, otherwise out of it.
const EATS = new Set([8, 9, 14, 18, 23, 24]), GIVES = new Set([8, 21]), HOLDS = new Set([1, 2, 3, 5]);
function arm(k, x, y) {
  const s = G.item(k).size, at = d => tileAt(x + DX[d] * s, y + DY[d] * s); let best = G.dir, score = 0;
  for (const d of [G.dir, 0, 1, 2, 3]) {
    const a = at((d + 2) % 4), b = at(d), ca = a?.ent ? cls(a.kind) : 0, cb = b?.ent ? cls(b.kind) : 0; let v = 0;
    if (cb && EATS.has(cb) && ca && HOLDS.has(ca)) v = 6.5 + (wanted(a, b) ? 3 : 0) - (served(b, true, x, y) ? 2 : 0); else if (ca && GIVES.has(ca) && cb && (HOLDS.has(cb) || EATS.has(cb))) v = 6 - (HOLDS.has(cb) && wanted(b, a) ? 3 : 0) - (served(a, false, x, y) ? 2 : 0) + (EATS.has(cb) ? 1 : 0); else if (ca && cb) v = 4; else if (cb && EATS.has(cb)) v = 2.5 - (served(b, true, x, y) ? 1 : 0); else if (ca && GIVES.has(ca)) v = 2; else if (ca || cb) v = 1;
    if (v > score + (best === G.dir ? 0 : .01)) { score = v; best = d; }
  }
  return best;
}
// Does what this belt or chest carries go into that machine?
function wanted(from, to) { const o = G.e.json(2, from.ent - 1), has = new Set((o.belt || []).concat((o.chest || []).map(c => c[0]))); if (!has.size) return false; if (cls(to.kind) !== 8) return true; if (!to.recipe) return [...has].some(i => i < 10 || G.item(i).fuel); const r = G.d.recipes[to.recipe]; return r.in.some(q => has.has(q[0])) || !!(G.item(to.kind).burner && [...has].some(i => G.item(i).fuel)); }
// Is there already an arm putting into (or taking out of) this machine?
function served(m, into, sx, sy) { const o = G.e.json(2, m.ent - 1), f = G.foot(o.kind, o.d); for (let j = -1; j <= f[1]; j++) for (let i = -1; i <= f[0]; i++) { const x = o.x + i, y = o.y + j; if ((i >= 0 && i < f[0] && j >= 0 && j < f[1]) || (x === sx && y === sy)) continue; const t = tileAt(x, y); if (!t?.ent || cls(t.kind) !== 4) continue; const q = tileAt(x + DX[t.d] * (into ? 1 : -1), y + DY[t.d] * (into ? 1 : -1)); if (q?.ent === m.ent) return true; } return false; }
export const lay = { drawing, centre, beyond, fits, put, start, move, bend, finish, drop, smart };
