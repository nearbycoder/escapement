// Thin wrapper over the Blood WebAssembly module. No game rules live here.
export class Engine {
  static async load(bytes) {
    const { instance } = await WebAssembly.instantiate(bytes, {}); const e = new Engine(); const x = e.x = instance.exports;
    if (x.__wasm_call_ctors) x.__wasm_call_ctors(); e.h = 0n; e.fcap = 1 << 22; e.fp = 0; e.dec = new TextDecoder(); return e;
  }
  get mem() { return this.x.memory.buffer; }
  alloc(n) { return this.x.blood_alloc(n, 16) >>> 0; }
  with(bytes, f) { const n = Math.max(1, bytes.length), p = this.alloc(n); new Uint8Array(this.mem, p, bytes.length).set(bytes); try { return f(p, bytes.length); } finally { this.x.blood_free(p, n); } }
  start(seed) { if (this.h) this.x.es_drop(this.h); this.h = this.x.es_new(seed >>> 0); this.setup(); }
  setup() { if (this.fp) return; this.nlist = 264; this.fp = this.alloc(this.fcap * 4); this.ap = this.alloc(64); this.tp = this.alloc(this.nlist * 8); this.ep = this.alloc(4096 * 4); }
  tick(n, keys, mx, my) { this.x.es_tick(this.h, n, keys, mx, my); }
  frame(ask) { new Float32Array(this.mem, this.ap, 16).set(ask); const n = Number(this.x.es_frame(this.h, this.ap, 16, this.fp, this.fcap, this.tp, this.nlist * 2)); return { data: new Float32Array(this.mem, this.fp, n), n, table: new Uint32Array(this.mem, this.tp, this.nlist * 2) }; }
  bytes(what, a = 0, c = 0) { const n = Number(this.x.es_ask(this.h, what, a, c)); if (!n) return new Uint8Array(0); const p = this.alloc(n); const w = Number(this.x.es_take(this.h, p, n)); const o = new Uint8Array(this.mem, p, Math.min(n, w || n)).slice(); this.x.blood_free(p, n); return o; }
  json(what, a = 0, c = 0) { const b = this.bytes(what, a, c); return b.length ? JSON.parse(this.dec.decode(b)) : null; }
  do(op, a = 0, b = 0, c = 0, d = 0, e = 0) { return Number(this.x.es_do(this.h, op, a, b, c, d, e)); }
  load(bytes) { return this.with(bytes, (p, n) => Number(this.x.es_load(this.h, p, n))); }
  clip(bytes) { return this.with(bytes, (p, n) => Number(this.x.es_clip(this.h, p, n))); }
  events() { const n = Number(this.x.es_events(this.h, this.ep, 4096)) * 5; return Array.from(new Float32Array(this.mem, this.ep, n)); }
}
