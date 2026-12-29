import { G } from './state.js';
export const ASSETS = '../assets/';

// ---- Loading
export async function get(url, kind, on) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  if (kind === 'json') return r.json();
  const total = +r.headers.get('content-length') || 0; const rd = r.body.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on?.(total ? Math.min(1, n / total) : .5); }
  on?.(1); const o = new Uint8Array(n); let p = 0; for (const c of parts) { o.set(c, p); p += c.length; } return o.buffer;
}
export const image = async url => { const i = new Image(); i.src = url; await i.decode(); return i; };

// Repack icons so the cell index is the item id, fluids start at 200 and warnings sit at the end.
export function atlas(ij, im) {
  const C = 16, R = 14, S = 96, c = document.createElement('canvas'); c.width = C * S; c.height = R * S; const g = c.getContext('2d'); g.filter = 'brightness(1.32) saturate(1.05)';
  const put = (k, i) => { const n = ij.icons[k]; if (n === undefined) return; g.drawImage(im, n % ij.cols * ij.cell, (n / ij.cols | 0) * ij.cell, ij.cell, ij.cell, i % C * S, (i / C | 0) * S, S, S); };
  G.d.items.forEach(i => i.key && put(i.key, i.id)); G.d.fluids.forEach((f, i) => f[0] && put(f[0], 200 + i)); put('ark', 199); g.filter = 'none';
  g.strokeStyle = g.fillStyle = '#fff6e2'; g.lineCap = g.lineJoin = 'round';
  const at = (i, f) => { g.save(); g.translate(i % C * S + S / 2, (i / C | 0) * S + S / 2); f(); g.restore(); };
  at(216, () => { g.beginPath(); g.moveTo(8, -32); g.lineTo(-16, 6); g.lineTo(0, 6); g.lineTo(-8, 32); g.lineTo(18, -8); g.lineTo(2, -8); g.closePath(); g.fill(); });
  at(217, () => { g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(10, -14, 24, -6, 22, 12); g.bezierCurveTo(20, 34, -20, 34, -22, 12); g.bezierCurveTo(-23, 2, -14, -4, -12, -14); g.bezierCurveTo(-4, -8, -2, -18, 0, -32); g.fill(); });
  at(218, () => { g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(12, -10, 22, 0, 22, 12); g.arc(0, 12, 22, 0, Math.PI); g.bezierCurveTo(-22, 0, -12, -10, 0, -30); g.fill(); g.strokeStyle = '#b5402a'; g.lineWidth = 9; g.beginPath(); g.moveTo(-26, -20); g.lineTo(26, 32); g.stroke(); });
  at(219, () => { g.lineWidth = 10; g.beginPath(); g.arc(0, -10, 16, -Math.PI, Math.PI * .4); g.lineTo(0, 12); g.stroke(); g.beginPath(); g.arc(0, 29, 6, 0, 7); g.fill(); });
  G.icons = c; G.r.setIcons(c, C, C * R); c.toBlob(b => document.documentElement.style.setProperty('--ic', `url(${URL.createObjectURL(b)})`));
}

// ---- The ground picture: material, plus a stain of ore colour
export function tiles(force) {
  if (!force && G.hud.rev === G.tileRev) return; const m = G.map = G.e.bytes(10); if (!m.length) return; G.tileRev = G.hud.rev;
  if (!G.ground || force) { const b = G.ground = new Uint8Array(320 * 320); for (let i = 0; i < b.length; i++) { const v = m[i] & 127; b[i] = v < 6 ? v : 255; } for (let pass = 0; pass < 12; pass++) for (let i = 0; i < b.length; i++) if (b[i] === 255) { for (const o of [-1, 1, -320, 320]) if (b[i + o] < 4) { b[i] = b[i + o]; break; } } for (let i = 0; i < b.length; i++) if (b[i] === 255) b[i] = 1; }
  const lode = G.lode ||= new Uint8Array(320 * 320); if (force) lode.fill(0); const px = new Uint8Array(320 * 320 * 4); for (let i = 0; i < px.length / 4; i++) { const v = m[i] & 127; px[i * 4] = G.ground[i]; if (v >= 9 && v < 19) lode[i] = v - 8; else if (v < 8) lode[i] = 0; px[i * 4 + 1] = lode[i]; px[i * 4 + 3] = v >= 20 && v < 40 ? 190 : v >= 8 && v < 20 ? 60 : 0; } G.r.setTiles(px);
}
