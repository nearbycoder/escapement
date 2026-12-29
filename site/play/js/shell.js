import { $, clock } from './util.js';
import { saves, hold, pack, unpack, familyOf } from './store.js';
import { G, TPS } from './state.js';
import { get, tiles } from './load.js';
import { plate, unplate, unsaved, recap, wirePlates } from './plates.js';
import { titleMenu, wireTitle } from './title.js';
export { titleMenu };
// ---- Games: beginning, opening, keeping, leaving and coming back.
const now = () => performance.now(), fresh = () => 'game-' + Date.now().toString(36), EVERY = () => 60000 * (+G.opt('autosave', 1) || 1);

// Every works has a name, dealt from its seed until the player gives a better one.
const A = ['Cold', 'Long', 'Gull', 'Iron', 'Low', 'Lost', 'Salt', 'North', 'Dutch', 'Kelp', 'Fog', 'Far', 'Black', 'Quiet', 'Tern', 'Old'], B = ['Bank', 'Reach', 'Shoal', 'Bight', 'Ledge', 'Narrows', 'Sound', 'Spit', 'Roads', 'Deep', 'Haven', 'Trench', 'Flats', 'Point', 'Hollow', 'Basin'];
export const christen = seed => { const h = Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0; return `${A[h >>> 28]} ${B[h >>> 22 & 15]}`; };
// What is written about a game beside the save itself. `G.keep` is for anything else a part of the page wants kept: G.keep.mine = value.
const about = () => { const h = G.hud; return { tick: h.tick, techs: h.ndone, stage: h.stage, built: h.built, goal: h.goal, study: h.queue[0] ?? -1, studied: h.tc ? Math.min(1, (h.tp + h.tfrac) / h.tc) : 0, left: h.escaped ? h.escapedAt : 0, bar: G.bar, name: G.name, seed: G.seed, log: G.log, keep: G.keep }; };

function start(bytes, slot, meta) {
  if (bytes && !G.e.load(bytes)) return false;
  G.slot = slot; G.bar = meta?.bar?.slice() || Array(10).fill(0); G.name = meta?.name || christen(meta?.seed ?? +(parseInt(slot.slice(5), 36) % 1e9 || 7)); G.seed = meta?.seed ?? 0; G.log = meta?.log?.slice() || []; G.keep = { ...meta?.keep };
  G.playing = true; G.sel = 0; G.tool = ''; G.acc = 0; G.over = false; G.last = null; G.e.events(); G.refresh(); G.cine = 0; G.ended = !!G.hud.escaped; G.visit = false; G.cradleAt = null; G.boomed = false; G.good = null; G.goodAt = -1e9; G.shot = null; G.shotAt = -1e9; soon = false; trouble = null; unsaved(null);
  G.r.cam.x = G.hud.px; G.r.cam.y = G.hud.py; G.cam?.settle?.(); tiles(true); G.ui.reset(); $('title').classList.add('gone'); $('hud').hidden = false; G.ui.closeAll(true); $('view').focus(); G.savedAt = keptAt = now(); G.keptAt = 0; return true;
}
export function beginGame(seed = Math.random() * 1e9 | 0, name = '') { hold.free(); G.e.start(seed); const slot = fresh(); start(null, slot, { seed, name }); hold.take(slot); G.savedAt = now() - EVERY() + 3000; G.emit('begin', { fresh: true, visit: false }); }
// Opens a game, or one of its earlier copies. A damaged one falls back to the last good copy and says so.
export async function openGame(key, how = '') {
  const home = familyOf(key); if (!how && !await hold.take(home)) return elsewhere(key);
  // Read it before anything moves, keep the game in hand, and only then change over.
  let r = await saves.read(key); const was = G.playing && !G.visit && !taken ? G.e.bytes(8) : null; if (was) await G.save(undefined, true); const slot = how === 'copy' ? fresh() : home; if (how !== 'copy') await saves.adopt(home);
  if (!r || !G.e.load(r.raw)) r = await saves.best(key, raw => !!G.e.load(raw)); if (!r || !start(r.raw, slot, r.meta)) { if (was) G.e.load(was); else hold.free(); G.ui.toast('That save could not be read', 'Your other saves are fine.', 0, 1); return false; }
  if (how === 'copy') { hold.take(slot); G.save(undefined, true); } G.emit('begin', { fresh: false, visit: false }); if (r.key !== key) G.ui.toast('That save was damaged', `This is the one before it, from ${onDay(r.at)}.`, 0, 1); else recap.where(r); return true;
}
export const onDay = t => { const d = new Date(t), today = new Date(), days = Math.round((today.setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5), at = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); return days < 1 ? `today at ${at}` : days < 2 ? `yesterday at ${at}` : days < 7 ? `${d.toLocaleDateString([], { weekday: 'long' })} at ${at}` : d.toLocaleDateString([], { day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
// A finished works anyone can walk around. It is not kept until the visitor saves it.
export async function demo() { try { G.demo(await unpack(new Uint8Array(await get('works.esc', 'bin')))); G.ui.toast('A finished works', 'Walk around and open anything. It is only kept if you save it.', 199); } catch { G.ui.toast('The works could not be loaded', navigator.onLine === false ? 'You are offline.' : '', 0, 1); } }
G.demo = bytes => { hold.free(); start(bytes, 'works', { name: 'The finished works' }); G.visit = true; G.zoom = G.r.cam.dist = 38; G.cam?.settle?.(); G.emit('begin', { fresh: false, visit: true }); };

// ---- Keeping. A minute at most is ever at risk while the page is open, and nothing when it closes.
let busy = null, again = false, trouble = null, soon = false, keptAt = 0, asked = false;
G.save = (slot = G.slot, quiet = false) => { if (!G.playing || (G.visit && quiet)) return Promise.resolve(false); if (busy) { again ||= !quiet; return busy; } busy = keep(slot, quiet).finally(() => { busy = null; if (again) { again = false; G.save(); } }); return busy; };
async function keep(slot, quiet) {
  G.savedAt = now(); soon = false; let mine = false;
  if (G.visit) { mine = true; G.visit = false; slot = G.slot = fresh(); hold.take(slot); if (/finished works/.test(G.name)) G.name = christen(Date.now()); }
  G.refresh(); const r = await saves.put(slot, G.e.bytes(8), about(), G.shot);
  if (r.ok) { trouble = null; unsaved(null); keptAt = G.keptAt = now(); G.emit('kept', { quiet }); if (!asked) { asked = true; saves.keep(); } if (!quiet) mine ? G.ui.toast('This works is yours now', 'It saves itself from here.', 199) : G.ui.toast('Saved', G.name, 0); return true; }
  if (r.why === 'taken') { G.slot = fresh(); hold.take(G.slot); G.ui.toast('Kept as a second game', 'This game was also saved somewhere else, so both are kept.', 0, 1); return keep(G.slot, true); }
  trouble ??= { since: Date.now() - (now() - keptAt) }; trouble.why = r.why; unsaved(trouble); G.savedAt = now() - EVERY() + 10000; if (!quiet) G.ui.toast('Not saved', 'Export the game to a file instead.', 0, 1); return false;
}
// The page may be gone the moment this returns.
G.saveNow = () => { if (!G.playing || G.visit || taken) return false; try { G.refresh(); return saves.now(G.slot, G.e.bytes(8), about(), G.shot); } catch { return false; } };
G.unsaved = () => trouble; G.open = openGame; G.begin = beginGame;
const portrait = () => new Promise(k => { snap.done = k; G.shotAt = -1e9; setTimeout(k, 400); }); // the works as they are at this moment
G.toTitle = async () => { if (!G.visit) { await portrait(); await G.save(undefined, true); } hold.free(); G.playing = false; G.emit('quit'); recap.off(); unsaved(null); G.ui.closeAll(true); $('hud').hidden = true; $('cine').hidden = true; $('title').classList.remove('gone'); await titleMenu(); };

// A small picture of the works as it was last seen, for the list of saved games. Taken straight after a frame is drawn, once a minute.
export function snap(t) {
  if (!G.playing || G.cine || G.pose || G.r.lost || t - (G.shotAt ?? -1e9) < (G.shot ? 30000 : 1500)) return; G.shotAt = t; const v = $('view'), w = 480, h = 300, c = snap.c ??= Object.assign(document.createElement('canvas'), { width: w, height: h }), k = Math.max(w / v.width, h / v.height), sw = w / k, sh = h / k, g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(v, (v.width - sw) / 2, (v.height - sh) / 2, sw, sh, 0, 0, w, h);
  c.toBlob(async b => { if (b && G.playing) G.shot = await b.arrayBuffer(); snap.done?.(); }, 'image/webp', .82);
}

// ---- Files. A line of words about the game, then the game.
const HEAD = 'ESCAPEMENT 2\n';
G.exportSave = async () => { G.refresh(); const b = new Blob([HEAD, JSON.stringify(about()), '\n', await pack(G.e.bytes(8))], { type: 'application/octet-stream' }); fileOut(b, `${G.name} ${clock(G.hud.tick / 60)}.esc`.toLowerCase().replace(/ /g, '-')); G.ui.toast('Exported', 'Keep the file anywhere. Import opens it again.', 0); };
export function fileOut(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
export async function takeFile(f) {
  let was = null; try {
    const b = new Uint8Array(await f.arrayBuffer()); let meta = null, z = b; if (new TextDecoder().decode(b.subarray(0, HEAD.length)) === HEAD) { const n = b.indexOf(10, HEAD.length); meta = JSON.parse(new TextDecoder().decode(b.subarray(HEAD.length, n))); z = b.subarray(n + 1); }
    let raw; try { raw = await unpack(z); } catch { raw = z.slice(); } if (G.playing) { was = G.e.bytes(8); if (!G.visit) await G.save(undefined, true); } if (!G.e.load(raw)) throw 0; const slot = fresh(); hold.free(); if (!start(raw, slot, meta)) throw 0; hold.take(slot); G.emit('begin', { fresh: false, visit: false }); G.save(undefined, true); G.ui.toast(G.name, 'Opened from the file and kept here.', 199);
  } catch { if (was) { G.e.load(was); G.refresh(); } G.ui.toast('That file is not an Escapement save', '', 0, 1); }
}
G.importSave = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.esc'; i.onchange = () => i.files[0] && takeFile(i.files[0]); i.click(); };

// ---- One tab plays, the others wait.
let taken = '';
function elsewhere(key) {
  plate({ title: 'This game is open in another tab', text: 'Two tabs would write over each other. Play it here and the other one stops, with nothing lost.', buttons: [['Play here', async () => { unplate(); await hold.ask(familyOf(key)); openGame(key, 'mine'); }, 'go'], ['Open a copy', () => { unplate(); openGame(key, 'copy'); }], ['Not now', () => { unplate(); if (!G.playing) titleMenu(); }]] }); return false;
}
hold.leaving = async key => { if (key !== G.slot || !G.playing) return; await busy; if (!G.visit) await keep(G.slot, true); stopped(key); };
hold.lost = key => { if (key === G.slot && G.playing && !taken) stopped(key); };
function stopped(key) { taken = key; G.playing = false; G.snd.set && G.emit('quit'); $('hud').hidden = true; G.ui.closeAll(true); recap.off(); unsaved(null); plate({ title: 'Playing in another tab', text: 'This one has stopped. Your game was saved first.', buttons: [['Bring it back here', async () => { await hold.ask(key); taken = ''; unplate(); openGame(key, 'mine'); }, 'go'], ['Go to the title', () => { taken = ''; unplate(); $('title').classList.remove('gone'); titleMenu(); }]] }); }

// ---- Away. The works keep running in a tab nobody is looking at, up to ten minutes for each time the browser wakes it.
let gone = null, hiddenAt = 0, timer = 0;
const made = () => Object.fromEntries(G.e.json(5).rate.map(r => [r[0], r[3]]));
const LOUD = { 5: 'techs', 6: 'stages', 7: 'goals', 8: 'feats', 12: 'cores' };
function hide() {
  G.keys.clear(); G.mine = false; hiddenAt = now(); clearInterval(timer); if (!G.playing) return; G.saveNow(); gone = { at: Date.now(), tick: G.e.json(1).tick, made: made(), techs: [], stages: [], goals: [], feats: [], cores: [] }; timer = setInterval(away, 1000);
}
function away() {
  const t = now(), n = Math.min(36000, Math.floor((t - hiddenAt) / 1000 * TPS)); hiddenAt = t; if (!G.playing || !G.bg || G.cine || G.hold1 || G.ui.paused()) return; const stop = t + 700; for (let i = 0; i < n && now() < stop; i += 60) G.e.tick(Math.min(60, n - i), 0, 0, 0);
  const e = G.e.events(); for (let i = 0; i + 4 < e.length; i += 5) { const k = LOUD[e[i]]; if (k && gone) gone[k].push(e[i + 3]); note(e[i], e[i + 3]); } if (t - G.savedAt > EVERY()) G.save(undefined, true);
}
function show() {
  clearInterval(timer); if (!G.playing || !gone) { gone = null; G.last = null; return; } away(); G.refresh(); G.last = null; const g = gone, h = G.hud; gone = null; G.ui.tree && (G.ui.tree.dirty = true); G.refreshSoon = true;
  const ran = (h.tick - g.tick) / 60, m = made(), more = Object.entries(m).map(([i, n]) => [+i, n - (g.made[i] || 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); const e = { seconds: (Date.now() - g.at) / 1000, ran, made: more, ...Object.fromEntries(Object.values(LOUD).map(k => [k, g[k]])) }; if (ran > 1) G.emit('returned', e); if (ran >= 60) recap.away(e);
}
export function wireShell() {
  setTimeout(putBy, 9000);
  document.addEventListener('visibilitychange', () => { G.emit('hidden', { on: document.hidden }); document.hidden ? hide() : show(); }); addEventListener('pagehide', () => G.saveNow());
  addEventListener('beforeunload', e => { if (G.playing && !G.visit && trouble) e.preventDefault(); });
  addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }); addEventListener('drop', e => { const f = e.dataTransfer?.files[0]; if (f) { e.preventDefault(); takeFile(f); } });
  for (const [n, k] of [['researched', 5], ['staged', 6], ['goal', 7], ['feat', 8], ['escaped', 17], ['alternate', 18]]) G.on(n, e => { note(k, e.a); soon = true; }); G.on('core', () => { soon = true; });
  wirePlates(); return wireTitle();
}
// The story of a game, [tick, event, which], kept with it.
// What has already been fetched is put by for a day without a network.
async function putBy() {
  if (!navigator.serviceWorker || !window.caches || !(location.protocol === 'https:' || G.opt('offline', false))) return; try { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; const box = await caches.open('escapement'), all = new Set([location.origin + location.pathname, ...performance.getEntriesByType('resource').map(r => r.name.split('?')[0]), ...['works.esc', 'js/survey.js'].map(f => new URL(f, location.href).href)]); for (const u of all) if (u.startsWith(location.origin) && !/\.mp4$|sw\.js$/.test(u) && !await box.match(u)) await box.add(u).catch(() => { }); G.put = true; } catch { /* a page that needs the network is no worse than before */ }
}
function note(k, a) { if (G.playing && !G.visit && [5, 6, 7, 8, 17, 18].includes(k) && G.log.length < 600) G.log.push([G.hud.tick, k, a]); }
// Once a frame while playing: keep a save, and a copy in memory to fall back on.
export function shellFrame(t) { if (!G.cine && (t - G.savedAt > EVERY() || soon && t - G.savedAt > 10000)) G.save(undefined, true); if (t - (G.goodAt ?? -1e9) > 15000) { G.goodAt = t; G.good = G.e.bytes(8); } }
