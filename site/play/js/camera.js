import { $, el, fmt, clock, smooth } from './util.js';
import { G } from './state.js';
// Where the picture is taken from: following the diver, drifting behind the title, and the launch.
export function cameraFrame(dt, t) {
  const cam = G.r.cam;
  const h = G.hud; if (G.playing && !G.cine) { const pp = h; G.px = smooth(G.px ?? pp.px, pp.px, 14, dt); G.py = smooth(G.py ?? pp.py, pp.py, 14, dt); if (Math.hypot(G.px - pp.px, G.py - pp.py) > 12) { G.px = pp.px; G.py = pp.py; } cam.x = smooth(cam.x, G.px + (G.offx || 0), 9, dt); cam.y = smooth(cam.y, G.py + (G.offy || 0), 9, dt); cam.dist = smooth(cam.dist, G.zoom, 10, dt); cam.tilt = .94 + Math.min(.22, (G.zoom - 15) / 420); cam.lift = 0; } else if (!G.playing) { const a = t / 40000; cam.x = h.px + Math.sin(a) * 9; cam.y = h.py + Math.cos(a * .7) * 5; cam.dist = 30; cam.tilt = .8; }
  if (G.cine) cinema(dt, t);
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt); cam.x += (Math.random() - .5) * .18 * G.shake; cam.y += (Math.random() - .5) * .18 * G.shake; }
}
export function wireCamera() {
  G.on('staged', () => { G.shake = .7; });
  G.on('impact', e => { G.shake = Math.max(G.shake || 0, .5 * e.near); });
  G.on('launch', launch); G.on('escaped', ending);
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
