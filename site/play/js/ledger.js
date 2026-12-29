import { el, fmt, watts, clock } from './util.js';
import { MADE, USED, SOURCES, INK, trend, legend, sparkline, oneOf, small, some } from './graph.js';
import { daylight, nightAhead } from './planner.js';
import { History } from './history.js';
import { Why } from './why.js';
import { Plans } from './plans.js';
import { Feats } from './feats.js';
// The ledger: what is made and used, power, what is short and why, the planner, complications and records.
// ledTab is a page's number here; ORDER is how the tabs stand.
const PAGES = [['Production', 'making'], ['Power', 'energy'], ['Shortages', 'shortages'], ['Complications', 'featPage'], ['Records', 'recordPage'], ['Planner', 'planPage']], ORDER = [0, 1, 2, 5, 3, 4];
const signed = n => (n > 0 ? '+' : '') + fmt(n).replace('-', '−'), figure = (name, tip) => { const d = el('div', 'fig'), v = el('b', 'num'); d.append(el('span', '', name), v); if (tip) d.dataset.tip = tip; d.say = (t, c = '') => { if (v.t !== t) v.textContent = v.t = t; d.className = 'fig ' + c; }; return d; };

export const Ledger = Base => class extends Feats(Plans(Why(Base))) {
  constructor(G) { super(G); this.annals = new History(G); G.on('begin', () => { this.led = null; this.madeId = 0; }); }
  // The simulation's figures, asked for at most once a second however many parts of the page want them.
  figures(age = 900) { const t = performance.now(); if (!this.led || t - this.led.at > age) { const s = this.G.e.json(5); s.at = t; s.by = new Map(s.rate.map(r => [r[0], r])); s.fresh = this.annals.note(s.rate, this.G.hud.tick); this.led = s; } return this.led; }
  tick(t) { super.tick(t); if (t - (this.ledAt || 0) > 1000) { this.ledAt = t; if (this.G.playing) this.beside(this.figures(), t); } }
  // The planner's key over an item anywhere plans that item.
  toggle(k) { if (k === 'planner') { const i = this.over; if (i && this.planned(i) && this.scheme.want[0]?.[0] !== i) return this.plan(i); if (this.open === 'ledger' && this.ledTab === 5) return this.closeAll(); } super.toggle(k); }

  // The ways in: show('ledger'), plan(item, rate) for the planner, why(item, rate wanted) for the walk from a slow item to its cause.
  planner() { this.ledTab = 5; this.open = 'ledger'; this.ledger(); }
  plan(item, rate) { if (item) this.setPlan([[item, rate || this.goodRate(item)]]); this.show('planner'); }
  why(item, want) { this.whyFor = [item, want || 0]; this.ledTab = 2; this.show('ledger'); }
  ledger() {
    const p = this.panel('Ledger', 'ledger'), b = p.b; p.addEventListener('click', e => { if (e.target.closest('.body .btn, .ask, .way, .pickone button, .goods tr, .want, .best')) this.G.emit('ui', { what: 'click' }); }); let draw, at = 0; const go = i => { this.ledTab = i; b.textContent = ''; b.scrollTop = 0; b.className = 'body led ' + PAGES[i][1]; draw = this[PAGES[i][1]](b); at = performance.now(); draw?.(this.figures(), true); };
    p.head.insertBefore(this.ledTabs = this.tabs(ORDER.map(i => PAGES[i][0]), Math.max(0, ORDER.indexOf(this.ledTab ??= 0)), j => go(ORDER[j])), p.head.lastChild); this.live = () => { const t = performance.now(); if (t - at > 950) { at = t; draw?.(this.figures(), false); } }; go(PAGES[this.ledTab] ? this.ledTab : 0);
  }
  // ledPage(number) opens one page.
  ledPage(i) { this.ledTab = i; this.show('ledger'); }

  // ---- Production: one item drawn large, every item in the table
  making(b) {
    const G = this.G, SPAN = [10, 60, 120]; let span = G.opt('ledSpan', 0), sort = null, over = false, last = 0, order = []; const rows = new Map(), head = el('div', 'ledhead'), ic = el('span', 'medal'), name = el('h3'), figs = el('div', 'figs'), F = [figure('Made'), figure('Used'), figure('Balance'), figure('Best')]; figs.append(...F);
    const ask = el('div', 'row'); ask.append(small('Why?', () => this.why(this.madeId)), small('Plan', () => this.plan(this.madeId))); head.append(ic, name, figs, ask);
    const chart = trend(168, 'Made and used each minute'), bar = el('div', 'row under'), find = el('input', 'find'); find.type = 'search'; find.placeholder = 'Find an item'; find.oninput = () => place(this.figures()); bar.append(legend([['Made', MADE], ['Used', USED]]), el('span', 'grow'), find, oneOf(['10 min', '1 hour', '2 hours'], span, i => { span = i; G.set('ledSpan', i); draw(this.figures(), true); }));
    const box = el('div', 'scroll'), T = el('table', 'goods'), H = el('tr'), B = el('tbody'), cols = [['Item', q => q[0]], ['Last 10 minutes'], ['Made', q => -q[1], 'a minute'], ['Used', q => -q[2], 'a minute'], ['Balance', q => q[1] - q[2], 'a minute'], ['Best', q => -q[5], 'a minute'], ['Ever made', q => -q[3]]];
    cols.forEach(([n, f], i) => { const h = el('th'), t = el(f ? 'button' : 'span', '', n); if (f) { t.type = 'button'; t.onclick = () => { sort = sort?.[0] === i ? sort[1] > 0 ? [i, -1] : null : [i, 1]; [...H.children].forEach((c, j) => c.dataset.dir = sort?.[0] === j ? sort[1] : ''); place(this.figures()); }; } h.append(t); H.append(h); }); T.createTHead().append(H); T.append(B); box.append(T); box.onpointerenter = () => over = true; box.onpointerleave = () => { over = false; place(this.figures()); };
    b.append(head, chart, bar, box); const choose = i => { this.madeId = i; draw(this.figures(), true); chart.pen(); };
    // What falls behind comes first, then the order of the pack. Rows never move while the pointer is among them.
    const lag = q => q[1] > 0 && q[2] > q[1] * 1.03 + 1 ? (q[2] - q[1]) / q[2] : 0; const place = s => { const best = this.bests(s), list = s.rate.map(r => [...r, best.get(r[0]) || 0]), k = sort ? cols[sort[0]][1] : null; list.sort((a, c) => k ? (k(a) - k(c)) * sort[1] || a[0] - c[0] : lag(c) - lag(a) || G.item(a[0]).group - G.item(c[0]).group || a[0] - c[0]); const now = list.map(q => q[0]); if (now.join() !== order.join()) { order = now; for (const i of now) if (rows.has(i)) B.append(rows.get(i)); } const f = find.value.trim().toLowerCase(); for (const [i, r] of rows) r.hidden = !!f && !G.item(i).name.toLowerCase().includes(f); };
    const draw = (s, now) => {
      if (!s.rate.length) { if (!b.querySelector('.empty')) { [head, chart, bar, box].forEach(e => e.hidden = true); b.append(this.empty(20, 'Nothing made yet', 'Whatever you gather, craft or build a machine for is counted here from then on.')); } return; } if (head.hidden) { b.querySelector('.empty')?.remove(); [head, chart, bar, box].forEach(e => e.hidden = false); now = true; }
      const best = this.bests(s); if (!s.by.has(this.madeId)) this.madeId = s.rate.slice().sort((a, c) => (c[0] >= 49 && c[0] < 56) - (a[0] >= 49 && a[0] < 56) || c[1] - a[1])[0][0]; const id = this.madeId, q = s.by.get(id);
      if (ic.i !== id) { ic.i = id; ic.replaceChildren(this.ic(id)); ic.dataset.i = id; name.textContent = G.item(id).name; } const stock = q[1] === 0 && q[2] > 0; F[0].say(fmt(q[1])); F[1].say(fmt(q[2])); F[2].say(stock ? 'from stock' : signed(q[1] - q[2]), stock || q[1] === q[2] ? '' : q[1] < q[2] ? 'bad' : 'good'); F[3].say(best.get(id) ? fmt(best.get(id)) : '–');
      const age = G.hud.tick / 3600, want = SPAN[span]; let p = this.annals.line(id, want, q, s.fresh).filter(x => x[0] <= age + .1); const first = p.findIndex(x => x[1] > 0 || x[2] > 0); if (first > 0) p = p.slice(first - 1); const old = p[0]?.[0] || 0, long = Math.min(want, [2, 5, 10, 20, 30, 60, 120].find(x => x >= old - .2) || want); if (p.length && p[0][0] < Math.min(long, age) - .5) p = [[Math.min(long, age), 0, 0], [p[0][0] + .02, 0, 0], ...p];
      chart.set({ span: long, lines: [{ name: 'used', color: USED, pts: p.map(x => [x[0], x[2]]) }, { name: 'made', color: MADE, pts: p.map(x => [x[0], x[1]]) }], gap: p.some(x => x[2] > 0) && p.some(x => x[1] > 0) ? [1, 0] : null, refs: best.get(id) > 3 ? [{ name: 'Best', value: best.get(id), color: '#b98a35' }] : [] });
      const fine = now || s.fresh; for (const r of s.rate) { const [i, a, u, m] = r; let w = rows.get(i); if (!w) { w = el('tr'); const c = Array.from({ length: 7 }, () => el('td')); w.append(...c); w.c = c; const l = el('span', 'who'); l.append(this.ic(i), G.item(i).name); l.dataset.i = i; c[0].append(l); w.k = el('canvas', 'spark'); w.k.width = 168; w.k.height = 44; c[1].append(w.k); w.bal = el('span', 'bal'); w.balb = el('i'); w.balt = el('b'); w.bal.append(w.balb, w.balt); c[4].append(w.bal); w.onclick = () => choose(i); w.tabIndex = 0; w.onkeydown = e => { if (e.key === 'Enter') choose(i); }; rows.set(i, w); B.append(w); w.fresh = true; } const put = (c, t) => { if (c.t !== t) c.textContent = c.t = t; };
        w.className = (i === id ? 'sel' : '') + (lag(r) ? ' lag' : ''); put(w.c[2], fmt(a)); put(w.c[3], fmt(u)); put(w.c[5], best.get(i) ? fmt(best.get(i)) : '–'); put(w.c[6], fmt(m)); const d = a - u, k = Math.min(1, Math.abs(d) / Math.max(a, u, 1)), from = a === 0 && u > 0; put(w.balt, from ? 'from stock' : signed(d)); w.bal.className = 'bal' + (from ? ' stock' : d < 0 ? ' neg' : d > 0 ? ' pos' : ''); w.balb.style.width = from ? 0 : k * 34 + 'px';
        if (fine || w.fresh) { w.fresh = false; const g = w.k.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); sparkline(g, 84, 22, this.annals.line(i, 10, r).filter(x => x[0] <= age + .1)); } }
      if (!over || now && !last) place(s); last = 1;
    }; return draw;
  }
  // The most of each item ever made in a minute: the simulation's records, or the best minute it still remembers.
  bests(s) { const m = new Map(); for (const [i, v] of s.best || []) if (i > 0 && i < 160) m.set(i, v); for (const [i, a] of s.rate) if (a > (m.get(i) || 0)) m.set(i, a); return m; }

  // ---- Power: what is made, what is asked, and what is left
  energy(b) {
    const G = this.G, NAMES = ['Sun', 'Steam', 'Reactors', 'Accumulators'], F = [figure('Making'), figure('Wanted'), figure('Could make'), figure('To spare'), figure('Stored')], figs = el('div', 'figs big'); figs.append(...F); const said = el('p', 'verdict'), chart = trend(238, 'Power made and wanted over the last eight minutes'), key = el('div', 'row under'), two = el('div', 'two'), L = el('div'), R = el('div'); two.append(L, R); b.append(figs, said, chart, key, two); let sig = '', pen = true;
    const list = (box, title, rows, total, col) => { let w = box.w; if (!w) { w = box.w = new Map(); box.append(box.h = el('p', 'sec')); box.h.append(el('span', '', title), box.t = el('span', 'num')); box.l = box.appendChild(el('div', 'meters')); } box.t.textContent = watts(total); const max = Math.max(1, ...rows.map(r => r.most)), seen = new Set(); rows.forEach((r, i) => { seen.add(r.kind); let e = w.get(r.kind); if (!e) { e = el('div', 'mrow'); e.append(this.ic(r.kind), e.n = el('span', 'nm'), e.m = el('span', 'bar'), e.v = el('b', 'num')); e.m.append(e.c = el('u'), e.f = el('i')); e.dataset.i = r.kind; w.set(r.kind, e); } e.n.textContent = some(r.count, G.item(r.kind).name); e.f.style.width = r.now / max * 100 + '%'; e.c.style.width = r.most / max * 100 + '%'; e.f.style.background = r.color || col; e.v.textContent = r.text; if (box.l.children[i] !== e) box.l.insertBefore(e, box.l.children[i] || null); }); for (const [k, e] of w) if (!seen.has(k)) { e.remove(); w.delete(k); } };
    return s => {
      const none = !s.gens?.length && !s.loads?.length; if (none !== !!b.querySelector('.empty')) { [figs, said, chart, key, two].forEach(e => e.hidden = none); if (none) b.append(this.empty(140, 'No power yet', 'A tide pump, a boiler and a steam engine make 900 kW. Poles carry it to whatever stands near them.')); else b.querySelector('.empty').remove(); } if (none) return;
      const h = G.hud, cap = s.cap ?? h.made, spare = Math.max(0, cap - h.want), short = h.want > h.made * 1.02 && h.want > 1, [kept, room] = s.store || [0, 0]; F[0].say(watts(h.made)); F[1].say(watts(h.want), short ? 'bad' : ''); F[2].say(watts(cap)); F[3].say(short ? '−' + watts(h.want - h.made) : watts(spare), short || h.want > 1 && spare < cap * .05 ? 'bad' : ''); F[4].hidden = !room; if (room) F[4].say(`${fmt(kept / 1000)} of ${fmt(room / 1000)} MJ`);
      const g = s.grid || [], tick = h.tick, step = 240 / 3600, now = tick % 240 / 3600, first = g.findIndex(q => q.some(x => x > 0)), rows = first < 0 ? [] : g.slice(first).map((q, i, a) => [Math.max(0, now + (a.length - 1 - i) * step), q]), old = rows[0]?.[0] || 0, span = [1, 2, 4, 8].find(x => x >= old - .1) || 8, night = []; let on = null; for (let t = span; t >= 0; t -= .05) { const dark = daylight(tick - t * 3600) < .12; if (dark && on === null) on = t; if (!dark && on !== null) { night.push([on, t]); on = null; } } if (on !== null) night.push([on, 0]);
      const live = [h.want, cap, ...(s.gens ? [141, 140, 143, 142].map(k => s.gens.find(q => q[0] === k)?.[2] || 0) : [h.made, 0, 0, 0])], pts = [...rows.filter(r => r[0] > .02), [0, live]], used = [0, 1, 2, 3].filter(i => pts.some(p => p[1][2 + i] > 0)), full = t => { const p = pts.reduce((m, q) => Math.abs(q[0] - t) < Math.abs(m[0] - t) ? q : m, pts[0]); return (p[1][2] + p[1][3] + p[1][4] + p[1][5]) * 1.02 + 1; };
      chart.set({ span, unit: watts, whole: false, shade: h.sun !== undefined && s.gens?.some(q => q[0] === 141) ? night : [], stack: used.map(i => ({ name: NAMES[i], color: SOURCES[i], pts: pts.map(p => [p[0], p[1][2 + i]]) })), lines: [{ name: 'Could make', color: '#8d6a28', w: 1.5, dash: [6, 4], pts: pts.map(p => [p[0], p[1][1]]), end: false, loose: true }, { name: 'Wanted', color: INK, w: 1.8, pts: pts.map(p => [p[0], p[1][0]]), over: full }] }); if (pen) { pen = false; chart.pen(); }
      const k = used.join() + night.length; if (k !== sig) { sig = k; key.replaceChildren(legend([...used.map(i => [NAMES[i], SOURCES[i]]), ['Wanted', INK], ['Could make', '#8d6a28', 1], ...(night.length ? [['Night', '#2c3b5230']] : [])]), el('span', 'note', 'Wanted turns red where it was not met')); }
      list(L, 'Made by', (s.gens || []).map(([kind, count, now, most]) => ({ kind, count, now, most: Math.max(now, most), color: SOURCES[[141, 140, 143, 142].indexOf(kind)], text: watts(now) })).sort((a, c) => c.now - a.now || c.most - a.most), h.made, MADE); const loads = (s.loads || []).filter(q => q[2] > .5); list(R, 'Used by', loads.slice(0, 9).map(([kind, count, now]) => ({ kind, count, now, most: now, text: watts(now) })), h.want, INK);
      const [t, c] = this.powerWords(s, h, cap, kept, room); if (said.t !== t) { said.textContent = said.t = t; said.className = 'verdict ' + c; }
    };
  }
  // One sentence on the state of the grid, and what night will ask when there are panels.
  powerWords(s, h, cap, kept, room) {
    if (cap <= 1) return h.want > 1 ? ['Nothing makes power. A tide pump, a boiler and a steam engine make 900 kW.', 'bad'] : ['Nothing makes power yet, and nothing asks for any.', '']; if (h.want > h.made * 1.02 && h.want > 1) return [`Machines run at ${Math.round(h.made / h.want * 100)}% speed for want of power. ${this.engines(h.want - h.made)} would close the gap.`, 'bad'];
    const sun = s.gens?.find(q => q[0] === 141); if (sun) {
      const rest = s.gens.filter(q => q[0] === 140 || q[0] === 143).reduce((a, q) => a + q[3], 0), n = nightAhead(h.tick, h.want, sun[1] * 60 * (1 + (this.bonus().b[13] || 0) / 100), rest);
      if (!n) return ['The night is covered. What does not need the sun can carry it alone.', '']; if (n.all) return ['The panels fall short even at noon. Accumulators are filling the gap.', 'bad']; const mj = `${fmt(n.need / 1000)} MJ`, have = fmt(kept / 1000), full = fmt(room / 1000);
      if (!n.from) return [`Night, for ${clock(n.to / 60)} more. It still asks ${mj}, and your accumulators have ${have}.`, kept < n.need ? 'bad' : '']; return [`Night in ${clock(n.from / 60)}. It will ask ${mj} of your accumulators. ` + (!room ? 'You have none.' : room < n.need ? `They have ${have}, and ${full} is all they take.` : `They have ${have}.`), room < n.need ? 'bad' : ''];
    }
    const f = h.want / Math.max(1, cap); return [f > .9 ? `Nearly all of it is in use. ${this.engines(cap * .25)} would give you room.` : f > .6 ? 'Enough, with some to spare.' : 'More than enough.', ''];
  }
  engines(kw) { const G = this.G, per = 900 * (1 + (this.bonus().b[12] || 0) / 100), n = Math.max(1, Math.ceil(kw / per)); return n > 60 ? 'A reactor' : some(n, 'more ' + G.item(140).name); }
};
