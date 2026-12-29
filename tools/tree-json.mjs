// Exports research names and dial positions for the marketing page, using the game's own layout code.
import fs from 'fs'; import { Engine } from '../site/play/js/engine.js'; import { Tree } from '../site/play/js/tree.js'; import { UI } from '../site/play/js/ui.js';
const e = await Engine.load(fs.readFileSync(new URL('../site/play/escapement.wasm', import.meta.url))); e.start(1); const G = { d: e.json(0) }; const t = new Tree(G, {}); const ui = { G }; const ic = JSON.parse(fs.readFileSync(new URL('../site/assets/icons.json', import.meta.url)));
const out = { rings: t.rings.map(Math.round), R: Math.round(t.R), branches: G.d.branches, cols: ic.cols, techs: G.d.techs.map((x, i) => [x.name, x.desc, x.branch, x.era, ...t.pos[i].map(Math.round), ic.icons[x.icon] ?? 0, x.pre]) };
fs.writeFileSync(new URL('../site/assets/tree.json', import.meta.url), JSON.stringify(out)); console.log(out.techs.length, 'techs', fs.statSync(new URL('../site/assets/tree.json', import.meta.url)).size, 'bytes');
