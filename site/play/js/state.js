import { pref } from './store.js';
import { Sound } from './audio.js';
export const TPS = 60; // simulation ticks a second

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

// ---- What happened. Parts of the game listen for a name; the loop and the interface announce it.
const ears = {};
G.on = (name, f) => { (ears[name] ??= []).push(f); };
G.emit = (name, e) => { for (const f of ears[name] || []) { try { f(e); } catch (x) { console.error(name, x); } } };
// Numbers the simulation sends, and the names they are announced under. Each carries { x, y, a, b, near }.
export const EVENTS = { 1: 'placed', 2: 'removed', 3: 'mined', 4: 'crafted', 5: 'researched', 6: 'staged', 7: 'goal', 8: 'feat', 9: 'moonfall', 10: 'impact', 11: 'shard', 12: 'core', 13: 'full', 14: 'launch', 16: 'stalled', 17: 'escaped', 18: 'alternate', 19: 'blow', 20: 'felled', 21: 'popped', 22: 'first', 23: 'best', 24: 'built_ship', 25: 'lit' };

// Player's settings. Read one with G.opt('shake', 1); change one with G.set, which keeps it and announces 'setting' { key, value }.
G.opt = (k, d) => pref.get(k, d);
G.set = (k, v) => { pref.set(k, v); G.emit('setting', { key: k, value: v }); };
