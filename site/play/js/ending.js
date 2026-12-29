import { $, el } from './util.js';
import { G, TPS } from './state.js';
import { ss, mix, towards, setView, moonAt } from './camera.js';
import { roll, cut, veil, beat, arrive } from './cine.js';
import { certificate, medalOf, medalAlone, MEDAL } from './card.js';
// ---- What is left when the Ark has gone: the works, turning, at night. Four words. Then a certificate to keep.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, PLACED = 1, STAGED = 3, MARKS = { 134: 'First observatory', 140: 'First steam', 150: 'The Cradle' };

// The hours that mattered, from the log kept with the save. Later ships have their own; this one is the Ark's.
function hours(end) {
  const out = [], seen = new Set(), add = (t, w) => { if (!seen.has(w) && t <= end) { seen.add(w); out.push([t / TPS, w]); } };
  for (const [t, k, a] of G.log || []) { if (k === 7) { const g = G.d.goals[a]; if (g?.what === PLACED && MARKS[g.arg]) add(t, MARKS[g.arg]); } else if (k === 6) add(t, G.d.stages[a - 1].name); }
  out.sort((a, b) => a[0] - b[0]); while (out.length > 9) out.splice(out.findIndex(q => /^First|^The Cradle/.test(q[1])), 1); out.push([end / TPS, 'Released']); return out;
}
function account() {
  const h = G.hud, s = G.e.json(5), km = s.walked / 1000; return { secs: h.escapedAt / TPS, name: G.name, log: hours(h.escapedAt), stats: [[h.built, 'machines|still turning'], [h.ndone, 'things learned'], [s.rate.reduce((a, r) => a + r[3], 0), 'items made'], [h.wrecks || 0, 'wrecks opened'], [km < 10 ? km.toFixed(1) + ' km' : Math.round(km) + ' km', 'walked'], [s.feats.filter(f => f[1]).length, 'complications|earned']] };
}
const picture = async src => { if (!src) return null; const i = new Image(); i.src = src; try { await i.decode(); return i; } catch { return null; } };
// Small enough to stay with the save, so the certificate can be read again years later.
export function keepsake(c) { const w = Math.min(1200, c.width), k = document.createElement('canvas'); k.width = w; k.height = Math.round(c.height * w / c.width); const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, k.height); (G.keep ??= {}).view = k.toDataURL('image/webp', .84); }

let up = null;
export function ending() { if (G.ended || !G.hud.escapedAt) return; G.ended = true; (G.keep ??= {}).left = account(); G.save(undefined, true); show(true); }
// Again, from the menu: G.certificate(). Nothing to show until a ship has left.
export function reread() { G.refresh(); if (!G.hud.escapedAt || G.cine) return false; (G.keep ??= {}).left ??= account(); show(false); return true; }

function show(first) {
  const m = G.map; let n = 0, x = 0, z = 0; if (m) for (let i = 0; i < m.length; i++) { const v = m[i] & 127; if (v >= 20 && v < 40 && v !== 21) { n++; x += i % 320; z += i / 320 | 0; } } x = n ? x / n : G.hud.px; z = n ? z / n : G.hud.py; let card = null, T0 = first ? 3.5 : .3, told = false;
  const box = el('div', 'end'), words = el('h2', '', 'You left on time.'), fig = el('figure'), row = el('div', 'row'), keep = el('button', 'btn go', 'Keep building'), save = el('button', 'btn', 'Save the picture'), copy = el('button', 'btn', 'Copy it'), home = el('button', 'btn', 'Back to the title'); fig.hidden = row.hidden = true; if (first) box.append(words); box.append(fig, row); row.append(keep, save); if (navigator.clipboard?.write && window.ClipboardItem) row.append(copy); if (first) row.append(home);
  roll('ending', { still: true, start() { $('cine').classList.add('bare'); $('cine').append(box); veil(1); }, end() { G.light = null; removeEventListener('keydown', key, true); up = null; arrive(); }, frame(T) {
    const a = .5 + T * .008, d = 44, e = Math.min(1, T / 60); veil(T < 2.2 ? mix(1, .28, ss(first ? .2 : 0, first ? 2.2 : .6, T)) : mix(.28, .5, ss(T0 - .5, T0 + .5, T))); setView(towards([x - Math.sin(a) * d, mix(17, 24, e), z + Math.cos(a) * d], [x, 1, z], .7)); G.r.moon = moonAt(a + .3, .32, .2, 1); G.light = { sun: .02, day: .47 };
    if (first && T > .9 && !told) { told = true; words.classList.add('on'); } if (first && T > T0 - .35) words.classList.add('gone'); if (card && T >= T0) { const c = card; card = null; up.t0 = T; unfold(c); }
  } });
  up = { t0: 0 }; const leave = f => { veil(1); $('cine').querySelector('.dark').style.transition = 'opacity .2s'; box.classList.add('gone'); setTimeout(() => { cut(0); f?.(); }, 220); }; keep.onclick = () => leave(); home.onclick = () => leave(() => { $('hud').hidden = true; G.toTitle(); }); const key = e => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (fig.hidden) T0 = 0; else leave(); } }; addEventListener('keydown', key, true);
  const L = G.keep.left; picture(G.keep.view).then(photo => certificate({ photo, map: m, ship: 'The Ark left the seabed after', secs: L.secs, place: `${L.name || G.name || 'The works'}, on the last evening`, words: 'The Moon is still falling. Nobody is under it.', cradle: cradle(), log: L.log, stats: L.stats })).then(c => { card = c; });
  // Drawn once, then shown a line at a time, as if somebody were filling it in. The medal is struck last.
  function unfold(c) {
    fig.hidden = false; const v = document.createElement('canvas'), g = v.getContext('2d'), parts = c.parts, seal = medalAlone(L.secs), quick = calm(); v.width = c.width; v.height = c.height; g.drawImage(c.blank, 0, 0); v.setAttribute('role', 'img'); v.setAttribute('aria-label', `Certificate of departure. ${medalOf(L.secs)}. ${L.log.map(q => q[1]).join(', ')}.`); fig.append(v); beat('card');
    const put = p => g.drawImage(c, p[0], p[1], p[2], p[3], p[0], p[1], p[2], p[3]); let i = 0; const next = () => { if (!up) return; if (quick) while (i < parts.length) put(parts[i++]); if (i < parts.length) { put(parts[i++]); G.emit('ui', { what: 'tick', name: 'certificate' }); setTimeout(next, i < L.log.length ? 170 : 110); } else setTimeout(strike, quick ? 0 : 160); };
    const strike = () => { if (!up) return; const [mx, my, q, room] = MEDAL, r = q + room; seal.className = 'seal'; seal.style.cssText = `left:${(mx - r) / c.width * 100}%;top:${(my - r) / c.height * 100}%;width:${r * 2 / c.width * 100}%`; fig.append(seal); setTimeout(() => { beat('stamp'); G.cam.kick(0, 0, .1); fig.classList.add('struck'); row.hidden = false; keep.focus({ preventScroll: true }); }, quick ? 0 : 150); }; setTimeout(next, quick ? 0 : 750);
    const blob = () => new Promise(f => c.toBlob(f, 'image/png')); save.onclick = async () => { const a = el('a'); a.href = URL.createObjectURL(await blob()); a.download = `Escapement, ${(L.name || 'left on time').replace(/[^\w ]/g, '')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); save.textContent = 'Saved'; };
    copy.onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]); copy.textContent = 'Copied'; } catch { copy.textContent = 'Not allowed here'; } };
  }
}
function cradle() { const id = G.hud.cradle, e = id ? G.e.json(2, id - 1) : null; return e ? [e.x + 4.5, e.y + 4.5] : null; }
export function wireEnding() { G.on('escaped', () => { G.refresh(); ending(); }); G.certificate = reread; }
