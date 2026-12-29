import { el } from './util.js';
import { G } from './state.js';
import { ASSETS } from './load.js';
// The guide: short answers to the questions people ask, each with a picture taken in the game (tools/guide.mjs takes them).
// {name} prints the key for an action, {#id} an item with its picture, {hold} the button that gathers.
const TOPICS = [
  ['First steps', [
    ['begin', 'What do I do first?', ['Walk to a dead kelp tree with {up} {left} {down} {right}. {hold} on it for driftwood, then on a boulder for stone.', 'The card at the top left always holds the next thing worth doing. The brass marker points at it.'], 'start begin move walk wood tree goal lost'],
    ['gather', 'How do I gather and mine?', ['{hold} on a tree, a boulder, ore or a wreck, from close by. Ore never runs out: richer ground only digs faster.', 'Hands are slow on purpose. A {#119} on the ore patch is the first thing worth making.'], 'mine dig harvest chop rock ore wood stone hand'],
    ['craft', 'How do I make things by hand?', ['Press {pack}. Click something under Craft by hand to make one, with Shift for five, with Ctrl for all you can.', 'Parts that are missing are made first, if you carry what they need. Plates are the exception: those come out of a furnace.'], 'craft make build recipe pack inventory'],
    ['place', 'How do I put something down, and take it up again?', ['Click it in the pack or press its number, then click the ground. {turn} turns it, before or after. {pick} takes a copy of whatever is under the cursor into your hand.', '{undo} undoes. {hold} on a building takes it apart and gives everything back.'], 'build place rotate turn remove delete dismantle undo wrong hotbar'],
    ['smelt', 'How do I get iron plates?', ['Put down a {#123}, click it, and give it nodules and something that burns: driftwood, then coal.', 'Better: point a {#119} at the furnace and it feeds itself.'], 'furnace smelt plate iron copper fuel coal burn'],
  ]],
  ['Belts and arms', [
    ['belts', 'How do belts work?', ['Hold the button and drag to draw one. A belt carries two lanes, left and right, and each lane is its own line of things.', 'A belt that joins from the side fills only the near lane. Two materials can share one belt this way, one to a lane.'], 'belt lane conveyor drag draw transport'],
    ['arms', 'Which way does an inserter face?', ['An arm picks up behind and puts down in front. It drops on the far lane of a belt.', 'The {#107} winds itself and needs no power. The others do.'], 'inserter arm pick drop direction lane feed'],
    ['cross', 'How do I get one belt past another?', ['Put a {#103} entrance before the gap and an exit after it, up to five tiles apart. Anything may stand between them.', 'A {#106} shares one belt between every belt that leads away from it.'], 'tunnel cross under underground splitter share split'],
    ['stuck', 'Why has my belt stopped?', ['Something at the end of it is full, or takes only one of the two things on it. Follow it to the end: the last machine tells you.', 'Hold {sweep} and walk along a belt to pick up what is in the way.'], 'jam stop blocked mixed full stuck clear sweep'],
  ]],
  ['Machines', [
    ['lights', 'Why is this machine not working?', ['Look at its lamp. Green works, amber waits for parts, blue is full, orange is short of power, red needs you.', 'Point at it to see what it is missing. The ledger ({ledger}) lists every shortage in one place.'], 'lamp status idle not working stopped amber red missing broken'],
    ['ratio', 'How many machines do I need?', ['Open one: it says what it makes and needs a minute at full speed. Divide what you want by what one makes.', 'When unsure, build one more of whatever is waiting. Nothing you build is wasted.'], 'ratio rate minute speed enough calculate amount'],
    ['fill', 'What is the quick way to fill and empty machines?', ['Ctrl and click a machine: it gives you what is ready, or takes what it needs from your pack.', 'Shift and right click copies its settings. Shift and left click puts them on another.'], 'fill take empty ctrl shift copy settings recipe quick'],
    ['jewels', 'How do I make a machine faster?', ['Regulators run it past its limit, for power. Jewels sit in its settings: {#43} for speed, {#44} for thrift, {#45} for free output.', 'A {#147} beats time for every machine within four tiles.'], 'jewel regulator metronome speed overclock faster ruby module beacon'],
  ]],
  ['Power', [
    ['steam', 'How do I make electricity?', ['A {#135} on the edge of a brine pool, a pipe to a {#139}, and a {#140} behind it. Burn coal in the boiler.', 'One pump serves a whole power station. One boiler feeds two engines.'], 'power electricity steam boiler engine pump water pipe generator'],
    ['poles', 'How does power reach a machine?', ['Poles join by themselves when they are close enough. Every machine inside a pole’s square is powered.', 'Drag to set a row of them at full reach.'], 'pole wire connect range power grid'],
    ['low', 'Everything is slow. Why?', ['You are using more power than you make, so every machine gets a share. The small dial beside the chart shows both.', 'Add engines, or panels for the day and {#142} for the night. Boilers out of coal look the same from far away.'], 'slow low power brownout dial satisfaction shortage'],
    ['pipes', 'Why is a pipe full of the wrong thing?', ['A run of pipes holds one fluid. Two that touch become one run.', 'Open anything on it and drain the pipes, then keep a tile of space between runs. A {#137} passes under what is in the way.'], 'pipe fluid wrong drain mix oil water tank'],
  ]],
  ['Going further', [
    ['study', 'How does research work?', ['Press {tree} and choose. An {#134} reads dials: seven colours, one for each era. Bring them by belt, and let observatories pass them on through inserters.', 'You can line up several and they are studied in turn.'], 'research study dial observatory lab tree tech science era'],
    ['ark', 'What is the Ark for?', ['Leaving. It is built in six stages on a {#150}. From the third era on, each stage finished opens the next ring of research.', 'Belts and arms can load the Cradle directly.'], 'ark rocket win end stage cradle launch goal'],
    ['oil', 'What do I do with oil?', ['A {#122} on a black seep lifts crude. A {#130} splits it into naphtha and residue. Use both, or it fills up with one and stops.', 'Cracking turns spare residue into naphtha, and ends the problem.'], 'oil crude refinery naphtha residue seep pumpjack plastic chemical'],
    ['wrecks', 'What is inside the wrecks?', ['Parts, and a {#67}. Decode it from the pack and it offers three better ways to make something. Keep one.', 'The others go back in the pool for next time.'], 'wreck ship salvage core memory alternate recipe'],
    ['prints', 'Can I copy a part of my works?', ['After the Drafting Table: {copy} and drag a box, {paste} to put it down, {turn} to turn it. Missing pieces are left as ghosts that build themselves as you walk by with the parts.', '{prints} keeps them, and turns each into a line of text you can send to a friend.'], 'blueprint copy paste ghost share plan'],
    ['drones', 'How do couriers work?', ['Put {#118} in a {#117}. They carry from supply chests to demand chests within 28 tiles.', 'Tell a demand chest what it should hold, and stop thinking about it.'], 'drone courier port supply demand chest fly logistics'],
  ]],
  ['The game itself', [
    ['lose', 'Can I lose?', ['No. The Moon takes its time, nothing attacks, nothing breaks and nothing decays. Taking things apart gives everything back.'], 'lose die enemy danger time limit fail moon fall'],
    ['saves', 'Where are my saves?', ['In this browser, on this computer. The works save themselves every minute and whenever you close the page, and keep three earlier copies ten minutes of play apart.', 'Clearing the browser’s data clears them too. Export to a file from the pause room to keep one safe or move it to another computer.'], 'save load export import file lost backup autosave copy'],
    ['away', 'Do the works run while I am gone?', ['While the page is open in another tab, yes. When you come back you are told what was made.', 'With the page closed they wait for you.'], 'background away hidden tab idle offline'],
    ['keys', 'Can I change the keys?', ['Yes: Keys, in the pause room (Esc). Hints everywhere follow what you choose, and the letters are the ones printed on your keyboard.'], 'keys rebind remap keyboard azerty layout controls left hand'],
  ]],
];
const ALL = TOPICS.flatMap(([t, l]) => l.map(q => ({ topic: t, id: q[0], q: q[1], a: q[2], words: (q[1] + ' ' + q[2].join(' ') + ' ' + q[3]).toLowerCase() })));
const plain = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !['how', 'do', 'does', 'the', 'is', 'my', 'to', 'can', 'what', 'why', 'of', 'in', 'it', 'an', 'get', 'are', 'and', 'for', 'with', 'this', 'where'].includes(w));
const root = w => w.replace(/(ing|ies|es|s|ed)$/, '');
export function find(text) { const w = plain(text).map(root).filter(Boolean); if (!w.length) return []; return ALL.map(e => { let n = 0; for (const x of w) { if (e.q.toLowerCase().includes(x)) n += 3; else if (e.words.includes(x)) n += 1; else n -= .8; } return [n, e]; }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]); }

// Text with keys and things in it.
function write(ui, text) { const p = el('p'), hold = () => `Hold the ${G.opt('hand', 'right')} mouse button`; for (const s of text.split(/(\{[^}]+\})/)) { const k = /^\{(#?)(.+)\}$/.exec(s); if (!k) { p.append(s); continue; } if (k[2] === 'hold') p.append(hold()); else if (k[1]) { const b = el('span', 'thing'), i = +k[2]; b.append(ui.ic(i), G.item(i).name); b.dataset.i = i; p.append(b); } else p.append(el('kbd', '', G.keyName(k[2]))); } return p; }
const PICTURES = new Set('begin gather craft place smelt belts arms cross stuck lights ratio fill jewels steam poles low pipes study ark oil wrecks prints drones lose saves keys'.split(' '));
let last = 'begin';
export function guide(ui, o, at) {
  o.classList.add('guide'); const side = el('div', 'ask'), list = el('div', 'list'), out = el('article'), s = el('input'); s.type = 'search'; s.placeholder = 'Ask about anything'; s.setAttribute('aria-label', 'Search the guide'); side.append(s, list); o.append(side, out);
  const open = id => { const e = ALL.find(x => x.id === id); if (!e) return; last = id; out.textContent = ''; const f = el('figure'), i = new Image(); i.alt = ''; i.decoding = 'async'; i.onerror = () => f.remove(); if (PICTURES.has(id)) { i.src = `${ASSETS}guide/${id}.webp`; f.append(i); out.append(f); } out.append(el('h3', '', e.q), ...e.a.map(t => write(ui, t))); out.scrollTop = 0; for (const b of list.querySelectorAll('button')) b.setAttribute('aria-current', b.id_ === id); };
  const thing = i => { const t = G.item(i); out.textContent = ''; const h = el('h3', 'big'); h.append(ui.ic(i), t.name); out.append(h, el('p', '', t.desc)); const known = G.playing ? new Set(G.e.json(7).map(x => x[0])) : null; let n = 0; G.d.recipes.forEach((r, ri) => { if (!r.out.some(x => x[0] === i) || r.alt || r.key === 'none' || n++ > 2) return; const d = el('div', 'way'); d.append(el('small', '', known && !known.has(ri) ? `${r.name}, ${r.secs} seconds. Not learned yet.` : `${r.name}, ${r.secs} seconds`), ui.eq(ri)); out.append(d); }); for (const b of list.querySelectorAll('button')) b.setAttribute('aria-current', b.id_ === i); };
  const row = (t, id, f, icon) => { const b = el('button', '', ''); b.type = 'button'; b.id_ = id; if (icon) b.append(ui.ic(icon)); b.append(el('span', '', t)); b.onclick = () => { G.emit('ui', { what: 'tab', name: t }); f(); }; list.append(b); return b; };
  const fill = () => {
    list.textContent = ''; const v = s.value.trim(); if (!v) { for (const [t, l] of TOPICS) { list.append(el('p', 'sec', t)); for (const q of l) row(q[1], q[0], () => open(q[0])); } open(last); return; }
    const hit = find(v).slice(0, 8), low = v.toLowerCase(), things = v.length > 1 ? G.d.items.filter(i => i.key && i.name.toLowerCase().includes(low)).sort((a, b) => a.name.toLowerCase().indexOf(low) - b.name.toLowerCase().indexOf(low)).slice(0, 6) : []; if (hit.length) list.append(el('p', 'sec', 'Answers')); for (const e of hit) row(e.q, e.id, () => open(e.id)); if (things.length) list.append(el('p', 'sec', 'Things')); for (const t of things) row(t.name, t.id, () => thing(t.id), t.id);
    const exact = things.find(t => t.name.toLowerCase() === low); if (exact) thing(exact.id); else if (hit.length) { const keep = last; open(hit[0].id); last = keep; } else if (things.length) thing(things[0].id); else { list.append(el('p', 'note', 'Nothing on that. Try the name of a thing, such as boiler or splitter.')); out.textContent = ''; }
  };
  s.oninput = fill; s.onkeydown = e => { if (e.key === 'Enter') { const b = [...list.querySelectorAll('button')]; b[(b.findIndex(x => x.getAttribute('aria-current') === 'true') + 1) % b.length]?.click(); } e.stopPropagation(); if (e.key === 'Escape') { if (s.value) { s.value = ''; fill(); } else ui.closeAll(); } }; if (at) last = at; fill();
}
