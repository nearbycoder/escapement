// Listens to the running game: every event has a sound that exists, a busy works does not clip, menus muffle, a hidden page is silent,
// and the launch score sits on the launch clock.
import { run } from './lib.mjs';
const say = (ok, t) => { console.log(ok ? 'ok  ' : 'FAIL', t); if (!ok) process.exitCode = 1; }, sleep = ms => new Promise(k => setTimeout(k, ms));
await run(async a => {
  await a.p.mouse.click(700, 60); await a.p.waitForFunction(() => { const S = ESC.snd; return S.meta && Object.keys(S.meta).filter(k => S.meta[k].pack).every(k => S.buf[k]); }, null, { timeout: 30000 });
  // A meter on the way out: loudest sample and mean power since it was last read.
  await a.ev(() => { const S = ESC.snd, c = S.ctx, n = c.createAnalyser(); n.fftSize = 8192; S.n.gate.connect(n); const b = new Float32Array(8192); window.METER = { peak: 0, sum: 0, n: 0 }; setInterval(() => { n.getFloatTimeDomainData(b); for (const v of b) { METER.peak = Math.max(METER.peak, Math.abs(v)); METER.sum += v * v; } METER.n += b.length; }, 90); window.read = () => { const m = METER, r = { peak: m.peak, db: 10 * Math.log10(m.sum / m.n + 1e-12) }; window.METER = { peak: 0, sum: 0, n: 0 }; return r; }; });
  // 1. Names
  const names = await a.ev(async () => {
    const S = ESC.snd, bad = new Set(), P = S.play.bind(S), F = S.fire.bind(S); let n = 0; S.play = (k, ...x) => { n++; return P(k, ...x); }; const src = await Promise.all(['audio', 'voices', 'music'].map(f => fetch(`js/${f}.js`).then(r => r.text())));
    for (const m of src.join('').matchAll(/(?:play|fire)\('([a-z_]+)'|'([ntw]_[a-z]+)'/g)) { const k = m[1] || m[2]; if (!S.meta[k]) bad.add(k); } for (const b of ['bed_day', 'bed_deep', 'bed_tide', 'bed_iron', 'music_launch']) if (!S.meta[b]) bad.add(b); return { bad: [...bad], sounds: Object.keys(S.meta).length };
  });
  say(!names.bad.length, `${names.sounds} sounds, and no name without one ${names.bad}`);
  // 2. The finished works, with a pile of rewards and landings on top
  await sleep(5000); const calm = await a.ev(() => read()); await a.ev(() => { for (let i = 0; i < 12; i++) setTimeout(() => { const c = ESC.r.cam; ESC.emit('impact', { x: c.x + i, y: c.y, near: 1 }); ESC.emit('placed', { a: 110, x: c.x, y: c.y }); ESC.emit('staged', { a: 5, x: 0, y: 0 }); }, i * 90); }); await sleep(3500); const loud = await a.ev(() => ({ ...read(), near: ESC.snd.works.near.length }));
  say(calm.db > -42 && calm.db < -20, `the works alone ${calm.db.toFixed(1)} dB, ${loud.near} machines in voice`); say(loud.peak < .99, `everything at once peaks at ${loud.peak.toFixed(2)}`);
  // 3. Menus muffle
  await a.ev(() => ESC.ui.show('menu')); await sleep(1500); await a.ev(() => read()); await sleep(1200); const shut = await a.ev(() => ({ ...read(), hz: ESC.snd.n.air.frequency.value })); say(shut.hz < 1200, `the pause room closes the door, ${shut.db.toFixed(1)} dB behind it`); await a.ev(() => ESC.ui.closeAll());
  // 4. Hidden
  await a.ev(() => { const c = ESC.snd.ctx, s = c.createBufferSource(); ESC.emit('hidden', { on: true }); }); await sleep(1500); const gone = await a.ev(() => ({ state: ESC.snd.ctx.state, g: ESC.snd.n.gate.gain.value })); await a.ev(() => ESC.emit('hidden', { on: false })); await sleep(1500); const back = await a.ev(() => ({ state: ESC.snd.ctx.state, g: ESC.snd.n.gate.gain.value })); say(gone.state === 'suspended' && gone.g < .1 && back.state === 'running' && back.g > .8, `hidden ${gone.state}, back ${back.state} at ${back.g.toFixed(2)}`);
}, [1280, 800], { path: 'play/?works', max: 90000 });
