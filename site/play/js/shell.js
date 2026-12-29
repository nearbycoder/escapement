import { $, el, clock } from './util.js';
import { saves, pack, unpack } from './store.js';
import { G, TPS } from './state.js';
import { get, image, tiles, ASSETS } from './load.js';
// ---- Title and saves
export async function titleMenu() {
  const m = $('menu'); m.textContent = ''; const list = await saves.list(); const btn = (t, s, f, c = '') => { const b = el('button', 'btn ' + c, t); b.type = 'button'; if (s) b.append(el('small', '', s)); b.onclick = () => { G.snd.wake(); f(); }; m.append(b); return b; };
  if (list.length) btn('Continue', about(list[0]), () => open(list[0].key), 'go');
  btn('New game', '', () => begin((Math.random() * 1e9) | 0), list.length ? '' : 'go');
  if (list.length) btn('Load', `${list.length} saved`, () => G.ui.show('saves'));
  btn('Walk around a finished works', '', demo); btn('Import a save', '', importSave); btn('How to play', '', () => G.ui.show('help'));
  const tc = el('p', '', 'Escapement needs a keyboard and a mouse.'); tc.id = 'touch'; m.append(tc);
  G.r.cam.x = 160.5; G.r.cam.y = 158; if (list.length) { const s = await saves.get(list[0].key); if (s) { G.e.load(await unpack(s.bytes)); G.refresh(); } } else { G.e.start(7); G.refresh(); }
  G.r.cam.x = G.hud.px; G.r.cam.y = G.hud.py; tiles(true);
  try { await image(ASSETS + 'keyart.webp'); } catch { $('art').style.background = 'linear-gradient(90deg,#efe6d2f2,#efe6d2b0 38%,transparent 70%)'; $('title').style.background = 'none'; }
}
const about = s => s.meta ? `${clock(s.meta.tick / 60)}, ${s.meta.techs} studied` : '';
export async function demo() { try { G.demo(await unpack(new Uint8Array(await get('works.esc', 'bin')))); G.ui.toast('A finished works', 'Walk around and open anything. It is only kept if you save it.', 199); } catch { G.ui.toast('The works could not be loaded', '', 0, 1); } }
async function open(key) { const s = await saves.get(key); if (!s) return G.ui.toast('That save is gone', '', 0, 1); if (start(await unpack(s.bytes), key, s.meta)) G.emit('begin', { fresh: false, visit: false }); }
function begin(seed) { G.e.start(seed); start(null, 'game-' + Date.now().toString(36), null); G.seedless = seed; G.emit('begin', { fresh: true, visit: false }); }
function start(bytes, slot, meta) {
  if (bytes && !G.e.load(bytes)) { G.ui.toast('That save could not be read', 'Your other saves are fine.', 0, 1); return false; }
  G.slot = slot; G.bar = meta?.bar?.slice() || Array(10).fill(0); G.playing = true; G.sel = 0; G.tool = ''; G.acc = 0; G.over = false; G.last = null; G.e.events(); G.refresh(); G.cine = 0; G.ended = !!G.hud.escaped; G.visit = false; G.cradleAt = null; G.boomed = false; G.good = null; G.goodAt = -1e9;
  G.r.cam.x = G.hud.px; G.r.cam.y = G.hud.py; G.cam.settle(); tiles(true); G.ui.reset(); $('title').classList.add('gone'); $('hud').hidden = false; G.ui.closeAll(); $('view').focus(); G.savedAt = performance.now(); return true;
}
// A finished works anyone can walk around. It is not saved until the visitor saves it.
G.demo = bytes => { start(bytes, 'works', null); G.visit = true; G.zoom = G.r.cam.dist = 38; G.emit('begin', { fresh: false, visit: true }); };
G.save = async (slot = G.slot, quiet) => {
  if (!G.playing || (G.visit && quiet)) return false; const raw = G.e.bytes(8); const h = G.hud; const ok = await saves.put(slot, await pack(raw), { tick: h.tick, techs: h.ndone, stage: h.stage, bar: G.bar });
  G.savedAt = performance.now(); if (!quiet) G.ui.toast(ok ? 'Saved' : 'This browser will not keep saves', ok ? '' : 'Export the save to a file instead.', 0, !ok); return ok;
};
G.exportSave = async () => { const b = new Blob([await pack(G.e.bytes(8))]); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `escapement-${clock(G.hud.tick / 60).replace(/ /g, '')}.esc`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
function importSave() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.esc'; i.onchange = async () => { try { if (start(await unpack(new Uint8Array(await i.files[0].arrayBuffer())), 'game-' + Date.now().toString(36), null)) G.save(undefined, true); } catch { G.ui.toast('That file is not an Escapement save', '', 0, 1); } }; i.click(); }
G.importSave = importSave; G.open = open; G.begin = begin;
G.toTitle = async () => { await G.save(undefined, true); G.playing = false; G.emit('quit'); G.ui.closeAll(); $('hud').hidden = true; $('cine').hidden = true; $('title').classList.remove('gone'); await titleMenu(); };

export function wireShell() {
  document.addEventListener('visibilitychange', () => { G.emit('hidden', { on: document.hidden }); if (document.hidden) { G.keys.clear(); G.mine = false; if (G.playing) G.save(undefined, true); G.hiddenAt = performance.now(); G.bgt = setInterval(away, 1000); } else { clearInterval(G.bgt); away(); G.last = null; G.snd.wake(); } }); addEventListener('pagehide', () => G.playing && G.save(undefined, true));
}
// The factory keeps ticking in a background tab, up to ten minutes per wake-up.
function away() { const t = performance.now(), n = Math.min(36000, Math.floor((t - G.hiddenAt) / 1000 * TPS)); G.hiddenAt = t; if (!G.playing || !G.bg || G.cine || G.hold1) return; const stop = t + 700; for (let i = 0; i < n && performance.now() < stop; i += 60) G.e.tick(Math.min(60, n - i), 0, 0, 0); }
// Once a frame while playing: keep a save, and a copy in memory to fall back on.
export function shellFrame(t) { if (t - G.savedAt > 60000 && !G.cine) G.save(undefined, true); if (t - (G.goodAt ?? -1e9) > 15000) { G.goodAt = t; G.good = G.e.bytes(8); } }
