import { $, el, clock, fmt } from './util.js';
import { pref, saves } from './store.js';
import { ACTIONS, codeName } from './keys.js';
import { lever, slider, pickOne, setting } from './controls.js';
import { balance } from './plates.js';
import { picture, brief, story } from './title.js';
import { onDay, christen, snap } from './shell.js';
import { guide } from './guide.js';
import { seabed } from './seabed.js';
import { postcard, putAway } from './postcard.js';
import { G } from './state.js';
// The pause room: what the works is doing on the right, everything about the game on the left. The title uses the same room without a works in it.
const PAGES = { works: 'Paused', settings: 'Settings', keys: 'Keys', guide: 'How it works', games: 'Saved games' };
const press = (t, f, c = '') => { const b = el('button', 'btn ' + c, t); b.type = 'button'; b.onclick = () => { G.emit('ui', { what: 'click', name: t }); f(b); }; return b; };

export const Menus = Base => class extends Base {
  // Settings, Keys and the rest open as pages of the pause room; Help stands alone while the works run.
  menu(page = 'works') {
    const live = G.playing, p = this.panel(PAGES[page], 'room'); if (page === 'works' && !live) page = 'settings'; const nav = el('nav'), out = el('div', 'page'); p.b.append(nav, out); p.head.prepend(balance('rest'));
    const go = k => { page = k; this.peek(k === 'settings'); this.h2.textContent = PAGES[k]; out.textContent = ''; out.scrollTop = 0; out.dataset.page = k; this.live = null; for (const b of nav.children) b.setAttribute?.('aria-current', b.page === k); this['page_' + k](out); };
    const item = (t, k, c = '') => { const b = press(t, typeof k === 'function' ? k : () => go(k), 'nav ' + c); if (typeof k === 'string') b.page = k; nav.append(b); return b; }, rule = () => nav.append(el('hr'));
    if (live) { item('Back to work', () => this.closeAll(), 'go'); rule(); item('The works', 'works'); item('Save', b => G.save().then(ok => { if (ok) { b.textContent = 'Saved'; setTimeout(() => { b.textContent = 'Save'; }, 1400); } })); }
    item('Saved games', 'games'); rule(); item('Settings', 'settings'); item('Keys', 'keys'); item('How it works', 'guide'); if (live) { item('Postcard', () => this.show('postcard')); rule(); item('Save and quit', () => G.toTitle(), 'bad'); } go(page);
  }
  settings() { this.menu('settings'); } postcard() { postcard(this); } saveList() { this.menu('games'); } help() { const p = this.panel('How it works', 'room alone'); p.b.append(el('div', 'page')); this.page_guide(p.b.firstChild); }
  frame(t, box) { super.frame(t, box); snap(t); }
  peek(on) { $('panels').classList.toggle('peek', on); }
  // A pause is seen: the colour goes out of the world and the balance wheel comes to rest.
  begin(k) { super.begin(k); this.quiet(); } closeAll(swap) { putAway(); const r = super.closeAll(swap); this.quiet(); return r; }
  quiet() { document.body.classList.toggle('paused', !!this.G.playing && this.paused() && this.open !== 'postcard'); }
  paused() { return super.paused() || ['settings', 'postcard', 'seabed'].includes(this.open); }

  page_works(o) {
    const h = G.hud, top = el('div', 'glance'), pic = el('i', 'pic'), w = el('div'), n = el('input', 'name'); n.type = 'text'; n.value = G.name; n.maxLength = 32; n.setAttribute('aria-label', 'Name of this works'); n.title = 'Click to rename'; n.onchange = () => { G.name = n.value.trim() || christen(G.seed); n.value = G.name; G.save(undefined, true); }; n.onkeydown = e => { if (e.key === 'Enter') n.blur(); e.stopPropagation(); };
    if (G.shot) pic.style.backgroundImage = `url(${URL.createObjectURL(new Blob([G.shot], { type: 'image/webp' }))})`; else pic.classList.add('none'); const kept = el('p', 'note num'); w.append(n, el('p', 'num', `${clock(h.tick / 60)} on the seabed`), kept); top.append(pic, w); o.append(top);
    const s = el('div', 'facts'); const fact = (icon, a, b, f) => { const d = el('div', 'fact'), t = el('div'); d.append(this.ic(icon)); t.append(el('b', '', a), el('small', '', b)); d.append(t); if (f !== undefined) { const m = el('div', 'track'), v = el('b'); v.style.width = Math.min(100, f * 100) + '%'; m.append(v); t.append(m); } s.append(d); };
    const q = h.queue[0], t = G.d.techs[q], g = G.visit ? null : G.d.goals[h.goal]; fact(t ? this.techIcon(t) : 134, t ? t.name : 'No research', t ? `${fmt(Math.floor(h.tp))} of ${fmt(h.tc)} dials, ${h.ndone} studied so far` : `${h.ndone} studied so far`, t ? (h.tp + h.tfrac) / h.tc : undefined);
    if (g) fact(g.reward || 199, g.name, g.hint, g.n > 1 ? h.goalv / g.n : undefined); const S = G.d.stages[h.stage]; fact(199, S ? S.name : h.escaped ? 'The Ark has left' : 'The Ark is ready', S ? `Stage ${h.stage + 1} of 6. ${S.desc}` : h.escaped ? `On time, after ${clock(h.escapedAt / 60)}.` : 'Open the Cradle when you are.', S ? h.arkNeed.reduce((a, n, j) => a + Math.min(1, h.ark[j] / n) / h.arkNeed.length, 0) : undefined); o.append(s);
    const r = el('div', 'row wrap'); r.append(press('Export to a file', () => G.exportSave())); if (G.seed && !G.visit) { const b = press('Copy a link to this seabed', async () => { const u = `${location.origin}${location.pathname}?seed=${G.seed}`; try { await navigator.clipboard.writeText(u); b.textContent = 'Link copied'; } catch { b.textContent = `Number ${G.seed}`; } setTimeout(() => { b.textContent = 'Copy a link to this seabed'; }, 2200); }); r.append(b); } if (document.fullscreenEnabled) r.append(press(document.fullscreenElement ? 'Leave full screen' : 'Full screen', () => this.full())); o.append(r);
    const say = () => { const u = G.unsaved?.(), s = Math.round((performance.now() - (G.keptAt || 0)) / 1000); kept.textContent = G.visit ? 'A visit. Save it to make it yours.' : u ? 'Not saved' : !G.keptAt ? 'Saving' : s < 5 ? 'Saved just now' : s < 60 ? `Saved ${s} seconds ago` : `Saved ${Math.round(s / 60)} minutes ago`; }; say(); const k = setInterval(() => o.isConnected && o.contains(kept) ? say() : clearInterval(k), 1000);
  }
  async full() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); navigator.keyboard?.lock?.(['KeyW', 'KeyD', 'KeyS', 'KeyA', 'KeyN', 'KeyT', 'Escape'].slice(0, 6)); } } catch { this.toast('This browser will not go full screen', '', 0, 1); } }

  // ---- Saved games, with the copies each keeps from ten, twenty and thirty minutes of play before.
  async page_games(o) {
    const l = await saves.list(); if (!o.isConnected || o.dataset.page !== 'games') return; o.textContent = ''; if (!l.length) o.append(this.empty(67, 'Nothing saved yet', 'A game saves itself from its third second, and every minute after that.')); const now = G.playing && !G.visit ? G.slot : '';
    for (const g of l) {
      const d = el('div', 'game' + (g.key === now ? ' now' : '')), p = el('i', 'pic'), w = el('div'), b = el('div', 'row'), n = el('b', '', g.meta?.name || 'A works'); if (g.pic) p.style.backgroundImage = picture(g); else p.classList.add('none'); w.append(n, el('p', 'num', brief(g.meta)), el('small', '', [story(g.meta), onDay(g.at).replace(/^./, c => c.toUpperCase())].filter(Boolean).join('. ')));
      b.append(press(g.key === now ? 'Playing' : 'Open', () => G.open(g.key), g.key === now ? 'small' : 'small go')); if (g.key === now) b.firstChild.disabled = true; if (g.copies.length) b.append(press('Earlier', () => { d.classList.toggle('open'); }, 'small')); b.append(press('Delete', async x => { if (x.textContent !== 'Delete it') { x.textContent = 'Delete it'; setTimeout(() => { x.textContent = 'Delete'; }, 3000); return; } await saves.del(g.key); d.style.height = d.offsetHeight + 'px'; requestAnimationFrame(() => d.classList.add('gone')); setTimeout(() => this.page_games(o), 220); }, 'small bad')); if (g.key === now) b.lastChild.disabled = true; d.append(p, w, b);
      const c = el('div', 'copies'); for (const q of g.copies) { const r = el('div', 'row'); r.append(el('span', 'num', `${clock((q.meta?.tick || 0) / 60)}, ${onDay(q.at)}`), press('Go back to here', () => G.open(q.key), 'small')); c.append(r); } d.append(c); o.append(d);
    } const r = el('div', 'row'); r.append(press('New game', () => this.show('seabed')), press('Import a file', () => G.importSave())); o.append(r, el('p', 'note', 'Games are kept in this browser, on this computer. A file is the only copy that goes anywhere else.'));
  }

  // ---- Settings. Each one acts as it moves; the world beside the panel shows it.
  page_settings(o) {
    const vol = k => G.snd.vol?.[k] ?? G.opt(k, .7), put = (k, v) => G.set(k, v);
    const group = (t, ...rows) => { const g = el('section'); g.append(el('h3', '', t), ...rows.filter(Boolean)); o.append(g); return g; };
    const auto = G.gfx === 'auto', grade = setting('Graphics', pickOne('Graphics', [['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], G.gfx, v => { G.setGfx(v); o.textContent = ''; this.page_settings(o); }), ' '); const fps = grade.words.lastChild, tell = () => { fps.textContent = `Now ${G.r.grade}${G.playing ? `, ${Math.round(G.fps || 60)} pictures a second` : ''}`; }; tell(); const k = setInterval(() => o.contains(fps) ? tell() : clearInterval(k), 700); if (auto && G.r.grade !== 'high') fps.after(press('Try higher', b => { pref.set('gfxAuto', G.r.grade === 'low' ? 'medium' : 'high'); G.set('gfxTry', Date.now()); G.setGfx('auto'); o.textContent = ''; this.page_settings(o); }, 'small'));
    group('Picture', grade, setting('Sharpness', pickOne('Sharpness', [[.6, 'Soft'], [.8, 'Clear'], [1, 'Full']], [.6, .8, 1].reduce((a, b) => Math.abs(b - G.r.scale) < Math.abs(a - G.r.scale) ? b : a), v => { G.r.scale = v; G.set('scale', v); })), setting('Shadows', lever('Shadows', G.r.shadows, v => { G.r.shadows = v; G.set('shadows', v); })),
      setting('Interface size', pickOne('Interface size', [[0, 'Fits'], [.85, 'S'], [1, 'M'], [1.15, 'L'], [1.3, 'XL']], G.opt('sizeFit', true) ? 0 : G.opt('size', 1), v => { G.set('sizeFit', !v); G.set('size', v || G.fitSize()); })));
    group('Sound', setting('Music', slider('Music', vol('music'), v => put('music', v))), setting('Effects', slider('Effects', vol('sfx'), v => put('sfx', v))), setting('Machines and wind', slider('Machines and wind', vol('ambience'), v => put('ambience', v))), setting('Sound when the tab is hidden', lever('Sound when the tab is hidden', G.opt('bgSound', false), v => G.set('bgSound', v))));
    group('Comfort', setting('Camera shake', slider('Camera shake', G.opt('shake', 1), v => { G.set('shake', v); G.cam?.rumble?.(.45, .35); }, { step: .1 }), matchMedia('(prefers-reduced-motion:reduce)').matches ? 'Your system asks for less motion, so it is off' : ''), setting('Moving panels', lever('Moving panels', G.opt('motion', true) !== false, v => G.set('motion', v))), setting('Shapes as well as colours', lever('Shapes as well as colours', G.opt('patterns', false), v => G.set('patterns', v)), 'Each state of a machine gets its own, not only its own colour'));
    group('Hands', setting('Gather with', pickOne('Gather with', [['left', 'Left button'], ['right', 'Right button']], G.opt('hand', 'right'), v => G.set('hand', v)), 'Held on a tree, a rock, ore or a wreck'), setting('Recipes on machines', lever('Recipes on machines', G.info, v => { G.info = v; G.set('info', v); }), `${G.keyName('info')} does the same`));
    group('The works', setting('Run while the tab is hidden', lever('Run while the tab is hidden', G.bg, v => { G.bg = v; G.set('bg', v); })), setting('Save every', pickOne('Save every', [[1, 'Minute'], [5, '5 minutes'], [15, '15']], +G.opt('autosave', 1) || 1, v => G.set('autosave', v)), 'Closing the page always saves first'), setting('Opening scene', lever('Opening scene', G.opt('opening', true), v => G.set('opening', v)), 'Played when a new game begins'));
  }

  // ---- Keys. Click a cap, press the key it should be. Two that clash trade places.
  page_keys(o) {
    const own = { ...G.opt('keys', {}) }, groups = new Map(); let stop = null; o.append(el('p', 'note', 'Click a key, then press the one you want. If it is already in use, the two trade places.')); const w = el('div', 'keymap'); o.append(w);
    const redraw = () => { o.textContent = ''; this.page_keys(o); };
    for (const a of ACTIONS) { if (!groups.has(a[3])) { const g = el('section'); g.append(el('h3', '', a[3])); groups.set(a[3], g); w.append(g); } const r = el('div', 'bind'), k = el('button', 'cap', G.keyName(a[0])); k.type = 'button'; if (own[a[0]] && own[a[0]] !== a[2]) k.classList.add('own'); k.setAttribute('aria-label', `${a[1]}: ${k.textContent}`);
      k.onclick = () => { stop?.(); k.classList.add('ask'); k.textContent = '…'; G.emit('ui', { what: 'click', name: a[1] }); const hear = e => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code !== 'Escape') { const r = G.bind(a[0], e.code); if (r === false) setTimeout(() => { const n = o.querySelector('.note'); n.textContent = codeName(e.code) + ' already has a job that cannot move. Try another.'; n.classList.add('warn'); }); else G.emit('ui', { what: 'toggle', name: a[1] }); } stop(); redraw(); }; const away = e => { if (e.target !== k) { stop(); redraw(); } }; stop = () => { removeEventListener('keydown', hear, true); removeEventListener('pointerdown', away, true); stop = null; }; addEventListener('keydown', hear, true); addEventListener('pointerdown', away, true); }; r.append(el('span', '', a[1]), k); groups.get(a[3]).append(r); }
    const r = el('div', 'row'); const b = press('Put them all back', () => { G.set('keys', {}); redraw(); }); b.disabled = !Object.keys(own).length; r.append(b, el('span', 'note', 'Always there: 1 to 0 for the hotbar, Tab for the pack, Esc for this room, Ctrl with Z, C, V and S.')); o.append(r);
  }
  page_guide(o) { guide(this, o); }

  // ---- A new game, when there are others: choose the seabed.
  seabed() { seabed(this); }
};
// The setting 'size' follows the window while the player has not chosen one.
G.fitSize = () => Math.round(Math.max(.9, Math.min(1.7, 1 + (Math.min(innerWidth / 1440, innerHeight / 900) - 1) * .6)) * 20) / 20;
const fit = () => { if (G.opt('sizeFit', true) && G.opt('size', 1) !== G.fitSize()) G.set('size', G.fitSize()); }; addEventListener('resize', fit); setTimeout(fit);
const show = () => { document.body.classList.toggle('patterns', !!G.opt('patterns', false)); document.documentElement.classList.toggle('calm', G.opt('motion', true) === false); }; G.on('setting', e => { if (e.key === 'patterns' || e.key === 'motion') show(); }); show();
