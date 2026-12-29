// Saves live in IndexedDB; small settings in localStorage. Either may be missing, full, or taken away at any moment,
// so everything here answers instead of throwing, and says why in one word: 'full', 'blocked', 'failed' or 'taken'.
const NAME = 'escapement', COPIES = 3, APART = 36000; // earlier copies of each game, ten minutes of play apart
const ME = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), mine = {}, held = new Map(); // held: this visit's saves when the browser keeps none
export const familyOf = key => key.split('~')[0];

let link = null, live = null; // live is the open connection itself, so a closing page can write without waiting
const connect = () => link ??= new Promise(ok => {
  const no = () => { link = null; ok(null); }, slow = setTimeout(no, 4000);
  try {
    const q = indexedDB.open(NAME, 1); q.onupgradeneeded = () => q.result.createObjectStore('saves'); q.onerror = e => { e.preventDefault(); clearTimeout(slow); no(); };
    q.onsuccess = () => { clearTimeout(slow); live = q.result; const gone = () => { live = link = null; }; live.onclose = gone; live.onversionchange = () => { live?.close(); gone(); }; ok(live); };
  } catch { clearTimeout(slow); no(); }
});
// One transaction. A connection the browser has dropped is opened again and the work tried once more.
async function job(mode, f) {
  for (let turn = 0; turn < 2; turn++) {
    const d = await connect(); if (!d) return { ok: false, why: 'blocked' };
    try { return await new Promise(ok => { const t = d.transaction('saves', mode), out = {}; f(t.objectStore('saves'), out, t); t.oncomplete = () => ok({ ok: !out.why, ...out }); t.onerror = e => e.preventDefault?.(); t.onabort = () => ok({ ok: false, why: out.why || (/Quota/.test(t.error?.name) ? 'full' : 'failed') }); }); } catch { live = link = null; }
  }
  return { ok: false, why: 'failed' };
}
const sum = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); return h >>> 0; };
// Moves the earlier copies along and puts the new one down, all or nothing.
function lay(s, key, rec, out, t) {
  const got = {}; let left = COPIES + 1; const names = [key, ...Array.from({ length: COPIES }, (_, i) => `${key}~${i + 1}`)];
  for (const n of names) s.get(n).onsuccess = e => { got[n] = e.target.result; if (--left) return; const old = got[key], was = got[names[1]], tick = r => r?.meta?.tick ?? 0;
    if (old?.by && old.by !== ME && old.at !== mine[key]) { out.why = 'taken'; t.abort(); return; }
    if (old && (tick(rec) < tick(old) || !was || Math.abs(tick(old) - tick(was)) >= APART)) { for (let i = COPIES; i > 1; i--) if (got[names[i - 1]]) s.put(got[names[i - 1]], names[i]); s.put(old, names[1]); }
    s.put(rec, key); };
}
const wrap = (bytes, raw, meta, pic, check) => ({ bytes, raw, meta, pic: pic || null, sum: check, by: ME, at: Date.now() });

export const saves = {
  // Keeps a game: `raw` is what the simulation gave. Answers { ok, why }.
  async put(key, raw, meta, pic) {
    const rec = wrap(await pack(raw), !SQUEEZE, meta, pic, sum(raw)); let r = await job('readwrite', (s, out, t) => lay(s, key, rec, out, t));
    if (r.why === 'full' && await this.thin()) r = await job('readwrite', (s, out, t) => lay(s, key, rec, out, t));
    if (r.ok) { mine[key] = rec.at; held.delete(key); try { localStorage.removeItem(NAME + '.last'); } catch { /* none */ } } else if (r.why !== 'taken') held.set(key, rec); return r;
  },
  // The same, begun before this returns, for a page that is about to be gone. A second copy goes to localStorage, which is written at once.
  now(key, raw, meta, pic) {
    const rec = wrap(raw, true, meta, pic, sum(raw)); let ok = false; try { if (live) { const t = live.transaction('saves', 'readwrite'); t.objectStore('saves').put(rec, key); t.onerror = e => e.preventDefault(); t.commit?.(); mine[key] = rec.at; ok = true; } } catch { live = link = null; }
    if (raw.length < 1.8e6) try { localStorage.setItem(NAME + '.last', JSON.stringify({ key, at: rec.at, meta, sum: rec.sum, b: b64.enc(raw) })); ok = true; } catch { /* full or missing */ } return ok;
  },
  // At the start of a visit: a closing page's second copy, if it is newer than what reached the database.
  async mend() {
    let l = null; try { l = JSON.parse(localStorage.getItem(NAME + '.last')); } catch { /* none */ } if (!l?.key) return; const raw = b64.dec(l.b), have = await this.get(l.key); if (sum(raw) === l.sum && !(have?.at >= l.at)) await job('readwrite', (s, out, t) => lay(s, l.key, { ...wrap(raw, true, l.meta, have?.pic, l.sum), at: l.at, by: '' }, out, t)); try { localStorage.removeItem(NAME + '.last'); } catch { /* none */ }
  },
  // This tab has read what is there and may write over it.
  adopt: async key => { mine[key] = (await saves.get(key))?.at; },
  get: async key => held.get(key) || (await job('readonly', (s, out) => { s.get(key).onsuccess = e => { out.value = e.target.result; }; })).value || null,
  // A save unpacked and proved whole, or null.
  async read(key) { const r = await this.get(key); if (!r?.bytes) return null; try { const raw = r.raw ? new Uint8Array(r.bytes) : await unpack(r.bytes); return raw.length > 64 && (r.sum === undefined || sum(raw) === r.sum) ? { key, raw, meta: r.meta, at: r.at, pic: r.pic } : null; } catch { return null; } },
  // The newest readable copy of a game: itself, else the earlier ones. `good` is asked whether the simulation accepts it.
  async best(key, good = () => true) { for (const k of [key, ...Array.from({ length: COPIES }, (_, i) => `${familyOf(key)}~${i + 1}`)]) { const r = await this.read(k); if (r && good(r.raw)) return r; } return null; },
  del: key => { for (const k of [...held.keys()]) if (k === key || familyOf(k) === key) held.delete(k); return job('readwrite', s => { s.delete(key); if (familyOf(key) === key) for (let i = 1; i <= COPIES; i++) s.delete(`${key}~${i}`); }); },
  // Changes what is written about a save, never the save.
  about: (key, f) => job('readwrite', s => { s.get(key).onsuccess = e => { const r = e.target.result; if (r) { r.meta = f(r.meta || {}); s.put(r, key); } }; }),
  // Room is made by letting go of the oldest earlier copies first.
  async thin() { const l = (await this.all()).filter(r => r.key.includes('~')).sort((a, b) => a.at - b.at); if (!l.length) return false; await job('readwrite', s => l.slice(0, Math.ceil(l.length / 2)).forEach(r => s.delete(r.key))); return true; },
  async all() { const r = await job('readonly', (s, out) => { s.getAllKeys().onsuccess = e => { out.k = e.target.result; }; s.getAll().onsuccess = e => { out.v = e.target.result; }; }); const o = (r.k || []).map((key, i) => ({ key, ...r.v[i] })); for (const [key, v] of held) if (!o.some(x => x.key === key && x.at >= v.at)) o.push({ key, ...v }); return o.map(({ key, meta, at, pic, bytes }) => ({ key, meta: meta || null, at: at || 0, pic: pic || null, size: bytes?.length || 0 })); },
  // Games, newest first, each with its earlier copies.
  async list() { const a = await this.all(), by = new Map(); for (const r of a.sort((x, y) => x.key.length - y.key.length)) { const f = familyOf(r.key); if (r.key === f) by.set(f, { ...r, copies: [] }); else if (by.has(f)) by.get(f).copies.push(r); else by.set(f, { ...r, copies: [] }); } for (const g of by.values()) g.copies.sort((x, y) => y.at - x.at); return [...by.values()].sort((x, y) => y.at - x.at); },
  works: async () => (await job('readonly', () => { })).ok,
  keep: () => navigator.storage?.persist?.().catch(() => { }),
};

const mem = {};
export const pref = { get(k, d) { try { const v = localStorage.getItem(NAME + '.' + k); return v === null ? mem[k] ?? d : JSON.parse(v); } catch { return mem[k] ?? d; } }, set(k, v) { mem[k] = v; try { localStorage.setItem(NAME + '.' + k, JSON.stringify(v)); } catch { /* private window, or full */ } } };
export const b64 = { enc(b) { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, dec(s) { const t = atob(s); const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; } };
const SQUEEZE = 'CompressionStream' in globalThis && (() => { try { return !!new CompressionStream('deflate-raw'); } catch { return false; } })();
async function pipe(b, S) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer()); }
export const pack = async b => SQUEEZE ? pipe(b, new CompressionStream('deflate-raw')) : b;
export const unpack = b => pipe(b, new DecompressionStream('deflate-raw'));

// One tab at a time may play a game. The lock is the browser's, so it goes when the tab does, however the tab goes.
const talk = 'BroadcastChannel' in globalThis ? new BroadcastChannel(NAME) : null; let let_go = null, holding = '';
export const hold = {
  async take(key, force) { if (holding === key) return true; this.free(); if (!navigator.locks) return true; return new Promise(ok => navigator.locks.request(`${NAME}.${key}`, force ? { steal: true } : { ifAvailable: true }, l => { if (!l) { ok(false); return; } holding = key; ok(true); return new Promise(r => { let_go = r; }); }).catch(() => { if (holding === key) { holding = ''; let_go = null; hold.lost?.(key); } })); },
  free() { holding = ''; let_go?.(); let_go = null; },
  // Asks the tab that is playing to keep its game and stop; takes the lock by force if it does not answer.
  async ask(key) { talk?.postMessage({ want: key }); for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 150)); if (await this.take(key)) return true; } return this.take(key, true); },
  lost: null, get key() { return holding; },
};
if (talk) talk.onmessage = async e => { const k = e.data?.want; if (k && k === holding) { await hold.leaving?.(k); hold.free(); } };
