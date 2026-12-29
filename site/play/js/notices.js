import { $, el, fmt } from './util.js';
// Notices queue in the lower right corner and never cover a panel. Alarms are chips under the research pill.
const GAP = 380, STAY = 5200;
export const Notices = Base => class extends Base {
  noticeMake() {
    this.notes = []; this.cards = []; this.alarms = new Map(); this.mute = new Set(); const a = this.alarmEl = el('div'); a.id = 'alarms'; $('hud').append(a);
  }
  noticeReset() { this.notes = []; this.cards = []; for (const a of this.alarms.values()) a.e?.remove(); this.alarms.clear(); this.alarmEl.textContent = ''; this.mute.clear(); this.noteT = 0; }
  // title, one line under it, an icon, warn paints it red and lets it through, kind groups cards of one sort. `go` is what a click does.
  toast(t, s, item, warn, kind, go) { this.notes.push({ t, s, item, warn, kind, go }); if (!this.G.playing || warn) this.noticeTick(performance.now()); }
  // Where the cards stand: the lower right corner, or over the workbench on the left when the hotbar leaves no room there.
  berth() {
    const T = $('toasts'), k = this.size, tight = innerWidth / k < 1110; if (tight !== T.tight) { T.tight = tight; T.classList.toggle('left', tight); } const b = tight ? Math.max(104, $('jobs').offsetHeight + 30) : 16; if (b !== T.lift) { T.lift = b; T.style.bottom = b + 'px'; }
  }
  covered() {
    if (document.querySelector('#panels .wide')) return true; const r = $('toasts').getBoundingClientRect(), top = Math.min(r.top, r.bottom - 104 * this.size) - 6; for (const p of document.querySelectorAll('#panels .panel')) { const b = p.getBoundingClientRect(); if (b.right > r.left && b.left < r.right && b.bottom > top) return true; } return false;
  }
  noticeTick(t) {
    if (this.notes.length || this.cards.length) this.berth(); const hid = this.G.playing && this.cards.length > 0 && this.covered(); // a window opened over them: they step aside, and come back if they were hardly read
    for (const c of [...this.cards]) if (!c.hold && t > c.end) this.dismiss(c); else if (hid && !c.q.warn) { this.dismiss(c); if (t - c.at < 2600) this.notes.unshift(c.q); }
    if (!this.notes.length || t - (this.noteT || 0) < GAP) return; const G = this.G, urgent = this.notes.findIndex(q => q.warn); if (urgent < 0 && G.playing && (G.cine || this.covered())) return;
    const room = Math.max(1, Math.min(3, Math.floor((innerHeight / this.size - 430) / 78))); if (this.cards.length >= room && urgent < 0) return; if (this.cards.length >= room) this.dismiss(this.cards[0]);
    let q = this.notes.splice(Math.max(0, urgent), 1)[0]; const same = q.kind ? this.notes.filter(o => o.kind === q.kind) : [];
    if (same.length > 1) { this.notes = this.notes.filter(o => o.kind !== q.kind); same.unshift(q); q = { ...q, t: q.kind === 'feat' ? `${same.length} complications earned` : q.kind === 'best' ? `${same.length} new bests` : `${same.length} things learned`, s: same.map(o => q.kind === 'best' ? o.s : o.t).join(', ') }; }
    this.noteT = t; this.card(q, t);
  }
  card(q, t) {
    const e = el('button', 'toast' + (q.warn ? ' warn' : '') + (q.kind ? ' ' + q.kind : '')), d = el('div'), c = { e, q, at: t, end: t + STAY + (q.s?.length || 0) * 22 }; e.type = 'button'; if (q.kind === 'feat') { const f = el('canvas'); f.width = f.height = 80; this.dial(f, 1, 1); e.append(f); } else if (q.item) e.append(this.ic(q.item));
    d.append(el('b', '', q.t)); if (q.s) d.append(el('small', '', q.s)); e.append(d); e.onpointerenter = () => { c.hold = true; }; e.onpointerleave = () => { c.hold = false; c.end = Math.max(c.end, performance.now() + 1500); }; e.onclick = () => { this.dismiss(c); q.go?.(); }; $('toasts').append(e); this.cards.push(c);
  }
  // The card slides out and the ones above it settle down into its place.
  dismiss(c) {
    const i = this.cards.indexOf(c); if (i < 0) return; this.cards.splice(i, 1); const e = c.e, all = this.cards.map(q => [q.e, q.e.getBoundingClientRect().top]); e.classList.add('out'); e.onclick = null; const b = e.getBoundingClientRect(), k = this.size; e.style.cssText = `position:absolute;left:0;bottom:${($('toasts').getBoundingClientRect().bottom - b.bottom) / k}px;width:${b.width / k}px`; setTimeout(() => e.remove(), 260);
    for (const [q, y] of all) { const n = q.getBoundingClientRect().top; if (n !== y) this.play(q, [{ transform: `translateY(${(y - n) / k}px)` }, { transform: 'none' }], 180); }
  }

  // ---- Alarms. The simulation counts what is wrong once a second; a chip waits five seconds before it speaks.
  alarmAt(kind) { const a = this.alarms.get(kind); return a?.x === undefined ? null : [a.x, a.y]; }
  alarmTick(t) {
    const G = this.G, h = G.hud, now = new Map((h.alarm || this.guess(h)).map(q => [q[0], q])); for (const [k, q] of now) { let a = this.alarms.get(k); if (!a) this.alarms.set(k, a = { from: t }); a.seen = t; [, a.n, a.x, a.y, a.arg] = q; }
    for (const [k, a] of this.alarms) {
      const live = now.has(k); if (!live && t - a.seen > (a.e ? 2000 : 0)) { if (a.e) { const e = a.e; e.classList.add('out'); setTimeout(() => e.remove(), 240); G.emit('alarm', { kind: k, on: false }); } this.alarms.delete(k); continue; } if (this.mute.has(k)) continue;
      if (!a.e && live && t - a.from > 5000 && this.alarmEl.children.length < 3) { const e = a.e = el('button', 'chip k' + k); e.type = 'button'; e.append(el('i'), el('span')); e.onclick = () => this.alarmGo(k); e.oncontextmenu = () => { this.mute.add(k); e.remove(); a.e = null; this.say('Muted until the next visit'); }; e.dataset.tip = 'Click to go there, again for the next. Right click to mute.'; this.alarmEl.append(e); G.emit('alarm', { kind: k, on: true }); }
      if (a.e) { a.e.classList.toggle('well', !live); if (live) { const s = this.alarmText(k, a); if (s !== a.s) { a.s = s; a.e.lastChild.textContent = s; } } }
    }
  }
  // A click goes to the nearest place, the next click to the one after it.
  alarmGo(k) {
    const G = this.G, a = this.alarms.get(k), t = performance.now(); if (!a) return; if (!a.tour || t - a.tourT > 20000) { const [x, y] = [G.hud.px, G.hud.py]; a.tour = (G.e.json(13, k) || []).sort((p, q) => Math.hypot(p[1] - x, p[2] - y) - Math.hypot(q[1] - x, q[2] - y)); a.at = 0; } a.tourT = t;
    const q = a.tour.length ? a.tour[a.at++ % a.tour.length] : null, o = q && G.e.json(2, q[0]), f = o?.kind && G.foot(o.kind, o.d), p = f ? [o.x + f[0] / 2, o.y + f[1] / 2] : this.alarmAt(k); if (p) { this.goto(...p); this.ping(...p, f?.[0], f?.[1]); }
  }
  alarmText(k, a) {
    const n = a.n, G = this.G, h = G.hud, s = (one, m, tail) => n === 1 ? `${a.arg ? G.item(a.arg)?.name || one : one} ${tail[0]}` : `${fmt(n)} ${m} ${tail[1]}`; return k === 1 ? h.made < 1 ? 'No power is being made' : `Low power, machines at ${a.arg ?? Math.min(99, Math.floor(h.made / Math.max(1, h.want) * 100))}%` : k === 2 ? s('A machine', 'machines', ['has no power', 'have no power']) : k === 3 ? s('A burner', 'burners', ['is out of fuel', 'are out of fuel']) : k === 4 ? s('A boiler', 'boilers', ['is out of fuel', 'are out of fuel']) : k === 5 ? (n === 1 ? 'Observatory needs ' : 'Observatories need ') + (a.arg ? G.item(a.arg).name + 's' : 'dials') : a.arg ? `${G.d.fluids[a.arg][1]} in the wrong pipe` : 'Wrong fluid in a pipe';
  }
  guess(h) { return h.want > h.made * 1.02 && h.want > 1 ? [[1, 1]] : []; }
};
