import { $, watts } from './util.js';
// Three enamel dials on one chronograph: the chart with the day around its rim, the load on the grid, and the Ark.
const TAU = Math.PI * 2, DAY = 25200, DUSK = .315, DAWN = .685, ROM = ['I', 'II', 'III', 'IV', 'V', 'VI'], LOW = -2.2, SPAN = 4.4, FULL = 1.2;
const INK = '#22303f', STEEL = '#2c4a73', RED = '#b03d27', BRASS = '#b98a35';
const ring = (g, r, w, a = 0, b = TAU) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, a - Math.PI / 2, b - Math.PI / 2); g.stroke(); };
// A drawing surface as sharp as the screen, with its middle at 0,0 and one unit to a CSS pixel.
function open(c, size, k) { const d = Math.min(3, Math.max(2, (devicePixelRatio || 1) * k)), n = Math.round(size * d); if (c.width !== n) { c.width = c.height = n; c.stale = true; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, n / 2, n / 2); return g; }
// Everything on a dial that never moves is drawn once and kept.
const kept = new Map(); function plate(name, size, k, f) { const key = name + size + ':' + k + ':' + devicePixelRatio; let c = kept.get(key); if (!c) { c = document.createElement('canvas'); f(open(c, size, k), size / 2); kept.set(key, c); if (kept.size > 12) kept.delete(kept.keys().next().value); } return c; }
const stamp = (g, c, R) => g.drawImage(c, -R, -R, 2 * R, 2 * R);
function rim(g, R, w) {
  const q = g.createLinearGradient(-R, -R, R, R); for (const [a, c] of [[0, '#fbeab8'], [.28, '#cf9f45'], [.5, '#8d6825'], [.74, '#d9b566'], [1, '#76561a']]) q.addColorStop(a, c); g.strokeStyle = '#5f4517'; ring(g, R - .6, 1.2); g.strokeStyle = q; ring(g, R - 1 - w / 2, w); g.strokeStyle = '#fff3cf99'; ring(g, R - 1.6, .7); g.strokeStyle = '#5f4517aa'; ring(g, R - w - 1.2, .9);
}
const enamel = (g, r) => { const q = g.createRadialGradient(-r * .3, -r * .4, 0, 0, 0, r); q.addColorStop(0, '#fffdf6'); q.addColorStop(.7, '#f7efde'); q.addColorStop(1, '#e6dabf'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
const hub = g => { const q = g.createRadialGradient(-1, -1.4, 0, 0, 0, 4.4); q.addColorStop(0, '#fbeab8'); q.addColorStop(1, '#8d6825'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); g.fillStyle = '#5f4517'; g.beginPath(); g.arc(0, 0, 1.1, 0, TAU); g.fill(); };
const clockNow = h => h.tick % DAY / DAY; // 0 at noon, .5 at midnight

export const Gauges = Base => class extends Base {
  gaugeMake() { for (const [i, w] of [['mini', 176], ['power', 92], ['moon', 80]]) { const c = $(i); c.removeAttribute('title'); c.css = w; } this.gaugeReset(); }
  gaugeReset() { this.nd = { x: 0, v: 0 }; this.gsig = {}; this.mapT = 0; }
  // The chart shows new ground and new buildings: the simulation only says when a tree is gone.
  chartFresh(t) { const G = this.G, h = G.hud, s = h.built + ':' + (h.px / 7 | 0) + ':' + (h.py / 7 | 0); if (s === this.mapS || t - (this.mapT || 0) < 1500) return; this.mapS = s; this.mapT = t; const m = G.e.bytes(10); if (m.length) { G.map = m; this.mapRev = -1; } }

  mini(t) {
    const G = this.G, h = G.hud, c = $('mini'), R = 88, g = open(c, 176, this.size), z = 1.7, me = G.me, x = me?.x ?? h.px, y = me?.z ?? h.py, r = R - 13; g.clearRect(-R, -R, 2 * R, 2 * R); g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.fillStyle = '#cbc0a6'; g.fillRect(-R, -R, 2 * R, 2 * R);
    g.imageSmoothingEnabled = false; g.drawImage(this.mapPic(), -x * z, -y * z, 320 * z, 320 * z); const beat = (t / 1000) % 1.5 / 1.5, dot = (a, b, s, f) => { g.fillStyle = f; g.strokeStyle = '#fffaf0'; g.lineWidth = 1.2; g.beginPath(); g.arc((a - x) * z, (b - y) * z, s, 0, TAU); g.fill(); g.stroke(); };
    for (const f of this.falls || []) dot(f[0], f[1], 2, '#8fd3f2'); if (G.flag) dot(...G.flag, 3.6, STEEL); for (const a of this.alarms?.values() || []) if (a.e && a.x !== undefined) dot(a.x, a.y, 3, RED);
    const m = this.mark; if (m) { let u = (m[0] - x) * z, v = (m[1] - y) * z; const d = Math.hypot(u, v), far = d > r - 9; if (far) { u *= (r - 9) / d; v *= (r - 9) / d; } g.strokeStyle = '#fffaf0'; g.lineWidth = 3.4; g.beginPath(); g.arc(u, v, 5, 0, TAU); g.stroke(); g.strokeStyle = RED; g.lineWidth = 1.8; g.stroke(); g.globalAlpha = 1 - beat; g.beginPath(); g.arc(u, v, 5 + beat * 8, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    const q = g.createRadialGradient(0, 0, r - 12, 0, 0, r); q.addColorStop(0, '#1a232c00'); q.addColorStop(1, '#1a232c59'); g.fillStyle = q; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore();
    g.save(); g.rotate(me?.yaw ?? 0); g.fillStyle = RED; g.strokeStyle = '#fffaf0'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -7.5); g.lineTo(5, 5.5); g.lineTo(0, 2.6); g.lineTo(-5, 5.5); g.closePath(); g.stroke(); g.fill(); g.restore();
    // The rim is one whole day: noon at the top, the night half blued. The Sun or the Moon rides on it.
    stamp(g, plate('rim', 176, this.size, g => { rim(g, R, 5.5); g.strokeStyle = '#efe5cc'; ring(g, R - 10.2, 6.6); g.strokeStyle = '#2c3b52'; ring(g, R - 10.2, 6.6, TAU * .36, TAU * .64); g.lineCap = 'butt'; for (const [a, b, u, v] of [[.28, .36, '#efe5cc', '#2c3b52'], [.64, .72, '#2c3b52', '#efe5cc']]) for (let j = 0; j < 9; j++) { const f = j / 9; g.strokeStyle = `color-mix(in srgb,${v} ${f * 100}%,${u})`; ring(g, R - 10.2, 6.6, TAU * (a + (b - a) * f), TAU * (a + (b - a) * (f + .13))); } for (let i = 0; i < 48; i++) { const a = i * TAU / 48, dark = i / 48 > .32 && i / 48 < .68; g.strokeStyle = dark ? '#e9dfc580' : '#22303f80'; g.lineWidth = i % 12 ? .7 : 1.4; const s = Math.sin(a), k = -Math.cos(a), o = R - (i % 4 ? 8.6 : 7.2); g.beginPath(); g.moveTo(s * (R - 13), k * (R - 13)); g.lineTo(s * o, k * o); g.stroke(); } g.strokeStyle = '#5f4517cc'; ring(g, R - 13.4, 1); g.font = '400 13px Federo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = '#f7efdecc'; g.strokeText('N', 0, -R + 23.5); g.fillStyle = INK; g.fillText('N', 0, -R + 23.5); }), R);
    const a = clockNow(h) * TAU, c2 = clockNow(h), night = c2 > DUSK && c2 < DAWN; g.save(); g.rotate(a); g.translate(0, -R + 10.2); g.rotate(-a); if (night) { g.fillStyle = '#1a2536'; g.beginPath(); g.arc(0, 0, 6.4, 0, TAU); g.fill(); g.fillStyle = '#f6eedb'; g.beginPath(); g.arc(0, 0, 4.6, .5, TAU - 1.9, false); g.arc(2.1, -1.1, 3.8, TAU - 2.2, .9, true); g.fill(); } else { g.fillStyle = '#7a5614'; g.beginPath(); g.arc(0, 0, 6.4, 0, TAU); g.fill(); const s = g.createRadialGradient(-1.4, -1.6, 0, 0, 0, 5.4); s.addColorStop(0, '#fffbe0'); s.addColorStop(.5, '#ffd35c'); s.addColorStop(1, '#e79a1e'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, 5.2, 0, TAU); g.fill(); } g.restore();
  }
  dayWords(h) { const c = clockNow(h), to = f => { const m = Math.max(1, Math.round(((f - c + 1) % 1) * DAY / 3600)); return `${m} ${m === 1 ? 'minute' : 'minutes'}`; }; return c < DUSK || c > .93 ? `${c < .08 || c > .93 ? 'Midday' : 'Afternoon'}, ${to(DUSK)} to dusk` : c < DAWN ? `Night, ${to(DAWN)} to dawn` : `Morning, ${to(1)} to noon`; }

  // The needle shows what is wanted of what could be made; full is five sixths of the way round and the rest is red.
  powerTo() { const h = this.G.hud, cap = h.cap ?? h.made + (h.want <= h.made + 1 ? this.spare() || 0 : 0); return h.want < .5 && cap < .5 ? 0 : Math.min(FULL - .02, h.want / Math.max(.5, cap)); }
  spare() { const t = performance.now(); if (t - (this.sp0 || 0) > 2000) { this.sp0 = t; this.sp1 = Math.max(0, ...this.G.e.json(5).power.map(q => q[0])) * .25; } return this.sp1; }
  power(t, dt) {
    const G = this.G, h = G.hud, c = $('power'), n = this.nd, to = this.powerTo(), over = to > 1.005; for (let s = Math.min(.05, dt); s > 0; s -= .008) { const d = Math.min(.008, s); n.v += ((to - n.x) * 90 - n.v * 11) * d; n.x += n.v * d; } if (n.x < 0) { n.x = 0; n.v *= -.3; } if (this.calm) { n.x = to; n.v = 0; }
    const none = h.made < .5 && h.want < .5 && !(h.cap > .5), beat = over && !this.calm ? .5 + .5 * Math.sin(t / 1000 * TAU) : 0, words = none ? '' : watts(h.made), st = h.store?.[1] > 0 ? h.store[0] / h.store[1] : -1, s = [n.x.toFixed(4), words, over, beat.toFixed(2), st.toFixed(2)].join(); if (s === this.gsig.power && !c.stale) return; this.gsig.power = s;
    const R = 46, g = open(c, 92, this.size); c.stale = false; g.clearRect(-R, -R, 2 * R, 2 * R); stamp(g, plate('power', 92, this.size, g => { enamel(g, R - 5); rim(g, R, 5); g.strokeStyle = '#d5c7a2'; ring(g, 34, 3.4, LOW, LOW + SPAN); g.strokeStyle = RED; ring(g, 34, 3.4, LOW + SPAN / FULL, LOW + SPAN); for (let i = 0; i <= 12; i++) { const a = LOW + SPAN * i / 12, S = Math.sin(a), K = -Math.cos(a), q = i % 5 ? 29.6 : 27; g.strokeStyle = i > 10 ? RED : INK; g.lineWidth = i % 5 ? .8 : 1.5; g.beginPath(); g.moveTo(S * q, K * q); g.lineTo(S * 32.2, K * 32.2); g.stroke(); } }), R);
    if (over) { g.globalAlpha = .35 + .65 * beat; g.strokeStyle = RED; ring(g, R - 3.4, 3); g.globalAlpha = 1; } if (st >= 0) { g.strokeStyle = '#d5c7a2'; ring(g, 38.4, 2.2, LOW, LOW + SPAN); g.strokeStyle = '#5f8fc4'; ring(g, 38.4, 2.2, LOW, LOW + SPAN * Math.max(.004, st)); }
    g.textAlign = 'center'; g.fillStyle = over ? RED : INK; if (none) { g.font = '500 14px Jost'; g.fillText('–', 0, 22); } else { const [v, u] = words.split(' '); g.font = '600 14.5px Jost'; g.fillText(v, 0, 21.5); g.font = '500 9.5px Jost'; g.fillStyle = over ? RED : '#5c6670'; g.fillText(u, 0, 31.5); }
    g.save(); g.rotate(LOW + SPAN * Math.min(1.02, n.x / FULL)); g.shadowColor = '#1a232c66'; g.shadowBlur = 2; g.shadowOffsetY = 1.2; g.fillStyle = over ? RED : STEEL; g.beginPath(); g.moveTo(-2.3, 0); g.lineTo(-.5, -30.5); g.lineTo(.5, -30.5); g.lineTo(2.3, 0); g.lineTo(1.7, 8.5); g.lineTo(-1.7, 8.5); g.closePath(); g.fill(); g.restore(); hub(g);
  }

  moon() {
    const h = this.G.hud, c = $('moon'), f = h.stage < 6 ? this.arkPart() : 0, s = h.stage + ':' + f.toFixed(3); if (s === this.gsig.moon && !c.stale) return; this.gsig.moon = s; const R = 40, g = open(c, 80, this.size); c.stale = false; g.clearRect(-R, -R, 2 * R, 2 * R);
    stamp(g, plate('moon', 80, this.size, g => { enamel(g, R - 5); rim(g, R, 5); g.fillStyle = '#26394f'; g.beginPath(); g.arc(0, 0, 21.5, 0, TAU); g.fill(); g.strokeStyle = '#5f4517'; ring(g, 21.5, .8); g.fillStyle = '#e8dfc8'; for (const [x, y, r] of [[-15, -8, .8], [13, -13, .9], [-12, 12, .7], [15, 9, .8], [-2, -18, .7], [4, 17, .6]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }), R);
    // The Moon is nearer with every stage.
    const r = 9.5 + h.stage * 1.75, q = g.createRadialGradient(-r * .35, -r * .4, 0, 0, 0, r); q.addColorStop(0, '#fffdf2'); q.addColorStop(.75, '#e6dcc3'); q.addColorStop(1, '#b9ad8f'); g.save(); g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.clip(); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = '#8f8468'; g.lineWidth = .9; g.beginPath(); g.moveTo(r * .5, -r * .86); g.lineTo(r * .74, -r * .42); g.lineTo(r * .6, -r * .1); g.lineTo(r * .98, r * .2); g.stroke(); g.restore();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .05, b = (i + 1) * TAU / 6 - .05; g.strokeStyle = '#d5c7a2'; ring(g, 28.4, 6, a, b); if (i < h.stage) { g.strokeStyle = BRASS; ring(g, 28.4, 6, a, b); g.strokeStyle = '#f3d995'; ring(g, 29.8, 1.4, a + .03, b - .03); } else if (i === h.stage && f > 0) { g.strokeStyle = STEEL; ring(g, 28.4, 6, a, a + (b - a) * f); } }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 15px Federo'; g.fillStyle = '#22303f'; g.fillText(h.stage < 6 ? ROM[h.stage] : '!', 0, 1);
  }
  gaugeWords() {
    this.calm = this.still(); const G = this.G, h = G.hud, f = h.stage < 6 ? this.arkPart() : 0, cap = h.cap; $('mini').dataset.tip = `Chart|${this.dayWords(h)}.`; $('power').dataset.tip = 'Power|' + (h.made < .5 && h.want < .5 && !(cap > .5) ? 'Nothing makes or wants power yet.' : `${watts(h.made)} made, ${watts(h.want)} wanted${cap ? `, ${watts(cap)} possible` : ''}.` + (h.store?.[1] > 0 ? ` Accumulators ${Math.round(h.store[0] / h.store[1] * 100)}% full.` : '') + (h.want > h.made * 1.02 ? ' Machines run slow.' : ''));
    const n = h.ships || 0; $('moon').dataset.tip = `${G.d.ships?.[n] || `Ship ${n + 1}`}|` + (h.stage < 6 ? `${G.d.stages[h.stage].name}, ${Math.floor(f * 100)}% of its parts.` : 'Ready to leave.') + (n ? ` ${n} away.` : '');
  }
  // Every frame. The dials only redraw when something on them has moved.
  gaugeFrame(t, dt) {
    const G = this.G, got = this.got; if (this.open && document.querySelector('#panels .wide')) return; const me = G.me, s = me ? me.x.toFixed(2) + me.z.toFixed(2) + me.yaw.toFixed(2) : ''; if (!this.mark ? s !== this.gsig.mini || t - (this.miniT || 0) > 400 : s !== this.gsig.mini || t - (this.miniT || 0) > 60) { if (t - (this.miniT || 0) > 30) { this.gsig.mini = s; this.miniT = t; this.mini(t); } } if (got?.has('power')) this.power(t, dt); if (got?.has('moon')) this.moon();
  }
};
