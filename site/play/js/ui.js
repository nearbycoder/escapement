import { $, el, fmt } from './util.js';
import { Tree } from './tree.js';
import { Hud } from './hud.js';
import { Panels } from './panels.js';
import { Ledger } from './ledger.js';
import { Chart } from './chart.js';
import { Menus } from './menus.js';
const TOOLS = [['pack', 'Pack', 'E'], ['tree', 'Research', 'T'], ['ledger', 'Ledger', 'P'], ['chart', 'Chart', 'M'], ['prints', 'Blueprints', 'B'], ['help', 'Help', 'H'], ['menu', 'Menu', 'Esc']];

// What every panel is made from. The rest of the interface is layered on below, one file a subject.
class Base {
  constructor(G) {
    this.G = G; this.open = null; this.tab = 0; this.over = 0; this.feed = new Map(); this.sayT = 0; this.tree = new Tree(G, this); const t = $('tools');
    for (const [k, n, key] of TOOLS) { const b = el('button', '', n); b.type = 'button'; b.append(el('kbd', '', key)); b.onclick = () => this.toggle(k); b.dataset.tool = k; t.append(b); }
    $('mini').onclick = () => this.toggle('chart'); $('power').onclick = () => { this.ledTab = 1; this.show('ledger'); }; $('moon').onclick = () => this.ark(); $('study').onclick = () => this.toggle('tree'); this.barMake();
    document.addEventListener('pointerover', e => this.hover(e.target.closest?.('[data-i],[data-r],[data-tip]'))); document.addEventListener('pointermove', e => { this.cx = e.clientX; this.cy = e.clientY; if (!$('tip').hidden) this.place(); });
    document.addEventListener('pointerdown', () => { this.G.snd.wake(); }, true);
  }
  reset() { this.sig = {}; this.mapRev = -1; $('toasts').textContent = ''; $('feed').textContent = ''; this.feed.clear(); this.pend = null; this.bar(); this.tree.reset(); }
  typing() { const a = document.activeElement; return a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'range' && a.type !== 'checkbox' ? a : null; }
  paused() { return this.open === 'menu' || this.open === 'saves' || this.open === 'alts'; }
  ic(i, c = '') { const s = el('span', 'ic ' + c); s.style.setProperty('--c', i % 16); s.style.setProperty('--r', i / 16 | 0); return s; }
  slot(i, n, o = {}) { const b = el('button', 'slot ' + (o.c || '')); b.type = 'button'; if (i) { b.append(this.ic(i)); if (i < 200) b.dataset.i = i; else b.dataset.tip = this.G.d.fluids[i - 200][1]; } if (n !== undefined && n !== null) b.append(el('em', '', typeof n === 'number' ? fmt(n) : n)); if (o.r) { b.dataset.r = o.r; delete b.dataset.i; } if (o.tip) b.dataset.tip = o.tip; if (o.f) b.onclick = o.f; return b; }

  // ---- Panels
  toggle(k) { this.open === k ? this.closeAll() : this.show(k); }
  closeAll() { const was = this.open; if (this.open === 'alts' && this.G.hud?.offer.length) return true; this.open = null; this.b = null; this.live = null; this.hovEl = null; $('panels').textContent = ''; $('tip').hidden = true; this.over = 0; return !!was; }
  panel(title, cls = '') { const p = el('section', 'panel ' + cls), h = el('header'), x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => this.closeAll(); this.h2 = el('h2', '', title); h.append(this.h2, x); const b = el('div', 'body'); p.append(h, b); p.head = h; $('panels').append(p); p.b = b; return p; }
  show(k) { if (this.open === 'alts' && this.G.hud?.offer.length) return; this.closeAll(); this.open = k; this.G.snd.play('click', .8); this.G.keys.clear(); ({ pack: () => this.pack(), tree: () => this.tree.show(), ledger: () => this.ledger(), chart: () => this.chart(), prints: () => this.prints(), help: () => this.help(), menu: () => this.menu(), saves: () => this.saveList(), alts: () => this.alts() })[k](); }
}
export class UI extends Menus(Chart(Ledger(Panels(Hud(Base))))) { }
