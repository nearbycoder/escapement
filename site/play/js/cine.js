import { $, el, fmt, clock } from './util.js';
import { G } from './state.js';
import { ss, mix, setView, playing, release, moonAt, moonMix, moonSize, sunAt } from './camera.js';
// ---- Films: moments when a shot has the camera. The interface steps aside, the works keep running.
// A film is { len, frame(T, dt), lines: [[from, words]...], tap: any key ends it, hold: a held key ends it, skip(), end() }.
let reel = null, said = '';
export function roll(name, shot) {
  if (reel) cut(0); reel = { name, t: 0, held: 0, ...shot }; G.cine = name; G.clear(); G.ui.closeAll(); G.keys.clear(); G.mine = false; said = ''; document.body.classList.add('film');
  const c = $('cine'); c.hidden = false; c.textContent = ''; c.className = ''; c.append(el('i', 'top'), el('i', 'foot')); void c.offsetWidth; c.classList.add('on'); G.emit('cine', { name, on: true }); reel.start?.();
}
export const reelTime = () => reel?.t ?? 0;
// The picture goes dark, by as much as asked. Two places too far apart to fly between are joined by a blink.
export function veil(v) { const c = $('cine'); let d = c.querySelector('.dark'); if (!d) { if (v <= 0) return; d = el('i', 'dark'); c.prepend(d); } d.style.opacity = v; }
// Lets go of the picture. The bars slide off while the view eases home.
export function cut(ms = 420) { const r = reel; if (!r) return; reel = null; G.cine = 0; release(ms); document.body.classList.remove('film'); const c = $('cine'), d = c.querySelector('.dark'); c.classList.remove('on'); if (d) { d.style.transition = 'opacity .32s'; d.style.opacity = 0; } for (const p of c.querySelectorAll('.say')) p.classList.add('out'); setTimeout(() => { if (!reel) { c.hidden = true; c.textContent = ''; } }, 400); r.end?.(); G.emit('cine', { name: r.name, on: false }); }
function say(text) { if (text === said) return; said = text; const c = $('cine'); for (const p of c.querySelectorAll('.say')) { p.classList.add('out'); setTimeout(() => p.remove(), 350); } if (text) c.append(el('p', 'say', text)); }
export const beat = name => G.emit('beat', { film: reel?.name, name }); // for the sound of a film: lamp, flash, wind, hush, fire, lift, clouds, moon, home
// A film may move or hide what the works drew before the picture is taken.
export function cineProps(f) { reel?.props?.(f); }
export function skip() { const r = reel; if (!r) return; if (r.skip) r.skip(); else if (r.tap) cut(350); }
export function cineFrame(dt) {
  if (!G.cine) { if (reel) { reel = null; document.body.classList.remove('film'); $('cine').hidden = true; G.light = null; } return; } const r = reel; if (!r) return; if (G.skip) { G.skip = false; if (r.tap) return skip(); }
  const step = Math.min(dt, .05); r.t += step; if (r.hold) { r.held = clamp(r.held + (r.press ? dt / .9 : -dt * 3), 0, 1); r.ring?.style.setProperty('--h', r.held * 100); if (r.held >= 1) { r.press = false; r.hold = false; r.ring?.remove(); return skip(); } }
  say(r.lines?.filter(q => r.t >= q[0]).pop()?.[1] || ''); r.frame(r.t, step); if (reel === r && r.len && r.t >= r.len) cut(r.out ?? 420);
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function wireSkip() {
  const down = e => { const r = reel; if (!r || e.repeat) return; if (r.tap) { if (r.t < (r.wait ?? .5)) return; if (e.type === 'pointerdown' || /^(Space|Escape|Enter)$/.test(e.code)) { e.stopImmediatePropagation(); e.preventDefault(); } skip(); } else if (r.hold) { if (e.type === 'keydown') { e.stopImmediatePropagation(); e.preventDefault(); } r.press = true; if (!r.ring) { r.ring = el('p', 'hold', 'Hold to skip'); $('cine').append(r.ring); } r.ring.classList.add('on'); clearTimeout(r.quiet); r.quiet = setTimeout(() => r.ring?.classList.remove('on'), 2200); } };
  addEventListener('keydown', down, true); addEventListener('pointerdown', down, true); for (const k of ['keyup', 'pointerup', 'blur']) addEventListener(k, () => { if (reel) reel.press = false; }, true);
}

// ---- The opening: night, a lamp, the Moon, and then morning over an empty seabed. One move, no cut, ending exactly where play begins.
const START = [[1.5, 'The sea left in the spring.'], [4.3, 'The Moon is coming to look for it.'], [7, 'Build something that leaves.'], [9.3, '']];
function opening() {
  if (still() || !G.opt('opening', true)) return; const day = G.hud.tick / 25200; let lit = false; G.e.tick(3, 1, 0, 0); G.refresh();
  roll('opening', { len: 9.4, out: 1, tap: true, lines: START, end: () => { G.light = null; arrive(); }, frame(T) {
    const { x, z } = G.me, home = playing(); if (T > 1.1 && !lit) { lit = true; beat('lamp'); } veil(T < 1.1 ? 1 : mix(.80, 0, ss(1.1, 3.2, T)));
    // Low behind his shoulder, drawing back; then up and over in one breath. He never leaves the picture.
    const a = ss(.6, 5.4, T), u = ss(4.0, 9.3, T), w = ss(.05, .95, u), low = [x - .12 * a, mix(.60, .85, a), z + mix(2.5, 4.7, a)], e = [mix(low[0], home.eye[0], u), mix(low[1], home.eye[1], mix(u * u, u, .4)), mix(low[2], home.eye[2], mix(u, ss(0, .7, u), .5))], fov = mix(.86, home.fov, w);
    const feet = Math.atan2(-e[1], e[2] - z), half = Math.atan(.78 * Math.tan(fov / 2)), up = Math.min(mix(.25, .15, a), feet + half * .93); setView({ eye: e, yaw: 0, pitch: mix(up, home.pitch, ss(.25, 1, u)), fov });
    const R = mix(.33, .44, ss(0, 8, T)); G.r.moon = moonMix(moonAt(0, R + .085, R, 1.2), 1 - ss(.75, 1, u)); const d = mix(-.44, 0, ss(2.6, 9, T)); G.light = { sun: mix(sunAt(d), G.hud.sun, ss(8.4, 9.3, T)), day: day + d };
    const n = 1 - G.light.sun; if (lit && n > .02) G.r.glow(x, .95, z, 6.5, 1, .85, .6, .8 * n);
  } });
}
// The instruments come in from their own edges.
function arrive() { document.body.classList.add('arrive'); setTimeout(() => document.body.classList.remove('arrive'), 1400); }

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
  if (G.ended) return; G.ended = true; const s = G.e.json(5), h = G.hud; const top = s.rate.slice().sort((a, b) => b[3] - a[3])[0]; roll('ending', { frame(_, dt, cam) { Object.assign(cam, S); } }); const c = $('cine'); c.textContent = '';
  const d = el('div', 'end'), i = el('div'); d.append(i); c.append(d); i.append(el('h2', '', 'You left on time.'), el('p', '', `Escape velocity after ${clock(h.escapedAt / 60)}.`), el('p', '', `${h.built} machines still turning on an empty seabed. ${h.ndone} things learned. ${top ? fmt(top[3]) + ' ' + G.item(top[0]).name.toLowerCase() + ' made.' : ''}`));
  const b = el('button', 'btn', 'Keep building'), q = el('button', 'btn', 'Back to the title'); i.append(b, q); const done = () => { cut(); G.snd.music('music_day'); }; b.onclick = () => { done(); $('hud').hidden = false; }; q.onclick = () => { done(); G.toTitle(); }; G.save(undefined, true);
}
export function wireCine() { wireSkip(); G.on('begin', e => { if (e.fresh) opening(); }); G.on('launch', () => { if (!G.hud.ships) launch(); }); G.on('escaped', ending); }
