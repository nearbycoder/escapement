import { el, fmt, clock, watts } from './util.js';
import { nearestFeats } from './planner.js';
import { face, ranks } from './faces.js';
// Complications and records: what is nearly earned, what is, and the best this works has ever done.
const UNIT = { 4: ' a minute', 5: ' MW', 8: ' m' }, TOLD = [.8, .95], SHOW = 20000, HOLD = 10, REST = 90000;
const span = m => m < 1 ? 'under a minute' : m < 90 ? `about ${Math.round(m)} min` : m < 2880 ? `about ${Math.round(m / 60)} hours` : 'days';
const long = n => n < 1e5 ? Math.floor(n).toLocaleString('en-US') : fmt(n);

export const Feats = Base => class extends Base {
  constructor(G) {
    super(G); this.near = null; this.told = null; this.peak = new Map(); this.held = new Map(); this.justEarned = [];
    G.on('begin', () => { this.told = null; this.peak.clear(); this.held.clear(); this.nearBox?.remove(); this.nearBox = null; this.near = null; this.bestAt = 0; }); G.on('feat', e => { this.justEarned.push(e.a); if (this.near?.i === e.a) this.near.end = 0; }); G.on('best', e => this.bestPlate(e.a, e.b, e.was));
  }
  rankOf(i) { return (this.rankings ??= ranks(this.G.d.feats))[i] ?? 1; }
  // A complication's face on a canvas. v 0..1 how far along; the hands of one just earned go round once.
  dial(c, v, on, i = this.justEarned.shift()) {
    const f = this.G.d.feats[i] || { what: 1, arg: 0, n: 1 }, g = c.getContext('2d'), S = Math.min(c.width, c.height), draw = turn => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); face(g, S - 2, f, { rank: this.rankOf(i), on: !!on, v: Math.min(1, v), turn, icons: this.G.icons }); }; draw(1); if (!on || c.quiet || this.still()) return; const t0 = performance.now(), go = () => { const k = Math.min(1, (performance.now() - t0) / 700); draw(1 - (1 - k) ** 2.2); if (k < 1) requestAnimationFrame(go); }; go();
  }
  dialOf(size) { const c = el('canvas', 'face'); c.width = c.height = size * 2; c.style.width = c.style.height = size + 'px'; c.quiet = true; return c; }
  // Where the count stands, finer than whole megawatts, and how long the rest takes at the present pace.
  liveFeats(s) { const h = this.G.hud, F = this.G.d.feats; return (s.feats || []).map(([on, v], i) => [on, F[i].what === 5 ? h.made / 1000 : v]); }
  countOf(f, v) { return f.what === 8 && f.n >= 1000 ? `${(v / 1000).toFixed(1)} of ${f.n / 1000} km` : `${f.what === 5 && v < 10 ? v.toFixed(1) : long(v)} of ${long(f.n)}${UNIT[f.what] || ''}`; }
  paceOf(f, v, s) { const r = f.what === 0 ? s.by.get(f.arg)?.[1] || 0 : 0; return r > 0 && v < f.n ? `${span((f.n - v) / r)} at this pace` : ''; }

  featPage(b) {
    const G = this.G, F = G.d.feats, head = el('div', 'row between feathead'), say = el('h3'), bar = el('div', 'track'), fill = el('b'), A = el('div', 'nearly'), B = el('div', 'faces'), C = el('div', 'faces got'), hs = [el('p', 'sec', 'Nearly there'), el('p', 'sec', 'Still to earn'), el('p', 'sec', 'Earned')]; bar.append(fill); head.append(say, bar); b.append(head, hs[0], A, hs[1], B, hs[2], C); const cards = new Map(); let sig = '';
    const card = (i, big) => { const f = F[i], e = el('div', 'feat' + (big ? ' big' : '')), c = this.dialOf(big ? 92 : 58), t = el('div'), n = el('small', 'num'); t.append(el('b', '', f.name), el('small', '', f.hint)); let m = null, p = null; if (big) { m = el('div', 'track'); m.append(el('b')); p = el('small', 'pace'); t.append(m, n, p); } else t.append(n); e.append(c, t); let was = -1; e.say = (v, on, s) => { const k = on ? 1 : Math.min(1, v / f.n), q = on ? '' : this.countOf(f, v); if (n.t !== q) n.textContent = n.t = q; if (m) { m.firstChild.style.width = k * 100 + '%'; const w = this.paceOf(f, v, s); if (p.t !== w) p.textContent = p.t = w; } if (was < 0 || Math.abs(k - was) > .004 || on !== e.on) { was = k; e.on = on; e.classList.toggle('on', !!on); this.dial(c, k, on, i); } }; return e; };
    return (s, now) => { const live = this.liveFeats(s), q = nearestFeats(F, live), done = live.map((x, i) => [x[0], i]).filter(x => x[0]).map(x => x[1]), top = q.filter(x => x.f > 0 && F[x.i].what !== 3).slice(0, 3), ids = new Set(top.map(x => x.i)), rest = q.filter(x => !ids.has(x.i)); const k = [top.map(x => x.i), done.length].join('|'); say.textContent = `${done.length} of ${F.length} earned`; fill.style.width = done.length / F.length * 100 + '%';
      if (k !== sig) { sig = k; cards.clear(); A.textContent = B.textContent = C.textContent = ''; const put = (box, i, big) => { const e = card(i, big); cards.set(i, e); box.append(e); }; top.forEach(x => put(A, x.i, true)); rest.forEach(x => put(B, x.i)); done.reverse().forEach(i => put(C, i)); hs[0].hidden = !top.length; hs[1].hidden = !rest.length; hs[2].hidden = !done.length; if (now) [...A.children].forEach((e, i) => this.move(e, 'seat', { delay: i * 60, fill: 'backwards' })); }
      live.forEach(([on, v], i) => cards.get(i)?.say(v, on, s)); };
  }

  // ---- Records
  // The best of each thing: the simulation's own when it keeps them, else the best seen while the page was open and in the minutes it remembers.
  topOf(i, s) { const r = s.best?.find(q => q[0] === i); return r ? [r[1], r[2]] : [this.peak.get(i) || 0, 0]; }
  recordPage(b) {
    const G = this.G, d = G.d, h = G.hud, dials = d.items.filter(k => k.group === 6), s0 = this.figures(); if (!s0.best?.length) for (const k of dials) if (s0.by.has(k.id)) for (const [, a] of this.annals.minutes(k.id)) if (a > (this.peak.get(k.id) || 0)) this.peak.set(k.id, a);
    const box = el('div', 'bests'), nums = el('div', 'figs big wrap'), ships = el('div', 'ships'); b.append(el('p', 'sec', 'The best minute of each dial'), box, el('p', 'sec', 'The works so far'), nums, el('p', 'sec', 'Ships launched'), ships); const row = k => { const e = el('button', 'best'), t = el('div'), n = el('b', 'num'), w = el('small', 'num'), m = el('div', 'track'); e.type = 'button'; m.append(el('b')); t.append(el('small', '', k.name), n, m, w); e.append(this.ic(k.id), t); e.onclick = () => { this.madeId = k.id; this.ledPage(0); }; box.append(e); e.say = s => { const [v, at] = this.topOf(k.id, s), r = s.by.get(k.id)?.[1] || 0; e.disabled = !s.by.has(k.id); e.classList.toggle('none', !v); n.textContent = v ? `${fmt(v)} a minute` : 'Not made yet'; m.firstChild.style.width = v ? Math.min(1, r / v) * 100 + '%' : 0; w.textContent = v ? r >= v * .995 ? 'and still at it' : `now ${fmt(r)}${at ? `, set at ${clock(at / 60)}` : ''}` : ''; }; return e; }, rows = dials.map(row);
    const F = (n, tip) => { const e = el('div', 'fig'), v = el('b', 'num'); e.append(el('span', '', n), v); if (tip) e.dataset.tip = tip; e.say = t => { if (v.t !== t) v.textContent = v.t = t; }; nums.append(e); return e; }, N = { time: F('Time'), made: F('Things made', 'Everything that came out of a drill, a machine or your own hands'), built: F('Standing'), walk: F('Walked'), tech: F('Researched'), wreck: F('Wrecks opened'), drone: F('Drone flights'), jewel: F('Jewels seated'), power: F('Most power') };
    return s => { rows.forEach(e => e.say(s)); const c = w => { const i = d.feats.findIndex(f => f.what === w); return i < 0 ? 0 : s.feats[i]?.[1] || 0; }; N.time.say(clock(h.tick / 60)); N.made.say(fmt(s.rate.reduce((a, r) => a + r[3], 0))); N.built.say(fmt(G.hud.built)); N.walk.say(`${(c(8) / 1000).toFixed(1)} km`); N.tech.say(fmt(c(6))); N.wreck.say(fmt(c(7))); N.drone.say(fmt(c(11))); N.jewel.say(fmt(c(10))); const p = this.topOf(0, s)[0]; N.power.hidden = !p; N.power.say(watts(p));
      const k = JSON.stringify(s.ships || []); if (k !== ships.sig) { ships.sig = k; ships.textContent = ''; if (!s.ships?.length) ships.append(el('p', 'note', G.hud.escaped ? 'The first Ark is away. The next is yours to build.' : 'None yet. The first is the Ark, and it is waiting for its parts.')); else for (const [n, name, took] of s.ships) { const e = el('div', 'ship'); e.append(this.ic(199), el('b', '', d.ships?.[name] || (n === 1 ? 'The Ark' : `Ship ${n}`)), el('span', 'num', clock(took / 60))); ships.append(e); } } };
  }

  // ---- Beside the game: a line when something is nearly earned, and a plate for a new best
  beside(s, t) {
    super.beside?.(s, t); const G = this.G, F = G.d.feats; if (!G.playing) return; const live = this.liveFeats(s), q = nearestFeats(F, live), fresh = !this.told; this.told ??= new Map(); for (const x of q) { if (x.n < 5) continue; const step = x.f >= TOLD[1] ? 2 : x.f >= TOLD[0] ? 1 : 0, had = this.told.get(x.i) || 0; if (step > had) { this.told.set(x.i, step); if (!fresh && !G.visit && !(this.near && this.near.end > t)) this.near = { i: x.i, end: t + SHOW }; } }
    // With every goal met the nearest one stays up, so there is always something next.
    const free = !G.visit && G.hud.goal >= G.d.goals.length && G.hud.escaped, next = q.find(x => x.f > 0 && F[x.i].what !== 3); if ((!this.near || this.near.end <= t) && free && next) this.near = { i: next.i, end: t + 5000, stay: true }; const n = this.near, on = n && n.end > t && !G.cine && !live[n.i]?.[0];
    if (!on) { if (this.nearBox) { this.nearBox.remove(); this.nearBox = null; } } else { let e = this.nearBox; if (!e || e.i !== n.i) { e?.remove(); e = this.nearBox = el('button', 'nearline'); e.type = 'button'; e.i = n.i; e.c = this.dialOf(38); const w = el('div'); e.n = el('small', 'num'); w.append(el('b', '', F[n.i].name), e.n); e.append(e.c, w); e.dataset.tip = F[n.i].hint; e.onclick = () => this.ledPage(3); this.beneath().prepend(e); this.move(e, 'seat'); } const v = live[n.i][1], w = this.countOf(F[n.i], v), p = this.paceOf(F[n.i], v, s); if (e.w !== w + p) { e.w = w + p; e.n.textContent = p ? `${w}, ${p}` : w; this.dial(e.c, v / F[n.i].n, 0, n.i); } }
    this.watchBests(s, t);
  }
  // Until the simulation keeps records itself, the page watches the dials: better by a twentieth, held ten seconds, and not too often.
  watchBests(s, t) {
    if (s.best?.length || this.G.visit) return; const late = this.G.hud.tick > 3600 * 3; for (const [i, a] of s.rate) { if (i < 49 || i > 55) { if (a > (this.peak.get(i) || 0)) this.peak.set(i, a); continue; } const was = this.peak.get(i); if (was === undefined) { let m = 0; for (const [, v] of this.annals.minutes(i)) m = Math.max(m, v); this.peak.set(i, Math.max(m, 0)); continue; } if (a >= Math.max(3, was * 1.05)) { const n = (this.held.get(i) || 0) + 1; this.held.set(i, n); if (n >= HOLD && t - (this.bestAt || -REST) > REST) { this.held.delete(i); this.peak.set(i, a); this.bestAt = t; if (late && was >= 3) this.G.emit('best', { a: i, b: a, was, near: 1 }); } } else { this.held.delete(i); if (a > was) this.peak.set(i, a); } }
  }
  bestPlate(i, v, was) {
    const G = this.G; if (!v || !G.playing) return; const power = !i || i >= 200, old = was ?? this.peak.get(i) ?? 0; if (!power) this.peak.set(i, v); const e = el('button', 'bestplate'), t = el('div'), n = el('span', 'num'); e.type = 'button'; e.append(this.ic(power ? 140 : i), t); t.append(el('small', '', 'New best'), el('b', '', power ? watts(v) : G.item(i).name)); if (old && !power) n.append(el('s', '', fmt(old)), ' '); if (!power) { n.append(el('strong', '', fmt(v)), ' a minute'); t.append(n); } e.onclick = () => { e.remove(); this.ledPage(4); }; this.beneath().append(e); this.move(e, 'stamp'); setTimeout(() => { if (!e.isConnected) return; if (this.still()) return e.remove(); e.classList.add('out'); setTimeout(() => e.remove(), 200); }, 7000);
  }
};
