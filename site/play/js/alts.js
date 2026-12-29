import { el, fmt } from './util.js';
// A decoded memory core: three better ways to make something, dealt like cards. Everything said about them is worked out from the recipes.
const n2 = n => n >= 100 ? fmt(n) : String(+n.toFixed(n < 1 ? 2 : 1)), first = q => q.out[0] ? [q.out[0][0], q.out[0][1]] : [200 + q.fout[0][0], q.fout[0][1]];
export const Alts = Base => class extends Base {
  // The way it is normally made.
  usual(r) { const G = this.G, a = first(G.d.recipes[r])[0]; return G.d.recipes.findIndex(q => !q.alt && q.key !== 'none' && (q.out[0] || q.fout[0]) && first(q)[0] === a); }
  // What changes, as plain lines [words, 'up' | 'down' | 'warn' | ''], the best news first.
  gains(r, old) {
    const G = this.G, a = G.d.recipes[r], b = G.d.recipes[old], na = first(a)[1], nb = first(b)[1], uses = (q, n) => new Map([...q.in.map(([i, c]) => [i, c / n]), ...q.fin.map(([f, c]) => [200 + f, c / n])]), ua = uses(a, na), ub = uses(b, nb), out = [], late = [];
    for (const [i, c] of ua) { const w = ub.get(i); if (w && Math.abs(c / w - 1) > .02) (c < w ? out : late).push([`${this.nameOf(i)} for each: ${n2(c)}, was ${n2(w)}`, c < w ? 'up' : 'down', c / w]); } out.sort((x, y) => x[2] - y[2]);
    const none = [...ub.keys()].filter(i => !ua.has(i)), more = [...ua.keys()].filter(i => !ub.has(i)); if (none.length) out.push([`Needs no ${none.map(i => this.nameOf(i)).join(' or ')}`, 'up']); const va = 60 / a.secs * na, vb = 60 / b.secs * nb; if (Math.abs(va / vb - 1) > .02) (va > vb ? out : late).push([`${n2(va)} a minute per machine, was ${n2(vb)}`, va > vb ? 'up' : 'down']);
    if (more.length) late.push([`Needs ${more.map(i => this.nameOf(i)).join(' and ')}`, '']); if (ua.has(1)) late.push(['Driftwood is chopped by hand', 'warn']); return [...out, ...late].map(q => q.slice(0, 2));
  }
  // The same, about the player's own works.
  worth(r, old) {
    const G = this.G, a = G.d.recipes[r], b = G.d.recipes[old], [id, na] = first(a), nb = first(b)[1], used = G.e.json(5).rate?.find(q => q[0] === id), n = used ? Math.max(used[1], used[2]) : 0; if (n < 1) return ''; let best = null; for (const [i, c] of b.in) { const now = (a.in.find(q => q[0] === i)?.[1] || 0) / na, s = (c / nb - now) * n; if (s > (best?.[1] || .5)) best = [i, s]; } return `Your works go through ${fmt(Math.round(n))} a minute.` + (best ? ` This saves ${fmt(Math.round(best[1]))} ${this.nameOf(best[0])} a minute.` : '');
  }
  // One core is read at a time: what the last one offered is chosen first.
  decode() { const G = this.G; if (G.hud.offer.length) { this.later = 0; this.show('alts'); } else if (G.do(14)) { G.refresh(); this.later = 0; G.emit('ui', { what: 'click', name: 'decode' }); this.show('alts'); } else this.say('Nothing new to decode yet. Research more first.'); }
  alts() {
    const G = this.G, offer = G.hud.offer, p = this.panel('A better way, remembered', 'deal'); if (!offer.length) { p.b.append(this.empty(67, 'No core to read', 'Memory cores lie in the wrecks.')); return; } p.head.lastChild.remove(); const w = el('div', 'alts'); w.style.setProperty('--n', offer.length); let done = false;
    offer.forEach((r, i) => {
      const q = G.d.recipes[r], [id] = first(q), old = this.usual(r), c = el('button', 'alt'); c.type = 'button'; c.style.setProperty('--d', i * 90 + 120 + 'ms'); const disc = el('div', 'roundel'); disc.append(this.figs.make(id, { size: 104, spin: .35, tilt: .62 })); const rows = el('ul', 'gains'); for (const [t, k] of old > 0 ? this.gains(r, old) : []) rows.append(el('li', k, t)); c.append(disc, el('h3', '', q.name), this.eq(r), rows); const v = old > 0 && this.worth(r, old); if (v) c.append(el('p', 'worth', v)); if (old > 0) { const d = el('div', 'was'); d.append(el('span', 'note', 'Until now'), this.eq(old)); c.append(d); }
      c.onclick = () => { if (done) return; done = true; w.classList.add('chosen'); c.classList.add('it'); G.emit('ui', { what: 'click', name: 'alternate' }); this.move(c, 'press'); this.move(c, 'ring', { duration: 420 }); setTimeout(() => { G.do(15, i); G.refresh(); if (this.open === 'alts') this.closeAll(); }, this.still() ? 0 : 520); }; w.append(c);
    });
    const f = el('div', 'row plinth'), l = el('button', 'btn', 'Decide later'); l.type = 'button'; l.onclick = () => { this.later = 1; this.closeAll(); this.say('It keeps. Open your pack to choose.'); }; f.append(el('p', 'note grow', 'The others go back to the wrecks. Another core may offer them again.'), l); p.b.append(w, f);
  }
};
