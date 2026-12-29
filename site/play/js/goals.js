import { $, el, fmt } from './util.js';
import { ACTIONS } from './keys.js';
// The goal card, what it pays, and the marker that shows where the next thing is.
// What a goal measures, as data.blood numbers it.
export const GOAL = { MADE: 0, PLACED: 1, TECH: 2, STAGE: 3, RATE: 4, POWER: 5, WRECK: 7, FED: 13, DRILLS: 14, SHIPS: 15, KEEL: 16 };
const FURN = [123, 124, 125], DRILLS = [119, 120, 121], POOL = 4, KELP = 7, SEEP = 19, HULL = 40, UNIT = { 4: ' a minute', 5: ' MW' };
const LETTER = Object.fromEntries(ACTIONS.filter(a => /^Key/.test(a[2])).map(a => [a[2][3], a[0]]));
const SEAL = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#8d6825"/><circle cx="20" cy="19.4" r="17.6" fill="#dcb86c"/><circle cx="20" cy="20" r="14.4" fill="none" stroke="#8d6825" stroke-width="1.2" stroke-dasharray="1.2 2.1"/><path d="M12.6 20.6l5 5.2 9.6-11" fill="none" stroke="#5b4212" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.6 19.8l5 5.2 9.6-11" fill="none" stroke="#fff3cf" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/></svg>';
const wait = ms => new Promise(k => setTimeout(k, ms));

export const Goals = Base => class extends Base {
  goalReset() { this.run = (this.run || 0) + 1; this.due = []; this.owed = {}; this.paying = false; this.shown = null; this.mark = null; this.lag = [0, 0]; this.pin = null; this.keep = [350, 200]; this.spouts = []; this.falls = []; this.walked = new Set(); this.wk = null; for (const a of $('goal').getAnimations()) a.cancel(); }
  goalMake() {
    const p = $('pointer'); p.textContent = ''; const w = el('span', 'disc'); w.append(this.ic(0)); p.append(el('u'), w, el('b', 'num')); this.goalReset();
    addEventListener('keydown', e => { if (this.caps?.isConnected) { const n = this.G.actionOf(e.code) || { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code]; if (n && !this.walked.has(n) && this.G.playing) { const c = this.caps.querySelector(`[data-k=${n}]`); if (c) { this.walked.add(n); c.classList.add('lit'); this.move(c, 'pop'); this.G.emit('ui', { what: 'tick', name: 'key' }); } } } });
    const G = this.G; G.on('placed', () => { this.worksRev = (this.worksRev || 0) + 1; }); G.on('removed', () => { this.worksRev = (this.worksRev || 0) + 1; });
    G.on('impact', e => { this.falls.push([e.x, e.y, performance.now()]); if (this.falls.length > 40) this.falls.shift(); }); G.on('shard', e => { let b = -1, m = 9; this.falls.forEach((f, i) => { const d = (f[0] - e.x) ** 2 + (f[1] - e.y) ** 2; if (d < m) { m = d; b = i; } }); if (b >= 0) this.falls.splice(b, 1); });
  }

  // ---- The card
  // Words with the keys and the mouse drawn as keys and a mouse, in the player's own letters.
  rich(text) {
    const G = this.G, p = el('p'); let at = 0; for (const m of text.matchAll(/\b(right mouse button|right mouse|W A S D|[BCEFGHMPQRTVXZ])\b(?!['’])/gi)) { if (m[0].length === 1 && m[0] !== m[0].toUpperCase()) continue; p.append(text.slice(at, m.index)); at = m.index + m[0].length; if (/mouse/i.test(m[0])) { const left = G.opt('hand', 'right') === 'left'; p.append(m[0].replace(/right/i, left ? 'left' : 'right'), ' ', el('i', 'mouse' + (left ? ' left' : ''))); } else if (m[0].length > 1) ['up', 'left', 'down', 'right'].forEach(k => p.append(el('kbd', '', G.keyName(k)))); else p.append(el('kbd', '', G.keyName(LETTER[m[0]]))); } p.append(text.slice(at)); return p;
  }
  goalCard(i) {
    const G = this.G, h = G.hud, e = $('goal'), g = G.visit ? null : G.d.goals[i], c = this.shown = { i, g }; e.textContent = ''; e.className = ''; this.caps = null;
    if (!g) { const q = G.visit ? ['A finished works', 'Point at anything to see what it does. Take it apart if you like. It is only kept if you save it.'] : h.stage === 6 && !h.escaped ? ['Leave', 'Open the Cradle and release the escapement.'] : ['Your own time', 'Every goal is met. Complications are in the ledger.']; const m = el('div', 'more'), d = el('div'); d.append(el('p', '', q[1])); m.append(d); e.append(el('h2', '', q[0]), m); e.classList.add('plain'); return; }
    const more = el('div', 'more'), d = el('div'), rw = el('div', 'rw'), pay = el('span', 'pay'), tr = el('div', 'track'); d.append(this.rich(g.hint)); if (i === 0 && !/W A S D/.test(g.hint)) { const w = this.caps = el('div', 'caps'); for (const k of ['up', 'left', 'down', 'right']) { const b = el('kbd', this.walked.has(k) ? 'lit' : '', G.keyName(k)); b.dataset.k = k; w.append(b); } w.append('to walk'); d.append(w); } else if (i === 0) { this.caps = d; d.querySelectorAll('kbd').forEach((b, j) => { b.dataset.k = ['up', 'left', 'down', 'right'][j]; }); }
    c.n = el('span', 'num'); c.b = el('b'); tr.append(c.b); if (this.oreGoal(g)) { c.ores = [4, 5, 3].map(o => { const s = this.ic(o, 'ore'); s.dataset.tip = G.item(o).name; return s; }); c.n = el('span', 'ores'); c.n.append(...c.ores); } if (g.rn) { pay.append(`+${g.rn}`, this.ic(g.reward)); pay.dataset.i = g.reward; } rw.append(c.n, pay); more.append(d); e.append(el('h2', '', g.name), more, rw, tr); c.pay = pay; c.seal = el('i', 'seal'); c.seal.innerHTML = SEAL; e.append(c.seal);
  }
  // How far along, 0 to 1, and in words. A stage counts its parts and a study its dials, so no bar waits at nothing.
  goalAt(g, v = this.G.hud.goalv) {
    const G = this.G, h = G.hud; if (g.what === GOAL.STAGE && v < g.n && v === g.n - 1 && h.arkNeed) { const f = this.arkPart(); return [f, `${Math.floor(f * 100)} percent`]; } if (g.what === GOAL.TECH && v < g.n) { const on = h.queue[0] === g.arg && h.tc; return on ? [(h.tp + h.tfrac) / h.tc, `${Math.floor(h.tp)} of ${h.tc} studied`] : [0, h.queue.includes(g.arg) ? 'Queued' : 'Not started']; }
    return [Math.min(1, v / g.n), g.n > 1 ? `${fmt(Math.min(v, g.n))} of ${fmt(g.n)}${UNIT[g.what] || ''}` : ''];
  }
  arkPart() { const h = this.G.hud; return h.arkNeed ? h.arkNeed.reduce((s, n, j) => s + Math.min(1, h.ark[j] / n) / h.arkNeed.length, 0) : 0; }
  oreGoal(g) { return g.what === GOAL.DRILLS; }
  goalTick(t) {
    const G = this.G, h = G.hud; if (this.paying) return; if (this.due.length && !G.cine && !document.querySelector('#panels .wide')) { this.pay(this.due.shift()); return; }
    const key = G.visit ? -1 : h.goal < G.d.goals.length ? h.goal : h.stage + ':' + h.escaped; if (this.due.length) return; if (this.shown?.key !== key) { const fresh = this.shown === null; this.goalCard(typeof key === 'number' ? key : 1e9); this.shown.key = key; if (!fresh) this.enter(); }
    const c = this.shown; if (!c.g) return; const [f, s] = this.goalAt(c.g); if (s !== c.s && !c.ores) { c.s = s; c.n.textContent = s; } if (f !== c.f) { c.f = f; c.b.style.width = f * 100 + '%'; } if (c.ores && t - (this.oreT || 0) > 600) { this.oreT = t; const on = this.dug(true); c.ores.forEach((o, j) => { const v = on.has([4, 5, 3][j]); if (v && !o.classList.contains('on')) this.move(o, 'pop'); o.classList.toggle('on', v); }); }
  }
  enter() { this.play($('goal'), [{ opacity: 0, transform: 'translateX(-28px)' }, { opacity: 1, transform: 'none' }], 250, 'cubic-bezier(.2,1.2,.4,1)'); const p = $('goal').querySelector('.more p'); if (p && !this.still()) { p.classList.add('sweep'); setTimeout(() => p.classList.remove('sweep'), 1500); } }

  // ---- Payday: the bar fills, a seal lands, the reward flies home, and the next goal slides in.
  goalDone(i) { const g = this.G.d.goals[i]; if (!g || this.G.visit) return; if (g.rn) this.owed[g.reward] = (this.owed[g.reward] || 0) + g.rn; this.due.push(i); }
  async pay(i) {
    const G = this.G, g = G.d.goals[i], run = this.run, e = $('goal'), rush = this.due.length > 0, on = () => run === this.run; if (this.shown?.i !== i) { this.goalCard(i); this.shown.key = i; } const c = this.shown; this.paying = true;
    c.n.textContent = c.ores ? '' : this.goalAt(g, g.n)[1]; if (c.ores) { c.ores.forEach(o => o.classList.add('on')); c.n.append(...c.ores); } c.b.style.width = '100%'; e.classList.add('paid'); await wait(190); if (!on()) return;
    c.seal.classList.add('on'); this.play(c.seal, [{ transform: 'rotate(-24deg) scale(1.7)', opacity: 0 }, { transform: 'rotate(-8deg) scale(.93)', opacity: 1, offset: .75 }, { transform: 'rotate(-8deg) scale(1)' }], 190, 'ease-in'); setTimeout(() => this.play(e, [{ transform: 'none' }, { transform: 'translateY(2.5px)' }, { transform: 'none' }], 130), 130); G.emit('payday', { goal: i });
    await wait(rush ? 160 : 260); if (!on()) return; if (g.rn) { const k = Math.min(rush ? 3 : 6, g.rn), to = this.home(g.reward); let left = g.rn; c.pay.classList.add('spent'); for (let j = 0; j < k; j++) { const n = j === k - 1 ? left : Math.ceil(g.rn / k); left -= n; this.fly(g.reward, c.pay, to, { delay: j * 60, ms: 460, done: () => { if (on()) { this.owe(g.reward, n); this.bump(to); G.emit('ui', { what: 'drop', name: 'reward' }); if (j === k - 1) this.gain(g.reward, g.rn); } } }); if (n <= 0) break; } }
    await wait(rush ? 700 : 1350); if (!on()) return; const a = this.still() ? null : e.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-28px)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' }); await wait(180); if (!on()) return; this.paying = false; a?.cancel(); this.shown = { i: -1 }; this.goalTick(performance.now()); this.markT = 0;
  }
  owe(i, n) { const v = (this.owed[i] || 0) - n; if (v > 0) this.owed[i] = v; else delete this.owed[i]; }

  // ---- Where the next thing is
  works() { const G = this.G, n = G.hud.built, rev = n + ':' + this.worksRev; if (this.wk?.rev === rev) return this.wk; const m = { rev }; for (let i = 0, k = 0; k < n && i < n * 3 + 99; i++) { const o = G.e.json(2, i); if (!o?.kind) continue; k++; (m[o.kind] ??= []).push(o); } return this.wk = m; }
  // Which ores a drill stands on, and with `live` only those that have been dug.
  dug(live) { const s = new Set(), w = this.works(); for (const k of DRILLS) for (const d of w[k] || []) { if (!live) d.ores?.forEach((n, o) => { if (n) s.add(o); }); else { const q = this.G.e.json(2, d.id); if (q?.made > 0) s.add(q.held); } } return s; }
  // Nothing to burn in it.
  cold(o) { const q = this.G.e.json(2, o.id); return !!q && !!this.G.item(q.kind).burner && !q.fuelN && !(q.heat > 1); }
  tileNear(want, x, y, R = 100) { const m = this.G.map; if (!m) return null; let b = 1e9, at = null; const x0 = Math.max(0, x - R | 0), x1 = Math.min(320, x + R | 0), y1 = Math.min(320, y + R | 0); for (let j = Math.max(0, y - R | 0); j < y1; j++) for (let i = x0; i < x1; i++) if ((m[j * 320 + i] & 127) === want) { const d = (i - x) ** 2 + (j - y) ** 2; if (d < b) { b = d; at = [i + .5, j + .5]; } } return at; }
  // What the goal wants done next: a place { at, ic }, and `ui` for the button to press first.
  aim() {
    const G = this.G, h = G.hud, g = G.visit ? null : G.d.goals[h.goal]; if (!g) return null; const W = h.built < 500 ? this.works() : {}, px = h.px, py = h.py, mid = o => [o.x + G.item(o.kind).w / 2, o.y + G.item(o.kind).h / 2];
    const own = ks => { let b = 1e9, r = null; for (const k of [].concat(ks)) for (const o of W[k] || []) { const d = (o.x - px) ** 2 + (o.y - py) ** 2; if (d < b) { b = d; r = o; } } return r; }, at = (p, ic) => p ? { at: p, ic } : null, by = (ks, ic) => { const o = own(ks); return o ? { at: mid(o), ic } : null; }, ore = (i, x = px, y = py) => at(this.tileNear(i === 1 ? KELP : i + 8, x, y), i);
    const place = (k, spot) => { const p = spot || {}; if (G.sel === k) return p; return { ...p, ui: G.bar.includes(k) && G.has(k) ? 'bar' + G.bar.indexOf(k) : 'pack' }; }, f = own(FURN), a = g.arg;
    if (g.what === GOAL.MADE) { if (a <= 9) return ore(a); if (a === 11 || a === 14) return f ? at(mid(f), a) : place(123, ore(4)); return { ui: 'pack' }; }
    if (this.oreGoal(g)) { const on = this.dug(true), set = this.dug(), n = [4, 5, 3].find(o => !on.has(o)); if (!n) return null; if (!set.has(n)) return place(119, ore(n)); const d = DRILLS.flatMap(k => W[k] || []).find(o => o.ores?.[n]); return d ? at(mid(d), this.cold(d) ? 3 : n) : null; }
    if (g.what === GOAL.PLACED) return a === 123 ? place(123, ore(4)) : a === 119 ? place(119, f ? ore(4, f.x, f.y) : ore(4)) : a === 107 ? place(107, by(FURN, 107)) : a === 135 ? place(135, at(this.tileNear(POOL, px, py), 135)) : a === 140 ? place(140, by([139, 135], 140)) : a === 134 ? place(134, by(140, 134)) : a === 122 ? place(122, at(this.tileNear(SEEP, px, py, 320), 122)) : a === 130 ? place(130, by(122, 130)) : place(a);
    if (g.what === GOAL.TECH) { if (!h.queue.length) return { ui: 'tree' }; const era = G.d.techs[h.queue[0]].era, need = [49, 50, 51, 52, 53, 54, 55].slice(0, era).find(d => G.has(d)); return h.labs && !h.labsOn && need ? by(134, need) : null; }
    if ((g.what === GOAL.STAGE || g.what === GOAL.KEEL) && h.cradle && h.arkNeed) { const s = G.d.stages[h.stage], k = s?.item.find((i, j) => h.ark[j] < h.arkNeed[j] && G.has(i) >= 10); return k ? by(150, k) : null; } if (g.what === GOAL.WRECK) return at(this.tileNear(HULL, px, py, 320), 67); if (g.what === GOAL.FED) { const d = own(DRILLS); if (!d) return place(119, f ? ore(4, f.x, f.y) : ore(4)); return this.cold(d) ? at(mid(d), 3) : f ? at(mid(f), this.cold(f) ? 3 : 11) : place(123, at(mid(d), 123)); } if (g.what === GOAL.SHIPS && h.stage === 6) return by(150, 199); return null;
  }
  seek() {
    const G = this.G, a = this.paying || this.due.length ? null : this.aim(), t = performance.now(); this.falls = this.falls.filter(f => t - f[2] < 240000); this.nudge(a?.ui); if (a?.at) return [...a.at, a.ic]; if (this.falls.length) { let b = 1e9, r = null; for (const f of this.falls) { const d = (f[0] - G.hud.px) ** 2 + (f[1] - G.hud.py) ** 2; if (d < b) { b = d; r = f; } } if (b < 3600) return [r[0], r[1], 10]; } return G.flag ? [...G.flag, 67] : null;
  }
  // A slow brass glow on the button the goal needs next.
  nudge(k) { const e = !k || this.open ? null : k.startsWith('bar') ? $('bar').children[+k.slice(3)] : document.querySelector(`#tools [data-tool=${k}]`); if (e === this.nudged) return; this.nudged?.classList.remove('nudge'); this.nudged = e; e?.classList.add('nudge'); }

  // Out from under the goal card and the dials.
  clear(x, y, W, k) { const [cw, ch] = this.keep; if (x < cw * k && y < ch * k) return y / ch > x / cw ? [x, ch * k] : [cw * k, y]; if (x > W - 260 * k && y < 270 * k) return y / 270 > (W - x) / 260 ? [x, 270 * k] : [W - 260 * k, y]; return [x, y]; }

  // Early on, a drill with nothing at its spout shows the tile where a belt, a chest or a furnace would go.
  bare() {
    const G = this.G, r = []; if (G.visit || G.hud.built > 60) return r; const w = this.works(); for (const k of DRILLS) for (const o of w[k] || []) { const q = G.e.json(2, o.id); if (q.status !== 3) continue; const s = G.item(k).w, m = (s - 1) / 2 | 0, [a, b] = [[m, -1], [s, m], [s - 1 - m, s], [-1, s - 1 - m]][q.d], t = G.e.json(3, q.x + a, q.y + b); if (t && !t.ent && !t.wreck) r.push([q.x + a + .5, q.y + b + .5]); } return r;
  }

  // ---- The marker, every frame. It stands over its place, or waits at the edge of the picture and points.
  pinFrame(t, dt) {
    const G = this.G; if (t - (this.markT || 0) > 600) { this.markT = t; const e = $('goal'); this.keep = [e.offsetLeft + e.offsetWidth + 34, e.offsetTop + e.offsetHeight + 36]; this.spouts = this.bare(); const m = this.seek(); if (m?.join() !== this.mark?.join()) { this.jump = !!this.mark && !!m; this.mark = m; } } for (const q of this.spouts) G.r.area?.(q[0], q[1], 1, 1, 9, .75 + .7 * Math.max(0, Math.sin(t / 260))); const p = $('pointer'), m = this.mark; if (!m || G.cine || this.open) { if (!p.hidden) { p.hidden = true; this.pin = null; } return; }
    const k = this.size, [sx, sy] = G.r.project(m[0], .5, m[1]), W = innerWidth, H = innerHeight, me = G.me, d = Math.hypot(m[0] - (me?.x ?? G.hud.px), m[1] - (me?.z ?? G.hud.py)), top = 74 * k, foot = H - 120 * k, side = 60 * k, cw = this.keep[0] * k, ch = this.keep[1] * k, on = sx > side && sx < W - side && sy > top && sy < foot && !(sx < cw && sy < ch) && !(sx > W - 230 * k && sy < 270 * k); let x = sx, y = sy;
    if (!on) { const cx = W / 2, cy = (top + foot) / 2, a = Math.atan2(sy - cy, sx - cx), q = Math.min((W / 2 - side) / Math.max(.001, Math.abs(Math.cos(a))), ((foot - top) / 2) / Math.max(.001, Math.abs(Math.sin(a)))); x = cx + Math.cos(a) * q; y = cy + Math.sin(a) * q; [x, y] = this.clear(x, y, W, k); p.style.setProperty('--a', Math.atan2(sy - y, sx - x) * 57.3 + 90 + 'deg'); }
    if (this.jump && this.pin) this.lag = [this.pin[0] - x, this.pin[1] - y]; this.jump = false; if (this.pin && on !== this.pin[2]) this.lag = [this.pin[0] - x, this.pin[1] - y]; const f = Math.exp(-11 * dt); this.lag[0] *= f; this.lag[1] *= f; x += this.lag[0]; y += this.lag[1]; [x, y] = this.clear(x, y, W, k); this.pin = [x, y, on];
    p.hidden = false; p.style.transform = `translate(${x / k}px,${y / k}px)`; const c = (on ? 'near' : 'far') + (d < 3.6 && m[2] < 6 ? ' here' : ''); if (p.className !== c) p.className = c; if (this.pIc !== m[2]) { this.pIc = m[2]; const i = p.children[1].firstChild; i.style.setProperty('--c', m[2] % 16); i.style.setProperty('--r', m[2] / 16 | 0); } const n = Math.round(d) + ' m'; if (this.pN !== n) { this.pN = n; p.lastChild.textContent = n; }
  }
};
