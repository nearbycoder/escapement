import { $, el, fmt } from './util.js';
import { lay } from './lay.js';
// What moves over the world: the tag beside the pointer, figures that rise from a spot, and things that fly to the pack.
const RISE = 1100, BACK = 'cubic-bezier(.3,1.5,.5,1)';
export const Air = Base => class extends Base {
  airMake() {
    const h = $('hud'), T = this.tagEl = el('div'), top = el('div', 'top'); T.id = 'tag'; T.hidden = true; top.append(this.ic(0), el('b', 'num')); T.append(top, el('p', 'read'), el('p', 'why')); this.tag = { n: null, sig: '' };
    this.air = el('div'); this.air.id = 'air'; h.append(this.air, T); this.risers = []; this.tal = new Map(); this.tallies = el('div', 'fl tally'); this.air.append(this.tallies);
  }
  airReset() { for (const f of this.risers) { f.end = 0; f.e.hidden = true; } this.tal.clear(); this.tallies.textContent = ''; $('feed').textContent = ''; this.feed.clear(); this.air.querySelectorAll('.fly').forEach(e => e.remove()); }

  // ---- Beside the pointer. Input says what is in hand every frame: { n, text, tone: 'ok' | 'bad' | 'warn', icon }.
  cursor(q) {
    const T = this.tagEl, G = this.G, was = this.tag; if (!q || G.cine) { if (!T.hidden) { T.hidden = true; was.n = null; was.sig = ''; } return; }
    const i = q.icon ?? G.sel, bad = q.tone === 'bad', r = bad || !G.sel ? null : this.reading(), say = q.text || r?.w || r?.m || '', s = i + '|' + q.n + '|' + say + '|' + q.tone + '|' + (r?.t || '') + '|' + (r?.f ?? '');
    if (s !== was.sig) {
      const [top, read, why] = T.children, [ic, n] = top.children; was.sig = s; top.hidden = !i && q.n === undefined; ic.hidden = !i; ic.style.setProperty('--c', i % 16); ic.style.setProperty('--r', i / 16 | 0); n.textContent = q.n === undefined ? '' : fmt(q.n); T.className = (q.tone || 'ok') + (q.n < 10 ? ' low' : '') + (q.n === 0 ? ' none' : '');
      why.hidden = !say; why.textContent = say; why.classList.toggle('hm', !q.text && !!r?.w); read.hidden = !r?.t; if (r) { read.textContent = ''; if (r.f !== undefined) { const m = el('i', 'steps ' + r.tone); for (let j = 0; j < 5; j++) m.append(el('i', j < Math.round(r.f * 5) ? 'on' : '')); read.append(m); } read.append(r.t); }
      if (was.i === i && was.n !== null && q.n < was.n) this.play(top, q.n ? [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }] : [0, -4, 4, -3, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), q.n ? 150 : 200); was.n = q.n ?? null; was.i = i;
    }
    T.hidden = false; const k = this.size, w = T.offsetWidth, h = T.offsetHeight, x = G.mx / k, y = G.my / k; T.style.transform = `translate(${x + 20 + w > innerWidth / k ? x - w - 14 : x + 20}px,${y + 20 + h > innerHeight / k ? y - h - 12 : y + 20}px)`;
  }
  // What the building in hand would do right here, asked again when the spot changes and twice a second besides.
  reading() {
    const G = this.G, k = G.sel; if (!k || lay.drawing()) return null; const it = G.item(k), c = it.class, dig = c === 6 || c === 7, [x, y] = lay.centre(k, G.dir), at = k + ':' + G.dir + ':' + x + ':' + y, t = performance.now(); if (at === this.readAt && t - this.readT < 500) return this.read; this.readAt = at; this.readT = t; if (!dig && ![19, 20, 24].includes(c) && !it.kw) return this.read = null;
    const s = G.e.json(12, k | G.dir << 8, x | y << 9), n = s?.reaches, some = (a, b) => `${n} ${n === 1 ? a : b}`, dark = s?.lit === 0 && !it.burner; if (!s || (s.code && s.code !== 4)) return this.read = null;
    return this.read = c === 6 && s.ore ? { f: Math.min(1, s.rich), t: `${G.item(s.ore).name}, ${fmt(s.rpm)} a minute`, tone: s.rich < .4 ? 'bad' : s.rich < .7 ? 'warn' : 'ok', w: dark && 'No pole reaches this spot', m: this.feeds(s) } : c === 7 && s.rpm ? { t: `${fmt(s.rpm)} crude a minute`, w: dark && 'No pole reaches this spot' } : c === 19 ? { t: n ? 'Powers ' + some('machine', 'machines') : 'No machine in reach' } : c === 20 ? { t: n ? 'Speeds up ' + some('machine', 'machines') : 'No machine in reach' } : c === 24 ? { t: n ? 'Serves ' + some('chest', 'chests') : 'No courier chest in reach' } : dark ? { t: '', w: 'No pole reaches this spot' } : null;
  }

  // The first few drills are told what they are worth: how much of a stone furnace one keeps busy.
  feeds(s) {
    const G = this.G; if (s.ore !== 4 && s.ore !== 5 || G.hud.built > 40) return ''; const r = G.d.recipes.find(q => q.cat & 2 && q.in.length === 1 && q.in[0][0] === s.ore && !q.alt); if (!r) return ''; const p = Math.round(s.rpm / (60 / r.secs * (G.item(123).speed || 1) * r.in[0][1]) * 100); return p > 96 ? 'Keeps a stone furnace busy' : `Keeps a stone furnace ${p}% busy`;
  }

  // ---- A small +12 that rises from a spot in the world.
  floater(x, y, icon, text, tone = '') {
    const G = this.G, t = performance.now(); if (!G.playing || G.cine) return; let f = this.risers.find(q => q.end < t), row = 0; for (const q of this.risers) if (q.end > t && t - q.t < 700 && Math.hypot(q.x - x, q.y - y) < 1.2) row++;
    if (!f) { if (this.risers.length > 27) return; f = { e: el('div', 'fl'), b: el('span') }; f.e.append(f.b); this.air.append(f.e); this.risers.push(f); }
    Object.assign(f, { x, y, t, row, end: t + RISE }); f.b.className = tone; f.b.textContent = ''; if (icon) f.b.append(this.ic(icon)); f.b.append(String(text)); f.e.hidden = false; f.a?.cancel(); f.a = f.b.animate(this.still() ? [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translateY(10px) scale(.8)' }, { opacity: 1, transform: 'translateY(0) scale(1.06)', offset: .1 }, { opacity: 1, transform: 'translateY(-4px)', offset: .18 }, { opacity: 1, transform: 'translateY(-20px)', offset: .72 }, { opacity: 0, transform: 'translateY(-30px)' }], { duration: RISE, easing: 'linear' });
  }
  airFrame(t) {
    const G = this.G, r = G.r, k = this.size, me = G.me, p = this.pinged; if (p) { const a = (t - p.t) / 3400, o = a < .25 ? 3 * (1 - a * 4) ** 2 : .12 * Math.max(0, Math.sin(a * 24)); if (a > 1) this.pinged = null; else r.area?.(p.x, p.y, p.w + o, p.h + o, 16, a > .85 ? (1 - a) / .15 : 1, 1); } if (this.tal.size) { const p = r.project(me?.x ?? G.hud.px, 2.2, me?.z ?? G.hud.py); this.tallies.style.transform = `translate(${p[0] / k}px,${p[1] / k}px)`; for (const [i, q] of this.tal) if (t - q.t > 1300) { this.tal.delete(i); q.e.classList.add('out'); setTimeout(() => q.e.remove(), 200); } }
    for (const f of this.risers) { if (f.end < t) { if (!f.e.hidden) f.e.hidden = true; continue; } const p = r.project(f.x, .9, f.y); f.e.style.transform = `translate(${p[0] / k}px,${p[1] / k - f.row * 29}px)`; }
  }

  // Brackets that close on a place for three seconds, so the eye finds what a click led to.
  ping(x, y, w = 1, h = 1) { this.pinged = { x, y, w, h, t: performance.now() }; }

  // What the diver picks up is counted over his head, one line an item, for as long as he keeps at it.
  tally(i, n) { if (!i || !n) return; let q = this.tal.get(i); if (!q) { const e = el('span'); e.append(this.ic(i), el('b', 'num')); this.tallies.append(e); this.tal.set(i, q = { e, n: 0 }); } q.n += n; q.t = performance.now(); q.e.lastChild.textContent = '+' + fmt(q.n); this.play(q.e, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], 140); }
  // Things made by hand, over the hotbar. A run of one item keeps to one line.
  gain(i, n, first) {
    const f = $('feed'), G = this.G, t = performance.now(); let o = this.feed.get(i); if (!i || !n && !first) return; if (!o?.e.isConnected) { const e = el('span'); e.append(this.ic(i), el('b', 'num'), el('span', '', G.item(i).name), el('small', 'num')); f.append(e); this.feed.set(i, o = { e, n: 0 }); while (f.children.length > 4) f.firstChild.remove(); this.play(e, [{ opacity: 0, transform: 'translateY(10px) scale(.9)' }, { opacity: 1, transform: 'none' }], 190, BACK); } else this.play(o.e.children[1], [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 150);
    o.n += n; o.first ||= first; o.e.classList.toggle('first', !!o.first); o.e.children[1].textContent = o.first ? 'First' : '+' + fmt(o.n); const has = G.has(i); o.e.lastChild.textContent = !o.first && has > o.n ? fmt(has) : ''; clearTimeout(o.x); o.x = setTimeout(() => { this.feed.delete(i); const e = o.e; this.play(e, [{ opacity: 1 }, { opacity: 0 }], 170); setTimeout(() => e.remove(), 160); }, o.first ? 3200 : 1700);
  }
  // The first ever of an item is marked once. Dials and parts of the Ark get the pill at the top, the rest a wider line.
  first(i, e) { const G = this.G, g = G.item(i)?.group; if (!g || G.visit) return; const q = this.tal.get(i); if (q) { q.e.remove(); this.tal.delete(i); } if (g === 6 || g === 7) this.fetes.push({ item: i }); else this.gain(i, 0, true); if (e?.b && this.onScreen(e.x, e.y)) this.floater(e.x, e.y, i, 'First ' + G.item(i).name, 'first'); }
  onScreen(x, y) { const p = this.G.r.project(x, .5, y); return p[0] > 40 && p[0] < innerWidth - 40 && p[1] > 60 && p[1] < innerHeight - 90; }

  // ---- Goods on the move between the pack and the world
  sync() { const G = this.G, was = this.inv; if (this.lifted && was) { const up = Object.entries(G.inv).map(([i, n]) => [+i, n - (was[i] || 0)]).filter(q => q[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), at = this.lifted; up.forEach(([i, n], j) => { this.gain(i, n); if (!at.some(q => q.a === i)) this.send(i, at[at.length - 1], Math.min(3, n), 80 + j * 60); }); } this.lifted = null; this.inv = G.inv; }
  lift(e) { const l = this.lifted ??= []; l.push(e); if (l.length < 9) this.send(e.a, e, 1, l.length * 22); }
  send(i, e, n, delay = 0) { if (!this.onScreen(e.x, e.y)) return; const p = this.G.r.project(e.x, .7, e.y), to = this.home(i); for (let j = 0; j < n; j++) this.fly(i, [p[0] + (j % 3 - 1) * 9, p[1] - (j % 2) * 8], to, { delay: delay + j * 45, ms: 380, done: j === n - 1 ? () => this.bump(to?.pic || to) : null }); }
  took(e) { e.items.forEach(([i, n], j) => { this.floater(e.x, e.y, i, '+' + fmt(n)); this.send(i, e, Math.min(5, n), j * 50); }); }
  fed(e) { this.floater(e.x, e.y, e.item, '−' + fmt(e.n), 'less'); if (!this.onScreen(e.x, e.y)) return; const p = this.G.r.project(e.x, .7, e.y), from = this.home(e.item); if (from) for (let j = 0; j < Math.min(5, e.n); j++) this.fly(e.item, from, p, { delay: j * 40, ms: 330, size: .9 }); }

  // ---- An icon that flies along an arc from one place to another. A place is an element or a point on the screen.
  spot(a) { const k = this.size; if (a instanceof Element) { const b = a.getBoundingClientRect(); return [(b.left + b.width / 2) / k, (b.top + b.height / 2) / k]; } return [a[0] / k, a[1] / k]; }
  fly(i, from, to, { delay = 0, ms = 420, size = 1, done } = {}) {
    if (this.still() || !this.G.playing || !to) { done?.(); return; } const a = this.spot(from), b = this.spot(to), e = this.air.appendChild(this.ic(i, 'fly')), lift = Math.min(150, 46 + Math.hypot(a[0] - b[0], a[1] - b[1]) * .16), mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - lift, K = [];
    for (let j = 0; j <= 10; j++) { const u = j / 10, v = u * u * (3 - 2 * u), w = 1 - v; K.push({ transform: `translate(${w * w * a[0] + 2 * w * v * mx + v * v * b[0]}px,${w * w * a[1] + 2 * w * v * my + v * v * b[1]}px) scale(${(size * (.7 + .5 * Math.sin(Math.PI * Math.min(1, u * 1.2))) * (1 - .25 * v)).toFixed(3)})`, opacity: u < .05 ? .2 : 1 }); }
    e.animate(K, { duration: ms, delay, fill: 'both' }).onfinish = () => { e.remove(); done?.(); };
  }
  // Where an item lives on the screen: its place on the hotbar, else the pack button.
  home(i) { const n = this.G.bar.indexOf(i), b = $('bar'); if (n >= 0 && !b.classList.contains('yet')) return b.children[n]; const p = document.querySelector('#tools [data-tool=pack]'); return p && !p.classList.contains('yet') ? p : b.classList.contains('yet') ? null : b; }
  play(e, frames, ms, easing = 'ease-out') { if (!this.still()) e?.animate(frames, { duration: ms, easing }); }
  bump(e) { this.play(e, [{ transform: 'scale(1)' }, { transform: 'scale(1.13)' }, { transform: 'scale(1)' }], 190, BACK); }
};
