import { el } from './util.js';
import { Building } from './building.js';
import { Alts } from './alts.js';
import { Craft } from './craft.js';
import { Ark } from './ark.js';
import { Prints } from './prints.js';
import { Catalogue } from './catalogue.js';
// The windows the player works in, one file each. What two or more of them share is here.
export const Panels = Base => class extends Building(Craft(Alts(Ark(Prints(Catalogue(Base)))))) {
  // What is carried, one slot a stack, in the order of the catalogue, and a few of the empty places. Slots are filled in place, so a click is never lost to a redraw.
  packGrid(click) {
    const G = this.G, w = el('div', 'grid'), q = []; w.fill = () => { const h = G.hud, s = h.inv.join() + h.slots; if (s === w.sig) return; w.sig = s; let n = 0; const put = (i, k) => { if (!q[n]) w.append(q[n] = this.slot(0)); const b = q[n++]; this.fill(b, i, k, { c: i ? '' : 'void', f: i ? e => click(i, k, e) : null }); b.tabIndex = i ? 0 : -1; }; for (const [i, c] of h.inv.slice().sort((a, b) => G.item(a[0]).group - G.item(b[0]).group || a[0] - b[0])) for (let left = c, st = G.item(i).stack; left > 0; left -= st) put(i, Math.min(st, left)); for (const end = Math.min(h.slots, Math.max(64, Math.ceil(n / 8) * 8 + 8)); n < end;) put(0, null); while (q.length > n) q.pop().remove(); w.used?.(h.used, h.slots); }; return w;
  }
  // A recipe in one line: what goes in, an arrow, what comes out.
  eq(r) { const G = this.G, q = G.d.recipes[r], d = el('div', 'eq'); d.classList.toggle('long', q.in.length + q.fin.length > 3); const add = (i, n, c = '') => { const s = this.slot(i, n, { c: 'mini ' + c }); s.tabIndex = -1; d.append(s); }; q.in.forEach(x => add(...x)); q.fin.forEach(([f, n]) => add(200 + f, n)); const a = el('span', 'arrow'); a.dataset.tip = `${q.secs} seconds`; d.append(a); q.out.forEach(x => add(...x)); q.fout.forEach(([f, n]) => add(200 + f, n)); return d; }
};
