import { Engine } from './engine.js';
import { Renderer } from './gl.js';
import { UI } from './ui.js';
import { $, smooth } from './util.js';
import { pref, unpack } from './store.js';
import { unshuffle } from './pack.js';
import { G, EVENTS, TPS } from './state.js';
import { Pace } from './pace.js';
import { get, image, atlas, tiles, ASSETS } from './load.js';
import { wireFx, fxFrame } from './fx.js';
import { wireSound, soundFrame } from './audio.js';
import { wireNotices } from './hud.js';
import { wireCamera, cameraFrame, bareView } from './camera.js';
import { wireInput, inputFrame, held, brush, aimMouse } from './input.js';
import { wireSister, sisterFrame } from './sister.js';
import { carryFrame } from './carry.js';
import { wireCrabs, crabFrame } from './crabs.js';
import { wireShell, shellFrame, titleMenu, demo } from './shell.js';

const LISTS = { wire: 260, glow: 261, mark: 262, bar: 263 }; // must match render.blood
const ME = 59; // the diver's place in the model list

async function boot() {
  const bar = document.querySelector('#load b'), say = document.querySelector('#load span'); const p = {}; const on = k => v => { p[k] = v; bar.style.width = (100 * (p.w * .12 + p.m * .88 || 0)) + '%'; }; p.w = p.m = 0;
  const [wasm, mj, mb, ij, ii, det, ...gr] = await Promise.all([get('escapement.wasm', 'bin', on('w')), get(ASSETS + 'models.json', 'json'), get(ASSETS + 'models.z', 'bin', on('m')), get(ASSETS + 'icons.json', 'json'), image(ASSETS + 'icons.webp'), image(ASSETS + 'ground_detail_n.webp'), ...['salt', 'sand', 'silt', 'reef'].map(k => image(`${ASSETS}ground_${k}.webp`))]);
  say.textContent = 'Setting the hands';
  G.wasm = wasm; G.e = await Engine.load(wasm); G.e.start(1); G.d = G.e.json(0);
  G.gfx = pref.get('gfx', 'auto'); easy(); G.r = new Renderer($('view'), G.gfx === 'auto' ? pacer.grade : G.gfx); G.r.scale = pref.get('scale', 1); G.r.shadows = pref.get('shadows', true); G.r.patterns = pref.get('patterns', false);
  const dress = async () => { const miss = G.r.loadModels(mj, unshuffle(await unpack(new Uint8Array(mb)), mj.vertexBytes).buffer, G.d.models, G.d.itemModel, G.d.items.map(i => !i.key ? '' : i.id < 100 ? 'item_' + i.key : /^belt/.test(i.key) ? 'belt_straight' : /^tunnel/.test(i.key) ? 'tunnel_in' : i.key === 'pipe' ? 'pipe_x' : i.key === 'inserter_fast' ? 'inserter' : i.key), G.d.items.map(i => [i.w, i.h])); if (miss.length) console.warn('models missing', miss); G.r.setGround(gr, det); };
  await dress(); atlas(ij, ii); G.r.refill = async () => { await dress(); G.r.setIcons(G.icons, 16, 224); tiles(true); };
  G.ui = new UI(G); await titleMenu(); if (new URLSearchParams(location.search).has('works')) await demo(); requestAnimationFrame(loop);
}

// ---- Frame
// If the simulation ever stops itself, go back to the last good moment instead of losing the factory.
let bad = 0;
async function rescue(e) {
  console.error('The simulation stopped', e); if (bad++ > 3 || !G.good) { G.stuck('jam', e); requestAnimationFrame(loop); return; }
  G.e = await Engine.load(G.wasm); G.e.start(1); G.e.load(G.good); G.refresh(); tiles(true); G.clear(); G.ui.toast('The factory jammed', 'It was wound back a few seconds.', 0, 1); requestAnimationFrame(loop);
}
function loop(t) { try { step(t); } catch (e) { if (e instanceof WebAssembly.RuntimeError) { rescue(e); return; } console.error(e); } requestAnimationFrame(loop); }
function step(t) {
  if (document.hidden || G.still) return; const dt = Math.min(.1, (t - (G.last ?? t)) / 1000), r = G.r, cam = r.cam, keys = held(); G.last = t;
  if (G.playing) {
    if (!G.ui.paused()) { G.acc += dt * TPS * G.speed; let n = Math.floor(G.acc); G.acc -= n; const cap = 6 * G.speed; if (n > cap) n = cap; const a = performance.now(); if (n) G.e.tick(n, keys, G.ax ?? G.tx, G.ay ?? G.ty); G.tms = smooth(G.tms || 0, performance.now() - a, 4, dt); }
    inputFrame(t);
    if (G.refreshSoon || t - (G.hudAt || 0) > 100) { G.hudAt = t; G.refreshSoon = false; G.refresh(); tiles(); events(); G.ui.tick(t); } else events(true);
    shellFrame(t);
  }
  cameraFrame(dt, t); r.resize(); const q = r.aim(); aimMouse(); const b = brush(), h = G.hud, a = performance.now(), own = (G.ui.b ?? -1) + 1; // the building whose window is open
  const f = G.e.frame([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2 + 1, (q[3] - q[1]) / 2 + 1.5, G.acc % 1, b.mode, b.kind, G.dir, b.x, b.y, b.x1, b.y1, G.playing && G.info && !G.cine ? 1 : 0, G.light ? 3 - G.light.sun : cam.dist < 92 ? 1 : 0, own || (G.playing && !G.cine && !b.mode && G.inView !== false && G.hover?.ent) || 0, own ? 1 : 0]);
  if (G.bare) f.table[LISTS.mark * 2 + 1] = f.table[LISTS.bar * 2 + 1] = 0; // a view for looking at carries no badges
  const me = f.table[ME * 2]; if (f.table[ME * 2 + 1]) { const d = f.data; G.me = { x: d[me], z: d[me + 2], yaw: d[me + 3], walk: d[me + 4], work: d[me + 5], pose: d[me + 6], phase: d[me + 8], aux: d[me + 9] }; }
  if (G.playing || !G.simTime) G.simTime = (G.simTime ?? 0) + (G.ui.paused() ? 0 : dt * G.speed); G.simTime %= 64;
  fxFrame(G, dt, f); carryFrame(f); sisterFrame(dt); crabFrame(dt); soundFrame(G, dt, f); bareView(f, LISTS);
  if (!G.covered) r.frame(f.data, f.n, f.table, LISTS, { time: G.simTime, dt, sun: G.light?.sun ?? h.sun, day: G.light?.day ?? h.tick / 25200, stage: h.era, cx: b.mode || b.grid ? G.tx : -99, cy: G.ty, grid: b.mode > 0 || b.grid }); G.rms = smooth(G.rms || 0, performance.now() - a, 4, dt); G.fps = smooth(G.fps || 60, 1 / Math.max(.001, dt), 2, dt);
  if (G.playing) G.ui.frame(t, G.drag?.box); pace(t);
}
// ---- How good the picture may be (see pace.js)
let pacer; const easy = () => { pacer = new Pace(pref.get('gfxAuto', 'high'), pref.get('gfxAt', 0)); };
G.setGfx = v => { G.gfx = v; pref.set('gfx', v); easy(); if (v === 'auto') pacer.settle = performance.now() + 5000; G.r.trim = 1; G.r.setGrade(v === 'auto' ? pacer.grade : v); G.emit('grade', { grade: G.r.grade }); };
G.on('setting', ({ key, value }) => { if (key === 'patterns') G.r.patterns = value; else if (key === 'shadows') G.r.shadows = value; else if (key === 'scale') G.r.scale = value; });
function pace(t) {
  if (G.gfx !== 'auto') return; const a = pacer.tick(t, G.fps, document.hasFocus() && !G.r.lost); if (!a) return; if (a.trim) G.r.trim = a.trim; if (a.keep) { pref.set('gfxAuto', a.keep); pref.set('gfxAt', Date.now()); }
  if (a.grade) G.r.prepare(a.grade, () => { pacer.worn(performance.now()); G.emit('grade', { grade: a.grade }); });
}

// ---- Tell everyone what the factory did
function events(stale) {
  const e = G.e.events(); if (stale && e.length) G.refresh(); for (let i = 0; i + 4 < e.length && i < 200 * 5; i += 5) { const [k, x, y, a, b] = e.slice(i, i + 5), name = EVENTS[k]; if (name) G.emit(name, { x, y, a, b, near: Math.max(0, 1 - Math.hypot(x - G.hud.px, y - G.hud.py) / 60) }); }
}
wireFx(G); wireSound(G); wireNotices(G); wireCamera(); wireSister(); wireCrabs(); wireInput(); Promise.resolve(wireShell()).then(boot).catch(e => G.stuck('boot', e));
