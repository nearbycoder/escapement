import { el, fmt } from './util.js';
import { roundSteps } from './planner.js';
// Charts for the ledger: one axis, thin lines, hairline grid, and a crosshair that reads every line at once.
// Colours are checked against each other and the paper for every kind of eye: made and used, then the four sources of power.
export const MADE = '#3a659c', USED = '#c1492f', SOURCES = ['#c98a1e', '#3a659c', '#2f8a63', '#9a5bb0'], INK = '#22303f', INK2 = '#5c6670', PAPER = '#fffaf0', HAIR = '#e8dcc2';
export const ago = m => m < 1 / 12 ? 'now' : m < 1 ? Math.round(m * 60) + ' s ago' : m < 60 ? +m.toFixed(m < 3 && m % 1 ? 1 : 0) + ' min ago' : (m / 60).toFixed(m % 60 ? 1 : 0) + ' h ago';

// A canvas that fills its box at the screen's own resolution. paint(g, w, h) draws it whenever it is asked or changes size.
export function sheet(h, paint, label) {
  const c = el('canvas'), box = el('div', 'sheet'); box.style.height = h + 'px'; box.append(c); c.setAttribute('role', 'img'); if (label) c.setAttribute('aria-label', label); let w = 0;
  box.redraw = () => { const k = Math.min(3, (devicePixelRatio || 1) * (+getComputedStyle(document.documentElement).getPropertyValue('--size') || 1)); w = box.clientWidth; if (!w) return; const W = Math.round(w * k), H = Math.round(h * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); paint(g, w, h); }; new ResizeObserver(box.redraw).observe(box); return box;
}
const path = (g, p, X, Y, back) => { for (let i = 0; i < p.length; i++) { const q = back ? p[p.length - 1 - i] : p[i]; i || back ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])); } };
const at = (p, t) => { if (!p.length) return 0; if (t >= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (p[i][0] <= t) { const a = p[i - 1], b = p[i], k = (a[0] - t) / (a[0] - b[0] || 1); return a[1] + (b[1] - a[1]) * k; } return p[p.length - 1][1]; };

/* A trend. set({ span, lines, stack, refs, shade, gap, unit, whole }) then it draws itself; time runs in minutes ago, newest on the right edge.
   lines [{ name, color, pts: [[ago, value]…], w, dash }]; stack the same, piled up as soft bands; refs [{ name, value, color }] dashed across;
   shade [[from, to]…] darker stretches (night); gap [a, b] line numbers to fill between: over where the first leads, under where it trails. */
export function trend(h, label) {
  let d = null, mouse = -1, drawn = 1, t0 = 0, L = 6, R = 58, T = 12, B = 22, geo = null, raf = 0; const tip = el('div', 'ctip');
  const box = sheet(h, (g, w, H) => {
    if (!d) return; const lines = d.lines || [], stack = d.stack || [], refs = (d.refs || []).filter(r => r.value > 0), top = stack.length ? stack[0].pts.map((q, i) => [q[0], stack.reduce((s, b) => s + (b.pts[i]?.[1] || 0), 0)]) : [];
    const max = Math.max(1e-9, ...lines.flatMap(l => l.pts.map(q => q[1])), ...top.map(q => q[1]), ...refs.map(r => r.value)), step = roundSteps(max * 1.04, h > 180 ? 5 : 3, d.whole !== false), hi = step[step.length - 1], x1 = w - R, y1 = H - B, X = t => L + (1 - t / d.span) * (x1 - L), Y = v => y1 - (y1 - T) * v / hi; geo = { X, L, x1 }; const unit = d.unit || fmt;
    for (const [a, b] of d.shade || []) { const l = Math.max(L, X(a)), r = Math.min(x1, X(b)); if (r > l) { g.fillStyle = '#2c3b5214'; g.fillRect(l, T, r - l, y1 - T); } }
    g.font = '12px Jost'; g.textBaseline = 'middle'; g.lineWidth = 1; g.fillStyle = INK2; for (const v of step) { const y = Math.round(Y(v)) + .5; g.strokeStyle = v ? HAIR : '#cbb98f'; g.beginPath(); g.moveTo(L, y); g.lineTo(x1, y); g.stroke(); g.textAlign = 'left'; g.fillText(unit(v), x1 + 8, y); }
    const m = d.span <= 3 ? .5 : d.span <= 12 ? 2 : d.span <= 32 ? 5 : d.span <= 70 ? 15 : 30; g.textBaseline = 'alphabetic'; for (let t = 0; t <= d.span * .97; t += m) { const x = X(t); g.strokeStyle = '#cbb98f'; g.beginPath(); g.moveTo(Math.round(x) + .5, y1); g.lineTo(Math.round(x) + .5, y1 + 4); g.stroke(); g.textAlign = t ? 'center' : 'right'; g.fillText(t ? t >= 60 && t % 60 === 0 ? t / 60 + ' h' : t < 1 ? t * 60 + ' s' : +t.toFixed(1) + ' min' : 'now', t ? x : x + 12, H - 5); }
    g.save(); g.beginPath(); g.rect(0, 0, L + (x1 - L + 8) * drawn, H); g.clip(); g.lineJoin = g.lineCap = 'round';
    if (stack.length) { let low = top.map(q => [q[0], 0]); for (const b of stack) { const up = b.pts.map((q, i) => [q[0], low[i][1] + q[1]]); g.fillStyle = b.color; g.globalAlpha = .34; g.beginPath(); path(g, up, X, Y); path(g, low, X, Y, true); g.fill(); g.globalAlpha = 1; if (b.pts.some(q => q[1] > 0)) { g.strokeStyle = PAPER; g.lineWidth = 3.5; g.beginPath(); path(g, up, X, Y); g.stroke(); g.strokeStyle = b.color; g.lineWidth = 1.5; for (let i = 1; i < up.length; i++) if (b.pts[i][1] > 0 || b.pts[i - 1][1] > 0) { g.beginPath(); g.moveTo(X(up[i - 1][0]), Y(up[i - 1][1])); g.lineTo(X(up[i][0]), Y(up[i][1])); g.stroke(); } } low = up; } }
    if (d.gap) { const [a, b] = d.gap.map(i => lines[i].pts); for (const [sign, col, al] of d.fills || [[1, '#3f7d58', .16], [-1, USED, .2]]) { g.save(); g.beginPath(); path(g, b, X, Y); g.lineTo(X(b[b.length - 1]?.[0] || 0), sign > 0 ? T - 10 : y1); g.lineTo(X(b[0]?.[0] || 0), sign > 0 ? T - 10 : y1); g.closePath(); g.clip(); g.beginPath(); path(g, a, X, Y); g.lineTo(X(a[a.length - 1]?.[0] || 0), sign > 0 ? y1 : T - 10); g.lineTo(X(a[0]?.[0] || 0), sign > 0 ? y1 : T - 10); g.closePath(); g.globalAlpha = al; g.fillStyle = col; g.fill(); g.restore(); } }
    for (const r of refs) { const y = Math.round(Y(r.value)) + .5; g.setLineDash([6, 4]); g.lineWidth = 1.5; g.strokeStyle = r.color || INK2; g.beginPath(); g.moveTo(L, y); g.lineTo(x1, y); g.stroke(); g.setLineDash([]); const s = `${r.name} ${unit(r.value)}`, tw = g.measureText(s).width; g.fillStyle = PAPER; g.globalAlpha = .85; g.fillRect(L + 4, y - 17, tw + 8, 15); g.globalAlpha = 1; g.fillStyle = INK2; g.textAlign = 'left'; g.fillText(s, L + 8, y - 6); }
    for (const l of lines) { if (!l.pts.length) continue; g.setLineDash(l.dash || []); g.strokeStyle = l.color; g.lineWidth = l.w || 2; g.beginPath(); path(g, l.pts, X, Y); g.stroke(); g.setLineDash([]); if (l.over) { g.strokeStyle = USED; g.lineWidth = 3; for (let i = 1; i < l.pts.length; i++) if (l.pts[i][1] > l.over(l.pts[i][0]) && l.pts[i][1] > 0) { g.beginPath(); g.moveTo(X(l.pts[i - 1][0]), Y(l.pts[i - 1][1])); g.lineTo(X(l.pts[i][0]), Y(l.pts[i][1])); g.stroke(); } } }
    const dot = (x, y, c) => { g.fillStyle = PAPER; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); };
    if (mouse < 0) for (const l of lines) { if (l.pts.length && l.end !== false) { const q = l.pts[l.pts.length - 1]; dot(X(q[0]), Y(q[1]), l.color); } } g.restore();
    if (mouse >= 0) { const t = d.span * (1 - (mouse - L) / (x1 - L)), all = [...stack, ...lines], src = all[0]?.pts || []; let s = t; if (src.length) { let bd = 1e9; for (const q of src) { const e = Math.abs(q[0] - t); if (e < bd) { bd = e; s = q[0]; } } } const x = Math.round(X(s)) + .5; g.strokeStyle = '#8d6a28'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, T - 4); g.lineTo(x, y1); g.stroke(); for (const l of lines) dot(x, Y(at(l.pts, s)), l.color);
      tip.textContent = ''; tip.append(el('small', '', ago(s))); for (const l of all) { const v = at(l.pts, s); if (stack.includes(l) && v <= 0) continue; const r = el('div'), k = el('i'); k.style.background = l.color; r.append(k, el('b', 'num', unit(v)), el('span', '', l.name)); tip.append(r); } tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.max(0, x + 14 + tw > w ? x - tw - 14 : x + 14) + 'px'; } else tip.hidden = true;
  }, label); tip.hidden = true; box.append(tip);
  box.set = v => { d = v; box.redraw(); };
  // The first time, the pen crosses the paper once.
  box.pen = () => { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; drawn = 0; t0 = performance.now(); cancelAnimationFrame(raf); const go = () => { const k = Math.min(1, (performance.now() - t0) / 420); drawn = 1 - (1 - k) ** 3; box.redraw(); if (k < 1 && box.isConnected) raf = requestAnimationFrame(go); }; go(); };
  const over = e => { if (!geo || !d) return; const r = box.getBoundingClientRect(), z = r.width / box.clientWidth || 1, x = (e.clientX - r.left) / z; mouse = Math.max(geo.L, Math.min(geo.x1, x)); box.redraw(); }; box.addEventListener('pointermove', over); box.addEventListener('pointerleave', () => { mouse = -1; box.redraw(); }); return box;
}
export const legend = q => { const w = el('div', 'legend'); for (const [n, c, dash] of q) { const s = el('span'), i = el('i', dash ? 'dash' : ''); i.style.setProperty('--k', c); s.append(i, n); w.append(s); } return w; };

// A small line: made as a line, what was used as the shade beneath it. Its height is its own; the figures beside it carry the size.
export function sparkline(g, w, h, p) {
  g.clearRect(0, 0, w, h); if (p.length < 2) return; const span = p[0][0] || 1, hi = Math.max(1, ...p.map(q => Math.max(q[1], q[2] || 0))), X = t => 1 + (1 - t / span) * (w - 5), Y = v => h - 2 - (h - 5) * v / hi;
  g.fillStyle = USED + '2e'; g.beginPath(); g.moveTo(X(p[0][0]), h - 2); for (const q of p) g.lineTo(X(q[0]), Y(q[2] || 0)); g.lineTo(X(p[p.length - 1][0]), h - 2); g.fill();
  g.strokeStyle = MADE; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.stroke(); const e = p[p.length - 1]; g.fillStyle = MADE; g.beginPath(); g.arc(X(e[0]), Y(e[1]), 2.2, 0, 7); g.fill();
}

// ---- Two small controls the ledger's pages share: one of a few, and a small button.
export const oneOf = (names, at, f) => { const w = el('div', 'pickone'), b = names.map((n, i) => { const t = el('button', '', n); t.type = 'button'; t.onclick = () => { w.set(i); f(i); }; return t; }); w.append(...b); w.set = i => b.forEach((t, j) => t.setAttribute('aria-pressed', i === j)); w.set(at); return w; };
export const small = (t, f, c = '') => { const b = el('button', 'btn small ' + c, t); b.type = 'button'; b.onclick = f; return b; };
