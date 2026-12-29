// The graphics driver goes away and comes back: the works go on meanwhile, and the picture afterwards is the picture from before.
import { run } from './lib.mjs'; import assert from 'assert';
await run(async a => {
  const { p } = a; p.setDefaultTimeout(30000); await a.ev(() => ESC.begin(7)); await p.waitForFunction(() => ESC.playing); await p.waitForTimeout(900);
  const look = () => a.ev(() => { ESC.r.tick = 0; const c = ESC.r.photo(), s = document.createElement('canvas'); s.width = 48; s.height = 30; const g = s.getContext('2d'); g.drawImage(c, 0, 0, 48, 30); return [...g.getImageData(0, 0, 48, 30).data].filter((_, i) => i % 4 < 3); });
  const far = (x, y) => x.reduce((s, v, i) => s + Math.abs(v - y[i]), 0) / x.length, before = await look(), tick = await a.ev(() => ESC.hud.tick); assert(Math.max(...before) > 90, 'there is a picture');
  await a.ev(() => { window.X = ESC.r.gl.getExtension('WEBGL_lose_context'); X.loseContext(); }); await p.waitForFunction(() => ESC.r.lost === true); await p.waitForTimeout(500); await a.shot('context-lost');
  await a.ev(() => X.restoreContext()); await p.waitForFunction(() => ESC.r.lost === false); await p.waitForTimeout(1200); const after = await look(); await a.shot('context-back');
  assert(await a.ev(() => ESC.hud.tick) > tick, 'the works went on'); const d = far(before, after); console.log('difference', d.toFixed(2)); assert(d < 9, 'the same picture came back');
}, [1000, 640], { max: 100000 });
