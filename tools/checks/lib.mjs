// Drives the real game in Chrome for the checks beside this file. PLAYWRIGHT_CORE names an installed playwright-core folder;
// SITE another copy of the site; OUT a folder for pictures; BROWSER_SLOTS a folder that limits how many browsers run at once.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
export const ROOT = process.env.SITE || fileURLToPath(new URL('../../site', import.meta.url)), OUT = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'escapement-'));
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', m4a: 'audio/mp4', svg: 'image/svg+xml', mp4: 'video/mp4' };
const wait = ms => new Promise(k => setTimeout(k, ms)), alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function slot() {
  const d = process.env.BROWSER_SLOTS, n = +process.env.BROWSER_MAX || 3; if (!d) return () => { }; fs.mkdirSync(d, { recursive: true });
  for (;;) { for (let i = 0; i < n; i++) { const f = path.join(d, 's' + i); try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch { } }; process.on('exit', free); return free; } catch { try { if (!alive(+fs.readFileSync(f, 'utf8'))) fs.unlinkSync(f); } catch { } } } await wait(300 + Math.random() * 400); }
}
export async function up(size = [1440, 900], opt = {}) {
  const free = await slot(), srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[p.split('.').pop()] || 'application/octet-stream', 'content-length': b.length }); r.end(b); }); });
  await new Promise(k => srv.listen(0, k)); const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] }), c = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: opt.dpr || 1, ...opt.ctx }), p = await c.newPage(), errs = [];
  if (!opt.film) await p.addInitScript(() => { try { if (localStorage.getItem('escapement.opening') === null) localStorage.setItem('escapement.opening', 'false'); } catch { } }); // new games start at once; { film: true } shows the opening
  p.on('pageerror', e => { errs.push('ERR ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')); if (/shader|already|Syntax|defined/.test(e.message)) { console.log('PAGE', e.message.slice(0, 900)); process.exit(3); } }); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); }); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  return { OUT, url, p, b, c, errs, ev: (f, ...x) => p.evaluate(f, ...x), shot: (n, o = {}) => p.screenshot({ path: path.join(OUT, n + '.png'), ...o }), down: async () => { await b.close(); srv.close(); free(); } };
}
// Opens the game, waits for the title menu (or for the finished works), runs `f`, and reports anything the page complained about.
export async function run(f, size, opt = {}) {
  const a = await up(size, opt); a.p.setDefaultTimeout(6000); const kill = setTimeout(() => { console.log('TIMEOUT', a.errs.slice(0, 6)); process.exit(2); }, opt.max || 60000);
  try {
    await a.p.goto(a.url + (opt.path ?? 'play/')); if (/^play/.test(opt.path ?? 'play/')) await Promise.race([a.p.waitForFunction(() => window.ESC?.ui && (window.ESC.playing || document.querySelector('#menu .btn')), null, { timeout: 40000 }), a.p.waitForSelector('#menu .plate', { timeout: 40000 }).then(async () => { throw Error('boot: ' + await a.p.textContent('#menu')); })]);
    await f(a);
  } catch (e) { console.log('FAIL', e.message.slice(0, 700)); process.exitCode = 1; } finally { console.log('errors', a.errs.slice(0, 10)); if (a.errs.length && !opt.allow) process.exitCode ||= 1; clearTimeout(kill); await a.down(); }
}
