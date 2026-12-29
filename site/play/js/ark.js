import { el, fmt, clock } from './util.js';
// The Ark in its window: the ship itself, solid as far as it is built and a drawing from there up, and what the next stage still wants.
const CRADLE = 150, SHIP = [0, 2.96, 5.56, 8.12, 10.62, 12.28, 16.1], HOLD = 900;
export const Ark = Base => class extends Base {
  // One model a stage, the one being built cut off at the height its parts have reached.
  shipOf(stage, done) { const M = this.G.d.models, at = M.indexOf('ark_1'); return SHIP.slice(1).map((y, i) => i < stage ? { model: at + i } : i === stage && done > 0 ? { model: at + i, cut: SHIP[i] + (y - SHIP[i]) * done } : { model: at + i, ghost: true }); }
  arkDone(h) { return h.stage < 6 ? h.arkNeed.reduce((s, n, j) => s + Math.min(1, h.ark[j] / n) / h.arkNeed.length, 0) : 1; }
  ark(i) {
    const G = this.G, h = G.hud, id = i ?? (h.cradle ? h.cradle - 1 : -1); if (this.open !== 'ark') this.begin('ark'); const p = this.panel('The Ark', 'arkwin'), L = el('div', 'dock'), R = el('div', 'yard'), scale = el('div', 'scale'), fig = this.figs.make(0, { size: 460, stack: this.shipOf(h.stage, this.arkDone(h)), tilt: .2, yaw: -.6, spin: .16, sway: .6, fit: 1.03, on: h.stage > 5 }), seal = el('div', 'seal2'); let sig = '', seen = h.stage, was = this.arkDone(h), at = was;
    for (let q = 5; q >= 0; q--) { const e = el('div', 'mark', G.d.stages[q].name); e.style.flex = SHIP[q + 1] - SHIP[q]; scale.append(e); } L.append(fig, scale, seal); p.b.append(L, R);
    this.live = () => {
      const h = G.hud, done = this.arkDone(h); if (h.stage !== seen) { this.arkRaised(seen, seal, fig, h); seen = h.stage; was = at = 0; } else if (done > was + 1e-4) was = done;
      // The metal rises to where the parts have brought it, not all at once.
      if (Math.abs(at - was) > .001) { at += (was - at) * .35; fig.o.stack = this.shipOf(h.stage, at); } [...scale.children].forEach((e, k) => { const q = 5 - k, c = 'mark' + (q < h.stage ? ' done' : q === h.stage ? ' now' : ''); if (e.className !== c) e.className = c; });
      const s = [h.stage, h.ark, h.cradle, h.launch > 0, h.escaped, h.stage < 6 && G.d.stages[h.stage].item.map(x => G.has(x)), G.has(CRADLE), (performance.now() / 4000 | 0)].join('|'); if (s !== sig) { sig = s; const k = document.activeElement?.dataset?.k; this.arkYard(R, id, h); if (k) R.querySelector(`[data-k="${k}"]`)?.focus(); }
    }; this.live();
  }
  arkYard(R, id, h) {
    const G = this.G, S = G.d.stages[h.stage], btn = (t, f, c = '') => { const b = el('button', 'btn ' + c, t); b.type = 'button'; b.dataset.k = t.slice(0, 5); b.onclick = f; return b; }; R.textContent = '';
    if (!S) return this.arkReady(R, h, btn);
    R.append(el('p', 'lbl', `Stage ${h.stage + 1} of 6`), el('h3', '', S.name), el('p', 'note', S.desc)); const rate = new Map(G.e.json(5).rate.map(q => [q[0], q[1]])), w = el('div', 'wants'); let fits = 0;
    S.item.forEach((it, j) => {
      const have = h.ark[j], need = h.arkNeed[j], left = Math.max(0, need - have), n = Math.min(left, G.has(it)), row = el('div', 'want' + (left ? '' : ' full')), m = el('div', 'meter'), b = el('b'), c = el('div', 'grow'), t = el('div', 'row'), r = rate.get(it) || 0; fits += n; b.style.width = Math.min(100, have / need * 100) + '%'; m.append(b);
      const s = this.slot(it, null, { c: left && !n ? 'no' : '', f: () => { if (id < 0) return; const k = G.do(30, id, it, G.has(it)); this.arkLoaded(k, s, [[it, k]]); } }); t.append(el('b', 'grow', G.item(it).name), el('span', 'num', `${fmt(have)} of ${fmt(need)}`)); c.append(t, m, el('small', 'num', !left ? 'All aboard' : n ? `${fmt(n)} in your pack` : r > .05 ? `${fmt(r)} a minute. Enough in ${clock(left / r * 60)}` : 'None is being made')); row.append(s, c); w.append(row);
    });
    R.append(w); if (!h.cradle) return this.noCradle(R, btn);
    const g = btn(fits ? `Load ${fmt(fits)} from your pack` : 'Nothing in your pack fits', e => { const it = S.item.map(x => [x, G.has(x)]), k = G.do(32, id); this.arkLoaded(k, e.currentTarget, it.filter(x => x[1])); }, 'go tall'); g.disabled = !fits; g.dataset.k = 'load'; R.append(g, el('p', 'note', 'Arms can feed the Cradle from belts, all through the night.'));
  }
  arkLoaded(k, from, items) { const G = this.G; if (!k) { this.move(from, 'shake'); G.emit('ui', { what: 'deny' }); return; } G.emit('ui', { what: 'drop', name: 'ark' }); const f = document.querySelector('.dock .fig'); items.slice(0, 5).forEach(([i, c], n) => this.toss(i, from, f, { n: c, delay: n * 80, ms: 460 })); G.refresh(); this.live(); }
  // A stage is finished while the window is open: the ship turns once, bright, and the stage is struck on the plate.
  arkRaised(q, seal, fig, h) { const S = this.G.d.stages[q]; seal.textContent = ''; if (S) seal.append(el('b', '', S.name), el('span', '', 'finished')); seal.classList.add('on'); this.move(seal, 'stamp', { duration: 300 }); fig.show(0, { stack: this.shipOf(h.stage, 0), spin: 2.4, on: true }); setTimeout(() => { fig.o.spin = .16; fig.o.on = h.stage > 5; }, 1500); setTimeout(() => seal.classList.remove('on'), 2600); }
  noCradle(R, btn) {
    const G = this.G, r = G.d.recipes.findIndex(q => q.out[0]?.[0] === CRADLE), known = G.e.json(7).some(q => q[0] === r); R.append(el('p', 'note', known ? 'First it needs a Cradle, on nine by nine tiles of open seabed.' : 'First it needs a Cradle to stand in. That is a matter of research.'));
    R.append(G.has(CRADLE) ? btn('Take the Cradle in hand', () => { this.closeAll(); G.sel = 0; G.hold(CRADLE); }, 'go tall') : known ? btn('See what a Cradle takes', () => { this.show('pack'); this.pick(r); }, 'go tall') : btn('Open research', () => this.show('tree'), 'go tall'));
  }
  // The last lever is held down, not clicked.
  arkReady(R, h, btn) {
    const G = this.G; R.append(el('p', 'lbl', 'All six stages stand'), el('h3', '', h.escaped ? 'Gone, and well built' : h.launch ? 'Stand clear' : 'She is ready'), el('p', 'note', h.escaped ? 'The Cradle is empty. The works go on, for anyone who stayed to watch.' : 'Every spring is wound. When you let the escapement go, there is no taking it back.'));
    const facts = el('div', 'facts'), row = (a, b) => { const d = el('div', 'stat'); d.append(el('span', '', a), el('b', 'num', b)); facts.append(d); }, rate = G.e.json(5).rate; row(h.escaped ? 'Left after' : 'Time on the seabed', clock((h.escaped ? h.escapedAt : h.tick) / 60)); row('Things made', fmt(rate.reduce((s, r) => s + r[3], 0))); row('Built and standing', fmt(h.built)); row('Researches finished', `${h.ndone} of ${G.d.techs.length}`); row('Aboard', G.d.stages[5].item.map(i => G.item(i).name).slice(0, 3).join(', ')); R.append(facts); if (h.escaped || h.launch) return; if (!h.cradle) return this.noCradle(R, btn);
    const b = btn('', null, 'release'), f = el('i'), t = el('span', '', 'Hold to release the escapement'); b.append(f, t); let a = 0, k = 0; const stop = () => { clearTimeout(k); a?.cancel?.(); a = 0; b.classList.remove('held'); }, start = () => { if (a) return; b.classList.add('held'); G.emit('ui', { what: 'tick', name: 'release' }); a = f.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: HOLD, easing: 'linear', fill: 'forwards' }); G.cam?.rumble?.(.15, HOLD / 1000); k = setTimeout(() => { if (!G.do(16)) { stop(); return this.say('The Cradle is missing'); } G.emit('ui', { what: 'click', name: 'release' }); }, HOLD); };
    b.onpointerdown = start; b.onpointerup = b.onpointerleave = b.onblur = stop; b.onkeydown = e => { if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) { e.preventDefault(); start(); } }; b.onkeyup = stop; R.append(b);
  }
};
