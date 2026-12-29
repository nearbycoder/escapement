import { G } from './state.js';
// The ships after the Ark. The first launch is a film; these leave while the works runs on, and he watches from the ground.
let pad = null, roared = false, last = 0;
const name = n => G.d.ships?.[n - 1] || `Ship ${n}`, NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const LINES = [[2, n => `${name(n)} is winding.`], [6.3, () => 'Release.'], [13, n => n === 2 ? 'There is a hand at every window.' : n === 10 ? 'Nobody left behind.' : '']];
export function wireSister() {
  G.on('launch', e => { if (!G.hud.ships) return; pad = { x: e.x, z: e.y, n: e.a }; roared = false; last = 0; G.ui.closeAll(); G.cam.glide(e.x, e.y, { dist: 46, ms: 1000 }); });
  G.on('built_ship', e => { pad = null; const n = e.a; G.ui.toast(`${name(n)} is away`, `${n < 10 ? NUM[n][0].toUpperCase() + NUM[n].slice(1) : n} ships gone. Every machine now runs ${n * 10}% faster than it was made to.`, 67, 0, 'ship'); });
  G.on('begin', () => { const h = G.hud, o = h.launch > 0 && h.ships && h.cradle ? G.e.json(2, h.cradle - 1) : null; pad = o ? { x: o.x + 4.5, z: o.y + 4.5, n: h.ships + 1 } : null; roared = false; last = 0; });
}
export function sisterFrame(dt) {
  const h = G.hud, t = h?.launch || 0; if (!pad || !G.playing || G.ui.paused()) return; if (!t) { if (roared) pad = null; return; }
  const T = pad.t = Math.max((pad.t || 0) + dt * G.speed, t), up = T > 8 ? (T - 8) ** 2 * .55 : 0; for (const [from, say] of LINES) if (T >= from && last < from) { last = from; const s = say(pad.n); if (s) G.ui.say(s); }
  if (T > 5 && !roared) { roared = true; G.cam.rumble(.5, 5); G.snd.play('launch'); G.emit('beat', { film: 'sister', name: 'fire' }); } if (up < 90) G.fx?.exhaust?.(pad.x, pad.z, up, T, Math.min(dt, .05));
}
