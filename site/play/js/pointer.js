import { G } from './state.js';
// The pointer: small tools drawn once at start, in enamel, brass and steel, and the ring that closes round it while a hold counts down.
const INK = '#1d2733', ENAMEL = '#f6eedd', BRASS = '#c3963f', BRASS2 = '#f0d391', STEEL = '#33517a', RED = '#b03d27';
const path = (g, d, fill, w = 1.6, line = INK) => { const p = new Path2D(d); if (w) { g.lineWidth = w * 2; g.strokeStyle = line; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } if (fill) { g.fillStyle = fill; g.fill(p); } };
const rod = (g, d, w, c) => { const p = new Path2D(d); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w + 2.6; g.stroke(p); g.strokeStyle = c; g.lineWidth = w; g.stroke(p); };
// name: [hot spot x, y, drawing on a 32 by 32 square]
const TOOLS = {
  arrow: [3, 2, g => { path(g, 'M3 2 L3 23 L8.4 18.4 L12 26.6 L16.2 24.8 L12.7 16.8 L19.6 16.2 Z', ENAMEL); path(g, 'M5 6.6 L5 18.6 L8.6 15.4 L14.6 14.8 Z', '#fffaf0', 0); path(g, 'M12.2 24.6 L14.4 23.7', null, 1, BRASS); }],
  hand: [11, 2, g => { path(g, 'M9 3.6 C9 1.6 12.6 1.6 12.6 3.6 L12.6 12 L14 11.4 C15.4 10.8 16.6 11.4 16.8 12.6 C18.2 11.8 19.8 12.4 20 13.8 C21.4 13.2 23.2 14 23.2 15.8 L23 20.4 C22.6 23 21.6 24.4 20.8 25.4 L11.4 25.4 C10.2 23.6 6.4 19.6 5.2 17.4 C4.4 15.8 6 14.6 7.4 15.4 L9 16.8 Z', ENAMEL); path(g, 'M10.6 25 L21.6 25 L21.6 29.6 L10.6 29.6 Z', BRASS); path(g, 'M12 26.6 L20.4 26.6', null, .5, BRASS2); path(g, 'M12.9 12.6 L12.9 16 M16.6 13.4 L16.6 16.4 M20 14.6 L20 17', null, .4, '#a89a7c'); }],
  pick: [7, 6, g => { rod(g, 'M9 9 L25.4 26', 3.2, '#9a6b3c'); rod(g, 'M10.4 10.4 L12.6 12.6', 4.6, BRASS); path(g, 'M2.6 14.6 C4.2 7.8 7.8 4.2 14.6 2.6 L20.6 3.2 C15 5.4 13.4 7 11.8 9.4 L9.4 11.8 C7 13.4 5.4 15 3.2 20.6 Z', '#6f87a6'); path(g, 'M4.6 13.2 C6.2 8.6 8.6 6.2 13.2 4.6', null, .55, '#d3deea'); }],
  tweezers: [4, 4, g => { rod(g, 'M3.4 9.4 C7 16.4 14 22.4 24.6 26.4', 2.7, STEEL); rod(g, 'M9.4 3.4 C16.4 7 22.4 14 26.4 24.6', 2.7, '#6c88ae'); path(g, 'M22.6 22.2 L28 23.2 L29 28.9 L23.4 28.2 Z', BRASS); path(g, 'M24.4 24.4 L27.4 25', null, .5, BRASS2); path(g, 'M10.6 4.8 C16.2 8.2 20.4 13.2 23.4 19', null, .5, '#b9cbe2'); }],
  bar: [4, 10, g => { rod(g, 'M4.2 9.6 C4 5.4 8 4 10.6 6.8 L26.4 26.2', 3.4, RED); path(g, 'M2.6 10.6 L6.2 11 L4.2 6.6 Z', '#dfe6ee'); rod(g, 'M9.8 6.2 L15 12.4', .9, '#e08a70'); path(g, 'M24 24.6 L28.8 27 L26.6 29.4 Z', '#dfe6ee'); }],
  grab: [15, 15, g => { path(g, 'M8 14.6 C7.6 11.6 10.6 11.4 11 13 C11 10.6 14.2 10.4 14.6 12.2 C15 10.4 18 10.6 18.4 12.6 C19.4 11.2 21.8 11.8 22 13.8 L22 18.6 C21.8 21.4 20.8 23 19.8 24.2 L11.6 24.2 C10.2 22.6 6.4 19.6 6 17.6 C5.8 16.2 7.4 15.8 8.2 16.8 Z', ENAMEL); path(g, 'M10.8 23.8 L20.6 23.8 L20.6 28.2 L10.8 28.2 Z', BRASS); path(g, 'M11.2 14.4 L11.2 17 M14.7 13.8 L14.7 16.8 M18.3 14 L18.3 16.8', null, .4, '#a89a7c'); }],
};
let css = null, on = '';
function make() {
  css = {}; for (const [k, [x, y, f]] of Object.entries(TOOLS)) { const at = s => { const c = document.createElement('canvas'); c.width = c.height = 32 * s; const g = c.getContext('2d'); g.scale(s, s); g.shadowColor = '#1a232c66'; g.shadowBlur = 2 * s; g.shadowOffsetY = s; f(g); return c.toDataURL(); }, a = at(1), b = at(2); css[k] = [`image-set(url(${a}) 1x, url(${b}) 2x) ${x} ${y}, auto`, `-webkit-image-set(url(${a}) 1x, url(${b}) 2x) ${x} ${y}, auto`, `url(${a}) ${x} ${y}, auto`]; }
  const probe = document.createElement('i'), pick = k => css[k] = css[k].find(v => { probe.style.cursor = ''; probe.style.cursor = v; return probe.style.cursor; }) || 'auto'; Object.keys(css).forEach(pick);
  document.head.append(Object.assign(document.createElement('style'), { textContent: `html{cursor:${css.arrow}}button:not(:disabled),select,[role=button],input[type=range],input[type=checkbox]{cursor:${css.hand}}` }));
}
export function wear(k, node) { if (!css) make(); if (k === on) return; on = k; node.style.cursor = css[k] || ''; }

// 0 hides it. Tone: 'red' takes apart, 'brass' for everything else.
let hoop = null, was = 0; const LONG = 2 * Math.PI * 17;
export function hoopAt(p, tone = 'brass', x = G.mx, y = G.my, size = 1) {
  if (!p) { if (was) { hoop.style.display = 'none'; was = 0; } return; }
  if (!hoop) { hoop = document.createElement('div'); hoop.style.cssText = 'position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px;pointer-events:none;z-index:25;will-change:transform'; hoop.innerHTML = '<svg viewBox="0 0 44 44" width="44" height="44" fill="none" stroke-linecap="round" style="transform:rotate(-90deg)"><circle cx="22" cy="22" r="17" stroke="#1d2733aa" stroke-width="7"/><circle cx="22" cy="22" r="17" stroke="#f6eedd" stroke-opacity=".5" stroke-width="3.4"/><circle cx="22" cy="22" r="17" stroke-width="3.6"/></svg>'; document.body.append(hoop); }
  const c = hoop.firstChild.lastChild; if (!was) hoop.style.display = ''; was = p; c.setAttribute('stroke', tone === 'red' ? '#e0583b' : '#e9bd62'); c.setAttribute('stroke-dasharray', `${LONG * Math.min(1, p)} 200`); hoop.style.transform = `translate(${x}px,${y}px) scale(${(1.25 - .25 * Math.min(1, p)) * size})`;
}
