import { el } from './util.js';
import { get } from './load.js';
import { christen } from './shell.js';
import { G } from './state.js';
// ---- Choosing where to land. Three seabeds at a time, each drawn from the real one, with what lies near the wreck.
const INKS = { 0: [232, 224, 205], 1: [219, 203, 171], 2: [190, 178, 157], 3: [212, 170, 152], 4: [74, 138, 140], 5: [58, 62, 70], 7: [150, 122, 86], 10: [146, 139, 126], 11: [40, 41, 46], 12: [66, 104, 156], 13: [206, 100, 54], 14: [168, 146, 204], 15: [160, 58, 38], 16: [102, 48, 84], 17: [104, 176, 54], 18: [232, 238, 255], 19: [20, 17, 24], 40: [184, 172, 150] };
const ORES = [[12, 'Iron'], [13, 'Copper'], [11, 'Coal'], [10, 'Stone'], [14, 'Quartz'], [19, 'Crude'], [15, 'Bauxite']], N = 320; let boat = null, jobs = new Map();
function survey(seed) {
  return new Promise(async (ok, no) => { try { if (!boat) { boat = new Worker(new URL('./survey.js', import.meta.url), { type: 'module' }); boat.onmessage = ({ data }) => { jobs.get(data.seed)?.(data); jobs.delete(data.seed); }; boat.onerror = v => { v.preventDefault?.(); no(v); }; } jobs.set(seed, ok); boat.postMessage({ wasm: await get('escapement.wasm', 'bin'), seed }); } catch (x) { no(x); } });
}
// The ground around the landing, lit from the upper left as if each patch stood a little proud.
function draw(c, map) {
  const w = 192, h = 120, x0 = (N - w) / 2, y0 = (N - h) / 2, t = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = t.getContext('2d'), d = g.createImageData(w, h), at = (x, y) => map[(y + y0) * N + x + x0] & 127, up = v => v === 5 ? 3 : v === 4 ? -2 : v >= 10 && v < 20 ? 1 : v === 3 ? .5 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = at(x, y), q = INKS[v] || INKS[1], s = 1 + (up(v) - up(at(Math.max(0, x - 1), Math.max(0, y - 1)))) * .16, i = (y * w + x) * 4; for (let k = 0; k < 3; k++) d.data[i + k] = Math.min(255, q[k] * s); d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); c.width = w * 3; c.height = h * 3; const o = c.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(t, 0, 0, c.width, c.height); o.translate(c.width / 2, c.height / 2); o.strokeStyle = '#fffaf0'; o.lineWidth = 7; o.beginPath(); o.arc(0, 0, 9, 0, 7); o.stroke(); o.strokeStyle = o.fillStyle = '#b03d27'; o.lineWidth = 3; o.stroke(); o.beginPath(); o.arc(0, 0, 3.5, 0, 7); o.fill();
}
const deal = () => 1 + Math.random() * 4294967294 >>> 0;
const words = near => { const q = ORES.filter(o => near[o[0]] < 400).map(([v, n]) => [near[v], n]).sort((a, b) => a[0] - b[0]), [a, b] = q, z = q[q.length - 1], miss = ORES.find(o => !(near[o[0]] < 400)); return a[1] + ' and ' + b[1].toLowerCase() + ' by the landing. ' + (miss ? 'No ' + miss[1].toLowerCase() + ' within reach.' : z[1] + ' is the long walk, ' + Math.round(z[0]) + ' tiles.'); };
export function seabed(ui) {
  const p = ui.panel('Choose a seabed', 'wide beds'), w = el('div', 'bedrow'), r = el('div', 'row wrap'), f = el('input'), go = async seed => { if (G.playing && !G.visit) await G.save(undefined, true); G.emit('ui', { what: 'click', name: 'New game' }); ui.closeAll(true); G.begin(seed); };
  const lay = () => { w.textContent = ''; for (let i = 0; i < 3; i++) { const seed = deal(), b = el('button', 'bed'), c = el('canvas'), t = el('span'), q = el('div', 'near'); b.type = 'button'; b.style.animationDelay = i * .05 + 's'; b.disabled = true; t.append(el('b', '', christen(seed)), el('small', '', 'Sounding the depth')); b.append(c, t, q); w.append(b);
    survey(seed).then(s => { if (!b.isConnected) return; draw(c, s.map); b.disabled = false; b.classList.add('in'); t.lastChild.textContent = words(s.near); for (const [v, n] of ORES.slice(0, 6)) { const e = el('span', 'num'), d = s.near[v]; e.append(ui.ic(v === 19 ? 202 : v - 8), d < 400 ? String(Math.round(d)) : 'none'); e.title = d < 400 ? n + ', ' + Math.round(d) + ' tiles from the landing' : 'No ' + n.toLowerCase(); q.append(e); } q.append(el('small', '', 'tiles from the landing')); }, () => { b.disabled = false; t.lastChild.textContent = 'Not surveyed. Land and see.'; }); b.onclick = () => go(seed); } };
  const again = el('button', 'btn', 'Three others'); again.type = 'button'; again.onclick = () => { G.emit('ui', { what: 'tab', name: 'Three others' }); lay(); }; f.type = 'text'; f.placeholder = 'A number or a link from a friend'; f.setAttribute('aria-label', 'Seabed number'); const use = el('button', 'btn', 'Land there'); use.type = 'button'; use.disabled = true; const read = () => { const n = +(f.value.match(/seed=(\d+)/)?.[1] ?? f.value.trim().replace(/[^\d]/g, '')); return n > 0 && n < 4294967296 ? n : 0; }; f.oninput = () => { use.disabled = !read(); }; f.onkeydown = v => { v.stopPropagation(); if (v.key === 'Enter' && read()) go(read()); if (v.key === 'Escape') ui.closeAll(); }; use.onclick = () => go(read());
  r.append(again, el('i', 'gap'), f, use); p.b.append(w, r); lay();
}
