// The game opens without a network once it has been opened with one. Online, the network always wins, so nothing here can go stale.
const BOX = 'escapement';
addEventListener('install', () => skipWaiting()); addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), key = u.origin + u.pathname; if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range') || /\.mp4$/.test(u.pathname)) return;
  e.respondWith((async () => { try { const a = await fetch(r); if (a.status === 200) { const b = a.clone(); caches.open(BOX).then(c => c.put(key, b)).catch(() => { }); } return a; } catch (x) { const a = await (await caches.open(BOX)).match(key); if (a) return a; throw x; } })());
});
