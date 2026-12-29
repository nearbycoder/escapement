// Saves live in IndexedDB; small settings in localStorage. Both may be missing in private windows.
const NAME = 'escapement';
let db = null;
const open = () => db ??= new Promise(ok => { try { const q = indexedDB.open(NAME, 1); q.onupgradeneeded = () => q.result.createObjectStore('saves'); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } });
const run = async (mode, f) => { const d = await open(); if (!d) return null; return new Promise(ok => { const t = d.transaction('saves', mode); const q = f(t.objectStore('saves')); t.oncomplete = () => ok(q.result ?? null); t.onerror = t.onabort = () => ok(null); }); };
export const saves = {
  put: async (slot, bytes, meta) => (await run('readwrite', s => s.put({ bytes, meta, at: Date.now() }, slot))) !== null,
  get: slot => run('readonly', s => s.get(slot)),
  del: slot => run('readwrite', s => s.delete(slot)),
  async list() { const k = await run('readonly', s => s.getAllKeys()), v = await run('readonly', s => s.getAll()); return (k || []).map((key, i) => ({ key, meta: v[i].meta, at: v[i].at })).sort((a, b) => b.at - a.at); },
};
const mem = {};
export const pref = { get(k, d) { try { const v = localStorage.getItem(NAME + '.' + k); return v === null ? d : JSON.parse(v); } catch { return mem[k] ?? d; } }, set(k, v) { mem[k] = v; try { localStorage.setItem(NAME + '.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
export const b64 = { enc(b) { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, dec(s) { const t = atob(s); const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; } };
async function pipe(b, S) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer()); }
export const pack = b => pipe(b, new CompressionStream('deflate-raw'));
export const unpack = b => pipe(b, new DecompressionStream('deflate-raw'));
