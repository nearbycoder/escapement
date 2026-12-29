import { $, el, fmt, clock } from './util.js';
import { saves } from './store.js';
import { G } from './state.js';
import { onDay, fileOut } from './shell.js';
// Notices that belong to the game itself: what happened while you were away, a save that failed, lamps that went out, a jam.

// A balance wheel, the mark of the game keeping time: it turns once when a save lands and stands still when the works do.
export const balance = (c = '') => { const s = el('i', 'wheel ' + c); s.innerHTML = '<svg viewBox="-24 -24 48 48" aria-hidden="true"><g class="w"><circle r="19.5" fill="none" stroke="url(#brass)" stroke-width="4.6"/><path d="M-18 0H18M0-18V18" stroke="url(#brass)" stroke-width="2.6"/><g fill="#8d6825">' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<circle r="1.9" transform="rotate(${a}) translate(19.5)"/>`).join('') + '</g></g><path class="h" d="M0 0C2-2 5 0 4 3S-2 8-5 5-8-4-3-7 9-6 10 1 3 14-5 12" fill="none" stroke="#2c4a73" stroke-width="1.3"/><circle r="3" fill="#b03d27" stroke="#6d1f11" stroke-width=".7"/></svg>'; return s; };
const button = ([t, f, c = '']) => { const b = el('button', 'btn ' + c, t); b.type = 'button'; b.onclick = () => { G.snd.wake(); G.emit('ui', { what: 'click', name: t }); f(b); }; return b; };

// ---- One plate over everything, when there is only one thing to talk about.
let up = null;
export function plate({ title, text, buttons = [], mark = balance() }) { unplate(); up = el('div', ''); up.id = 'plate'; const c = el('div', 'panel'), r = el('div', 'row wrap'); c.setAttribute('role', 'alertdialog'); c.setAttribute('aria-label', title); c.append(mark, el('h2', '', title), el('p', '', text)); if (buttons.length) { r.append(...buttons.map(button)); c.append(r); } up.append(c); document.body.append(up); r.firstChild?.focus({ preventScroll: true }); return up; }
export function unplate() { up?.remove(); up = null; }

// ---- A save that did not land. The card stays until one does.
let card = null;
export function unsaved(t) {
  if (!t) { card?.remove(); card = null; return; } const at = new Date(t.since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), [a, b] = t.why === 'blocked' ? ['This window keeps no saves', 'Export the game before you close it.'] : [`Not saved since ${at}`, t.why === 'full' ? 'This browser is out of room.' : 'The browser would not write it. Trying again.'];
  if (card?.dataset.k === a + b) return; card?.remove(); card = el('div', 'plate'); card.id = 'unsaved'; card.dataset.k = a + b; card.setAttribute('role', 'alert'); const r = el('div', 'row'); r.append(button(['Try again', () => G.save()]), button(['Export to a file', () => G.exportSave()])); card.append(el('b', '', a), el('p', 'note', b), r); document.body.append(card);
}

// ---- A card under the research pill: where you left off, or what the works did without you.
let note = null, fold = 0;
function lay(title, words, rows, ms) {
  recap.off(); note = el('div', 'panel'); note.id = 'recap'; note.setAttribute('role', 'status'); const h = el('div', 'top'); h.append(balance(), el('div')); h.lastChild.append(el('h2', '', title), el('p', 'note', words)); note.append(h); for (const r of rows) note.append(r); document.body.append(note); const go = () => { clearTimeout(fold); fold = setTimeout(recap.off, ms); }; note.onpointerenter = () => clearTimeout(fold); note.onpointerleave = go; note.onclick = recap.off; go();
}
const line = (icon, label, value) => { const r = el('div', 'line'); if (icon) r.append(G.ui.ic(icon)); r.append(el('span', '', label)); if (value) r.append(el('b', 'num', value)); return r; };
export const recap = {
  off() { clearTimeout(fold); const n = note; if (!n) return; note = null; n.classList.add('out'); setTimeout(() => n.remove(), 220); },
  where(r) {
    if (!r.at || Date.now() - r.at < 6e5 || !G.d) return; const h = G.hud, q = h.queue[0], g = G.d.goals[h.goal], rows = [];
    if (q !== undefined) { const t = G.d.techs[q]; rows.push(line(G.ui.techIcon(t), t.name, `${Math.floor(Math.min(1, (h.tp + h.tfrac) / h.tc) * 100)}% studied`)); } if (g) rows.push(line(g.reward || 199, g.name, g.n > 1 ? `${fmt(Math.min(h.goalv, g.n))} of ${fmt(g.n)}` : '')); else if (h.stage < 6) rows.push(line(199, G.d.stages[h.stage].name, 'next for the Ark'));
    lay(G.name, `You left ${onDay(r.at)}. ${clock(h.tick / 60)} on the seabed so far.`, rows, 9000);
  },
  away(e) {
    const rows = [], count = []; const w = el('div', 'made'); for (const [i, n] of e.made.filter(x => x[0] < 200).slice(0, 4)) { const s = el('span'), b = el('b', 'num', '+0'); s.append(G.ui.ic(i), b, el('small', '', G.item(i).name)); w.append(s); count.push([b, n]); } if (count.length) rows.push(w);
    for (const i of e.stages) rows.push(line(199, `${G.d.stages[i - 1].name} is finished`)); for (const i of e.techs.slice(-3)) { const t = G.d.techs[i]; if (t) rows.push(line(G.ui.techIcon(t), t.name, 'studied')); } if (e.techs.length > 3) rows.push(line(0, `and ${e.techs.length - 3} more studied`)); for (const i of e.goals.slice(-2)) if (G.d.goals[i]) rows.push(line(G.d.goals[i].reward || 199, G.d.goals[i].name, 'done')); if (e.cores.length) rows.push(line(67, 'A memory core to decode'));
    lay('While you were away', `${clock(e.ran)} of work`, rows, 11000); const t0 = performance.now(), run = t => { const k = Math.min(1, (t - t0) / 1100), q = 1 - (1 - k) ** 3; for (const [b, n] of count) b.textContent = '+' + fmt(Math.round(n * q)); if (k < 1 && note) requestAnimationFrame(run); }; requestAnimationFrame(run);
  },
};

// ---- Starting again where the page stopped: the title sees the note and opens the game at once.
export const resume = { ask(slot) { try { sessionStorage.setItem('escapement.resume', slot); } catch { /* the title will do */ } location.reload(); }, take() { try { const s = sessionStorage.getItem('escapement.resume'); sessionStorage.removeItem('escapement.resume'); return s; } catch { return null; } } };
// Hands over every game as a file, even when the game itself cannot run.
async function rescueFiles(b) { const l = await saves.list(); for (const g of l) { const r = await saves.get(g.key); if (r?.bytes) fileOut(new Blob(['ESCAPEMENT 2\n', JSON.stringify(r.meta || {}), '\n', r.bytes]), `${r.meta?.name || 'game'} ${clock((r.meta?.tick || 0) / 60)}.esc`.toLowerCase().replace(/ /g, '-')); } b.textContent = l.length ? `${l.length} saved to files` : 'Nothing is saved here'; }
// The game cannot go on by itself. kind: 'boot' nothing started, 'jam' the simulation stopped again and again.
G.stuck = async (kind, e) => {
  console.error(kind, e); if (kind === 'jam') { G.playing = false; $('hud').hidden = true; const slot = G.slot, r = await saves.get(slot), back = await saves.get(slot + '~1'); const b = []; if (r) b.push([`Go back to ${clock((r.meta?.tick || 0) / 60)}`, () => resume.ask(slot), 'go']); if (back) b.push([`Or to ${clock((back.meta?.tick || 0) / 60)}`, () => resume.ask(slot + '~1')]); b.push(['Go to the title', () => location.reload()]); plate({ title: 'The factory jammed', text: 'It was wound back and jammed again. Your saves are fine.', buttons: b }); return; }
  const gl = /WebGL|shader/i.test(e?.message), net = !gl && (navigator.onLine === false || /fetch|network|load|answered/i.test(e?.message)), m = $('menu'), c = el('div', 'plate fail'); m.textContent = ''; document.documentElement.classList.remove('fresh'); const n = (await saves.list()).length;
  c.append(el('h3', '', gl ? 'This browser cannot draw the game' : net ? 'The game did not arrive' : 'The game could not start'), el('p', '', gl ? 'It needs WebGL 2. Turn on hardware acceleration in the browser’s settings, or try another browser.' : net ? 'Check the connection, then try again.' : 'Something in it broke. A reload may be enough.')); const r = el('div', 'row wrap'); r.append(button(['Try again', () => location.reload(), 'go'])); if (n) r.append(button([n > 1 ? `Export my ${n} games` : 'Export my game', rescueFiles])); c.append(r); if (!net) c.append(el('small', 'note', e?.message || String(e))); m.append(c);
};

export function wirePlates() {
  const v = $('view'); let late = 0; const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.style.position = 'absolute'; defs.innerHTML = '<linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f6e2ae"/><stop offset=".3" stop-color="#c3953f"/><stop offset=".55" stop-color="#8d6825"/><stop offset=".78" stop-color="#dcb86c"/><stop offset="1" stop-color="#83601f"/></linearGradient>'; document.body.append(defs);
  // The graphics card can be taken away at any time. The works go on; the picture comes back when the driver does.
  v.addEventListener('webglcontextlost', e => { e.preventDefault(); G.saveNow?.(); if (G.r && G.r.lost === undefined) G.still = true; plate({ title: 'Relighting the lamps', text: 'The graphics driver stopped for a moment.', mark: balance('turning') }); clearTimeout(late); late = setTimeout(() => plate({ title: 'The lamps will not light', text: 'The graphics driver stopped. Your factory is saved.', buttons: [['Reload and carry on', () => { G.saveNow(); G.playing && !G.visit ? resume.ask(G.slot) : location.reload(); }, 'go']] }), 5000); });
  v.addEventListener('webglcontextrestored', () => { clearTimeout(late); const t0 = performance.now(), look = () => { if (G.r.lost && performance.now() - t0 < 8000) return setTimeout(look, 100); if (G.r.lost === undefined) { G.saveNow(); G.playing && !G.visit ? resume.ask(G.slot) : location.reload(); return; } unplate(); }; setTimeout(look, 60); });
  G.on('kept', () => { const b = document.querySelector('#tools [data-tool=menu]'); if (!b) return; let w = b.querySelector('.wheel'); if (!w) b.prepend(w = balance()); w.classList.remove('once'); void w.offsetWidth; w.classList.add('once'); });
}
