import { $, el } from './util.js';
import { G } from './state.js';
import { aimMouse, pointAt, digs, forget } from './aim.js';
import { carry } from './carry.js';
import { hoopAt } from './pointer.js';
// Fingers. One on open ground is a stick for walking; a tap is a click; held still on a tree or rock it gathers, held on a machine it lifts it.
// With something in hand one finger slides it about, above the fingertip where it can be seen, and lifting the finger puts it down; belts draw as
// they go. Two fingers zoom and pan, and a second finger can work while the first one walks. Nothing here is loaded until a screen is touched.
const SLOP = 10, ABOVE = 56, GRASP = 220, PLUCK = 430, WALK = 48, still = matchMedia('(prefers-reduced-motion: reduce)');
const F = new Map(), buzz = n => still.matches || navigator.vibrate?.(n); let hands = null, ring = null, knob = null, tray = null, two = null, sig = '';
const ev = (f, button = hands.prime()) => ({ button, clientX: f.x, clientY: f.y - (f.up || 0), pointerType: 'touch', preventDefault() { } });
const full = () => G.sel || G.tool === 'paste' || carry.busy(), one = m => { for (const f of F.values()) if (f.mode === m) return f; };

function down(e) {
  G.snd.wake(); document.body.classList.add('fingers'); if (!G.playing) return; if (G.cine) { G.skip = true; return; } G.ui.typing()?.blur(); const f = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), mode: '', far: 0, up: 0 };
  const o = [...F.values()].find(q => q.mode !== 'walk' && q.mode !== 'done'); F.set(f.id, f); if (one('pinch')) { f.mode = 'done'; return; }
  if (o) { if (o.mode === '' || o.mode === 'aim' || (f.t - o.t < 260 && o.far < 26)) { if (o.mode && o.mode !== 'aim') { hands.stop(); if (o.mode === 'draw') G.act('undo'); } hoopAt(0); o.mode = f.mode = 'pinch'; two = span(o, f); G.inView = false; } else f.mode = 'done'; return; }
  see(f); f.p = pointAt(f.x, f.y); if (full()) f.mode = 'aim'; else if (G.tool === 'cut') { f.mode = 'pry'; hands.pry(f.p); } else if (G.tool) { f.mode = 'box'; hands.press(ev(f)); }
}
const see = f => { G.mx = f.x; G.my = f.y - f.up; G.inView = true; forget(); aimMouse(); }, span = (a, b) => ({ a, b, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
function move(e) {
  const f = F.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; f.far = Math.max(f.far, Math.hypot(f.x - f.x0, f.y - f.y0));
  if (f.mode === 'pinch') { if (!two) return; const n = span(two.a, two.b); G.cam.zoom(Math.log(two.d / n.d) / Math.log(1.13)); G.offx = (G.offx || 0) - (n.x - two.x) * G.zoom / 900; G.offy = (G.offy || 0) - (n.y - two.y) * G.zoom / 750; two = n; return; }
  if (f.far < SLOP) return; if (f.mode === '') { hoopAt(0); if (one('walk')) { f.mode = 'done'; return; } f.mode = 'walk'; stick(f, true); }
  if (f.mode === 'walk') { let dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy); if (d > WALK * 1.35) { const k = 1 - WALK * 1.35 / d; f.x0 += dx * k; f.y0 += dy * k; dx = f.x - f.x0; dy = f.y - f.y0; d = WALK * 1.35; } G.stick = d < 8 ? null : [Math.atan2(dx, -dy), Math.min(1, (d - 4) / (WALK - 10))]; stick(f); return; }
  if (f.mode === 'aim') { const c = G.sel && G.item(G.sel).class; if (c === 1 || c === 11) { const x = f.x, y = f.y; f.x = f.x0; f.y = f.y0; see(f); hands.press(ev(f)); f.x = x; f.y = y; f.mode = 'draw'; } else { f.up = Math.min(ABOVE, f.up + 7); see(f); return; } }
  if (f.mode === 'draw' || f.mode === 'dig' || f.mode === 'pry' || f.mode === 'box') { see(f); hands.slide(ev(f)); }
}
function up(e, gone) {
  const f = F.get(e.pointerId); if (!f) return; F.delete(f.id); hoopAt(0); if (!gone) G.snd.wake(); if (f.mode === 'pinch') { two = null; for (const q of F.values()) if (q.mode === 'pinch') q.mode = 'done'; } else if (f.mode === 'walk') { G.stick = null; ring.hidden = true; }
  else if (gone) hands.stop(); else if (f.mode === '' || (f.mode === 'aim' && (f.far >= SLOP || performance.now() - f.t < 700))) { see(f); hands.press(ev(f)); hands.release(ev(f)); } else if (f.mode === 'pry') hands.release(ev(f, hands.right())); else if (f.mode !== 'done') hands.release(ev(f));
  if (![...F.values()].some(q => q.mode !== 'walk')) G.inView = false;
}
// Holding still: the ring closes, then the work begins or the machine comes up.
export function fingerFrame(t) {
  for (const f of F.values()) {
    if (f.mode === 'walk' && G.cine) { G.stick = null; ring.hidden = true; } if (f.mode || f.far >= SLOP || !f.p) continue; const age = t - f.t;
    if (digs(f.p)) { if (age < GRASP) hoopAt(age / GRASP, 'brass', f.x, f.y, 2.1); else { hoopAt(0); buzz(8); f.mode = 'dig'; see(f); hands.press(ev(f)); } }
    else if (f.p.is === 'ent') { if (age < 150) continue; if (age < PLUCK) hoopAt((age - 150) / (PLUCK - 150), 'brass', f.x, f.y, 2.1); else { hoopAt(0); see(f); G.act('move'); if (carry.busy()) { buzz(16); f.mode = 'aim'; f.t = 0; f.x0 = f.x; f.y0 = f.y; f.far = 0; } else f.mode = 'done'; } }
  }
  buttons();
}
// The stick: an enamel ring where the thumb came down and a brass knob under it.
function stick(f, fresh) { if (!ring) { ring = el('div'); ring.id = 'stick'; knob = el('i'); ring.append(knob); document.body.append(ring); } if (fresh) ring.hidden = false; ring.style.transform = `translate(${f.x0}px,${f.y0}px)`; const dx = f.x - f.x0, dy = f.y - f.y0, k = Math.min(1, 34 / Math.max(1, Math.hypot(dx, dy))); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
// Big round keys for what a hand without a keyboard cannot say. Only those that would do something now.
const KEYS = [
  ['turn', 'Turn', 'M34 20a12 12 0 1 0 1.6 9M36 12v9h-9', () => full()], ['away', 'Put away', 'M15 15l18 18M33 15L15 33', () => full() || G.tool],
  ['undo', 'Undo', 'M13 21h14a8 8 0 0 1 0 16h-7M19 14l-7 7 7 7', () => G.hud.undo > 0 && !carry.busy()], ['cut', 'Take apart', 'M12 19c0-6 7-8 10-4l14 19M9.500 20.500l5 .5-2-5M34 32l5 4-4 3', () => !full() && G.map?.some?.(v => (v & 127) >= 20 && (v & 127) < 40)],
];
let seen = 0, any = false;
function buttons() {
  if (!tray) { tray = el('div'); tray.id = 'thumbs'; for (const [k, w, d] of KEYS) { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', w); b.innerHTML = `<svg viewBox="0 0 48 48" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg><small>${w}</small>`; b.onclick = () => { G.snd.wake(); G.emit('ui', { what: 'click', name: w }); if (k === 'away') G.clear(); else G.act(k); }; tray.append(b); } $('hud').append(tray); }
  if (++seen % 30 === 1) any = !!KEYS[3][3](); const s = KEYS.map(([k, , , f], i) => (i === 3 ? any && !full() : f()) ? 1 : 0).join('') + G.tool + (G.ui.open ? 1 : 0); if (s === sig) return; sig = s; [...tray.children].forEach((b, i) => { b.hidden = s[i] === '0' || !!G.ui.open; b.classList.toggle('on', i === 3 && G.tool === 'cut'); });
}
export function fingers(h, first) {
  hands = h; const v = $('view'), t = f => e => e.pointerType === 'touch' && f(e); v.addEventListener('pointerdown', t(e => { v.setPointerCapture?.(e.pointerId); down(e); })); addEventListener('pointermove', t(move)); addEventListener('pointerup', t(e => up(e))); addEventListener('pointercancel', t(e => up(e, true)));
  G.on('begin', () => { F.clear(); G.stick = null; if (ring) ring.hidden = true; }); if (first?.target === v) down(first); else document.body.classList.add('fingers');
}
