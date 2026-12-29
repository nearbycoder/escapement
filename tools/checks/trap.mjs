// If the simulation stops itself, the game goes back a few seconds and plays on.
import { run } from './lib.mjs'; import assert from 'assert';
await run(async a => {
  const { p } = a; await a.ev(() => { ESC.begin(7); const G = ESC; G.do(90, 0); for (const i of [100, 107, 112]) G.do(90, 1, i, 60); const x = G.hud.px | 0, y = G.hud.py | 0; G.do(2, x - 9, y - 9, x + 9, y + 9); for (let i = -7; i < 7; i++) G.do(1, 100, x + i, y - 2, 1, 2); }); await p.waitForTimeout(700);
  await a.ev(() => { ESC.goodAt = -1e9; }); await p.waitForTimeout(500); const n = await a.ev(() => ESC.hud.built); assert(n > 9, 'built ' + n);
  await a.ev(() => { const e = window.was = ESC.e, o = e.tick; let k = 0; e.tick = function (...q) { if (!k++) throw new WebAssembly.RuntimeError('test trap'); return o.apply(this, q); }; }); await p.waitForFunction(() => ESC.e !== window.was && ESC.hud.built > 0, null, { timeout: 15000 }); await p.waitForTimeout(400);
  const now = await a.ev(() => [ESC.hud.built, ESC.hud.tick]); assert(now[0] === n && now[1] > 0, 'rescued ' + now); await p.waitForFunction(t => ESC.hud.tick > t, now[1]); console.log('rescued', n, now);
}, [1440, 900], { allow: true });
