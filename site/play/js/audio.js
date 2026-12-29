import { pref } from './store.js';
const DIR = '../assets/audio/';
// Effects and looping music. Nothing is fetched until the first click, when browsers allow sound.
export class Sound {
  constructor() { this.buf = {}; this.wait = {}; this.meta = null; this.sfx = pref.get('sfx', .8); this.mus = pref.get('music', .5); this.last = {}; this.now = null; this.want = 'music_day'; }
  async wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C(); this.fx = this.ctx.createGain(); this.mu = this.ctx.createGain(); this.levels(); this.fx.connect(this.ctx.destination); this.mu.connect(this.ctx.destination);
    try { this.meta = await (await fetch(DIR + 'audio.json')).json(); } catch { return; }
    this.music(this.want); for (const k in this.meta) if (!k.startsWith('music')) this.get(k);
  }
  levels() { if (!this.ctx) return; this.fx.gain.value = this.sfx * 1.5; this.mu.gain.value = this.mus; }
  set(k, v) { this[k] = v; pref.set(k === 'mus' ? 'music' : 'sfx', v); this.levels(); }
  get(k) { return this.wait[k] ??= (async () => { try { const r = await fetch(DIR + this.meta[k].file); this.buf[k] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* play on without it */ } return this.buf[k]; })(); }
  play(k, vol = 1, gap = 45) {
    if (!this.meta?.[k] || !this.buf[k] || this.sfx <= 0) return; const t = performance.now(); if (t - (this.last[k] || 0) < gap) return; this.last[k] = t;
    const m = this.meta[k], s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.buf[k]; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * (m.rateJitter || 0); g.gain.value = m.gain * vol; s.connect(g).connect(this.fx); s.start();
  }
  async music(k) {
    this.want = k; if (!this.meta || this.now?.k === k) return; const b = await this.get(k); if (!b || this.want !== k || this.now?.k === k) return;
    const m = this.meta[k], t = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = m.loopStart; s.loopEnd = m.loopEnd;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(m.gain, t + 3); s.connect(g).connect(this.mu); s.start(t, m.loopStart);
    if (this.now) { const o = this.now; o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(o.g.gain.value, t); o.g.gain.linearRampToValueAtTime(0, t + 3); o.s.stop(t + 3.1); } this.now = { k, s, g };
  }
}
// ---- What the factory announces, in sound
export function wireSound(G) {
  const p = (...a) => G.snd.play(...a);
  G.on('placed', () => p('place', .9)); G.on('removed', () => p('remove')); G.on('mined', e => p(e.a === 1 ? 'chop' : e.a === 2 ? 'mine_stone' : 'mine_ore', 1, 60)); G.on('crafted', () => p('craft', .8, 120));
  G.on('researched', () => p('research_done')); G.on('staged', () => p('stage_done')); G.on('goal', () => p('unlock')); G.on('feat', () => p('unlock', .8)); G.on('moonfall', () => p('meteor'));
  G.on('impact', e => { if (e.near > .3) p('mine_stone', e.near); }); G.on('shard', () => p('pickup')); G.on('core', () => p('unlock')); G.on('alternate', () => p('research_done'));
}
// Every frame, with the lists the renderer is about to draw.
export function soundFrame(G, dt, f) { }
