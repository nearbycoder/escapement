import { $, el, fmt, watts } from './util.js';
import { Air } from './air.js';
import { Notices } from './notices.js';
import { Goals, GOAL } from './goals.js';
import { Study } from './study.js';
import { Gauges } from './gauges.js';
import { Tips } from './tips.js';
// What floats over the world: the hotbar, the crafting queue, and when each instrument is first worth showing. The goal card, the
// research pill, the dials, notices, tips and what flies about have a file each.
const FACES = { bar: '#bar', study: '#study', power: '#power', moon: '#moon' }, STAGGER = 110;
export const Hud = Base => class extends Tips(Gauges(Study(Goals(Notices(Air(Base)))))) {
  barMake() {
    const G = this.G, b = $('bar'); this.airMake(); this.noticeMake(); this.goalMake(); this.studyMake(); this.gaugeMake(); this.got = new Set(); b.textContent = '';
    for (let i = 0; i < 10; i++) { const s = el('button', 'slot'); s.type = 'button'; s.append(el('u', '', (i + 1) % 10)); s.oncontextmenu = () => { if (G.bar[i]) { G.bar[i] = 0; this.bar(); G.emit('ui', { what: 'drop', name: 'bar' }); } }; s.f = () => G.bar[i] ? G.hold(G.bar[i]) : this.say('Point at something in your pack and press a number'); b.append(s); }
  }
  reset() { this.goalReset(); this.studyReset(); this.gaugeReset(); this.noticeReset(); this.airReset(); this.inv = null; this.lifted = null; super.reset(); this.earn(true); }
  // A count waits for the thing it counts: what is still in the air is not in the slot yet.
  bar() { for (const s of $('bar').children) s.sig = ''; this.barDraw(); }
  barDraw() {
    const G = this.G; [...$('bar').children].forEach((s, j) => { const i = G.bar[j], n = i ? Math.max(0, G.has(i) - (this.owed[i] || 0)) : 0, sig = i + ':' + n + ':' + (i && i === G.sel); if (s.sig === sig) return; const more = s.at === i && n > s.n; s.sig = sig; s.at = i; s.n = n; this.fill(s, i, i ? n : null, { c: (i && i === G.sel ? 'on ' : '') + (i && !n ? 'zero' : ''), f: s.f, say: i ? `${G.item(i).name}, ${n}` : 'Empty' }); if (more) this.bump(s.pic); });
  }
  crafted(i) { const G = this.G; if (G.item(i).class && !G.bar.includes(i)) { const e = G.bar.indexOf(0); if (e >= 0) { G.bar[e] = i; this.bar(); } } }

  // ---- The cockpit comes together as it becomes useful. A game that is further on starts with everything it has earned.
  earn(quiet) {
    const G = this.G, h = G.hud, w = G.d.goals, past = (what, arg) => { const i = w.findIndex(g => g.what === what && g.arg === arg); return i >= 0 && h.goal >= i; }, all = G.visit || h.goal >= 19 || h.ndone > 4, hands = all || h.inv.length > 0 || h.built > 0, home = all || h.built > 0, steam = all || past(GOAL.PLACED, 140) || h.made > 0 || h.want > 0, lab = all || h.labs > 0 || h.queue.length > 0 || h.ndone > 0;
    if (this.era2 === undefined || quiet) this.era2 = !!G.e.json(4)[G.d.techs.findIndex(t => t.key === 'green_dial')]?.[1]; const on = { bar: hands, pack: hands, chart: home, help: home, menu: home, power: steam, tree: lab || past(GOAL.PLACED, 134), study: lab, ledger: lab, prints: h.bp > 0, moon: G.visit || h.stage > 0 || h.cradle > 0 || this.era2 }; let n = 0;
    for (const k in on) { const e = document.querySelector(FACES[k] || `#tools [data-tool=${k}]`); if (!e) continue; if (quiet) { this.got.delete(k); e.classList.remove('come'); } if (on[k] && !this.got.has(k)) { this.got.add(k); e.classList.remove('yet'); if (!quiet) { e.style.animationDelay = n * STAGGER + 'ms'; e.classList.add('come'); setTimeout(() => { if (k !== 'study' || !$('study').hidden) G.emit('ui', { what: 'drop', name: 'hud' }); }, 200 + n++ * STAGGER); setTimeout(() => { e.classList.remove('come'); e.style.animationDelay = ''; }, 1500); } if (k === 'study') this.studyKey = null; } else if (!on[k] && !this.got.has(k)) e.classList.add('yet'); }
  }

  // ---- Ten times a second
  tick(t) {
    const G = this.G, h = G.hud; this.sync(); this.earn(); this.barDraw(); this.live?.(); if (h.offer.length && !this.later && this.open !== 'alts') this.show('alts');
    this.goalTick(t); this.studyTick(t); this.jobs(h.jobs); this.chartFresh(t); this.noticeTick(t); if (t - (this.slowT || 0) > 1000) { this.slowT = t; this.alarmTick(t); } if (t - (this.wordT || 0) > 450) { this.wordT = t; this.gaugeWords(); } this.hintDraw(t); this.hoverWorld(t);
  }
  // What is being made by hand, in the lower left corner. Rows are changed in place, so a ring never starts again.
  jobs(jobs) {
    const G = this.G, b = $('jobs'), show = jobs.slice(0, 5); while (b.children.length > show.length) b.lastChild.remove(); show.forEach(([r, n], i) => {
      const o = G.d.recipes[r].out[0]; let e = b.children[i]; if (!e) { e = el('button'); e.type = 'button'; const k = el('span', 'ring'), s = el('span'); s.append(this.ic(0)); k.append(s); e.append(k, el('b', 'num'), el('span')); b.append(e); } if (e.r !== r) { e.r = r; const c = e.querySelector('.ic'); c.style.setProperty('--c', o[0] % 16); c.style.setProperty('--r', o[0] / 16 | 0); e.lastChild.textContent = G.item(o[0]).name; e.dataset.tip = `${G.item(o[0]).name}|Click to cancel. The parts come back.`; e.firstChild.style.setProperty('--p', 0); } const s = String(n * o[1]); if (e.children[1].textContent !== s) e.children[1].textContent = s; e.onclick = () => { G.do(11, i); G.refreshSoon = true; this.hover(null); G.emit('ui', { what: 'click', name: 'cancel' }); };
    }); if (show[0]) b.firstChild.firstChild.style.setProperty('--p', jobs[0][2] * 100); const more = jobs.length - show.length; if (more !== b.more) { b.more = more; b.dataset.more = more > 0 ? `and ${more} more` : ''; }
  }
  // Keys that help with what is in hand, or a sentence that stays a moment.
  say(t) { this.sayText = t; this.sayT = performance.now() + 2200 + t.length * 24; this.sayN = (this.sayN || 0) + 1; }
  hintDraw(t) {
    const G = this.G, K = a => G.keyName?.(a) || ''; let k = ''; if (t < this.sayT) k = 'say:' + this.sayN; else if (G.sel) k = 'sel' + G.sel; else if (G.tool) k = G.tool; else if (G.hud.ghosts) k = 'g' + G.hud.ghosts; if (k === this.sig.hint) return; this.sig.hint = k; const h = $('hint'); h.textContent = ''; $('hud').classList.toggle('told', !!k); if (!k) return; const d = el('div'), add = (a, b) => { const s = el('span'); if (a) s.append(el('kbd', '', a)); s.append(b); d.append(s); };
    if (k.startsWith('say:')) { add('', this.sayText); d.className = 'said'; } else if (G.sel) { const c = G.item(G.sel).class; add('', G.item(G.sel).name); add(K('turn'), 'turn'); if (c < 3) add('', 'drag to draw'); else if (c === 19) add('', 'drag for a row'); add(K('pick'), 'put away'); } else if (G.tool === 'cut') { add('', 'Drag a box to take apart'); add(K('pick'), 'stop'); } else if (G.tool === 'copy') { add('', 'Drag a box to copy'); add(K('pick'), 'stop'); } else if (G.tool === 'paste') { add('', 'Click to paste'); add(K('turn'), 'turn'); add(K('sweep'), 'mirror'); add(K('pick'), 'stop'); } else if (G.tool === 'move') { add('', 'Click a machine to move it, or drag a box'); add(K('pick'), 'stop'); } else if (G.tool === 'carry') { add('', 'Click to set it down'); add(K('turn'), 'turn'); add(K('pick'), 'put it back'); } else if (G.hud.ghosts) add('', `${G.hud.ghosts} ${G.hud.ghosts === 1 ? 'ghost waits' : 'ghosts wait'}. Walk near with the parts.`); h.append(d);
  }

  // ---- Every frame
  frame(t, box) {
    const G = this.G, dt = Math.min(.1, (t - (this.lastF || t)) / 1000); this.lastF = t; if (this.hovEl && !this.hovEl.isConnected) this.hover(null); this.airFrame(t); this.pinFrame(t, dt); this.gaugeFrame(t, dt); if (this.tipAt === 'world' && !$('tip').hidden) this.place();
    let b = this.boxEl; if (box) { b ??= this.boxEl = $('hud').appendChild(Object.assign(el('div'), { id: 'dragbox' })); const k = this.size, x0 = Math.min(box[0], G.tx), y0 = Math.min(box[1], G.ty), x1 = Math.max(box[0], G.tx) + 1, y1 = Math.max(box[1], G.ty) + 1, q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(c => G.r.project(c[0], 0, c[1]).map(v => v / k)), xs = q.map(c => c[0]), ys = q.map(c => c[1]), L = Math.min(...xs), Tt = Math.min(...ys), cut = G.tool === 'cut'; b.className = cut ? 'cut' : ''; b.style.cssText = `left:${L}px;top:${Tt}px;width:${Math.max(...xs) - L}px;height:${Math.max(...ys) - Tt}px;clip-path:polygon(${q.map(c => `${c[0] - L}px ${c[1] - Tt}px`).join()})`; const w = x1 - x0, h = y1 - y0, s = `${w} by ${h}`; if (b.s !== s) b.s = b.dataset.n = s; } else if (b) { b.remove(); this.boxEl = null; }
  }
};

// ---- What the factory announces, in words
export function wireNotices(G) {
  const ui = () => G.ui, item = i => G.item(i); let hops = false; // once things hop into the pack, that is when they count
  G.on('mined', e => { if (!hops) ui().tally(e.a, e.b); }); G.on('popped', e => { if (hops) ui().tally(e.a, e.b); hops = true; }); G.on('crafted', e => { ui().gain(e.a, e.b); ui().crafted(e.a); });
  G.on('researched', e => ui().researched(e.a)); G.on('staged', e => { const s = G.d.stages[e.a - 1]; ui().toast(`${s.name} is finished`, G.hud.ships ? e.a < 6 ? `${6 - e.a} more and ${G.d.ships[G.hud.ships] || 'the next ship'} can leave.` : `${G.d.ships[G.hud.ships] || 'The next ship'} is ready. Open the Cradle when you are.` : e.a < 6 ? `Era ${e.a + 2} research is open.` : 'The Ark is ready. Open the Cradle when you are.', 199); ui().tree.dirty = true; }); G.on('goal', e => ui().goalDone(e.a));
  G.on('feat', e => { const f = G.d.feats[e.a]; ui().toast(f.name, 'Complication earned. ' + f.hint, 0, 0, 'feat', () => { ui().ledTab = 3; ui().show('ledger'); }); });
  G.on('moonfall', () => ui().toast('Moonfall', G.hud.ndone && G.hud.queue[0] !== undefined ? 'Walk over the shards. Each one also counts as a dial in what you are studying.' : 'Shards are coming down. Walk over them.', 10)); G.on('shard', e => ui().tally(e.a || 10, e.b || 1)); G.on('first', e => ui().first(e.a, e));
  G.on('best', e => ui().toast('Your best yet', `${e.a ? item(e.a).name + 's' : 'Power'}, ${e.a ? fmt(e.b) + ' a minute' : watts(e.b)}`, e.a || 140, 0, 'best')); G.on('built_ship', e => ui().toast(`${G.d.ships?.[e.a - 1] || 'Ship ' + e.a} is away`, 'The whole works runs a tenth faster.', 199));
  G.on('core', () => ui().toast('A memory core', 'It holds another way to make something. Click to decode it.', 67, 0, '', () => { if (G.has(67)) ui().decode(); })); G.on('full', () => ui().say('Your pack is full')); G.on('stalled', e => ui().say(`Stopped crafting. Not enough ${item(e.b)?.name || 'parts'}.`));
  G.on('alternate', e => ui().toast('Alternate learned', G.d.recipes[e.a].name, G.d.recipes[e.a].out[0]?.[0])); G.on('removed', e => ui().lift(e)); G.on('taken', e => { ui().took(e); ui().quickSeen = (ui().quickSeen || 0) + 1; }); G.on('fed', e => ui().fed(e)); G.on('hold', () => ui().hover(null));
}
