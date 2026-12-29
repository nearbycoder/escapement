// Small helpers every part of the interface shares, and the words it uses for the rules.
export const $ = id => document.getElementById(id);
export const el = (t, c = '', s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined && s !== '') e.textContent = s; return e; };
export const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : n >= 100 || Number.isInteger(n) ? String(Math.round(n)) : n.toFixed(1);
export const clock = s => { s = Math.floor(s); const h = s / 3600 | 0, m = (s / 60 | 0) % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`; };
export const watts = k => k >= 1e6 ? (k / 1e6).toFixed(2) + ' GW' : k >= 1000 ? (k / 1000).toFixed(k >= 1e4 ? 1 : 2) + ' MW' : Math.round(k) + ' kW';
export const rnd = s => (Math.random() * 2 - 1) * s;
export const smooth = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const STATUS = ['Idle', 'Working', 'Waiting for parts', 'Output full', 'No power', 'No fuel', 'No recipe set', 'Low power', 'Waiting for fluid', 'No ore here', 'Wrong fluid in pipe'];
export const STAT = ['mining speed', 'hand mining speed', 'hand crafting speed', 'walking speed', 'pack slots', 'reach', 'inserter speed', 'inserter hand size', 'research speed', 'furnace speed', 'assembler speed', 'chemistry speed', 'steam power', 'solar power', 'less power used', 'courier speed', 'courier cargo', 'regulator limit', 'metronome strength', 'cheaper Ark stages', 'moon catcher speed', 'fuel energy', 'accumulator storage', 'reactor power', 'fine works speed', 'jewel strength', 'research thrift', '', '', ''];
export const FLAT = { 4: 1, 5: 1, 7: 1, 16: 1 };
export const FLAG = { 27: 'Copy, paste and share blueprints', 28: 'Sweep belts from further away', 29: 'The ledger names every shortage' };
// Clock faces: an arc measured from twelve, a brass bezel, and a small enamel dial.
export const arc = (g, R, r, a, b) => { g.beginPath(); g.arc(R, R, r, a - Math.PI / 2, b - Math.PI / 2); g.stroke(); };
export function bezel(g, R, w) { const q = g.createLinearGradient(0, 0, 2 * R, 2 * R); q.addColorStop(0, '#f0d79a'); q.addColorStop(.5, '#b98a35'); q.addColorStop(1, '#8a6322'); g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.arc(R, R, R - w / 2 - 1, 0, 7); g.stroke(); g.strokeStyle = '#fffaf0'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(R + Math.sin(a) * (R - w - 3), R - Math.cos(a) * (R - w - 3)); g.lineTo(R + Math.sin(a) * (R - w - (i % 3 ? 9 : 15)), R - Math.cos(a) * (R - w - (i % 3 ? 9 : 15))); g.stroke(); } }
export function sub(g, R) { g.clearRect(0, 0, 2 * R, 2 * R); g.fillStyle = '#f7efde'; g.beginPath(); g.arc(R, R, R - 6, 0, 7); g.fill(); const w = 10, q = g.createLinearGradient(0, 0, 2 * R, 2 * R); q.addColorStop(0, '#f0d79a'); q.addColorStop(1, '#8a6322'); g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.arc(R, R, R - w / 2 - 1, 0, 7); g.stroke(); }
