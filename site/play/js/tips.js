import { $, el, fmt, watts, STATUS } from './util.js';
// The tooltip. Over a panel it hangs beside the panel, over the world it stands beside the thing it explains, never on top of either.
const POWER = [15, 16, 17, 18, 19], BELT = [1, 2, 3], SCENE = ['', 'Dead kelp tree', 'Coral', 'Boulder'];
const pct = v => Math.round(v * 100) + '%';

export const Tips = Base => class extends Base {
  // ---- Something in the interface
  hover(t) {
    if (t === this.hovEl && t) return; this.hovEl = t || null; const T = $('tip'), G = this.G; if (!t || !G.d) { T.hidden = true; this.over = 0; this.tipSig = ''; this.tipAt = null; return; } const i = +t.dataset.i || 0, r = +t.dataset.r || 0; this.over = i || (r ? G.d.recipes[r].out[0]?.[0] || 0 : 0);
    const was = this.tipAt === 'el' && !T.hidden; T.textContent = ''; T.className = ''; this.tipSig = 'ui'; if (r) this.tipRecipe(T, r, t); else if (i) this.tipItem(T, i); else if (t.dataset.tip) this.tipWords(T, t.dataset.tip); this.tipSaid = t.dataset.tip; if (!T.firstChild) { T.hidden = true; return; } T.hidden = false; this.tipAt = 'el'; T.classList.toggle('glide', was); this.place();
  }
  // "Title|words", or only words.
  tipWords(T, s) { const [a, b] = s.split('|'); if (b !== undefined) T.append(el('h3', '', a), el('p', '', b)); else T.append(el('p', 'solo', a)); }
  tipItem(T, i) {
    const G = this.G, o = G.item(i), x = []; T.append(el('h3', '', o.name)); if (o.desc) T.append(el('p', '', o.desc)); if (o.fuel) x.push(['Burns for', `${o.fuel} MJ`]); if (o.class && o.kw) x.push([o.burner ? 'Burns' : 'Draws', watts(o.kw)]); if (o.class === 1) x.push(['Carries', `${fmt(o.speed * 112.5)} a minute`]); if (G.inv) x.push(['In your pack', fmt(G.has(i))]); this.rows(T, x);
  }
  rows(T, x) { if (!x.length) return; const d = el('div', 'rows'); for (const [a, b] of x) d.append(el('span', '', a), el('b', 'num', b)); T.append(d); return d; }
  tipRecipe(T, r, t) {
    const G = this.G, q = G.d.recipes[r], o = q.out[0] && G.item(q.out[0][0]); T.append(el('h3', '', q.name)); if (o?.desc) T.append(el('p', '', o.desc)); const w = el('div', 'ing'), hand = !!t.closest('.panel') && (q.cat & 1), can = hand ? G.e.json(7).find(x => x[0] === r)?.[1] || 0 : 0; let made = false;
    const add = (id, n, have) => { const low = have !== undefined && have < n, soon = low && can > 0, s = el('span', low ? soon ? 'soon' : 'low' : ''); made ||= soon; s.append(this.ic(id), el('b', 'num', have === undefined ? fmt(n) : `${fmt(have)}/${n}`), this.nameOf(id)); w.append(s); };
    q.in.forEach(([id, n]) => add(id, n, G.inv ? G.has(id) : undefined)); q.fin.forEach(([f, n]) => add(200 + f, n)); T.append(w); if (made) T.append(el('p', 'soon', 'Missing parts are made first.')); const gives = [q.out[0]?.[1] > 1 ? `makes ${q.out[0][1]}` : '', q.fout.length ? 'gives ' + q.fout.map(([f, n]) => fmt(n) + ' ' + G.d.fluids[f][1]).join(' and ') : ''].filter(Boolean).join(', '); T.append(el('p', '', `${fmt(q.secs)} seconds${gives ? ', ' + gives : ''}`));
  }

  // ---- Something in the world. Asked ten times a second; the words are only rebuilt when they would say something else.
  hoverWorld(t) {
    const G = this.G, T = $('tip'); if (this.hovEl) { if (this.hovEl.dataset.tip !== this.tipSaid && this.hovEl.dataset.tip && !this.hovEl.dataset.i) { const e = this.hovEl; this.hovEl = null; this.hover(e); T.classList.remove('glide'); } return; }
    if (this.open || G.inView === false || G.sel || G.tool || G.cine || G.mine || this.typing()) { if (this.tipAt) { this.tipAt = null; T.hidden = true; this.tipSig = ''; } return; } const o = G.e.json(3, G.hx, G.hy); G.hover = o; if (!o) return;
    const thing = o.ent ? 'e' + o.ent : o.wreck ? 'w' + o.wreck : o.deco ? 'd' + G.hx + ',' + G.hy : o.ore ? 'o' + o.ore : ''; if (thing !== this.thing) { this.thing = thing; this.thingT = t; this.tipSig = ''; this.box = null; this.side = null; if (!thing) { T.hidden = true; this.tipAt = null; return; } } if (!thing) return;
    // Small, common things wait a moment, so sweeping over a belt does not set tips flickering.
    const c = o.ent ? G.item(o.kind).class : 0, slow = !o.ent || [1, 2, 3, 11, 12, 19, 22].includes(c) ? 260 : 60; if (t - this.thingT < slow) return; const d = o.ent ? this.about(o, G.e.json(2, o.ent - 1)) : this.scenery(o); if (!d) { T.hidden = true; return; }
    if (d.sig !== this.tipSig) { this.tipSig = d.sig; T.textContent = ''; T.className = 'world'; this.live2 = []; d.draw(T, f => this.live2.push(f)); } for (const f of this.live2) f(d.q, o); T.hidden = false; this.tipAt = 'world'; this.tipOf = o; this.place();
  }
  scenery(o) {
    const G = this.G, far = Math.hypot(G.hx + .5 - G.hud.px, G.hy + .5 - G.hud.py) > (G.hud.mineReach || 5), work = far ? 'Hold to walk over and gather' : 'Hold to gather'; let h, p, w = '', ic = 0;
    if (o.wreck) { h = 'Shipwreck'; p = o.open ? 'Picked clean.' : 'A memory core is still inside.'; w = o.open ? '' : far ? 'Hold to walk over and cut it open' : 'Hold to cut it open'; } else if (o.deco) { const k = o.deco < 4 ? 1 : o.deco < 7 ? 2 : 3; h = SCENE[k]; p = ''; ic = k === 1 ? 1 : 2; w = work + (k === 1 ? ' driftwood' : ' stone'); } else if (o.ore === 200) { h = 'Crude seep'; p = `${o.rich}% rich. Set a pumpjack on it.`; } else { h = G.item(o.ore).name; p = `${o.rich}% rich. It never runs out.`; ic = o.ore; w = work; }
    return { sig: h + p + w, draw: T => { T.append(el('h3', '', h)); if (p) T.append(el('p', '', p)); if (w) { const l = el('p', 'do'), m = el('i', 'mouse' + (G.opt('hand', 'right') === 'left' ? ' left' : '')); l.append(m, w); T.append(l); } } };
  }
  // One building: what it makes, how fast against how fast it could, and what it waits for.
  about(o, q) {
    const G = this.G, it = G.item(o.kind), c = it.class; if (!q) return null; const r = q.recipe ? G.d.recipes[q.recipe] : null, st = o.status, melt = it.cats & 2, miss = this.missing(q, r, it), take = this.canTake(q, c), out = r?.out[0]?.[0] || (r?.fout[0] ? 200 + r.fout[0][0] : c === 6 ? q.ores?.reduce((b, n, j) => n > (q.ores[b] || 0) ? j : b, 0) : c === 21 ? 10 : c === 7 ? 202 : 0);
    const rate = q.full > 0 && (out || BELT.includes(c) || c === 4), sig = [o.ent, o.kind, st, q.recipe, miss, out, rate, take > 0, q.filter, c === 5 && q.chest.filter(x => x[0]).map(x => x[0]).slice(0, 8).join(), this.quickSeen > 4].join('|');
    return { sig, q, draw: (T, on) => {
      T.append(el('h3', '', it.name)); const line = (cl, ...x) => { const p = el('p', cl); p.append(...x); T.append(p); return p; };
      if (![1, 2, 11, 12, 19, 22, 16, 13, 5, 3].includes(c)) { const s = this.stateOf(st, q, it, miss), p = line('state'); p.append(el('span', 'lampy s' + (st === 6 && melt ? 2 : st)), s[0]); if (s[1]) { const w = line('miss'); w.append(...s[1].slice(0, 4).flatMap(i => { const e = el('span'); e.append(this.ic(i), this.nameOf(i)); return e; })); } if (s[2]) line('', s[2]); }
      if (rate) { const w = el('div', 'rate'), b = el('b'), m = el('div', 'meter'), v = el('span', 'num'); m.append(b); if (out) w.append(this.ic(out)); w.append(m, v); T.append(w); on(z => { b.style.width = Math.min(100, z.rpm / z.full * 100) + '%'; v.textContent = `${fmt(Math.round(z.rpm))} of ${fmt(Math.round(z.full))} a minute`; }); if (r || c === 6) line('small', r ? r.name : this.nameOf(out)); } else if (r) { const w = line('makes', this.ic(out), r.name); w.className = 'makes'; }
      if (c === 5) { const had = q.chest.filter(x => x[0]); if (!had.length) line('', 'Empty.'); else { const w = el('div', 'hold'); const sum = new Map(); had.forEach(([i, n]) => sum.set(i, (sum.get(i) || 0) + n)); [...sum].slice(0, 8).forEach(([i]) => { const s = el('span'), b = el('b', 'num'); s.append(this.ic(i), b); w.append(s); on(z => { b.textContent = fmt(z.chest.reduce((a, x) => a + (x[0] === i ? x[1] : 0), 0)); }); }); T.append(w); } }
      if (c === 4 && q.filter) line('makes', this.ic(q.filter), `Only ${G.item(q.filter).name}`); if (POWER.includes(c)) { const w = this.rows(T, [...(c === 19 ? [] : [[c === 17 ? 'Charged' : 'Making', '']]), ...(q.net ? [['Network makes', ''], ['Network wants', '']] : [['', 'Not wired to anything']])]), v = [...w.querySelectorAll('b')]; on(z => { const s = c === 19 ? [] : [c === 17 ? pct(z.aux || 0) : watts(z.aux || 0)]; if (z.net) s.push(watts(z.nmade || 0), watts(z.nwant || 0)); s.forEach((x, i) => { if (v[i].textContent !== x) v[i].textContent = x; }); }); }
      for (const [, f] of q.nets || []) if (f && [11, 12, 13, 10].includes(c)) { const p = line('makes', this.ic(200 + f)), b = el('span', 'num'); p.append(b); on(z => { const n = z.nets.find(x => x[1] === f); if (n) b.textContent = `${G.d.fluids[f][1]}, ${pct(n[2] / Math.max(1, n[3]))} full`; }); break; }
      if (c === 9 && G.hud.queue.length) line('small', G.d.techs[G.hud.queue[0]].name); if (take > 0 && !(this.quickSeen > 4)) { const p = line('do'), m = navigator.platform?.startsWith('Mac') ? 'Cmd' : 'Ctrl'; p.append(el('kbd', '', m), 'click takes ', el('b', 'num')); on(z => { p.lastChild.textContent = fmt(this.canTake(z, c)); }); }
    } };
  }
  canTake(q, c) { return c === 8 || c === 21 ? (q.out?.[0] || 0) + (q.out?.[1] || 0) : c === 5 ? 0 : 0; }
  missing(q, r, it) { if (q.why?.[0]) return [q.why[0]]; if (!r || (q.status !== 2 && q.status !== 8)) return it.class === 9 && q.status === 2 && q.seek ? [q.seek] : []; return r.in.filter((x, j) => q.inp[j] < x[1]).map(x => x[0]).concat(r.fin.filter((x, j) => q.fl[j] < x[1]).map(x => 200 + x[0])); }
  // The state in words, the items it waits for, and what to do about it.
  stateOf(s, q, it, miss) {
    const c = it.class, dig = c === 6 || c === 4; if (s === 6 && it.cats & 2) return ['Empty', null, 'Give it ore, and something to burn.']; if (s === 2 || s === 8) return miss.length ? ['Waiting for', miss] : [c === 4 ? 'Nothing to pick up' : STATUS[s]]; if (s === 3) return ['Output full', null, dig ? 'Nothing takes what it puts down. Give it a belt, a chest or a furnace.' : 'Nothing takes it away.'];
    if (s === 4) return ['No power', null, q.net ? 'Its network makes nothing.' : 'No pole reaches it.']; if (s === 5) return ['Out of fuel', null, 'It burns driftwood, coal or solid fuel.']; if (s === 6) return ['No recipe', null, 'Click it and choose what it makes.']; if (s === 7) return [`Low power, ${pct(q.sat ?? 0)} speed`]; if (s === 10) return ['Wrong fluid in its pipe', null, 'Click it and drain the pipes.']; return [STATUS[s]];
  }

  // ---- Where it goes
  place() {
    const T = $('tip'), k = this.size, w = T.offsetWidth, h = T.offsetHeight, W = innerWidth / k, H = innerHeight / k; let x, y; const put = () => { T.style.transform = `translate(${Math.round(Math.max(6, Math.min(W - w - 6, x)))}px,${Math.round(Math.max(6, Math.min(H - h - 6, y)))}px)`; };
    if (this.tipAt === 'el' && this.hovEl) {
      const box = e => { const b = e.getBoundingClientRect(); return { l: b.left / k, t: b.top / k, r: b.right / k, b: b.bottom / k }; }, b = box(this.hovEl), p = this.hovEl.closest('.panel:not(.wide)'); if (p) { const q = box(p), next = p.nextElementSibling?.matches('.panel') ? box(p.nextElementSibling) : null, prev = p.previousElementSibling?.matches('.panel') ? box(p.previousElementSibling) : null, L = prev ? Math.min(prev.l, q.l) : q.l, R = next ? Math.max(next.r, q.r) : q.r; y = b.t - 2; if (R + 10 + w < W) x = R + 10; else if (L - 10 - w > 0) x = L - 10 - w; else { x = b.l; y = b.b + 10; if (y + h > H) y = b.t - h - 10; } return put(); }
      if (this.hovEl.closest('#bar')) { x = (b.l + b.r - w) / 2; y = box($('bar')).t - h - 12; return put(); } if (this.hovEl.closest('#chrono')) { x = Math.min(b.l, box($('power')).l) - w - 12; y = (b.t + b.b - h) / 2; return put(); } x = (b.l + b.r - w) / 2; y = b.b + 9; if (y + h > H) y = b.t - h - 9; return put();
    }
    // Beside the footprint, level with its top, on whichever side has room.
    const o = this.tipOf, G = this.G; if (!o) return; let X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9; const it = o.ent ? G.item(o.kind) : null; if (it) { const q = this.box ??= this.footOf(o); for (const [a, b] of [[q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]]) for (const v of [0, q[4]]) { const p = G.r.project(a, v, b); X0 = Math.min(X0, p[0]); X1 = Math.max(X1, p[0]); Y0 = Math.min(Y0, p[1]); Y1 = Math.max(Y1, p[1]); } } else { const p = G.r.project(G.hx + .5, 0, G.hy + .5), q = G.r.project(G.hx + 1.5, 0, G.hy + .5), d = q[0] - p[0]; X0 = p[0] - d * .9; X1 = p[0] + d * .9; Y0 = p[1] - d; }
    const side = this.side ??= it ? this.roomBy(this.box, w / (X1 - X0) * k, h / (X1 - X0) * k) : 0, mid = ((X0 + X1) / k - w) / 2; Y1 = Math.max(Y0, Y1);
    x = side === 0 ? X1 / k + 12 : side === 1 ? X0 / k - w - 12 : mid; y = side < 2 ? Y0 / k : side === 2 ? Y0 / k - h - 10 : Y1 / k + 10; if (side === 0 && x + w > W - 6) x = X0 / k - w - 12; if (side === 1 && x < 6) x = X1 / k + 12; if (side === 2 && y < 6) y = Y1 / k + 10; if (side === 3 && y + h > H - 6) y = Y0 / k - h - 10; put();
  }
  // Which side hides least: 0 right, 1 left, 2 above, 3 below. Machines count for more than belts and arms. w and h are in footprints.
  roomBy(b, w, h) {
    const G = this.G, s = b[2] - b[0], n = Math.ceil(w * s), m = Math.ceil(h * s * 1.25), sum = (x0, y0, x1, y1) => { let v = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = G.e.json(3, x, y); if (o?.ent) v += [1, 2, 4, 11, 12, 19].includes(G.item(o.kind).class) ? 1 : 3; } return v / Math.max(1, (x1 - x0) * (y1 - y0)); }, c = Math.round((b[0] + b[2] - n) / 2);
    const v = [sum(b[2], b[1] - 1, b[2] + n, b[1] - 1 + m), sum(b[0] - n, b[1] - 1, b[0], b[1] - 1 + m) + .1, sum(c, b[1] - 1 - m, c + n, b[1] - 1) + .15, sum(c, b[3], c + n, b[3] + m) + .3]; return v.indexOf(Math.min(...v));
  }
  footOf(o) { const G = this.G, q = G.e.json(2, o.ent - 1), [w, h] = G.foot(q.kind, q.d); return [q.x, q.y, q.x + w, q.y + h, w > 2 ? 1.7 : w > 1 ? 1.3 : .7]; }
};
