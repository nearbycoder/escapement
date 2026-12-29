// The automatic grade, without a browser: who is stepped down, who is left alone, and who gets back up.
import { Pace } from '../../site/play/js/pace.js'; import assert from 'assert';
// Plays `s` seconds. `rate(grade, trim)` is how fast this machine draws; the answer lists every grade that was worn and what was stored.
function play(p, s, rate, t0 = 0) { let trim = 1, fps = rate(p.grade, 1), worn = [], kept = [], at = 0; for (let t = t0; t < t0 + s * 1000; t += 100) { if (at && t >= at) { at = 0; p.worn(t); } fps += (rate(p.grade, trim) - fps) * .2; const a = p.tick(t, fps); if (!a) continue; if (a.trim) trim = a.trim; if (a.keep) kept.push(a.keep); if (a.grade) { worn.push(a.grade); at = t + 300; } } return { worn, kept, trim, grade: p.grade }; }
const NOW = 1e12, fresh = () => new Pace('high', NOW, NOW);
let r = play(fresh(), 120, () => 60); assert.deepEqual([r.grade, r.kept, r.worn], ['high', [], []], 'a fast machine is left alone');
r = play(fresh(), 300, () => 30); assert.deepEqual([r.grade, r.kept, r.worn, r.trim], ['high', [], [], 1], 'a capped browser keeps the best picture and stores nothing');
r = play(fresh(), 120, (g, k) => ({ high: 25, medium: 60, low: 60 })[g] / (k < 1 ? k : 1)); assert.deepEqual([r.grade, r.kept], ['medium', ['medium']], 'a slow machine steps down once');
r = play(fresh(), 120, (g, k) => ({ high: 10, medium: 20, low: 45 })[g] / (k < 1 ? k : 1)); assert.deepEqual([r.grade, r.kept], ['low', ['medium', 'low']], 'a very slow machine goes all the way');
r = play(fresh(), 60, (g, k) => (k < 1 ? 40 : 30)); assert.deepEqual([r.grade, r.worn], ['high', ['medium', 'high']], 'a grade that does not help is taken back');
r = play(new Pace('low', NOW - 4 * 864e5, NOW), 30, () => 60); assert.deepEqual([r.grade, r.kept], ['medium', ['medium']], 'after a few days it tries one better');
r = play(new Pace('medium', NOW - 4 * 864e5, NOW), 30, g => g === 'high' ? 30 : 60); assert.deepEqual([r.grade, r.kept], ['medium', ['medium']], 'and takes it back when it is too much');
r = play(new Pace('low', NOW, NOW), 1200, () => 60); assert.equal(r.grade, 'medium', 'smooth for minutes: one grade up'); r = play(new Pace('low', NOW, NOW), 3000, () => 60); assert.equal(r.grade, 'high', 'and in time the best');
console.log('pace ok');
