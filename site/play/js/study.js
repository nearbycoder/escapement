import { $, el, fmt, STAT, FLAT, FLAG } from './util.js';
// The research pill: what is being studied, how long is left, what comes after, and the moment it is done.
const ERA = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
// Rounded so that it ticks down calmly: to the minute, then to ten seconds, then to one.
export const left = s => s >= 5400 ? `${(s / 3600).toFixed(1)} hours` : s >= 120 ? `${Math.round(s / 60)} min` : s >= 60 ? `1 min ${String(Math.min(50, Math.round((s - 60) / 10) * 10)).padStart(2, '0')} s` : s > 15 ? `${Math.ceil(s / 5) * 5} s` : `${Math.max(1, Math.ceil(s))} s`;

export const Study = Base => class extends Base {
  studyMake() {
    const b = $('study'), t = el('div', 't'), r = el('span', 'ring'), s = el('span'); s.append(this.ic(0)); r.append(s); t.append(el('b'), el('small', 'num')); b.textContent = ''; b.append(r, t, el('span', 'nx')); b.hidden = true; const c = this.pick3 = el('div', 'plate'); c.id = 'choose'; c.hidden = true; $('hud').insertBefore(c, b.nextSibling); this.studyReset(); this.G.on('ui', e => { if (e.name === 'pack') document.querySelector('#tools .news')?.classList.remove('news'); });
  }
  // What research has made possible and nobody has looked at yet: recipe numbers, for the red dots.
  news(i) { const G = this.G, f = G.fresh ??= new Set(), u = G.d.techs[i].unlocks; for (const r of u) f.add(r); if (u.some(r => G.d.recipes[r].cat & 1)) document.querySelector('#tools [data-tool=pack]').classList.add('news'); }
  studyReset() { this.G.fresh = new Set(); document.querySelector('#tools .news')?.classList.remove('news'); this.fetes = []; this.fete = 0; this.studyKey = null; this.past = []; $('study').className = ''; }
  // What an item of research looks like: its own icon, else the Ark's.
  techIcon(t) { const G = this.G, i = G.d.items.findIndex(x => x.key && x.key === t.icon); if (i > 0) return i; const f = G.d.fluids.findIndex(x => x[0] === t.icon); return f > 0 ? 200 + f : 199; }
  effects(t) { return t.stat.map((s, i) => { const a = t.amount[i]; return s >= 1000 ? `+${a}% ${this.G.item(s - 1000)?.name || ''} for free` : FLAG[s] || (s === 17 ? `Regulators up to ${a}% faster` : `+${a}${FLAT[s] ? '' : '%'} ${STAT[s] || ''}`); }); }
  gives(t) { const G = this.G, s = new Set(); for (const r of t.unlocks) { const q = G.d.recipes[r]; s.add(q.out[0]?.[0] ?? 200 + (q.fout[0]?.[0] || 1)); } return [...s]; }

  studyTick(t) {
    const G = this.G, h = G.hud, b = $('study'); if (this.fete) return; if (this.fetes.length) { if (G.cine || document.querySelector('#panels .wide')) return; return this.feteShow(this.fetes.shift()); }
    const q = h.queue[0], done = h.ndone >= G.d.techs.length, mode = q !== undefined ? 'run' : done || !h.labs && !h.ndone ? 'none' : 'choose', key = mode + ':' + (q ?? h.ndone + ':' + h.stage + ':' + h.labs);
    if (mode !== 'run') { if (key !== this.studyKey) { this.studyKey = key; b.hidden = true; this.choose(mode === 'choose' && this.got?.has('study')); this.idleT = t; } if (mode === 'choose' && t - this.idleT > 60000) { this.idleT = t; if (!this.open) this.play(this.pick3, [0, 2.6, -2, 1.2, -.5, 0].map(a => ({ transform: `translateX(-50%) rotate(${a}deg)` })), 1300, 'ease-in-out'); } return; }
    const te = G.d.techs[q], p = h.tp + h.tfrac; if (key !== this.studyKey) { this.studyKey = key; this.past = []; this.pick3.hidden = true; b.hidden = false; b.className = ''; this.face(this.techIcon(te), te.name, `${h.tc} of ${h.tc}, about 10 min`); }
    // Speed is measured in ticks over the last twenty seconds, so a pause does not count as slowness.
    if (!this.past.length || h.tick - this.past[this.past.length - 1][0] >= 60) { this.past.push([h.tick, p]); if (this.past.length > 21) this.past.shift(); } const a = this.past[0], dt = h.tick - a[0], v = dt >= 300 ? (p - a[1]) / dt : 0, s = v > 0 ? (h.tc - p) / v / 60 : 0;
    const need = this.alarms?.get(5)?.arg, say = !h.labs ? 'Needs an observatory' : !h.labsOn ? need ? `Waiting for ${G.item(need).name}s` : 'Waiting for dials' : `${fmt(Math.floor(h.tp))} of ${fmt(h.tc)}` + (s ? `, about ${left(s)}` : ''), [r, tx, nx] = b.children;
    r.style.setProperty('--p', Math.min(100, p / h.tc * 100)); if (tx.lastChild.textContent !== say) tx.lastChild.textContent = say; b.classList.toggle('bad', !h.labsOn); b.classList.toggle('soon', !!h.labsOn && s > 0 && s < 15);
    const n = h.queue[1] ?? -1; if (nx.i !== n) { nx.i = n; nx.textContent = ''; nx.className = 'nx' + (n < 0 ? ' none' : ''); if (n >= 0) nx.append(this.ic(this.techIcon(G.d.techs[n]))); b.dataset.tip = `${te.name}|${n >= 0 ? `Then ${G.d.techs[n].name}${h.queue.length > 2 ? ` and ${h.queue.length - 2} more` : ''}.` : 'Nothing is queued after this. Click to choose.'}`; }
  }
  // Sets the picture and the words, and gives the pill one width for as long as it says this, so counting never shifts it.
  face(ic, title, longest, wide) {
    const b = $('study'), [r, t] = b.children, i = r.firstChild.firstChild; i.style.setProperty('--c', ic % 16); i.style.setProperty('--r', ic / 16 | 0); t.firstChild.textContent = title; if (longest !== undefined) t.lastChild.textContent = longest; const was = b.offsetWidth; b.style.width = 'auto'; const w = Math.max(wide || 236, b.offsetWidth + 4); b.style.width = (was || w) + 'px'; void b.offsetWidth; b.style.width = w + 'px';
  }

  // ---- Done. The ring closes, turns to brass and rings; the pill opens to show what it gave.
  researched(i) { this.tree.dirty = true; this.era2 = undefined; this.news(i); this.G.refresh(); this.fetes.push(i); if (this.fetes.length > 3) { for (const j of this.fetes) { if (j.item) continue; const t = this.G.d.techs[j]; this.toast(t.name, this.effects(t).join(', '), this.techIcon(t), 0, 'learned'); } this.fetes = []; } }
  async feteShow(i) {
    const G = this.G, it = i.item && G.item(i.item), t = it ? { name: `First ${it.name}`, key: '', desc: it.desc, unlocks: [], stat: [] } : G.d.techs[i], pic = it ? i.item : this.techIcon(t), b = $('study'), run = this.run, era = /_dial$/.test(t.key), wait = ms => new Promise(k => setTimeout(k, ms)), on = () => run === this.run; this.fete = 1; if (this.pick3) this.pick3.hidden = true; const fresh = b.hidden; b.hidden = false; b.className = 'done' + (era || it ? ' era' : ''); const [r, tx, nx] = b.children; nx.textContent = ''; nx.i = -2; nx.className = 'nx gone';
    if (fresh || this.studyKey !== 'run:' + i) this.face(pic, t.name, ''); r.style.setProperty('--p', 100); tx.lastChild.textContent = it ? 'Made here' : 'Studied'; await wait(260); if (!on()) return;
    const gives = this.gives(t), fx = this.effects(t), same = gives.length === 1 && this.nameOf(gives[0]) === t.name; let words = era ? `The ${ERA[t.era + 1]} era begins` : fx.join(', '); if (!words && (!gives.length || same)) words = t.desc;
    const s = tx.lastChild; s.textContent = ''; if (words) s.append(words); const row = el('span', 'got'); if (gives.length && !same && !words) gives.slice(0, 5).forEach((g, j) => { const c = this.ic(g); c.style.animationDelay = .12 + j * .07 + 's'; row.append(c); }); if (row.firstChild) { if (gives.length === 1) row.append(this.nameOf(gives[0])); s.append(row); } this.face(pic, t.name, undefined, 236);
    this.play(b, [{ transform: 'translateX(-50%)' }, { transform: 'translateX(-50%) scale(1.06)' }, { transform: 'translateX(-50%)' }], 230); this.play(r, [{ boxShadow: '0 0 0 1px #b98a35' }, { boxShadow: '0 0 0 26px #b98a3500' }], 460); await wait(this.fetes.length ? 1500 : era ? 4200 : 2800); if (!on()) return;
    this.play(b, [{ opacity: 1 }, { opacity: 0 }], 130); await wait(125); if (!on()) return; this.fete = 0; this.studyKey = null; b.hidden = true; b.className = ''; this.studyTick(performance.now()); const now = b.hidden ? this.pick3 : b; if (!now.hidden) this.play(now, [{ opacity: 0 }, { opacity: 1 }], 180);
  }

  // ---- Nothing being studied: three good things to study next, one click each.
  choose(on) {
    const c = this.pick3, G = this.G, h = G.hud; c.hidden = !on; if (!on) return; const T = G.d.techs, st = G.e.json(4), open = T.map((t, i) => i).filter(i => st[i][0] === 0 && !(T[i].repeat && st[i][1])), cost = i => st[i][3] * T[i].secs, g = G.visit ? null : G.d.goals[h.goal], out = [];
    const first = t => { const seen = new Set(), go = i => { if (st[i][0] === 0) return i; if (seen.has(i) || st[i][0] === 1) return -1; seen.add(i); for (const p of T[i].pre) if (!st[p][1]) { const r = go(p); if (r >= 0) return r; } return -1; }; return go(t); }, add = i => { if (i >= 0 && i !== undefined && !out.includes(i) && out.length < 3) out.push(i); };
    if (g?.what === 2 && !st[g.arg]?.[1]) add(first(g.arg)); const dial = T.findIndex((t, i) => /_dial$/.test(t.key) && !st[i][1]); if (dial >= 0) add(first(dial)); const cheap = open.sort((a, b) => T[a].era - T[b].era || cost(a) - cost(b)); add(cheap.find(i => T[i].unlocks.some(r => G.item(G.d.recipes[r].out[0]?.[0] || 0)?.class))); cheap.forEach(add); if (!out.length) { c.hidden = true; return; }
    c.textContent = ''; c.append(el('b', 'ask', 'Study next')); for (const i of out) { const t = T[i], b = el('button', 'opt'), d = el('span'); b.type = 'button'; d.append(el('b', '', t.name), el('small', '', h.labs ? left(cost(i) / h.labs) : `${st[i][3]} dials`)); const k = el('i', 'disc'); k.append(this.ic(this.techIcon(t))); b.append(k, d); b.dataset.tip = `${t.name}|${t.desc}`; b.onclick = () => { if (G.do(12, i) === 1) G.emit('ui', { what: 'queue', name: t.key }); this.hover(null); G.refresh(); this.studyTick(performance.now()); }; c.append(b); }
    const all = el('button', 'all', 'All'); all.type = 'button'; all.append(el('kbd', '', G.keyName?.('tree') || 'T')); all.onclick = () => this.show('tree'); c.append(all);
  }
};
