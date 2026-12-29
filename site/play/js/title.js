import { $, el, clock } from './util.js';
import { G } from './state.js';
import { get, tiles } from './load.js';
import { saves, unpack } from './store.js';
import { resume } from './plates.js';
import { vantage, stand, stepOff, descend } from './vista.js';
import { beginGame, openGame, demo, onDay } from './shell.js';
// ---- The title: the works themselves, seen from the seabed at dusk, and what to do about them.
const urls = new Map(); // pictures of saved games, one address each
export const picture = g => { if (!g.pic) return ''; const k = g.key + g.at; if (!urls.has(k)) urls.set(k, URL.createObjectURL(new Blob([g.pic], { type: 'image/webp' }))); return `url(${urls.get(k)})`; };
// A game in one line and in two.
export const brief = m => m ? `${clock(m.tick / 60)}, ${m.techs} studied` : 'Unknown';
export const story = m => { if (!m) return ''; if (m.left) return `Left on time after ${clock(m.left / 60)}`; const t = G.d?.techs[m.study], g = G.d?.goals[m.goal]; return [t ? `Studying ${t.name}` : g ? g.name : '', m.stage ? `${m.stage} of 6 Ark stages` : m.built ? `${m.built} buildings` : ''].filter(Boolean).join(', '); };

const ask = new URLSearchParams(location.search);
export async function titleMenu() {
  if (!G.hud) G.refresh();
  await saves.mend(); const list = await saves.list(), m = $('menu'), back = resume.take(); if (back && await openGame(back)) { history.replaceState(null, '', location.pathname); return; } const page = k => () => G.ui.show(k);
  if (ask.has('new') || ask.has('seed')) { const seed = +ask.get('seed') || undefined; history.replaceState(null, '', location.pathname); ask.delete('new'); ask.delete('seed'); if (!list.length || seed) { beginGame(seed); setTimeout(() => document.documentElement.classList.remove('fresh'), 1200); return; } } document.documentElement.classList.remove('fresh');
  m.textContent = ''; const btn = (t, s, f, c = '') => { const b = el('button', 'btn ' + c, t); b.type = 'button'; if (s) b.append(el('small', '', s)); b.onclick = () => { G.snd.wake(); G.emit('ui', { what: 'click', name: t }); f(b); }; m.append(b); return b; };
  if (list.length) { const g = list[0], b = btn('', '', () => openGame(g.key), 'go cont'), p = el('i', 'pic'), w = el('span'); if (g.pic) p.style.backgroundImage = picture(g); else p.classList.add('none'); w.append(el('b', '', 'Continue'), el('span', '', `${g.meta?.name || 'Your works'}, ${clock((g.meta?.tick || 0) / 60)}`), el('small', '', story(g.meta) || onDay(g.at))); b.append(p, w); b.title = `Left ${onDay(g.at)}`; }
  btn('New game', '', () => list.length ? G.ui.show('seabed') : beginGame(), list.length ? '' : 'go'); if (list.length) btn('Load', `${list.length} saved`, page('saves')); btn('Walk around a finished works', '', demo);
  const f = el('div', 'foot'); for (const [t, k] of [['How to play', page('help')], ['Settings', page('settings')], ['Import a save', () => G.importSave()]]) { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { G.snd.wake(); G.emit('ui', { what: 'click', name: t }); k(); }; f.append(b); } m.append(f);
  const won = list.map(g => g.meta?.left).filter(Boolean).sort((a, b) => a - b)[0]; if (won) m.append(el('p', 'won', `Left on time: ${clock(won / 60)}`)); const tc = el('p', '', 'Best with a mouse. Touch works too.'); tc.id = 'touch'; m.append(tc);
  m.querySelector('.go')?.focus({ preventScroll: true, focusVisible: false }); behind(list).catch(e => { console.warn('no backdrop', e); });
}

// Behind the title are the player's own works, or the finished ones, a little before dark. They run, but nothing they do is kept.
// Until they are ready, and where they cannot be carried, there is a painting of them, and then nothing is drawn behind it.
let shown = null; const DUSK = 8500, DAY = 25200;
async function behind(list) {
  const t = $('title'), art = () => { t.classList.remove('live'); shown = null; setTimeout(() => { if (!G.playing && !shown) G.still = true; }, 1700); }; let here = G.begun ? { key: G.visit ? 'works' : G.slot, built: G.hud.built } : null;
  if (!here || here.built < 40) { G.still = true; t.classList.remove('live'); here = null; for (const g of list) { if ((g.meta?.built || 0) < 40) continue; const r = await saves.best(g.key, raw => !!G.e.load(raw)); if (G.playing) return; if (r) { here = { key: g.key }; break; } }
    if (!here) try { const raw = await unpack(new Uint8Array(await get('works.esc', 'bin'))); if (G.playing) return; if (G.e.load(raw)) here = { key: 'works' }; } catch { /* the painting stays */ } if (!here || G.playing) return;
    G.refresh(); const h = G.hud.tick % DAY; G.e.do(90, 3, DUSK + (h > DUSK ? DAY : 0)); G.refresh(); tiles(true); }
  shown = here.key; G.still = false; if (here.built) t.classList.add('live'); stand(vantage(), { gone: art, rise: !!here.built }); let n = 0; const look = () => { if (G.playing || !shown) return; if (++n > 5) t.classList.add('live'); else requestAnimationFrame(look); }; requestAnimationFrame(look);
}
export function wireTitle() {
  // Walk down into the works that were behind the title; cut to any others.
  G.on('begin', e => { G.still = false; G.begun = true; const same = shown && shown === (e.visit ? 'works' : G.slot); shown = null; if (same && !e.fresh) descend(); else stepOff(); });
  if (matchMedia('(hover:none) and (pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches && Math.min(screen.width, screen.height) < 700) return pocket();
}
// A telephone cannot play this, and would fetch four megabytes to find that out. It gets the film and a way to carry the address home.
function pocket() {
  return new Promise(go => {
    const m = $('menu'), root = document.documentElement, load = m.innerHTML, home = new URL('..', location.href).href; root.classList.add('phone'); root.classList.remove('fresh'); m.textContent = '';
    const film = el('figure', 'film'), v = el('video'), play = el('button', 'play'); Object.assign(v, { src: '../assets/trailer.mp4', poster: '../assets/trailer-poster.webp', preload: 'none', playsInline: true, controls: false }); play.type = 'button'; play.setAttribute('aria-label', 'Watch the film'); play.onclick = () => { play.remove(); v.controls = true; v.play(); }; film.append(v, play);
    const send = el('button', 'btn go', 'Send it to my computer'), any = el('button', '', 'Open it anyway'), foot = el('div', 'foot'); send.type = any.type = 'button'; const said = t => { send.textContent = t; setTimeout(() => { send.textContent = 'Send it to my computer'; }, 2200); };
    send.onclick = async () => { if (navigator.share) { try { await navigator.share({ title: 'Escapement', text: 'Build a clockwork factory and leave before the Moon lands.', url: home }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(home); said('Link copied'); } catch { said(home.replace(/^https?:\/\//, '')); } };
    any.onclick = () => { v.pause(); root.classList.remove('phone'); m.innerHTML = load; go(); }; foot.append(any); m.append(el('p', 'why', 'It is best with a mouse and a bigger screen than this. It is free, and there is no account.'), film, send, foot);
  });
}
