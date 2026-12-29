import { $, el, fmt } from './util.js';
import { Tree } from './tree.js';
import { Hud } from './hud.js';
import { Panels } from './panels.js';
import { Ledger } from './ledger.js';
import { Chart } from './chart.js';
import { Menus } from './menus.js';
import { Figures } from './figure.js';
import { Dials } from './dial.js';
const TOOLS = [['pack', 'Pack', 'E'], ['tree', 'Research', 'T'], ['ledger', 'Ledger', 'P'], ['chart', 'Chart', 'M'], ['prints', 'Blueprints', 'B'], ['help', 'Help', 'H'], ['menu', 'Menu', 'Esc']];
// The method that draws each window; the rest are called what they are named.
const ROOM = { saves: 'saveList' }, PAUSE = ['menu', 'saves', 'alts'];
// The few ways a thing on screen moves: it seats, stamps, flashes a brass ring, or refuses. G.ui.move(element, name).
const seat = 'cubic-bezier(.3,1.6,.5,1)', MOVES = {
  pop: [[{ transform: 'none' }, { transform: 'scale(1.1)', offset: .35 }, { transform: 'none' }], { duration: 150, easing: 'ease-out' }],
  bump: [[{ transform: 'none' }, { transform: 'scale(1.2)', offset: .3 }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }],
  ring: [[{ boxShadow: '0 0 0 3px #e3c581' }, { boxShadow: '0 0 0 7px #e3c58100' }], { duration: 260, easing: 'ease-out' }],
  shake: [[0, -4, 4, -4, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 170 }],
  stamp: [[{ transform: 'scale(1.5) rotate(-9deg)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 210, easing: 'ease-in' }],
  press: [[{ transform: 'none' }, { transform: 'scale(.96)', offset: .3 }, { transform: 'scale(1.02)', offset: .7 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }],
  seat: [[{ transform: 'translateY(-7px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: seat }],
};

// What every panel is made from. The rest of the interface is layered on below, one file a subject.
class Base {
  constructor(G) {
    this.G = G; this.open = null; this.tab = 0; this.over = 0; this.feed = new Map(); this.sayT = 0; this.figs = new Figures(G); this.dials = new Dials(); this.tree = new Tree(G, this); const t = $('tools');
    for (const [k, n, key] of TOOLS) { const b = el('button', '', n); b.type = 'button'; b.append(el('kbd', '', key)); b.onclick = () => this.toggle(k); b.dataset.tool = k; t.append(b); }
    $('panels').after(this.gone = Object.assign(el('div'), { id: 'leaving', inert: true })); $('panels').addEventListener('pointerdown', e => { if (e.target === $('panels')) this.closeAll(); });
    const size = () => { const v = this.size = +G.opt('size', 1) || 1; document.documentElement.style.setProperty('--size', v); }; size(); G.on('setting', e => { if (e.key === 'size') size(); });
    $('mini').onclick = () => this.toggle('chart'); $('power').onclick = () => { this.ledTab = 1; this.show('ledger'); }; $('moon').onclick = () => this.show('ark'); $('study').onclick = () => this.toggle('tree'); $('goal').addEventListener('click', () => this.toGoal()); G.on('first', e => this.entered(e.a)); this.barMake();
    document.addEventListener('pointerover', e => this.hover(e.target.closest?.('[data-i],[data-r],[data-tip]'))); document.addEventListener('pointermove', e => { this.cx = e.clientX; this.cy = e.clientY; if (!$('tip').hidden) this.place(); });
    document.addEventListener('pointerdown', () => { this.G.snd.wake(); }, true); addEventListener('keydown', e => this.keys(e), true);
  }
  reset() { this.sig = {}; this.mapRev = -1; $('toasts').textContent = ''; $('feed').textContent = ''; this.feed.clear(); this.pend = null; this.bar(); this.tree.reset(); }
  typing() { const a = document.activeElement; return a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'range' && a.type !== 'checkbox' ? a : null; }
  paused() { return PAUSE.includes(this.open); }
  // Motion is off when the system or the player asks for that.
  still() { return this.G.opt('motion', true) === false || matchMedia('(prefers-reduced-motion:reduce)').matches; }
  move(e, k, o) { if (e?.isConnected && !this.still()) return e.animate(MOVES[k][0], { ...MOVES[k][1], ...o }); }

  // An icon thrown from one place in a window to another, over everything. Up to five for a handful.
  toss(i, from, to, { n = 1, delay = 0, ms = 330, done } = {}) {
    if (this.still() || !from?.isConnected || !to?.isConnected) return done?.(); const L = this.thrown ??= document.body.appendChild(Object.assign(el('div'), { id: 'thrown' })), k = this.size, mid = e => { const b = e.getBoundingClientRect(); return [(b.left + b.width / 2) / k, (b.top + b.height / 2) / k]; }, a = mid(from), b = mid(to), lift = 30 + Math.hypot(a[0] - b[0], a[1] - b[1]) * .13, top = Math.min(a[1], b[1]) - lift;
    for (let j = 0, m = Math.min(5, n); j < m; j++) { const e = L.appendChild(this.ic(i)), dx = (j % 3 - 1) * 7, F = []; for (let q = 0; q <= 8; q++) { const u = q / 8, v = u * u * (3 - 2 * u), w = 1 - v; F.push({ transform: `translate(${w * w * (a[0] + dx) + 2 * w * v * (a[0] + b[0]) / 2 + v * v * b[0]}px,${w * w * a[1] + 2 * w * v * top + v * v * b[1]}px) scale(${1.05 - .3 * v})` }); } e.animate(F, { duration: ms, delay: delay + j * 45, fill: 'backwards' }).onfinish = () => { e.remove(); if (j === m - 1) { this.move(to, 'bump'); done?.(); } }; }
  }

  // ---- Small parts
  ic(i, c = '') { const s = el('span', 'ic ' + c); s.style.setProperty('--c', i % 16); s.style.setProperty('--r', i / 16 | 0); return s; }
  nameOf(i) { return i < 200 ? this.G.d.items[i]?.name || '' : this.G.d.fluids[i - 200]?.[1] || ''; }
  // A square that holds an item. fill() changes one in place, so whatever it is doing goes on. o: c class, r recipe, tip words, f click.
  slot(i, n, o = {}) { const b = el('button', 'slot'); b.type = 'button'; return this.fill(b, i, n, o); }
  fill(b, i, n, o = {}) {
    if (b.i !== i) { b.i = i; b.pic?.remove(); b.pic = null; if (i) b.prepend(b.pic = this.ic(i)); } const t = n === undefined || n === null ? '' : typeof n === 'number' ? fmt(n) : n; if (b.t !== t) { b.t = t; if (!t) { b.num?.remove(); b.num = null; } else { b.num ??= b.appendChild(el('em')); b.num.textContent = t; } }
    const c = 'slot ' + (o.c || ''); if (b.className !== c) b.className = c; const d = b.dataset, tip = o.tip || (i >= 200 ? this.nameOf(i) : ''); if (o.r) d.r = o.r; else delete d.r; if (i && i < 200 && !o.r) d.i = i; else delete d.i; if (tip) d.tip = tip; else delete d.tip; const say = o.say || o.tip || (i ? this.nameOf(i) : 'Empty'); if (b.say !== say) b.setAttribute('aria-label', b.say = say); b.onclick = o.f || null; return b;
  }
  // Tabs on a graduated rule: a blued pointer slides to the chosen one. f(index) draws the page.
  tabs(names, at, f) {
    const w = el('div', 'tabs'), m = el('i'); w.setAttribute('role', 'tablist'); const b = names.map((n, i) => { const t = el('button', '', n); t.type = 'button'; t.setAttribute('role', 'tab'); t.onclick = () => { if (i === w.at) return; w.pick(i); this.G.emit('ui', { what: 'tab', name: n }); f(i); }; return t; }); w.append(...b, m);
    const put = () => { const t = b[w.at]; if (!t?.offsetWidth) return; m.style.width = t.offsetWidth + 'px'; m.style.transform = `translateX(${t.offsetLeft}px)`; }; w.pick = i => { w.at = i; b.forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; }); put(); }; w.pick(at); new ResizeObserver(put).observe(w);
    w.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const t = b[(w.at + d + b.length) % b.length]; t.click(); t.focus(); e.stopPropagation(); e.preventDefault(); } }; return w;
  }
  // What to show when there is nothing to show: a picture, a sentence, and what to do about it.
  empty(icon, t, s) { const d = el('div', 'empty'); if (icon) d.append(this.ic(icon)); d.append(el('b', '', t)); if (s) d.append(el('p', 'note', s)); return d; }

  // ---- Panels
  toggle(k) { this.open === k ? this.closeAll() : this.show(k); }
  // Closes what is open. Panels fall away on their own layer, except when another takes their place at once.
  closeAll(swap) {
    const was = this.open, P = $('panels'), L = this.gone; if (P.contains(document.activeElement)) document.activeElement.blur(); this.open = null; this.b = null; this.live = null; this.hovEl = null; $('tip').hidden = true; this.over = 0; if (!was) return false;
    L.textContent = ''; if (swap === true || this.still()) P.textContent = ''; else { L.className = P.className; const q = [...P.children], top = q.map(p => p.b?.scrollTop); L.append(...q); q.forEach((p, i) => { if (top[i]) p.b.scrollTop = top[i]; }); const old = L.firstChild; setTimeout(() => { if (L.firstChild === old) L.textContent = ''; }, 130); }
    if (swap !== true) { P.className = ''; $('hud').classList.remove('quiet'); this.G.emit('ui', { what: 'close', name: was }); } return true;
  }
  // The world is still played beside an open window: #hud.quiet means "keep to the edges".
  begin(k) { const swap = !!this.open; this.closeAll(true); this.open = k; $('panels').className = PAUSE.includes(k) ? 'veil' : ''; $('hud').classList.add('quiet'); this.G.keys.clear(); this.G.emit('ui', { what: swap ? 'tab' : 'open', name: k }); }
  show(k) { const f = k === 'tree' ? () => this.tree.show() : this[ROOM[k] || k]; if (!f) return; this.begin(k); f.call(this); }
  panel(title, cls = '') {
    const p = el('section', 'panel ' + cls), h = el('header'), x = el('button', 'x'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => this.closeAll(); this.h2 = el('h2', '', title); h.append(this.h2, x); const b = el('div', 'body'); p.append(h, b); p.head = h; p.tabIndex = -1; p.setAttribute('aria-label', title); $('panels').append(p); p.b = b; if (p === $('panels').firstChild) p.focus({ preventScroll: true }); return p;
  }
  // Closes everything and takes the camera to a place.
  goto(x, y) { this.closeAll(); const G = this.G; if (G.cam?.glide) G.cam.glide(x, y); else { G.offx = x - G.hud.px; G.offy = y - G.hud.py; } }

  // ---- Keys inside a window: arrows walk a grid of slots, Tab stays inside, / finds.
  keys(e) {
    if (!this.open) return; const P = $('panels'), a = document.activeElement, inside = P.contains(a), stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.code === 'Tab' && !e.ctrlKey && !e.altKey) { const q = [...P.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(x => !x.disabled && x.tabIndex >= 0 && x.offsetWidth); if (!q.length) return; const i = q.indexOf(a), n = q[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + q.length) % q.length]; n.focus(); stop(); return; }
    if ((e.key === '/' && !this.typing()) || (e.code === 'KeyF' && (e.ctrlKey || e.metaKey))) { const f = P.querySelector('input[type=search]'); if (f) { f.focus(); f.select(); stop(); } return; }
    if (!inside) return; if (e.code === 'Escape' && a.type === 'search' && a.value) { a.value = ''; a.dispatchEvent(new Event('input')); stop(); return; }
    const g = a.closest('.grid,.pick,.cat'); if (!/^Arrow/.test(e.code)) return; if (a.type === 'search' && e.code === 'ArrowDown') { a.closest('.panel').querySelector('.grid .slot,.pick .slot,.cat .slot')?.focus(); return stop(); } if (!g || !a.classList.contains('slot')) { if (a === P.firstChild || a.classList.contains('panel')) { const s = a.querySelector('.slot:not(.void)'); if (s) { s.focus(); stop(); } } return; }
    const q = [...g.querySelectorAll('.slot')], r = a.getBoundingClientRect(), dx = { ArrowLeft: -1, ArrowRight: 1 }[e.code] || 0, dy = { ArrowUp: -1, ArrowDown: 1 }[e.code] || 0; let best = null, m = 1e9; for (const s of q) { if (s === a) continue; const b = s.getBoundingClientRect(), x = b.left - r.left, y = b.top - r.top, f = x * dx + y * dy, o = Math.abs(x * dy) + Math.abs(y * dx); if (f > 4 && f + o * 3 < m) { m = f + o * 3; best = s; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); } stop();
  }
}
export class UI extends Menus(Chart(Ledger(Panels(Hud(Base))))) {
  // Dials and figures move every frame, not ten times a second. The figures' own drawing is warmed up while nobody is looking.
  frame(t, box) { super.frame(t, box); const dt = Math.min(.1, (t - (this.ft || t)) / 1000); this.ft = t; this.dials.frame(dt); this.figs.frame(t); if (!this.warm && t > (this.warmAt ??= t + 1500) && !this.open) { this.warm = true; (window.requestIdleCallback || setTimeout)(() => this.figs.start()); } }
}
