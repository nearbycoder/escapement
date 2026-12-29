import { el } from './util.js';
import { G } from './state.js';
// Controls made of enamel and brass. Each takes where it starts and what to call when it moves; none knows what it is for.
// A lever: a brass knob that throws across an enamel slot.
export function lever(label, on, f) { const b = el('button', 'lever'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', label); b.set = v => { on = v; b.setAttribute('aria-checked', v); }; b.set(!!on); b.onclick = () => { b.set(!on); G.emit('ui', { what: 'toggle', name: label, on }); f(on); }; b.append(el('i')); return b; }
// A slider: a graduated slot and a screw-headed knob. `say` writes the value beside it; a tick sounds at each step that is crossed.
export function slider(label, v, f, { min = 0, max = 1, step = .05, say = x => Math.round(x * 100) + '%', done } = {}) {
  const w = el('div', 'slider'), i = el('input'), o = el('b', 'num'); i.type = 'range'; Object.assign(i, { min, max, step }); i.value = v; i.setAttribute('aria-label', label); let last = i.value; const paint = () => { i.style.setProperty('--v', (i.value - min) / (max - min)); o.textContent = say(+i.value); i.setAttribute('aria-valuetext', o.textContent); };
  i.oninput = () => { paint(); if (i.value !== last) { last = i.value; G.emit('ui', { what: 'tick', name: label, value: +i.value }); f(+i.value); } }; i.onchange = () => done?.(+i.value); w.set = x => { i.value = last = x; paint(); }; w.append(i, o); paint(); return w;
}
// A row of keys, one of them down. options: [[value, words]…]
export function pickOne(label, options, v, f) { const w = el('div', 'choice'); w.setAttribute('role', 'radiogroup'); w.setAttribute('aria-label', label); const b = options.map(([x, t]) => { const q = el('button', '', t); q.type = 'button'; q.setAttribute('role', 'radio'); q.onclick = () => { if (x === v) return; w.set(x); G.emit('ui', { what: 'toggle', name: label }); f(x); }; return q; }); w.set = x => { v = x; b.forEach((q, i) => { const yes = options[i][0] === x; q.setAttribute('aria-checked', yes); q.tabIndex = yes ? 0 : -1; }); }; w.set(v); w.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; const i = options.findIndex(q => q[0] === v), n = b[(i + d + b.length) % b.length]; n.click(); n.focus(); e.preventDefault(); e.stopPropagation(); }; w.append(...b); return w; }
// One setting: its name, a few words if they help, and the control.
export function setting(name, control, words) { const r = el('div', 'setting'), t = el('div'); t.append(el('span', '', name)); if (words) t.append(el('small', '', words)); r.append(t, control); r.words = t; return r; }
