import { $, el } from './util.js';
import { G } from './state.js';
import { ss, mix, setView, playing, release, moonAt, moonMix, moonSize, sunAt } from './camera.js';
// ---- Films: moments when a shot has the camera. The interface steps aside, the works keep running.
// A film is { len, frame(T, dt), lines: [[from, words]...], tap: any key ends it, hold: a held key ends it, skip(), end() }.
let reel = null, said = '';
export function roll(name, shot) {
  if (reel) cut(0); reel = { name, t: 0, held: 0, ...shot }; G.cine = name; G.clear(); G.ui.closeAll(); G.keys.clear(); G.mine = false; said = ''; document.body.classList.add('film');
  const c = $('cine'); c.hidden = false; c.textContent = ''; c.className = ''; c.append(el('i', 'top'), el('i', 'foot')); void c.offsetWidth; c.classList.add('on'); G.emit('cine', { name, on: true }); reel.start?.();
}
// The picture goes dark, by as much as asked. Two places too far apart to fly between are joined by a blink.
export function veil(v, colour = '') { const c = $('cine'); let d = c.querySelector('.dark'); if (!d) { if (v <= 0) return; d = el('i', 'dark'); c.prepend(d); } d.style.opacity = v; d.style.background = colour; }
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
  const at = r.clock?.() ?? r.t; say(r.lines?.filter(q => at >= q[0]).pop()?.[1] || ''); r.frame(r.t, step); if (reel === r && r.len && r.t >= r.len) cut(r.out ?? 420);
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
export function arrive() { document.body.classList.add('arrive'); setTimeout(() => document.body.classList.remove('arrive'), 1400); }
export function wireCine() { wireSkip(); G.on('begin', e => { if (e.fresh) opening(); }); }
