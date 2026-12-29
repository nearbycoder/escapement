import { G } from './state.js';
// Every key a player can move. Each row: the name G.act runs, the words for it, the key it starts on, and its group on the Keys page.
// The player's own choices are the setting 'keys' { name: code }. Codes are places on the keyboard, not letters.
export const ACTIONS = [
  ['up', 'Walk up', 'KeyW', 'Walk'], ['left', 'Walk left', 'KeyA', 'Walk'], ['down', 'Walk down', 'KeyS', 'Walk'], ['right', 'Walk right', 'KeyD', 'Walk'],
  ['work', 'Gather, hold', 'Space', 'Hands'], ['sweep', 'Sweep belts, hold', 'KeyF', 'Hands'], ['look', 'Look up, hold', 'KeyG', 'Hands'], ['pack', 'Pack', 'KeyE', 'Hands'],
  ['turn', 'Turn', 'KeyR', 'Build'], ['pick', 'Pick up what is under the cursor', 'KeyQ', 'Build'], ['cut', 'Take apart a box', 'KeyX', 'Build'], ['copy', 'Copy a box', 'KeyC', 'Build'], ['paste', 'Paste', 'KeyV', 'Build'], ['undo', 'Undo', 'KeyZ', 'Build'], ['redo', 'Redo', 'KeyY', 'Build'],
  ['tree', 'Research', 'KeyT', 'Read'], ['ledger', 'Ledger', 'KeyP', 'Read'], ['chart', 'Chart', 'KeyM', 'Read'], ['prints', 'Blueprints', 'KeyB', 'Read'], ['help', 'Help', 'KeyH', 'Read'], ['info', 'Recipes on machines', 'AltLeft', 'Read'], ['near', 'Closer', 'Equal', 'Read'], ['far', 'Further away', 'Minus', 'Read'],
];
const START = Object.fromEntries(ACTIONS.map(a => [a[0], a[2]]));
const NAMES = { Space: 'Space', Escape: 'Esc', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace', AltLeft: 'Alt', AltRight: 'Alt', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', MetaLeft: 'Cmd', MetaRight: 'Cmd', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Equal: '=', Minus: '-', Backquote: '`', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/' };
// The letters printed on this player's keys: asked of the browser where it can say, and learned from what they press where it cannot.
let map = null; const seen = G.opt('layout', {});
Promise.resolve(navigator.keyboard?.getLayoutMap?.()).then(m => { map = m || null; if (map) G.emit('keys'); }).catch(() => { });
addEventListener('keydown', e => { if (!map && e.key.length === 1 && e.key !== ' ' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && seen[e.code] !== e.key && NAMES[e.code] !== e.key && 'Key' + e.key.toUpperCase() !== e.code) { seen[e.code] = e.key; G.set('layout', seen); G.emit('keys'); } }, true);
G.codeOf = name => G.opt('keys', {})[name] || START[name] || '';
G.actionOf = code => { const own = G.opt('keys', {}); for (const [n, , c] of ACTIONS) if ((own[n] || c) === code) return n; return ''; };
export const codeName = c => { const m = map?.get(c) || seen[c]; return m && m.trim() ? m.toUpperCase() : NAMES[c] || c.replace(/^(Key|Digit|Numpad)/, ''); };
G.keyName = name => codeName(G.codeOf(name));
