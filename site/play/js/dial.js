// Instruments for the windows: an enamel dial whose blued hand sweeps one turn per craft, and a needle gauge on a graduated arc.
// Faces are painted once a size and kept; only the hands are drawn again, and only when they have moved.
const TAU = Math.PI * 2, faces = new Map(), K = () => Math.min(2, devicePixelRatio || 1);
const plate = (k, s, paint) => { if (!faces.has(k)) { const c = document.createElement('canvas'), d = K(); c.width = c.height = Math.round(s * d); const g = c.getContext('2d'); g.scale(d, d); paint(g, s / 2); faces.set(k, c); } return faces.get(k); };
const ring = (g, r, R, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(R, R, r, 0, TAU); g.stroke(); };
function enamel(g, R) {
  g.save(); g.shadowColor = '#3a2a0c66'; g.shadowBlur = 5; g.shadowOffsetY = 1.5; g.fillStyle = '#8d6825'; g.beginPath(); g.arc(R, R, R - 3, 0, TAU); g.fill(); g.restore();
  const b = g.createLinearGradient(R * .3, R * .1, R * 1.7, R * 1.9); [[0, '#fbeab8'], [.25, '#cfa14a'], [.5, '#8d6825'], [.75, '#e3c278'], [1, '#7d5c1e']].forEach(q => b.addColorStop(...q)); const w = Math.max(3, R * .085); ring(g, R - 3 - w / 2, R, w, b); ring(g, R - 3, R, .8, '#5e4314'); ring(g, R - 3.6 - w, R, 1, '#6d4f1ccc');
  const r = R - 4 - w, f = g.createRadialGradient(R * .8, R * .7, r * .1, R, R, r); f.addColorStop(0, '#fffdf6'); f.addColorStop(.75, '#f8f0df'); f.addColorStop(1, '#e4d7b9'); g.fillStyle = f; g.beginPath(); g.arc(R, R, r, 0, TAU); g.fill(); return r;
}
const ticks = (g, R, r, n, big, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, m = i % big === 0; g.strokeStyle = m ? '#22303f' : '#22303f88'; g.lineWidth = m ? 1.5 : .7; const h = m ? r * .15 : r * .075; g.beginPath(); g.moveTo(R + Math.sin(a) * (r - 2), R - Math.cos(a) * (r - 2)); g.lineTo(R + Math.sin(a) * (r - 2 - h), R - Math.cos(a) * (r - 2 - h)); g.stroke(); } };
const steel = (g, r) => { const q = g.createLinearGradient(-r * .06, 0, r * .06, 0); q.addColorStop(0, '#5f8cc4'); q.addColorStop(.5, '#2c4a73'); q.addColorStop(1, '#152842'); return q; };
// A leaf hand with a ring near its tip, and a tail to balance it.
function hand(g, R, r, a, dead) {
  g.save(); g.translate(R, R); g.rotate(a); g.shadowColor = '#1a232c55'; g.shadowBlur = 2.5; g.shadowOffsetY = 1.5; g.shadowOffsetX = .5; const c = dead ? '#8a8f94' : steel(g, r), e = r * .085; g.fillStyle = c; g.strokeStyle = c;
  g.beginPath(); g.moveTo(-r * .035, 0); g.lineTo(-r * .022, -r * .5); g.lineTo(r * .022, -r * .5); g.lineTo(r * .035, 0); g.lineTo(r * .055, r * .24); g.quadraticCurveTo(0, r * .3, -r * .055, r * .24); g.closePath(); g.fill(); g.lineWidth = r * .042; g.beginPath(); g.arc(0, -r * .5 - e * .8, e, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(-r * .03, -r * .5 - e * 1.7); g.lineTo(0, -r * .86); g.lineTo(r * .03, -r * .5 - e * 1.7); g.closePath(); g.fill(); g.restore();
  const b = g.createRadialGradient(R - r * .04, R - r * .05, 0, R, R, r * .12); b.addColorStop(0, '#fdeebd'); b.addColorStop(.6, '#c89a45'); b.addColorStop(1, '#7d5c1e'); g.fillStyle = b; g.beginPath(); g.arc(R, R, r * .105, 0, TAU); g.fill();
}
const arc = (g, R, r, a, b, w, c) => { if (b - a < .002) return; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(R, R, r, a - TAU / 4, b - TAU / 4); g.stroke(); };

export class Dials {
  constructor() { this.all = new Set(); }
  new(size, kind, o) { const c = document.createElement('canvas'), d = K(); c.className = 'dial'; c.width = c.height = Math.round(size * d); c.style.width = c.style.height = size + 'px'; const q = { el: c, size, kind, a: 0, v: 0, use: 0, rate: 0, at: 0, text: '', live: true, ...o, set(o) { Object.assign(q, o); return q; } }; this.all.add(q); return q; }
  // One turn per craft. set({at 0..1 where it is, rate turns a second, use 0..1 how busy it was, text on the face, live}).
  sweep(size, o) { return this.new(size, 'sweep', o); }
  // A needle over 240 degrees. set({at 0..1, zone 0..1 where the good part ends, text}).
  needle(size, o) { return this.new(size, 'needle', { shown: 0, spd: 0, ...o }); }
  frame(dt) {
    for (const q of this.all) { if (!q.el.isConnected) { if (q.key) this.all.delete(q); continue; } const S = q.size, R = S / 2;
      if (q.kind === 'sweep') {
        // Fast works turn at a pace the eye can follow; slow ones follow the machine and never run backwards.
        if (q.live && q.rate > 2.2) q.a += 2.2 * dt; else { let e = q.at - q.a % 1; e -= Math.round(e); const r = q.live ? q.rate : 0; q.a += Math.max(q.live ? r * dt * .4 : 0, r * dt + e * Math.min(1, dt * 7)); } if (q.a < 0) q.a = 0; if (q.a > 1e4) q.a %= 1; q.v += (q.use - q.v) * Math.min(1, dt * 4);
        const key = q.a.toFixed(4) + q.v.toFixed(3) + q.text + q.live; if (key === q.key) continue; q.key = key; const g = q.el.getContext('2d'), d = K(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, q.el.width, q.el.height); let r = 0; g.drawImage(plate('s' + S, S, (g, R) => { const r = enamel(g, R); ticks(g, R, r, 60, 5, 0, TAU); ring(g, r * .7, R, r * .055, '#e3d6b4'); g.fillStyle = '#b03d27'; g.beginPath(); g.moveTo(R - r * .07, R - r + 1.5); g.lineTo(R + r * .07, R - r + 1.5); g.lineTo(R, R - r * .84); g.fill(); }), 0, 0); r = R - 4 - Math.max(3, R * .085); g.scale(d, d);
        arc(g, R, r * .7, 0, q.v * TAU, r * .055, q.v > .9 ? '#3f7d58' : q.v > .5 ? '#c98a1f' : '#b03d27'); if (q.text) { g.fillStyle = '#5c6670'; g.font = `500 ${Math.max(9.5, r * .23)}px Jost`; g.textAlign = 'center'; g.fillText(q.text, R, R + r * .5); } hand(g, R, r, q.a % 1 * TAU, !q.live);
      } else {
        // A needle with some weight: it overshoots a little and settles.
        const to = Math.max(0, Math.min(1.04, q.at)); for (let i = 0; i < 2; i++) { const h = dt / 2; q.spd += ((to - q.shown) * 90 - q.spd * 11) * h; q.shown += q.spd * h; } if (Math.abs(q.spd) < .0005 && Math.abs(to - q.shown) < .0005) { q.spd = 0; q.shown = to; }
        const key = q.shown.toFixed(4) + q.text + q.zone + q.red; if (key === q.key) continue; q.key = key; const g = q.el.getContext('2d'), d = K(), A = TAU / 3; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, q.el.width, q.el.height); g.drawImage(plate('n' + S, S, (g, R) => { const r = enamel(g, R); ticks(g, R, r, 50, 5, -A, A); }), 0, 0); const r = R - 4 - Math.max(3, R * .085); g.scale(d, d);
        const z = q.zone ?? 1; arc(g, R, r * .74, -A, -A + z * 2 * A, r * .06, '#3f7d58aa'); arc(g, R, r * .74, -A + z * 2 * A, A, r * .06, '#b03d27cc'); if (q.text) { g.fillStyle = '#22303f'; g.font = `500 ${r * .2}px Jost`; g.textAlign = 'center'; q.text.split('\n').forEach((t, i) => { g.font = `${i ? 400 : 500} ${r * (i ? .15 : .21)}px Jost`; g.fillStyle = i ? '#5c6670' : '#22303f'; g.fillText(t, R, R + r * (.5 + i * .19)); }); } hand(g, R, r, -A + q.shown * 2 * A, q.dead);
      }
    }
  }
}
