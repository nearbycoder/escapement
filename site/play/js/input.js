import { $ } from './util.js';
import { pref } from './store.js';
import { G } from './state.js';
// ---- Pointer
export function aimMouse() {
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
export function wireInput() {
  const v = $('view'); v.addEventListener('pointerdown', e => { v.setPointerCapture?.(e.pointerId); press(e); }); addEventListener('pointerup', e => G.playing && release(e)); addEventListener('pointercancel', () => { G.drag = null; G.mine = false; });
  addEventListener('pointermove', e => { G.mx = e.clientX; G.my = e.clientY; G.inView = e.target === v; if (G.pan) { G.offx = (G.offx || 0) - (e.clientX - G.pan[0]) * G.zoom / 900; G.offy = (G.offy || 0) - (e.clientY - G.pan[1]) * G.zoom / 750; G.pan = [e.clientX, e.clientY]; } if (G.playing && G.drag) { aimMouse(); dragOn(); } });
  v.addEventListener('wheel', e => { e.preventDefault(); if (G.playing) zoom(Math.max(-3, Math.min(3, e.deltaY / (e.ctrlKey ? 12 : 90)))); }, { passive: false });
  addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); }); addEventListener('keydown', key); addEventListener('keyup', e => G.keys.delete(e.code)); addEventListener('blur', () => { G.keys.clear(); G.mine = false; G.drag = null; });
}

// Keys and buttons held this frame, as the simulation wants them: 1 up, 2 down, 4 left, 8 right, 16 harvest.
export function held() {
  const K = c => G.keys.has(c); let keys = 0; if (!G.playing || G.cine || G.ui.typing()) return 0;
  if (K('KeyW') || K('ArrowUp')) keys |= 1; if (K('KeyS') || K('ArrowDown')) keys |= 2; if (K('KeyA') || K('ArrowLeft')) keys |= 4; if (K('KeyD') || K('ArrowRight')) keys |= 8; if (G.mine && !G.muteMine && G.inView !== false) keys |= 16; if (keys & 15) G.offx = G.offy = 0; return keys;
}
export function inputFrame(t) { if (G.keys.has('KeyF') && t - (G.sweep || 0) > 120) { G.sweep = t; if (G.do(40)) { G.snd.play('pickup', .7, 90); G.refreshSoon = true; } } }
// What is in hand, for the outline the simulation draws: mode 1 build, 2 paste, 3 dismantle, 4 copy.
export function brush() {
  let mode = 0, kind = 0, x = G.tx, y = G.ty, x1 = 0, y1 = 0; const show = G.playing && !G.cine && G.inView !== false;
  if (show && G.sel) { mode = 1; kind = G.sel;[x, y] = origin(kind, G.dir); } else if (show && G.tool === 'paste') { mode = 2;[x, y] = pasteAt(); } else if (show && G.tool === 'cut') { mode = 3; const b = G.drag?.box || [x, y]; x1 = Math.max(b[0], x); y1 = Math.max(b[1], y); x = Math.min(b[0], G.tx); y = Math.min(b[1], G.ty); } else if (show && G.tool === 'copy') mode = 4;
  return { mode, kind, x, y, x1, y1 };
}
