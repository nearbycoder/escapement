import { Engine } from './engine.js';
// Surveys a seabed before anyone lands on it: a second engine, on its own thread, so the title never stutters.
let e = null; const N = 320, C = N / 2;
onmessage = async ({ data: { wasm, seed } }) => {
  e ??= Engine.load(wasm); const g = await e; g.start(seed); const map = g.bytes(10), near = {};
  for (let i = 0; i < map.length; i++) { const v = map[i] & 127; if (v < 10 || v > 19 || v === 18) continue; const d = Math.hypot(i % N - C, (i / N | 0) - C); if (!(near[v] < d)) near[v] = d; }
  postMessage({ seed, map, near }, [map.buffer]);
};
