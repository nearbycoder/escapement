import { G } from './state.js';
// Every key a player can move. Each row: the name G.act runs, the words for it, the key it starts on, and its group on the Keys page.
// The player's own choices are the setting 'keys' { name: code }. Codes are places on the board. Walking and the holds keep their place, so any
// keyboard has the same shape under the left hand; everything else starts on the key that has its letter printed on it, wherever that is.
export const ACTIONS = [
  ['up', 'Walk up', 'KeyW', 'Walk'], ['left', 'Walk left', 'KeyA', 'Walk'], ['down', 'Walk down', 'KeyS', 'Walk'], ['right', 'Walk right', 'KeyD', 'Walk'],
  ['sweep', 'Gather, hold', 'KeyF', 'Hands'], ['look', 'Look up, hold', 'Space', 'Hands'], ['wind', 'Overwind, hold', 'Period', 'Hands'], ['pack', 'Pack', 'KeyE', 'Hands'],
  ['turn', 'Turn', 'KeyR', 'Build'], ['pick', 'Pick up what is under the pointer', 'KeyQ', 'Build'], ['move', 'Move', 'KeyG', 'Build'], ['cut', 'Take apart', 'KeyX', 'Build'], ['copy', 'Copy a box', 'KeyC', 'Build'], ['paste', 'Paste', 'KeyV', 'Build'], ['undo', 'Undo', 'KeyZ', 'Build'], ['redo', 'Redo', 'KeyY', 'Build'],
  ['tree', 'Research', 'KeyT', 'Read'], ['ledger', 'Ledger', 'KeyP', 'Read'], ['planner', 'Planner', 'KeyL', 'Read'], ['chart', 'Chart', 'KeyM', 'Read'], ['prints', 'Blueprints', 'KeyB', 'Read'], ['help', 'Help', 'KeyH', 'Read'], ['info', 'Recipes on machines', 'AltLeft', 'Read'], ['near', 'Closer', 'Equal', 'Read'], ['far', 'Further away', 'Minus', 'Read'],
];
const NAMES = { Space: 'Space', Escape: 'Esc', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace', AltLeft: 'Alt', AltRight: 'Alt', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', MetaLeft: 'Cmd', MetaRight: 'Cmd', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Equal: '=', Minus: '-', Backquote: '`', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/' };
const BUSY = /^(Escape|Tab|Enter|Digit\d|Meta.*|Control.*|Shift.*|F\d+|ContextMenu|Arrow.*)$/;
// What is printed on each key: asked of the browser where it will say, otherwise learnt from what is pressed, and kept.
let map = null, codes = {}, acts = {}; const seen = G.opt('layout', {});
const printed = c => (map?.get(c) || seen[c] || (/^Key/.test(c) ? c[3] : '')).toLowerCase();
function settle() {
  const own = G.opt('keys', {}), walk = new Set(ACTIONS.filter(a => a[3] === 'Walk').map(a => own[a[0]] || a[2])), by = {}, usual = {}; codes = {}; acts = {};
  for (const c of new Set([...(map?.keys() || []), ...Object.keys(seen), ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => 'Key' + l)])) { const l = printed(c); if (l) by[l] ??= c; }
  for (const [a, , c, g] of ACTIONS) { const p = /^Key/.test(c) && g !== 'Walk' ? by[c[3].toLowerCase()] : c; usual[a] = !p || (g !== 'Walk' && walk.has(p)) ? c : p; }
  for (const mine of [true, false]) for (const [a] of ACTIONS) if (!!own[a] === mine) { const c = own[a] || usual[a]; codes[a] = acts[c] ? '' : c; acts[c] ??= a; } // the player's own choices first
}
settle();
const tell = () => { settle(); G.emit('keys'); };
Promise.resolve(navigator.keyboard?.getLayoutMap?.()).then(m => { map = m || null; if (map) tell(); }).catch(() => { });
addEventListener('keydown', e => { const k = e.key?.toLowerCase(); if (map || k?.length !== 1 || k === ' ' || e.altKey || (e.shiftKey && !/\p{L}/u.test(k)) || printed(e.code) === k || NAMES[e.code] === k || /^(Digit|Numpad)/.test(e.code)) return; seen[e.code] = k; G.set('layout', seen); tell(); }, true);
G.on('setting', e => { if (e.key === 'keys') tell(); });
G.codeOf = name => codes[name] || '';
G.actionOf = code => code === 'Tab' ? 'pack' : acts[code] || '';
export const codeName = c => !c ? '' : /^(Key|Semicolon|Quote|Comma|Period|Slash|Minus|Equal|Bracket|Back)/.test(c) && printed(c).trim() ? printed(c).toUpperCase() : NAMES[c] || c.replace(/^(Key|Digit|Numpad)/, '');
G.keyName = name => codeName(codes[name]);
// Gives an action a key. A key already in use changes places with it, and the action that moved is returned; false when that key is spoken for.
G.bind = (name, code) => { if (BUSY.test(code) || !ACTIONS.some(a => a[0] === name)) return false; const own = { ...G.opt('keys', {}) }, was = codes[name], other = acts[code]; if (other === name) return ''; own[name] = code; if (other) own[other] = was; G.set('keys', own); return other || ''; };
