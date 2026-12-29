import { $, el, clock } from './util.js';
import { G } from './state.js';
import { get, tiles } from './load.js';
import { saves, unpack } from './store.js';
import { resume } from './plates.js';
import { beginGame, openGame, demo, when } from './shell.js';
// ---- The title: the works themselves, seen from the seabed at dusk, and what to do about them.
const urls = new Map(); // pictures of saved games, one address each
export const picture = g => { if (!g.pic) return ''; const k = g.key + g.at; if (!urls.has(k)) urls.set(k, URL.createObjectURL(new Blob([g.pic], { type: 'image/webp' }))); return `url(${urls.get(k)})`; };
// A game in one line and in two.
export const brief = m => m ? `${clock(m.tick / 60)}, ${m.techs} studied` : 'Unknown';
export const story = m => { if (!m) return ''; if (m.left) return `Left on time after ${clock(m.left / 60)}`; const t = G.d?.techs[m.study], g = G.d?.goals[m.goal]; return [t ? `Studying ${t.name}` : g ? g.name : '', m.stage ? `${m.stage} of 6 Ark stages` : m.built ? `${m.built} buildings` : ''].filter(Boolean).join(', '); };

const ask = new URLSearchParams(location.search);
export async function titleMenu() {
  if (!G.hud) G.refresh();
  await saves.mend(); const list = await saves.list(), m = $('menu'), back = resume.take(); if (back && await openGame(back)) return; const page = k => () => G.ui.show(k);
  if (ask.has('new') || ask.has('seed')) { const seed = +ask.get('seed') || undefined; history.replaceState(null, '', location.pathname); ask.delete('new'); ask.delete('seed'); if (!list.length || seed) { beginGame(seed); setTimeout(() => document.documentElement.classList.remove('fresh'), 60); return; } } document.documentElement.classList.remove('fresh');
  m.textContent = ''; const btn = (t, s, f, c = '') => { const b = el('button', 'btn ' + c, t); b.type = 'button'; if (s) b.append(el('small', '', s)); b.onclick = () => { G.snd.wake(); G.emit('ui', { what: 'click', name: t }); f(b); }; m.append(b); return b; };
  if (list.length) { const g = list[0], b = btn('', '', () => openGame(g.key), 'go cont'), p = el('i', 'pic'), w = el('span'); if (g.pic) p.style.backgroundImage = picture(g); else p.classList.add('none'); w.append(el('b', '', 'Continue'), el('span', '', `${g.meta?.name || 'Your works'}, ${clock((g.meta?.tick || 0) / 60)}`), el('small', '', story(g.meta) || when(g.at))); b.append(p, w); b.title = `Left ${when(g.at)}`; }
  btn('New game', '', () => list.length ? G.ui.show('seabed') : beginGame(), list.length ? '' : 'go'); if (list.length) btn('Load', `${list.length} saved`, page('saves')); btn('Walk around a finished works', '', demo);
  const f = el('div', 'foot'); for (const [t, k] of [['How to play', page('help')], ['Settings', page('settings')], ['Import a save', () => G.importSave()]]) { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { G.snd.wake(); G.emit('ui', { what: 'click', name: t }); k(); }; f.append(b); } m.append(f);
  const won = list.map(g => g.meta?.left).filter(Boolean).sort((a, b) => a - b)[0]; if (won) m.append(el('p', 'won', `Left on time: ${clock(won / 60)}`)); const tc = el('p', '', 'Best with a keyboard and a mouse.'); tc.id = 'touch'; m.append(tc);
  behind(list).catch(e => { console.warn('no backdrop', e); });
}

// Behind the title is the newest game that can be read, or the finished works. It runs, but nothing it does is kept.
let on = false, slow = 0;
async function behind(list) {
  on = false; let ok = false; for (const g of list) { const r = await saves.best(g.key, raw => !G.playing && !!G.e.load(raw)); if (G.playing) return; if (r && (r.meta?.built || 0) > 40) { ok = true; break; } }
  if (!ok) try { const raw = await unpack(new Uint8Array(await get('works.esc', 'bin'))); if (G.playing) return; ok = !!G.e.load(raw); } catch { if (!G.playing) G.e.start(7); } if (G.playing) return; G.refresh(); G.r.cam.x = G.hud.px; G.r.cam.y = G.hud.py; tiles(true); on = ok;
}
export function wireTitle() { }
