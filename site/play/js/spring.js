import { G } from './state.js';
// Overwind: hold the key and the whole works runs up to four times faster on a stored spring. It comes with Regulators, holds a minute,
// winds itself again in five, and never runs out once the Ark has left.
const FULL = 60, REFILL = 300, TOP = 4, R = 20, LAY = 5.2; let was = '', e = null, held = false, dead = false, wide = 29;
export const springs = () => !!G.hud && (G.hud.clock > 100 || G.hud.ships > 0);
G.wind = { left: 1, on: false, free: false };
export function springFrame(dt, press, busy) {
  const w = G.wind, can = springs(); w.free = G.hud.ships > 0; if (w.free) w.left = 1;
  if (press && !held) { held = true; dead = false; if (!can) { G.emit('denied', { x: G.wx, y: G.wy, code: 0 }); G.ui.say('Regulators teach the works to overwind. Research them first.'); } else if (w.left < .03) { dead = true; G.emit('denied', { x: G.wx, y: G.wy, code: 0 }); G.ui.say('The spring is slack. It winds itself while the works runs.'); } } else if (!press) held = false;
  let on = press && can && !busy && !dead; if (on && w.left <= 0) { on = false; dead = true; G.emit('overwind', { on: false, spent: true }); w.on = false; }
  if (on !== w.on) { w.on = on; G.emit('overwind', { on }); }
  // A works too big to run four times over runs as fast as this machine can take it, still at a full frame rate.
  const room = G.tms > .6 ? 9.5 / (G.tms / Math.max(1, G.speed)) : TOP, top = on ? Math.max(1.5, Math.min(TOP, room)) : 1; if (busy && !on) G.speed = 1; else G.speed += Math.max(-dt * 8.6, Math.min(dt * 12, top - G.speed));
  if (!busy) w.left = on && !w.free ? Math.max(0, w.left - dt / FULL) : Math.min(1, w.left + dt / REFILL); gauge(can, on);
}
// The gauge: the mainspring itself, seen from above. Wound tight round the arbor when full, lying slack against the barrel when spent.
function gauge(can, on) {
  if (!e) { const h = document.getElementById('hud'); if (!h || !can) return; e = document.createElement('button'); e.id = 'spring'; e.type = 'button'; e.innerHTML = '<svg viewBox="0 0 52 52" width="52" height="52" fill="none"><circle cx="26" cy="26" r="24.6" fill="#f3ead6" stroke="#b98a35" stroke-width="2.6"/><circle cx="26" cy="26" r="22.6" stroke="#22303f22" stroke-width="1"/><path stroke-linecap="round"/><circle cx="26" cy="26" r="3.6" fill="#c3963f" stroke="#7a5a22"/><path d="M26 23.6V28.4M23.6 26H28.4" stroke="#7a5a22" stroke-width="1"/></svg><small></small>'; h.append(e); const on = v => ev => { ev.preventDefault(); G.winding = v; G.snd.wake(); }; e.onpointerdown = on(true); e.onpointerup = e.onpointercancel = e.onpointerleave = on(false); }
  document.body.classList.toggle('wound', on); const w = G.wind, key = G.keyName('wind'), n = Math.round(w.left * 60), low = w.left < .17 && !w.free, sig = [can, Math.round(w.left * 400), on, key, low, w.free, G.ui.open ? 1 : 0].join(); if (!(++wide % 30)) { const s = document.getElementById('study'); if (s) e.style.left = `calc(50% + ${s.offsetWidth / 2 + 10}px)`; } if (sig === was) return; was = sig;
  e.hidden = !can || G.cine; e.className = (on ? 'on ' : '') + (low ? 'low' : ''); const [, , p] = e.firstChild.children; p.setAttribute('d', coil(w.left)); p.setAttribute('stroke', low ? '#b03d27' : '#2c4a73'); p.setAttribute('stroke-width', '1.7'); e.lastChild.textContent = on ? (w.free ? '×4' : `${n} s`) : key; e.dataset.tip = w.free ? `Hold ${key} to overwind. The spring never runs down now.` : `Hold ${key} to run the works four times as fast. ${n} seconds wound.`;
}
function coil(k) { // six turns: k of them hugging the arbor, the rest against the wall
  const N = 6, r0 = 5, r1 = R, t = 1.5; let d = ''; for (let i = 0; i <= N * 20; i++) { const u = i / 20, a = u * Math.PI * 2, tight = r0 + u * t, slack = r1 - (N - u) * t * .9, r = tight + (slack - tight) * Math.max(0, Math.min(1, u / N * .35 + (1 - k) * 1.05 - .05)) ** .8; d += (i ? 'L' : 'M') + (26 + Math.cos(a) * Math.min(r1, r)).toFixed(1) + ' ' + (26 + Math.sin(a) * Math.min(r1, r)).toFixed(1); } return d;
}
