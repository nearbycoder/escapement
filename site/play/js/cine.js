import { $, el, fmt, clock } from './util.js';
import { G } from './state.js';
// ---- Films: moments when a shot has the camera. The interface steps aside, the works keep running.
let reel = null; const said = {};
export function roll(name, shot) { if (reel) cut(); reel = { name, t: 0, ...shot }; G.cine = name; G.clear(); G.ui.closeAll(); G.keys.clear(); G.mine = false; document.body.classList.add('film'); const c = $('cine'); c.hidden = false; c.innerHTML = '<p class="say"></p>'; said.now = ''; G.emit('cine', { name, on: true }); reel.start?.(); }
function cut() { const r = reel; if (!r) return; reel = null; G.cine = 0; document.body.classList.remove('film'); $('cine').hidden = true; r.end?.(); G.emit('cine', { name: r.name, on: false }); }
function say(text) { if (text === said.now) return; said.now = text; const p = document.querySelector('#cine .say'); if (p) p.textContent = text; }
export function skip() { reel?.skip?.(); }
export function cineFrame(dt, t) { if (!G.cine) { if (reel) { reel = null; document.body.classList.remove('film'); $('cine').hidden = true; } return; } if (G.skip) { G.skip = false; skip(); } if (!reel) return; const r = reel; r.t += dt; const l = r.lines?.filter(q => r.t >= q[0]).pop()?.[1] || ''; say(l); r.frame(r.t, dt, G.r.cam); if (reel === r && r.len && r.t >= r.len) cut(); }

// ---- Launch and ending
const LINES = [[1, 'Winding.'], [4.6, 'All dials agree.'], [6.2, 'Release the escapement.'], [11, ''], [15, 'The seabed falls away.'], [20, 'The Moon goes past the window.'], [26, 'You are not looking at the Moon.'], [31, '']];
const S = { x: 0, y: 0, lift: 5, dist: 40, tilt: .5 };
function launch() {
  const m = findCradle(), c = G.r.cam; if (!m) return; Object.assign(S, { x: c.x, y: c.y, lift: c.lift, dist: c.dist, tilt: c.tilt }); let boom = false, T = 0; $('hud').hidden = true;
  roll('launch', { lines: LINES, start: () => G.snd.music('music_launch'), skip: () => G.e.tick(120, 0, 0, 0), frame(_, dt, cam) {
    T = Math.max(T + dt, G.hud.launch); const lift = T > 8 ? (T - 8) ** 2 * .55 : 0, k = 1 - Math.exp(-1.6 * dt); S.x += (m[0] - S.x) * k; S.y += (m[1] - S.y) * k; S.lift += (Math.min(lift, 260) + 5 - S.lift) * (1 - Math.exp(-3 * dt)); S.dist += (34 + Math.min(40, lift * .35) - S.dist) * k; S.tilt += (.42 + Math.min(.3, lift / 400) - S.tilt) * k; Object.assign(cam, S);
    if (T > 5 && T < 14) { G.cam.rumble(.6, .5); if (T > 5.2 && !boom) { boom = true; G.snd.play('launch'); } for (let j = 0; j < 9; j++) { const q = Math.random() * 6.3, s = 4 + Math.random() * 7; G.r.spark({ x: m[0], y: .4 + (T > 8 && Math.random() < .5 ? lift : 0), z: m[1], vx: Math.cos(q) * s, vy: .4 + Math.random(), vz: Math.sin(q) * s, size: .7, grow: 1.5, life: 2.4, r: 1, g: .93, b: .82, a: .5, drag: .965 }); } }
    // The engines: a white-hot core that reddens and breaks up as it falls.
    if (T > 5.4 && T < 40) for (let j = 0; j < 14; j++) { const q = Math.random() * 6.3, s = Math.random() * .95, k2 = 1 - s; G.r.spark({ x: m[0] + Math.cos(q) * s, y: Math.max(.3, 1.5 + lift - Math.random() * 1.2), z: m[1] + Math.sin(q) * s, vx: Math.cos(q) * (1 + s), vy: -7 - Math.random() * 9 + Math.min(18, lift * .5), vz: Math.sin(q) * (1 + s), size: .42, grow: 1.1, life: .28 + Math.random() * .38, r: 1, g: .52 + .34 * k2, b: .16 + .42 * k2 * k2, a: .55, drag: .97, glow: 1 }); }
    if (G.hud.escaped) ending();
  } });
}
function findCradle() { const id = G.hud.cradle; if (!id) return null; const e = G.e.json(2, id - 1); return [e.x + 4.5, e.y + 4.5]; }
function ending() {
  if (G.ended) return; G.ended = true; const s = G.e.json(5), h = G.hud; const top = s.rate.slice().sort((a, b) => b[3] - a[3])[0]; roll('ending', { frame(_, dt, cam) { Object.assign(cam, S); } }); const c = $('cine'); c.innerHTML = '';
  const d = el('div', 'end'), i = el('div'); d.append(i); c.append(d); i.append(el('h2', '', 'You left on time.'), el('p', '', `Escape velocity after ${clock(h.escapedAt / 60)}.`), el('p', '', `${h.built} machines still turning on an empty seabed. ${h.ndone} things learned. ${top ? fmt(top[3]) + ' ' + G.item(top[0]).name.toLowerCase() + ' made.' : ''}`));
  const b = el('button', 'btn', 'Keep building'), q = el('button', 'btn', 'Back to the title'); i.append(b, q); const done = () => { cut(); G.snd.music('music_day'); }; b.onclick = () => { done(); $('hud').hidden = false; }; q.onclick = () => { done(); G.toTitle(); }; G.save(undefined, true);
}
export function wireCine() { G.on('launch', launch); G.on('escaped', ending); }
