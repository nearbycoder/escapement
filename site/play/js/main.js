import { Engine } from './engine.js';
import { Renderer } from './gl.js';
import { Sound } from './audio.js';
import { UI, el, fmt, clock } from './ui.js';
import { saves, pref, pack, unpack } from './store.js';
import { unshuffle } from './pack.js';
import { tread } from './fx.js';

const $ = id => document.getElementById(id);
const LISTS = { wire: 260, glow: 261, mark: 262, bar: 263 }; // must match render.blood
const TPS = 60, ASSETS = '../assets/';
// Shared state. The interface and the input code both read and write this one object.
export const G = {
  e: null, d: null, r: null, ui: null, snd: new Sound(), hud: null, playing: false, slot: 'auto', sel: 0, dir: 1, tool: '', mx: innerWidth / 2, my: innerHeight / 2, wx: 160, wy: 160, tx: 160, ty: 160,
  keys: new Set(), mine: false, drag: null, last: null, info: pref.get('info', true), bg: pref.get('bg', true), zoom: pref.get('zoom', 27), speed: 1, over: false, bar: Array(10).fill(0), acc: 0, tileRev: -1, map: null,
};
window.ESC = G;
G.do = (...a) => G.e.do(...a);
G.item = i => G.d.items[i];
G.has = i => G.inv?.[i] || 0;
G.foot = (k, d) => { const t = G.d.items[k]; return d % 2 ? [t.h, t.w] : [t.w, t.h]; };
G.refresh = () => { G.hud = G.e.json(1); G.inv = {}; for (const [i, n] of G.hud.inv) G.inv[i] = n; };

// ---- Loading
async function get(url, kind, on) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  if (kind === 'json') return r.json();
  const total = +r.headers.get('content-length') || 0; const rd = r.body.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on?.(total ? Math.min(1, n / total) : .5); }
  on?.(1); const o = new Uint8Array(n); let p = 0; for (const c of parts) { o.set(c, p); p += c.length; } return o.buffer;
}
const image = async url => { const i = new Image(); i.src = url; await i.decode(); return i; };
async function boot() {
  const bar = document.querySelector('#load b'), say = document.querySelector('#load span'); const p = {}; const on = k => v => { p[k] = v; bar.style.width = (100 * (p.w * .12 + p.m * .88 || 0)) + '%'; }; p.w = p.m = 0;
  const [wasm, mj, mb, ij, ii, det, ...gr] = await Promise.all([get('escapement.wasm', 'bin', on('w')), get(ASSETS + 'models.json', 'json'), get(ASSETS + 'models.z', 'bin', on('m')), get(ASSETS + 'icons.json', 'json'), image(ASSETS + 'icons.webp'), image(ASSETS + 'ground_detail_n.webp'), ...['salt', 'sand', 'silt', 'reef'].map(k => image(`${ASSETS}ground_${k}.webp`))]);
  say.textContent = 'Setting the hands';
  G.e = await Engine.load(wasm); G.e.start(1); G.d = G.e.json(0);
  G.gfx = pref.get('gfx', 'auto'); G.r = new Renderer($('view'), G.gfx === 'auto' ? pref.get('gfxAuto', 'high') : G.gfx); G.r.scale = pref.get('scale', 1); G.r.shadows = pref.get('shadows', true);
  const miss = G.r.loadModels(mj, unshuffle(await unpack(new Uint8Array(mb)), mj.vertexBytes).buffer, G.d.models, G.d.itemModel, G.d.items.map(i => !i.key ? '' : i.id < 100 ? 'item_' + i.key : /^belt/.test(i.key) ? 'belt_straight' : /^tunnel/.test(i.key) ? 'tunnel_in' : i.key === 'pipe' ? 'pipe_x' : i.key === 'inserter_fast' ? 'inserter' : i.key), G.d.items.map(i => [i.w, i.h])); if (miss.length) console.warn('models missing', miss);
  G.r.setGround(gr, det); atlas(ij, ii);
  G.ui = new UI(G); await menu(); if (new URLSearchParams(location.search).has('works')) await demo(); requestAnimationFrame(loop);
}
// Repack icons so the cell index is the item id, fluids start at 200 and warnings sit at the end.
function atlas(ij, im) {
  const C = 16, R = 14, S = 96, c = document.createElement('canvas'); c.width = C * S; c.height = R * S; const g = c.getContext('2d'); g.filter = 'brightness(1.32) saturate(1.05)';
  const put = (k, i) => { const n = ij.icons[k]; if (n === undefined) return; g.drawImage(im, n % ij.cols * ij.cell, (n / ij.cols | 0) * ij.cell, ij.cell, ij.cell, i % C * S, (i / C | 0) * S, S, S); };
  G.d.items.forEach(i => i.key && put(i.key, i.id)); G.d.fluids.forEach((f, i) => f[0] && put(f[0], 200 + i)); put('ark', 199); g.filter = 'none';
  g.strokeStyle = g.fillStyle = '#fff6e2'; g.lineCap = g.lineJoin = 'round';
  const at = (i, f) => { g.save(); g.translate(i % C * S + S / 2, (i / C | 0) * S + S / 2); f(); g.restore(); };
  at(216, () => { g.beginPath(); g.moveTo(8, -32); g.lineTo(-16, 6); g.lineTo(0, 6); g.lineTo(-8, 32); g.lineTo(18, -8); g.lineTo(2, -8); g.closePath(); g.fill(); });
  at(217, () => { g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(10, -14, 24, -6, 22, 12); g.bezierCurveTo(20, 34, -20, 34, -22, 12); g.bezierCurveTo(-23, 2, -14, -4, -12, -14); g.bezierCurveTo(-4, -8, -2, -18, 0, -32); g.fill(); });
  at(218, () => { g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(12, -10, 22, 0, 22, 12); g.arc(0, 12, 22, 0, Math.PI); g.bezierCurveTo(-22, 0, -12, -10, 0, -30); g.fill(); g.strokeStyle = '#b5402a'; g.lineWidth = 9; g.beginPath(); g.moveTo(-26, -20); g.lineTo(26, 32); g.stroke(); });
  at(219, () => { g.lineWidth = 10; g.beginPath(); g.arc(0, -10, 16, -Math.PI, Math.PI * .4); g.lineTo(0, 12); g.stroke(); g.beginPath(); g.arc(0, 29, 6, 0, 7); g.fill(); });
  G.icons = c; G.r.setIcons(c, C, C * R); c.toBlob(b => document.documentElement.style.setProperty('--ic', `url(${URL.createObjectURL(b)})`));
}

// ---- Title and saves
async function menu() {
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
async function demo() { try { G.demo(await unpack(new Uint8Array(await get('works.esc', 'bin')))); G.ui.toast('A finished works', 'Walk around and open anything. It is only kept if you save it.', 199); } catch { G.ui.toast('The works could not be loaded', '', 0, 1); } }
async function open(key) { const s = await saves.get(key); if (!s) return G.ui.toast('That save is gone', '', 0, 1); start(await unpack(s.bytes), key, s.meta); }
function begin(seed) { G.e.start(seed); start(null, 'game-' + Date.now().toString(36), null); G.seedless = seed; }
function start(bytes, slot, meta) {
  if (bytes && !G.e.load(bytes)) { G.ui.toast('That save could not be read', 'Your other saves are fine.', 0, 1); return false; }
  G.slot = slot; G.bar = meta?.bar?.slice() || Array(10).fill(0); G.playing = true; G.sel = 0; G.tool = ''; G.acc = 0; G.over = false; G.last = null; G.e.events(); G.refresh(); G.cine = 0; G.ended = !!G.hud.escaped; G.visit = false; G.cradleAt = null; G.boomed = false;
  G.r.cam.x = G.hud.px; G.r.cam.y = G.hud.py; tiles(true); G.ui.reset(); $('title').classList.add('gone'); $('hud').hidden = false; G.ui.closeAll(); $('view').focus(); G.savedAt = performance.now(); return true;
}
// A finished works anyone can walk around. It is not saved until the visitor saves it.
G.demo = bytes => { start(bytes, 'works', null); G.visit = true; G.zoom = G.r.cam.dist = 38; };
G.save = async (slot = G.slot, quiet) => {
  if (!G.playing || (G.visit && quiet)) return false; const raw = G.e.bytes(8); const h = G.hud; const ok = await saves.put(slot, await pack(raw), { tick: h.tick, techs: h.ndone, stage: h.stage, bar: G.bar });
  G.savedAt = performance.now(); if (!quiet) G.ui.toast(ok ? 'Saved' : 'This browser will not keep saves', ok ? '' : 'Export the save to a file instead.', 0, !ok); return ok;
};
G.exportSave = async () => { const b = new Blob([await pack(G.e.bytes(8))]); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `escapement-${clock(G.hud.tick / 60).replace(/ /g, '')}.esc`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
function importSave() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.esc'; i.onchange = async () => { try { if (start(await unpack(new Uint8Array(await i.files[0].arrayBuffer())), 'game-' + Date.now().toString(36), null)) G.save(undefined, true); } catch { G.ui.toast('That file is not an Escapement save', '', 0, 1); } }; i.click(); }
G.importSave = importSave; G.open = open; G.begin = begin;
G.toTitle = async () => { await G.save(undefined, true); G.playing = false; G.ui.closeAll(); $('hud').hidden = true; $('cine').hidden = true; $('title').classList.remove('gone'); await menu(); };

// ---- The ground picture: material, plus a stain of ore colour
function tiles(force) {
  if (!force && G.hud.rev === G.tileRev) return; const m = G.map = G.e.bytes(10); if (!m.length) return; G.tileRev = G.hud.rev;
  if (!G.ground || force) { const b = G.ground = new Uint8Array(320 * 320); for (let i = 0; i < b.length; i++) { const v = m[i] & 127; b[i] = v < 6 ? v : 255; } for (let pass = 0; pass < 12; pass++) for (let i = 0; i < b.length; i++) if (b[i] === 255) { for (const o of [-1, 1, -320, 320]) if (b[i + o] < 4) { b[i] = b[i + o]; break; } } for (let i = 0; i < b.length; i++) if (b[i] === 255) b[i] = 1; }
  const lode = G.lode ||= new Uint8Array(320 * 320); if (force) lode.fill(0); const px = new Uint8Array(320 * 320 * 4); for (let i = 0; i < px.length / 4; i++) { const v = m[i] & 127; px[i * 4] = G.ground[i]; if (v >= 9 && v < 19) lode[i] = v - 8; else if (v < 8) lode[i] = 0; px[i * 4 + 1] = lode[i]; px[i * 4 + 3] = v >= 20 && v < 40 ? 190 : v >= 8 && v < 20 ? 60 : 0; } G.r.setTiles(px);
}

// ---- Pointer
function aimMouse() {
  const c = $('view'), nx = G.mx / c.clientWidth * 2 - 1, ny = 1 - G.my / c.clientHeight * 2; const p = G.r.pick(nx, ny); G.wx = p[0]; G.wy = p[1]; G.tx = Math.floor(p[0]); G.ty = Math.floor(p[1]);
}
const origin = (k, d) => { const f = G.foot(k, d); return [Math.floor(G.wx - f[0] / 2 + .5), Math.floor(G.wy - f[1] / 2 + .5)]; };
function put(x, y, d, loud) {
  const k = G.sel, r = G.do(1, k, x, y, d, 2); if (r) { G.refreshSoon = true; G.placed?.(k); if (r === 2) G.snd.play('click'); return r; }
  if (loud) { G.snd.play('error', .6, 200); const far = Math.hypot(x - G.hud.px, y - G.hud.py) > G.hud.reach + 14; const t = G.item(k); G.ui.say(!G.has(k) && !G.hud.bp ? `No ${t.name} in your pack` : far ? 'Too far away. Walk closer.' : t.key === 'pumpjack' ? 'A pumpjack needs a black seep' : t.class === 6 ? 'A drill needs ore under it' : t.key === 'pump' ? 'A pump needs the edge of a brine pool' : 'Something is in the way'); } return 0;
}
function press(ev) {
  G.snd.wake(); if (!G.playing || G.cine) return; G.ui.typing()?.blur(); aimMouse();
  if (ev.button === 1) { ev.preventDefault(); G.pan = [ev.clientX, ev.clientY]; return; }
  if (ev.button === 2) {
    if (ev.shiftKey) { const e = entAt(); if (e) { G.copied = e; G.ui.say(`${G.item(G.hover.kind).name} settings copied. Shift-click others to apply.`); } return; }
    if (G.sel || G.tool) { G.clear(); G.muteMine = true; return; } G.mine = true; return;
  }
  if (ev.button !== 0) return;
  if (G.tool === 'cut' || G.tool === 'copy') { G.drag = { box: [G.tx, G.ty] }; return; }
  if (G.tool === 'paste') { const n = G.do(6, ...pasteAt()); if (n) { G.snd.play('place'); G.refreshSoon = true; } else { G.snd.play('error', .6); G.ui.say('Nothing fits here'); } return; }
  if (G.sel) { G.do(7); const [x, y] = origin(G.sel, G.dir); put(x, y, G.dir, true); G.drag = { at: [x, y], belt: G.item(G.sel).class === 1, tile: [G.tx, G.ty] }; return; }
  const e = entAt();
  if (e && ev.shiftKey) { if (G.copied && G.do(41, G.copied - 1, e - 1)) { G.snd.play('click'); G.ui.say('Settings applied'); } return; }
  if (e && (ev.ctrlKey || ev.metaKey)) { const n = G.do(33, e - 1) || G.do(32, e - 1); G.snd.play(n ? 'pickup' : 'error', .8); G.refreshSoon = true; return; }
  if (e) { if (Math.hypot(G.tx - G.hud.px, G.ty - G.hud.py) > G.hud.reach + 14) return G.ui.say('Too far away. Walk closer.'); const o = G.e.json(2, e - 1); G.snd.play('click'); G.ui.building(e - 1, o.kind); } else if (G.hover?.wreck && !G.hover.open) G.ui.say('Hold the right mouse button to cut it open'); else G.ui.closeAll();
}
function entAt() { const t = G.hover = G.e.json(3, G.tx, G.ty); return t?.ent || 0; }
const pasteAt = () => [Math.floor(G.wx - G.hud.clipW / 2 + .5), Math.floor(G.wy - G.hud.clipH / 2 + .5)];
function dragOn() {
  const g = G.drag; if (!g || g.box || !G.sel) return; const it = G.item(G.sel);
  if (g.belt) {
    let [x, y] = g.tile, n = 0; while ((x !== G.tx || y !== G.ty) && n++ < 60) {
      const ax = G.tx - x, ay = G.ty - y; const along = G.dir % 2 ? ax !== 0 : ay !== 0; const h = along ? G.dir % 2 === 1 : ax !== 0; const d = h ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0);
      if (d !== G.dir) { if ((d + 2) % 4 === G.dir && n === 1 && Math.abs(ax) + Math.abs(ay) < 2) { g.tile = [G.tx, G.ty]; return; } G.dir = d; } put(x, y, d); x += d === 1 ? 1 : d === 3 ? -1 : 0; y += d === 2 ? 1 : d === 0 ? -1 : 0; put(x, y, d);
    } g.tile = [G.tx, G.ty]; return;
  }
  const [x, y] = origin(G.sel, G.dir), f = G.foot(G.sel, G.dir), sx = it.class === 19 ? Math.max(f[0], it.size - (f[0] > 1 ? 0 : 0)) : f[0], sy = it.class === 19 ? sx : f[1]; if (it.class === 23) return;
  if (it.class === 19 ? Math.hypot(x - g.at[0], y - g.at[1]) >= sx - .5 : Math.abs(x - g.at[0]) >= sx || Math.abs(y - g.at[1]) >= sy) { const s = v => Math.sign(v); let nx = x, ny = y; if (it.class !== 19) { nx = Math.abs(x - g.at[0]) >= sx ? g.at[0] + s(x - g.at[0]) * sx : g.at[0]; ny = nx !== g.at[0] ? g.at[1] : g.at[1] + s(y - g.at[1]) * sy; } if (put(nx, ny, G.dir)) g.at = [nx, ny]; else if (it.class !== 19) g.at = [nx, ny]; }
}
function release(ev) {
  if (ev.button === 1) { G.pan = null; return; } if (ev.button === 2) { G.mine = false; G.muteMine = false; return; } if (ev.button !== 0) return; const g = G.drag; G.drag = null; if (!g?.box) return;
  const [a, b] = g.box, x0 = Math.min(a, G.tx), y0 = Math.min(b, G.ty), x1 = Math.max(a, G.tx), y1 = Math.max(b, G.ty);
  if (G.tool === 'cut') { const n = G.do(2, x0, y0, x1, y1); G.ui.say(n ? `${n} dismantled. Z puts them back.` : 'Nothing there to dismantle'); G.refreshSoon = true; }
  else { const n = G.do(4, x0, y0, x1, y1); G.refresh(); if (n) { G.tool = 'paste'; G.ui.say(`${n} buildings copied`); } else G.ui.say('Nothing there to copy'); }
}
G.clear = () => { G.sel = 0; G.tool = ''; G.drag = null; };
G.hold = i => { if (!i || G.item(i).class === 0) return; G.tool = ''; G.sel = G.sel === i ? 0 : i; G.snd.play('click'); };
function turn(back) {
  if (G.tool === 'paste') { G.do(5); G.refresh(); G.snd.play('rotate'); return; }
  if (G.sel) { G.dir = (G.dir + (back ? 3 : 1)) % 4; G.snd.play('rotate'); return; } const e = entAt(); if (e && G.do(26, e - 1, back ? 3 : 1)) G.snd.play('rotate');
}
function pipette() { const e = entAt(); if (G.sel || G.tool) return G.clear(); if (!e) return; const o = G.e.json(2, e - 1); if (G.item(o.kind).class === 23) return; G.sel = 0; G.hold(o.kind); G.dir = o.d; }
const BP = 'Research the Drafting Table first';
function key(ev) {
  if (ev.repeat && !/^(Key[WASD]|Arrow)/.test(ev.code)) return; if (G.ui?.typing() && ev.code !== 'Escape') return; const c = ev.code, ctl = ev.ctrlKey || ev.metaKey; if (!G.playing) { if (c === 'Escape') G.ui?.closeAll(); return; }
  if (G.cine) { if (c === 'Escape' || c === 'Space') G.skip = true; return; }
  if (ctl) { if (c === 'KeyZ') { ev.preventDefault(); undo(); } else if (c === 'KeyC') { G.hud.bp ? tool('copy') : G.ui.say(BP); } else if (c === 'KeyV') paste(); else if (c === 'KeyS') { ev.preventDefault(); G.save(); } return; }
  const n = /^Digit(\d)$/.exec(c); if (n) { const i = (+n[1] + 9) % 10; if (G.ui.over) { G.bar[i] = G.bar[i] === G.ui.over ? 0 : G.ui.over; G.ui.bar(); } else G.bar[i] ? G.hold(G.bar[i]) : G.ui.say('Empty. Point at something in your pack and press a number.'); return; }
  G.keys.add(c);
  const k = { KeyE: () => G.ui.toggle('pack'), Tab: () => G.ui.toggle('pack'), KeyT: () => G.ui.toggle('tree'), KeyP: () => G.ui.toggle('ledger'), KeyM: () => G.ui.toggle('chart'), KeyB: () => G.hud.bp ? G.ui.toggle('prints') : G.ui.say(BP), KeyH: () => G.ui.toggle('help'), KeyR: () => turn(ev.shiftKey), KeyQ: pipette, KeyX: () => tool('cut'), KeyC: () => G.hud.bp ? tool('copy') : G.ui.say(BP), KeyV: paste, KeyZ: undo, AltLeft: () => { G.info = !G.info; pref.set('info', G.info); }, Escape: () => { if (G.sel || G.tool) G.clear(); else if (!G.ui.closeAll()) G.ui.show('menu'); }, Equal: () => zoom(-1), Minus: () => zoom(1) }[c];
  if (k) { ev.preventDefault(); k(); }
}
const tool = t => { G.sel = 0; G.tool = G.tool === t ? '' : t; }; G.setTool = tool;
const undo = () => { if (G.do(3)) { G.snd.play('remove'); G.refreshSoon = true; } else G.ui.say('Nothing to undo'); };
const paste = () => { if (!G.hud.bp) return G.ui.say(BP); if (G.hud.clip) { G.sel = 0; G.tool = 'paste'; } else G.ui.say('Copy something first with C'); };
const zoom = d => { G.zoom = Math.max(15, Math.min(105, G.zoom * Math.pow(1.13, d))); pref.set('zoom', G.zoom); };
function wire() {
  const v = $('view'); v.addEventListener('pointerdown', e => { v.setPointerCapture?.(e.pointerId); press(e); }); addEventListener('pointerup', e => G.playing && release(e)); addEventListener('pointercancel', () => { G.drag = null; G.mine = false; });
  addEventListener('pointermove', e => { G.mx = e.clientX; G.my = e.clientY; G.inView = e.target === v; if (G.pan) { G.offx = (G.offx || 0) - (e.clientX - G.pan[0]) * G.zoom / 900; G.offy = (G.offy || 0) - (e.clientY - G.pan[1]) * G.zoom / 750; G.pan = [e.clientX, e.clientY]; } if (G.playing && G.drag) { aimMouse(); dragOn(); } });
  v.addEventListener('wheel', e => { e.preventDefault(); if (G.playing) zoom(Math.max(-3, Math.min(3, e.deltaY / (e.ctrlKey ? 12 : 90)))); }, { passive: false });
  addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); }); addEventListener('keydown', key); addEventListener('keyup', e => G.keys.delete(e.code)); addEventListener('blur', () => { G.keys.clear(); G.mine = false; G.drag = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { G.keys.clear(); G.mine = false; if (G.playing) G.save(undefined, true); G.hiddenAt = performance.now(); G.bgt = setInterval(away, 1000); } else { clearInterval(G.bgt); away(); G.last = null; G.snd.wake(); } }); addEventListener('pagehide', () => G.playing && G.save(undefined, true));
}
// The factory keeps ticking in a background tab, up to ten minutes per wake-up.
function away() { const t = performance.now(), n = Math.min(36000, Math.floor((t - G.hiddenAt) / 1000 * TPS)); G.hiddenAt = t; if (!G.playing || !G.bg || G.cine || G.hold1) return; const stop = t + 700; for (let i = 0; i < n && performance.now() < stop; i += 60) G.e.tick(Math.min(60, n - i), 0, 0, 0); }

// ---- Frame
const smooth = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// If the simulation ever stops itself, go back to the last good moment instead of losing the factory.
let bad = 0;
async function rescue(e) {
  console.error('The simulation stopped', e); if (bad++ > 3 || !G.good) { G.playing = false; $('hud').hidden = true; G.ui.toast('The factory jammed', 'Reload the page and continue from your last save.', 0, 1); return; }
  const wasm = await get('escapement.wasm', 'bin'); G.e = await Engine.load(wasm); G.e.start(1); G.e.load(G.good); G.refresh(); tiles(true); G.clear(); G.ui.toast('The factory jammed', 'It was wound back a few seconds.', 0, 1); requestAnimationFrame(loop);
}
function loop(t) { try { step(t); } catch (e) { if (e instanceof WebAssembly.RuntimeError) { rescue(e); return; } console.error(e); } requestAnimationFrame(loop); }
function step(t) {
  if (document.hidden) return; const dt = Math.min(.1, (t - (G.last ?? t)) / 1000); G.last = t; const r = G.r, cam = r.cam;
  const K = c => G.keys.has(c); let keys = 0, still = !G.playing || G.cine;
  if (!still && !G.ui.typing()) { if (K('KeyW') || K('ArrowUp')) keys |= 1; if (K('KeyS') || K('ArrowDown')) keys |= 2; if (K('KeyA') || K('ArrowLeft')) keys |= 4; if (K('KeyD') || K('ArrowRight')) keys |= 8; if (G.mine && !G.muteMine && G.inView !== false) keys |= 16; if (keys & 15) G.offx = G.offy = 0; }
  if (G.playing) {
    const paused = G.ui.paused(); if (!paused) { G.acc += dt * TPS * G.speed; let n = Math.floor(G.acc); G.acc -= n; const cap = 6 * G.speed; if (n > cap) n = cap; const a = performance.now(); if (n) G.e.tick(n, keys, G.tx, G.ty); G.tms = smooth(G.tms || 0, performance.now() - a, 4, dt); }
    if (K('KeyF') && t - (G.sweep || 0) > 120) { G.sweep = t; if (G.do(40)) { G.snd.play('pickup', .7, 90); G.refreshSoon = true; } }
    if (G.refreshSoon || t - (G.hudAt || 0) > 100) { G.hudAt = t; G.refreshSoon = false; G.refresh(); tiles(); events(); G.ui.tick(t); }
    if (t - G.savedAt > 60000 && !G.cine) G.save(undefined, true); if (t - (G.goodAt || 0) > 15000) { G.goodAt = t; G.good = G.e.bytes(8); }
  }
  const h = G.hud; if (G.playing && !G.cine) { const pp = h; G.px = smooth(G.px ?? pp.px, pp.px, 14, dt); G.py = smooth(G.py ?? pp.py, pp.py, 14, dt); if (Math.hypot(G.px - pp.px, G.py - pp.py) > 12) { G.px = pp.px; G.py = pp.py; } cam.x = smooth(cam.x, G.px + (G.offx || 0), 9, dt); cam.y = smooth(cam.y, G.py + (G.offy || 0), 9, dt); cam.dist = smooth(cam.dist, G.zoom, 10, dt); cam.tilt = .94 + Math.min(.22, (G.zoom - 15) / 420); cam.lift = 0; } else if (!G.playing) { const a = t / 40000; cam.x = h.px + Math.sin(a) * 9; cam.y = h.py + Math.cos(a * .7) * 5; cam.dist = 30; cam.tilt = .8; }
  if (G.cine) cinema(dt, t);
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt); cam.x += (Math.random() - .5) * .18 * G.shake; cam.y += (Math.random() - .5) * .18 * G.shake; }
  r.resize(); const q = r.aim(); aimMouse();
  let mode = 0, kind = 0, x = G.tx, y = G.ty, x1 = 0, y1 = 0; const show = G.playing && !G.cine && G.inView !== false;
  if (show && G.sel) { mode = 1; kind = G.sel;[x, y] = origin(kind, G.dir); } else if (show && G.tool === 'paste') { mode = 2;[x, y] = pasteAt(); } else if (show && G.tool === 'cut') { mode = 3; const b = G.drag?.box || [x, y]; x1 = Math.max(b[0], x); y1 = Math.max(b[1], y); x = Math.min(b[0], G.tx); y = Math.min(b[1], G.ty); } else if (show && G.tool === 'copy') mode = 4;
  const a = performance.now(); const f = G.e.frame([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2 + 1, (q[3] - q[1]) / 2 + 1.5, G.acc % 1, mode, kind, G.dir, x, y, x1, y1, G.playing && G.info && !G.cine ? 1 : 0, cam.dist < 92 ? 1 : 0, 0, 0]);
  const time = ((h.tick + (t - (G.hudAt || t)) * .06) % 3840) / 60; if (G.playing || !G.simTime) G.simTime = (G.simTime ?? 0) + (G.ui.paused?.() ? 0 : dt * G.speed);
  G.simTime %= 64; dust(dt, f); if (G.playing) tread(G, f); r.frame(f.data, f.n, f.table, LISTS, { time: G.simTime, dt, sun: h.sun, day: h.tick / 25200, cx: mode === 1 || mode > 1 ? G.tx : -99, cy: G.ty, grid: mode > 0 }); G.rms = smooth(G.rms || 0, performance.now() - a, 4, dt); G.fps = smooth(G.fps || 60, 1 / Math.max(.001, dt), 2, dt);
  if (G.playing) G.ui.frame(t, G.drag?.box); pace(t);
}
// Pictures are set to the best grade first. A machine that cannot hold 42 frames a second for three seconds gets the next one down, and that is remembered.
G.setGfx = v => { G.gfx = v; pref.set('gfx', v); G.r.setGrade(v === 'auto' ? pref.get('gfxAuto', 'high') : v); G.slowAt = 0; };
function pace(t) {
  if (G.gfx !== 'auto' || G.r.grade === 'low' || !document.hasFocus()) { G.slowAt = 0; return; } if (t < (G.settle ??= t + 5000) || G.fps >= 42) { G.slowAt = 0; return; } if (!G.slowAt) { G.slowAt = t; return; }
  if (t - G.slowAt > 3000) { const n = G.r.grade === 'high' ? 'medium' : 'low'; pref.set('gfxAuto', n); G.r.setGrade(n); G.slowAt = 0; G.settle = t + 4000; }
}

// ---- Events from the factory: sound, dust and notices
function events() {
  const e = G.e.events(), r = G.r; for (let i = 0; i + 4 < e.length && i < 200 * 5; i += 5) {
    const [k, x, y, a, b] = e.slice(i, i + 5); const near = Math.max(0, 1 - Math.hypot(x - G.hud.px, y - G.hud.py) / 60);
    if (k === 1) { G.snd.play('place', .9); puff(x, y, 7, .8, G.item(a) ? Math.max(G.item(a).w, G.item(a).h) / 2 : .5); }
    else if (k === 2) { G.snd.play('remove'); puff(x, y, 6, .7, .5); }
    else if (k === 3) { G.snd.play(a === 1 ? 'chop' : a === 2 ? 'mine_stone' : 'mine_ore', 1, 60); G.ui.gain(a, b); const c = a === 1 ? [.45, .33, .2] : [.62, .56, .48]; for (let j = 0; j < 7; j++) r.spark({ x: x + rnd(.3), y: .3, z: y + rnd(.3), vx: rnd(2.2), vy: 1.6 + Math.random() * 2, vz: rnd(2.2), fall: 9, size: .05 + Math.random() * .05, life: .5, r: c[0], g: c[1], b: c[2] }); }
    else if (k === 4) { G.snd.play('craft', .8, 120); G.ui.gain(a, b); G.ui.crafted(a); }
    else if (k === 5) { G.snd.play('research_done'); G.ui.researched(a); } else if (k === 6) { G.snd.play('stage_done'); G.ui.staged(a); G.shake = .7; }
    else if (k === 7) { G.snd.play('unlock'); G.ui.goalDone(a); } else if (k === 8) { G.snd.play('unlock', .8); const f = G.d.feats[a]; G.ui.toast(f.name, 'Complication earned. ' + f.hint, 0, 0, 'feat'); }
    else if (k === 9) { G.snd.play('meteor'); G.ui.toast('Moonfall', 'Shards are coming down nearby. Walk over them to collect.', 10); }
    else if (k === 10) { G.shake = Math.max(G.shake || 0, .5 * near); if (near > .3) G.snd.play('mine_stone', near); for (let j = 0; j < 16; j++) { const q = Math.random() * 6.3, s = 1 + Math.random() * 2.4; r.spark({ x, y: .2, z: y, vx: Math.cos(q) * s, vy: .6 + Math.random(), vz: Math.sin(q) * s, size: .22, grow: .5, life: .9 + Math.random() * .6, r: .84, g: .79, b: .69, a: .6, drag: .95 }); } }
    else if (k === 11) { G.snd.play('pickup'); G.ui.gain(a || 10, b || 1); } else if (k === 12) { G.snd.play('unlock'); G.ui.toast('A memory core', 'Open your pack and click it to decode an alternate recipe.', 67); }
    else if (k === 13) G.ui.say('Your pack is full'); else if (k === 14) launch(); else if (k === 16) G.ui.say(`Stopped crafting. Not enough ${G.item(b)?.name || 'parts'}.`); else if (k === 17) ending(); else if (k === 18) { G.snd.play('research_done'); G.ui.toast('Alternate learned', G.d.recipes[a].name, G.d.recipes[a].out[0]?.[0]); }
  }
}
const rnd = s => (Math.random() * 2 - 1) * s;
function puff(x, y, n, a, w) { for (let j = 0; j < n; j++) G.r.spark({ x: x + rnd(w), y: .1, z: y + rnd(w), vx: rnd(.9), vy: .3 + Math.random() * .4, vz: rnd(.9), size: .16, grow: .45, life: .55 + Math.random() * .3, r: .86, g: .80, b: .70, a: .5 * a, drag: .94 }); }
// Chimney smoke and steam come from what the renderer was given, so nothing extra is asked of the simulation.
const SMOKE = { burner_drill: [.35, 1.3, .3, .28], furnace_stone: [0, 1.7, .32, .5], furnace_steel: [0, 1.9, .35, .5], boiler: [0, 2.1, .5, .75], engine: [0, 2, .85, 1], refinery: [1.1, 3.6, .3, .6], reactor: [0, 3.4, .95, 1] };
let puffT = 0;
function dust(dt, f) {
  if (G.ui?.paused?.() || G.r.cam.dist > 85) return; puffT += dt; if (puffT < .13) return; puffT = 0; SMOKE.ids ??= G.d.models.map((n, i) => SMOKE[n] ? [i, SMOKE[n]] : 0).filter(Boolean);
  for (const [id, s] of SMOKE.ids) { const o = f.table[id * 2], n = f.table[id * 2 + 1] / 12; for (let j = 0; j < n; j++) { const p = o + j * 12; if (f.data[p + 7] < .5 || f.data[p + 11] > .5 || Math.random() > Math.min(.5, 26 / n)) continue; const g = s[2]; G.r.spark({ x: f.data[p] + rnd(.08), y: s[1], z: f.data[p + 2] + rnd(.08), vx: .32 + rnd(.1), vy: .75, vz: -.1 + rnd(.1), size: .13, grow: .30, life: 1.9, r: g, g, b: g * 1.02, a: .30 * s[3], drag: .995 }); } }
}

// ---- Launch and ending
function launch() { G.cine = .001; G.clear(); G.ui.closeAll(); $('hud').hidden = true; $('cine').hidden = false; $('cine').innerHTML = '<p class="say"></p>'; G.snd.music('music_launch'); G.said = ''; }
const LINES = [[1, 'Winding.'], [4.6, 'All dials agree.'], [6.2, 'Release the escapement.'], [11, ''], [15, 'The seabed falls away.'], [20, 'The Moon goes past the window.'], [26, 'You are not looking at the Moon.'], [31, '']];
function cinema(dt) {
  G.cine += dt; const T = G.hud.launch, cam = G.r.cam, m = G.cradleAt ??= findCradle(); if (!m) return; const lift = T > 8 ? (T - 8) ** 2 * .55 : 0; const k = 1 - Math.exp(-1.6 * dt);
  cam.x += (m[0] - cam.x) * k; cam.y += (m[1] - cam.y) * k; cam.lift += (Math.min(lift, 260) + 5 - cam.lift) * (1 - Math.exp(-3 * dt)); cam.dist += (34 + Math.min(40, lift * .35) - cam.dist) * k; cam.tilt += (.42 + Math.min(.3, lift / 400) - cam.tilt) * k;
  if (T > 5 && T < 14) { G.shake = .35; if (T > 5.2 && !G.boomed) { G.boomed = true; G.snd.play('launch'); } for (let j = 0; j < 9; j++) { const q = Math.random() * 6.3, s = 4 + Math.random() * 7; G.r.spark({ x: m[0], y: .4 + (T > 8 && Math.random() < .5 ? lift : 0), z: m[1], vx: Math.cos(q) * s, vy: .4 + Math.random(), vz: Math.sin(q) * s, size: .7, grow: 1.5, life: 2.4, r: 1, g: .93, b: .82, a: .5, drag: .965 }); } }
  // The engines: a white-hot core that reddens and breaks up as it falls.
  if (T > 5.4 && T < 40) for (let j = 0; j < 14; j++) { const q = Math.random() * 6.3, s = Math.random() * .95, k2 = 1 - s; G.r.spark({ x: m[0] + Math.cos(q) * s, y: Math.max(.3, 1.5 + lift - Math.random() * 1.2), z: m[1] + Math.sin(q) * s, vx: Math.cos(q) * (1 + s), vy: -7 - Math.random() * 9 + Math.min(18, lift * .5), vz: Math.sin(q) * (1 + s), size: .42, grow: 1.1, life: .28 + Math.random() * .38, r: 1, g: .52 + .34 * k2, b: .16 + .42 * k2 * k2, a: .55, drag: .97, glow: 1 }); }
  const l = LINES.filter(q => T >= q[0]).pop()?.[1] || ''; if (l !== G.said) { G.said = l; const p = document.querySelector('#cine .say'); if (p) p.textContent = l; } if (G.skip) { G.skip = false; G.e.tick(120, 0, 0, 0); } if (G.hud.escaped) ending();
}
function findCradle() { const id = G.hud.cradle; if (!id) return null; const e = G.e.json(2, id - 1); return [e.x + 4.5, e.y + 4.5]; }
function ending() {
  if (G.ended) return; G.ended = true; const s = G.e.json(5), h = G.hud; const top = s.rate.slice().sort((a, b) => b[3] - a[3])[0]; const c = $('cine'); c.hidden = false; c.innerHTML = '';
  const d = el('div', 'end'), i = el('div'); d.append(i); c.append(d); i.append(el('h2', '', 'You left on time.'), el('p', '', `Escape velocity after ${clock(h.escapedAt / 60)}.`), el('p', '', `${h.built} machines still turning on an empty seabed. ${h.ndone} things learned. ${top ? fmt(top[3]) + ' ' + G.item(top[0]).name.toLowerCase() + ' made.' : ''}`));
  const b = el('button', 'btn', 'Keep building'), q = el('button', 'btn', 'Back to the title'); i.append(b, q); const done = () => { G.cine = 0; c.hidden = true; G.r.cam.lift = 0; G.snd.music('music_day'); }; b.onclick = () => { done(); $('hud').hidden = false; }; q.onclick = () => { done(); G.toTitle(); }; G.save(undefined, true);
}
wire(); boot().catch(e => { console.error(e); const m = $('menu'); m.textContent = ''; m.append(el('p', 'plate', 'The game could not start. ' + (e.message || e))); m.firstChild.style.padding = '14px'; });
