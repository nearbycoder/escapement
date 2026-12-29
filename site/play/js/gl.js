// WebGL2 renderer. Blood decides what is where; this file only draws the lists it is given.
// Everything is lit in high dynamic range and only becomes a picture in the last pass (see shaders.js).
import * as S from './shaders.js';

// What each grade of picture is allowed to spend.
const GRADES = {
  high: { msaa: 4, shadow: 4096, taps: 26, find: 10, ao: 12, fog: 14, bloom: 6, mirror: .5, detail: true, steady: true, pixels: 5.2e6 },
  medium: { msaa: 4, shadow: 2048, taps: 10, find: 6, ao: 7, fog: 8, bloom: 5, mirror: .33, detail: true, steady: true, pixels: 2.6e6 },
  low: { msaa: 2, shadow: 2048, taps: 5, find: 0, ao: 0, fog: 5, bloom: 4, mirror: 0, detail: false, steady: false, pixels: 1.5e6 },
};
// How much light passes through a model.
const SOFT = [[/^coral|^tree/, .85], [/^(item_moonshard|meteor)/, .8], [/^item_(ruby|sapphire|emerald|glass|quartz|aerogel|lithium|plastic|cryo)/, .7], [/^item_(sulfur|rubber)/, .25]];

function prog(gl, vs, fs, defs = '') {
  const p = gl.createProgram(), D = s => s.startsWith('#version') ? s : S.HEAD + defs + s;
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s.startsWith('#version') && defs ? s.replace(S.HEAD, S.HEAD + defs) : D(s)); gl.compileShader(o); gl.attachShader(p, o); (p.s ??= []).push(o);
  }
  gl.linkProgram(p); return { p, u: null };
}
// Compiling is started for every shader first and only waited for afterwards, so the driver can work on them side by side.
function ready(gl, q) {
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error('shader: ' + q.p.s.map(o => gl.getShaderInfoLog(o)).join(' ') + gl.getProgramInfoLog(q.p));
  q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(q.p);
  // Each sampler keeps one texture unit for life; its name says what belongs there.
  q.t = []; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = gl.getUniformLocation(q.p, a.name); if ([gl.SAMPLER_2D, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY].includes(a.type)) { gl.uniform1i(q.u[a.name], unit); q.t.push(a.name); unit++; } }
  return q;
}
// Column-major matrices.
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function look(e, t, up) { const z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross(up, z)), y = cross(z, x); return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]), x, y, z }; }
function persp(f, a, n, r) { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); }
function ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); }


export class Renderer {
  constructor(canvas, grade = 'high') {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This game needs WebGL 2.');
    this.gl = gl; this.canvas = canvas; this.scale = 1; this.shadows = true; this.clock = 40; this.tick = 0; this.exposure = 1;
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    this.inst = gl.createBuffer(); this.instCap = 0; this.empty = gl.createVertexArray(); this.parts = gl.createBuffer(); this.particles = [];
    this.cam = { x: 160, y: 160, dist: 26, tilt: 0.98, fov: 0.5, lift: 0 }; this.tris = 0;
    this.raw = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.NONE]]) gl.samplerParameteri(this.raw, k, v);
    this.tiles = gl.createTexture(); this.tex = gl.createTexture(); this.detail = gl.createTexture(); this.icons = gl.createTexture(); this.atlas = [1, 1]; this.water = this.target(320, 320, gl.R8, gl.LINEAR); this.pools = new Uint32Array(321 * 321);
    this.env = this.target(256, 128, this.hdr ? gl.RGBA16F : gl.RGBA8, gl.LINEAR, 1, true); gl.bindTexture(gl.TEXTURE_2D, this.env.tex[0]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    this.lamps = this.target(256, 256, this.hdr ? gl.RGBA16F : gl.RGBA8, gl.LINEAR, 2);
    this.prints = this.target(2048, 2048, gl.RGBA8, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, this.prints.tex[0]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); this.treads = []; this.track = null; this.pressb = gl.createBuffer();
    this.low = this.target(512, 512, this.hdr ? gl.RG16F : gl.RGBA8, gl.LINEAR); this.setGrade(grade); this.noise();
  }
  // A framebuffer with n colour textures (and, if asked, a depth texture).
  target(w, h, fmt, filter, n = 1, mips = false, depth = false) {
    const gl = this.gl, t = { w, h, tex: [], fb: gl.createFramebuffer(), depth: null }; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    const make = (f, fl, m) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, m ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, m ? gl.LINEAR_MIPMAP_LINEAR : fl], [gl.TEXTURE_MAG_FILTER, fl], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    for (let i = 0; i < n; i++) { const x = make(fmt, filter, mips); t.tex.push(x); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); }
    if (n) gl.drawBuffers(t.tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (depth) { t.depth = make(gl.DEPTH_COMPONENT24, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return t;
  }
  drop(t) { if (!t) return; const gl = this.gl; for (const x of t.tex || []) gl.deleteTexture(x); if (t.depth) gl.deleteTexture(t.depth); for (const r of t.rb || []) gl.deleteRenderbuffer(r); gl.deleteFramebuffer(t.fb); }
  setGrade(name) {
    const gl = this.gl, g = this.g = GRADES[name] || GRADES.high; this.grade = GRADES[name] ? name : 'high'; for (const k in this.P || {}) gl.deleteProgram(this.P[k].p);
    const D = `#define TAPS ${g.taps}\n#define FIND ${g.find}\n#define AO ${g.ao}\n#define AOTURN ${(g.ao > 9 ? 21.99 : 15.71)}\n#define FOG ${g.fog}\n${g.detail ? '#define DETAIL\n' : ''}${g.mirror ? '#define REFLECT\n' : ''}`, F = S.FULL;
    const M = '#define TAPS 1\n#define FIND 0\n#define MIRROR\n';
    this.P = { mesh: prog(gl, S.VS_MESH, S.FS_MESH, D), shadow: prog(gl, S.VS_SHADOW, S.FS_SHADOW), ground: prog(gl, S.VS_GROUND, S.FS_GROUND, D), wire: prog(gl, S.VS_WIRE, S.FS_WIRE), env: prog(gl, F, S.FS_ENV), low: prog(gl, F, S.FS_LOW), lamp: prog(gl, S.VS_LAMP, S.FS_LAMP), fog: prog(gl, F, S.FS_FOG, D), combine: prog(gl, F, S.FS_COMBINE, D), quad: prog(gl, S.VS_QUAD, S.FS_QUAD), print: prog(gl, S.VS_PRINT, S.FS_PRINT), down: prog(gl, F, S.FS_DOWN), up: prog(gl, F, S.FS_UP), film: prog(gl, F, S.FS_FILM) };
    if (g.ao) { this.P.ao = prog(gl, F, S.FS_AO, D); this.P.blur = prog(gl, F, S.FS_BLUR); } if (g.mirror) this.P.mirror = prog(gl, S.VS_MESH, S.FS_MESH, M); if (g.steady) this.P.steady = prog(gl, F, S.FS_STEADY);
    for (const k in this.P) ready(gl, this.P[k]);
    this.drop(this.sun); this.sun = this.target(g.shadow, g.shadow, 0, gl.LINEAR, 0, false, true); gl.bindTexture(gl.TEXTURE_2D, this.sun.depth); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); this.size = '';
  }
  noise() {
    const gl = this.gl; const bake = (fs, fmt) => { const t = this.target(1024, 1024, fmt, gl.LINEAR, 1, true), q = ready(gl, prog(gl, S.FULL, fs)); this.full(q, t); gl.deleteProgram(q.p); gl.deleteFramebuffer(t.fb); gl.bindTexture(gl.TEXTURE_2D, t.tex[0]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t.tex[0]; };
    this.matA = bake(S.FS_NOISE, this.hdr ? gl.RGBA16F : gl.RGBA8); this.matN = bake(S.FS_BUMP, gl.RGBA8); // fine steps matter in the sky, not in scratches
  }
  // Screen-sized buffers, remade when the window or the grade changes.
  buffers() {
    const gl = this.gl, g = this.g, w = this.canvas.width, h = this.canvas.height, key = w + 'x' + h; if (this.size === key) return; this.size = key; for (const k of ['ms', 'scene', 'hdr2', 'occ', 'occ2', 'mist', 'mir']) { this.drop(this[k]); this[k] = null; } (this.blooms || []).forEach(b => this.drop(b));
    const C = this.hdr ? gl.RGBA16F : gl.RGBA8; const most = this.hdr ? gl.getInternalformatParameter(gl.RENDERBUFFER, C, gl.SAMPLES)?.[0] || 0 : 4; const n = Math.min(g.msaa, most, w * h > 3.4e6 ? 2 : 4);
    this.scene = this.target(w, h, C, gl.LINEAR, 1, false, true); this.hdr2 = this.target(w, h, C, gl.LINEAR); (this.hist || []).forEach(t => this.drop(t)); this.hist = g.steady ? [this.target(w, h, C, gl.LINEAR), this.target(w, h, C, gl.LINEAR)] : []; this.pastVP = null;
    const rb = [gl.createRenderbuffer(), gl.createRenderbuffer()]; this.ms = { fb: gl.createFramebuffer(), rb }; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms.fb);
    [[C, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([f, a], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, rb[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, rb[i]); });
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1); if (g.ao) { this.occ = this.target(hw, hh, this.hdr ? gl.RG16F : gl.RGBA8, gl.NEAREST); this.occ2 = this.target(hw, hh, this.hdr ? gl.RG16F : gl.RGBA8, gl.NEAREST); }
    this.mist = this.target(hw, hh, C, gl.LINEAR); if (g.mirror) this.mir = this.target(Math.round(w * g.mirror), Math.round(h * g.mirror), C, gl.LINEAR, 1, true, true);
    this.blooms = []; let bw = w, bh = h; for (let i = 0; i < g.bloom; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); this.blooms.push(this.target(bw, bh, this.hdr ? gl.R11F_G11F_B10F : gl.RGBA8, gl.LINEAR)); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  loadModels(json, bin, names, itemBase, items, sizes) {
    const gl = this.gl; const vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bin, 0, json.vertexBytes), gl.STATIC_DRAW);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(bin, json.vertexBytes, json.indexBytes), gl.STATIC_DRAW);
    this.models = []; this.classed = Object.values(json.models).some(m => m.far); const all = names.map((n, i) => [i, n]).concat(items.map((k, i) => [itemBase + i, k]));
    const kinds = { static: 0, spin: 1, bob: 2, aux: 3, swing: 4 }; const missing = [];
    for (const [id, name] of all) {
      if (!name) continue; const m = json.models[name] || (id >= itemBase && json.models.item_iron_plate); if (!json.models[name]) missing.push(name); if (!m) continue;
      const build = m => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); const o = m.vbase * 32;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, o); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 32, o + 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, o + 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, o + 20); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 32, o + 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); for (const l of [5, 6, 7]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }
        return { vao, parts: m.parts.map(p => ({ off: p.ioff * 4, n: p.icount, anim: kinds[p.anim] ?? 0, pivot: p.pivot || [0, 0, 0], axis: p.axis || [0, 1, 0], rate: p.rate ?? 1, amp: p.amp ?? 0 })) }; };
      const near = build(m), item = id >= itemBase; this.models[id] = { near, far: m.far ? build(m.far) : near, name, height: m.height, sway: /^tree/.test(name) ? 1 : 0, reveal: /^ark/.test(name) ? m.height : 0, item, mini: item && !name.startsWith('item_') ? .3 / Math.max(...sizes[id - itemBase]) : 1, noShadow: /^(belt_|seep|ghost_arrow)/.test(name), still: !item && !/^(player|drone$)/.test(name), soft: SOFT.find(q => q[0].test(name))?.[1] ?? 0 };
    }
    gl.bindVertexArray(null); return missing;
  }
  setTiles(px) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tiles); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 320, 320, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    // How far from the shore each tile of water is: gives pools depth, and tells the banks where to be wet.
    const N = 320; let h = 7; for (let i = 0; i < N * N; i++) if (px[i * 4] === 4) h = (h * 31 + i) | 0; if (h === this.poolKey) return; this.poolKey = h; let a = new Float32Array(N * N), b = new Float32Array(N * N); for (let i = 0; i < N * N; i++) a[i] = px[i * 4] === 4 ? 1 : 0;
    const P = this.pools; P.fill(0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) P[(y + 1) * 321 + x + 1] = a[y * N + x] + P[y * 321 + x + 1] + P[(y + 1) * 321 + x] - P[y * 321 + x];
    const pass = (s, d, o) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, q = o === 1 ? x : y; let v = 0; for (let k = -2; k <= 2; k++) v += s[i + (q + k < 0 || q + k >= N ? 0 : k) * o] * [.4, .24, .06][Math.abs(k)]; d[i] = v; } }; for (let k = 0; k < 2; k++) { pass(a, b, 1); pass(b, a, N); }
    const u = new Uint8Array(N * N); for (let i = 0; i < u.length; i++) u[i] = Math.min(255, a[i] * 255); gl.bindTexture(gl.TEXTURE_2D, this.water.tex[0]); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.UNSIGNED_BYTE, u); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
  wet(r) { const c = v => Math.max(0, Math.min(320, Math.floor(v))), x0 = c(r[0] - 1), y0 = c(r[1] - 1), x1 = c(r[2] + 2), y1 = c(r[3] + 2), P = this.pools; return P[y1 * 321 + x1] - P[y0 * 321 + x1] - P[y1 * 321 + x0] + P[y0 * 321 + x0] > 0; }
  setGround(imgs, detail) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, 4);
    imgs.forEach((im, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, im)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.bindTexture(gl.TEXTURE_2D, this.detail); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, detail); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  setIcons(canvas, cols, count) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.icons); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.atlas = [cols, count]; }
  resize() { const W = this.canvas.clientWidth, H = this.canvas.clientHeight; let d = Math.min(window.devicePixelRatio || 1, 2); d = Math.min(d, Math.sqrt(this.g.pixels / Math.max(1, W * H))) * this.scale; const w = Math.max(16, Math.round(W * d)), h = Math.max(16, Math.round(H * d)); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } }
  // Camera set-up; also returns the ground rectangle the view covers, in tiles.
  aim() {
    const c = this.cam, a = this.canvas.width / Math.max(1, this.canvas.height); const t = [c.x, c.lift, c.y];
    const e = [c.x, c.lift + Math.sin(c.tilt) * c.dist, c.y + Math.cos(c.tilt) * c.dist]; const v = look(e, t, [0, 1, 0]);
    this.eye = e; this.right = v.x; this.up = v.y; this.fwd = v.z.map(q => -q); this.near = Math.max(1, c.dist * .12); this.vp = mul(persp(c.fov, a, this.near, 900), v.m); this.aspect = a;
    const pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(p => this.pick(p[0], p[1])); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    this.rect = [x0, y0, x1, y1]; return this.rect;
  }
  pick(nx, ny, h = 0) { const t = Math.tan(this.cam.fov / 2); const d = [0, 1, 2].map(i => this.fwd[i] + this.right[i] * nx * t * this.aspect + this.up[i] * ny * t); const k = d[1] < -0.02 ? (h - this.eye[1]) / d[1] : 300; return [this.eye[0] + d[0] * k, this.eye[2] + d[2] * k]; }
  project(x, y, z) { const m = this.vp; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.canvas.clientWidth, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.canvas.clientHeight]; }
  light(sun, day) {
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); const az = day * 6.2832 + .9;
    this.sunDir = norm([Math.cos(az) * .34 - .62, .62 + .08 * sun, -.34 + Math.sin(az) * .22]);
    const dusk = Math.max(0, 1 - Math.abs(sun - .35) / .35);
    this.sunCol = mix(mix([.17, .26, .52], [3.75, 3.05, 2.18], sun), [3.7, 1.55, .66], dusk * .62); this.sky = mix(mix([.045, .075, .17], [.27, .37, .56], sun), [.42, .33, .48], dusk * .35); this.gnd = mix([.022, .026, .045], [.27, .21, .145], sun); this.night = 1 - sun; this.mistiness = .011 + .010 * dusk + .014 * this.night; this.exposure = .86 + .10 * dusk + .62 * this.night;
  }
  // One place that knows every uniform; each program takes the ones it declares.
  common(q) {
    const g = this.gl, u = q.u, v3 = (k, v) => u[k] && g.uniform3fv(u[k], v), f = (k, v) => u[k] && g.uniform1f(u[k], v), m = (k, v) => u[k] && g.uniformMatrix4fv(u[k], false, v), v4 = (k, v) => u[k] && g.uniform4fv(u[k], v);
    m('uVP', this.vp); m('uSunVP', this.svp); v3('uEye', this.eye); v3('uFwd', this.fwd); v3('uRight', this.right); v3('uUp', this.up); v3('uSunDir', this.sunDir); v3('uSunCol', this.sunCol); v3('uSkyCol', this.sky); v3('uGndCol', this.gnd); v3('uSR', this.sr); v3('uSU', this.su); v4('uSh', this.sh); v4('uLampRect', this.lrect);
    f('uTime', this.time); f('uStep', this.g.steady ? this.tick % 64 : 0); f('uNight', this.night); f('uDrift', this.clock); f('uMist', this.mistiness); f('uExp', this.exposure); const t = Math.tan(this.cam.fov / 2); v4('uCam', [t * this.aspect, t, this.near, 900]); if (u.uView) g.uniform2f(u.uView, this.vw ?? this.canvas.width, this.vh ?? this.canvas.height); if (u.uHalf) g.uniform2f(u.uHalf, 1 / this.mist.w, 1 / this.mist.h);
  }
  use(q, extra) {
    const gl = this.gl; gl.useProgram(q.p); q.t.forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); const raw = n === 'uShRaw'; gl.bindSampler(i, raw ? this.raw : null);
      const x = extra?.[n] || (n === 'uShadow' || raw ? this.sun.depth : n === 'uMatA' ? this.matA : n === 'uMatN' ? this.matN : n === 'uEnv' ? this.env.tex[0] : n === 'uLampC' ? this.lamps.tex[0] : n === 'uLampD' ? this.lamps.tex[1] : n === 'uShLow' ? this.low.tex[0] : n === 'uWater' ? this.water.tex[0] : n === 'uTiles' ? this.tiles : n === 'uPrints' ? this.prints.tex[0] : n === 'uTex' ? this.tex : n === 'uDetail' ? this.detail : n === 'uIcons' ? this.icons : n === 'uMirror' ? this.mir?.tex[0] : n === 'uDepth' ? this.scene.depth : null);
      gl.bindTexture(n === 'uTex' ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, x); }); gl.activeTexture(gl.TEXTURE15);
  }
  full(q, t, extra, set) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height); this.use(q, extra); if (this.eye && this.sh) this.common(q); set?.(q.u); this.blank(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  blank() { const gl = this.gl; gl.bindVertexArray(this.empty); gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1); }
  drawModels(p, table, mode) { // mode: 0 scene, 1 sun, 2 mirror
    const gl = this.gl, u = p.u; gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); const zoomed = this.cam.dist > 46; if (u.uClass) gl.uniform1f(u.uClass, this.classed ? 1 : 0);
    for (let id = 0; id < this.models.length; id++) {
      const m = this.models[id]; if (!m) continue; const n = table[id * 2 + 1] / 12; if (!n) continue; if (mode === 1 && (m.noShadow || (m.item && zoomed))) continue; if (mode === 2 && m.item) continue;
      const l = zoomed || mode === 2 || (mode === 1 && this.cam.dist > 30) ? m.far : m.near; gl.bindVertexArray(l.vao); const o = table[id * 2] * 4; gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 48, o); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 48, o + 16); gl.vertexAttribPointer(7, 4, gl.FLOAT, false, 48, o + 32);
      gl.uniform1f(u.uSway, m.sway); gl.uniform1f(u.uMini, m.mini); if (mode !== 1) { gl.uniform1f(u.uReveal, m.reveal); gl.uniform1f(u.uSoft, m.soft); gl.uniform1f(u.uStill, m.still ? 1 : 0); }
      for (const q of l.parts) { if (!q.n) continue; gl.uniform1i(u.uAnim, q.anim); if (q.anim) { gl.uniform3fv(u.uPivot, q.pivot); gl.uniform3fv(u.uAxis, q.axis); gl.uniform1f(u.uRate, q.rate); gl.uniform1f(u.uAmp, q.amp); } gl.drawElementsInstanced(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, q.off, n); this.tris += q.n / 3 * n; }
    }
  }
  wires(table, L, vp) { const gl = this.gl, wn = table[L.wire * 2 + 1] / 6; if (!wn) return; const q = this.P.wire; this.use(q); this.common(q); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.bindVertexArray(this.empty); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); const o = table[L.wire * 2] * 4; for (const [l, k] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o + k); gl.vertexAttribDivisor(l, 1); } gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 26, wn); }
  quads(list, table, kind, buf, count) { const gl = this.gl, u = (kind === -1 ? this.P.lamp : this.P.quad).u; const n = buf ? count : table[list * 2 + 1] / 8; if (!n) return; gl.bindVertexArray(this.empty); gl.bindBuffer(gl.ARRAY_BUFFER, buf || this.inst); const o = buf ? 0 : table[list * 2] * 4; for (const [l, k] of [[0, 0], [1, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o + k); gl.vertexAttribDivisor(l, 1); } if (kind >= 0) gl.uniform1i(u.uKind, kind); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  // Leave a mark: kind 0 a boot, 1 a scuff, 2 a claw; yaw as the models use it.
  press(x, z, yaw, size, strength = 1, kind = 0) { if (this.treads.length < 200) this.treads.push([x, z, yaw, size, strength, kind]); }
  tracks() {
    const gl = this.gl, N = 64, px = 32, cx = Math.floor(this.cam.x), cy = Math.floor(this.cam.y), o = this.track, t = this.prints; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.clearColor(.502, .502, 0, 0); const wrap = v => ((v % N) + N) % N;
    if (!o || Math.abs(cx - o[0]) > 40 || Math.abs(cy - o[1]) > 40) gl.clear(gl.COLOR_BUFFER_BIT); else if (cx !== o[0] || cy !== o[1]) { // ground that has just come into the square starts clean
      gl.enable(gl.SCISSOR_TEST); for (let a = Math.min(cx, o[0]); a < Math.max(cx, o[0]); a++) { gl.scissor(wrap(a + 32) * px, 0, px, t.h); gl.clear(gl.COLOR_BUFFER_BIT); } for (let a = Math.min(cy, o[1]); a < Math.max(cy, o[1]); a++) { gl.scissor(0, wrap(a + 32) * px, t.w, px); gl.clear(gl.COLOR_BUFFER_BIT); } gl.disable(gl.SCISSOR_TEST); }
    this.track = [cx, cy]; gl.clearColor(0, 0, 0, 0); const list = this.treads.splice(0); if (this.tick % 240 === 0) list.unshift([32, 32, 0, 99, -.055, 0]); if (!list.length) return; const d = [];
    for (const [x, z, a, s, k, kind] of list) { const X = wrap(x), Z = wrap(z); for (const i of X < 1 && s < 9 ? [0, N] : X > N - 1 && s < 9 ? [0, -N] : [0]) for (const j of Z < 1 && s < 9 ? [0, N] : Z > N - 1 && s < 9 ? [0, -N] : [0]) d.push(X + i, Z + j, a, s, k, kind, Math.cos(a), Math.sin(a)); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pressb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STREAM_DRAW); this.use(this.P.print); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.quads(0, null, -2, this.pressb, d.length / 8); gl.disable(gl.BLEND);
  }
  frame(data, count, table, L, opt) {
    const gl = this.gl, P = this.P, g = this.g; this.time = opt.time; this.clock += Math.min(opt.dt, .1); this.tick++; this.tris = 0; this.light(opt.sun, opt.day); this.buffers(); const W = this.canvas.width, H = this.canvas.height; this.vw = W; this.vh = H;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); if (count * 4 > this.instCap) { this.instCap = Math.max(count * 6, 1 << 20); gl.bufferData(gl.ARRAY_BUFFER, this.instCap, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count);
    // Shadow frustum hugs the visible ground and snaps to texels so edges do not crawl.
    const r = this.rect, cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, half = Math.min(Math.max(r[2] - r[0], r[3] - r[1]) / 2 + 4, 75); const sv = look([cx + this.sunDir[0] * 90, this.sunDir[1] * 90, cy + this.sunDir[2] * 90], [cx, 0, cy], [0, 0, -1]); const tx = half * 2 / g.shadow; sv.m[12] = Math.round(sv.m[12] / tx) * tx; sv.m[13] = Math.round(sv.m[13] / tx) * tx; this.svp = mul(ortho(half, half, 1, 220), sv.m); this.sr = sv.x; this.su = sv.y; this.sh = [.5 / half, 1 / 219, 0, this.shadows ? 1 : 0];
    const lw = Math.max(r[2] - r[0], r[3] - r[1]) + 6; this.lrect = [cx - lw / 2, cy - lw / 2, 1 / lw, 1 / lw];
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    if (this.tick % 10 === 1 || Math.abs(opt.sun - (this.envSun ?? 9)) > .02) { this.envSun = opt.sun; this.full(P.env, this.env); gl.bindTexture(gl.TEXTURE_2D, this.env.tex[0]); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.lamps.fb); gl.viewport(0, 0, 256, 256); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (table[L.glow * 2 + 1]) { this.use(P.lamp); this.common(P.lamp); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.quads(L.glow, table, -1); gl.disable(gl.BLEND); }
    this.tracks(); gl.enable(gl.DEPTH_TEST);
    if (this.shadows) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.sun.fb); gl.viewport(0, 0, g.shadow, g.shadow); gl.clear(gl.DEPTH_BUFFER_BIT); this.use(P.shadow); gl.uniformMatrix4fv(P.shadow.u.uVP, false, this.svp); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 1.5); this.drawModels(P.shadow, table, 1); if (this.cam.dist < 60) this.wires(table, L, this.svp); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); this.full(P.low, this.low, null, x => gl.uniform2f(x.uPx, 1 / 512, 1 / 512)); gl.enable(gl.DEPTH_TEST); }
    const pools = this.wet(r); if (g.mirror) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.mir.fb); gl.viewport(0, 0, this.mir.w, this.mir.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (pools && this.cam.dist < 70) { const flip = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), eye = this.eye; this.use(P.mirror); this.eye = [eye[0], -eye[1], eye[2]]; this.common(P.mirror); this.eye = eye; gl.uniformMatrix4fv(P.mirror.u.uVP, false, mul(this.vp, flip)); this.drawModels(P.mirror, table, 2); gl.bindTexture(gl.TEXTURE_2D, this.mir.tex[0]); gl.generateMipmap(gl.TEXTURE_2D); } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms.fb); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.use(P.mesh); this.common(P.mesh); this.drawModels(P.mesh, table, 0);
    this.use(P.ground); this.common(P.ground); const u = P.ground.u; gl.uniform4f(u.uRect, r[0] - 2, r[1] - 2, r[2] + 2, r[3] + 2); gl.uniform4f(u.uCursor, opt.cx, opt.cy, 0, 0); gl.uniform1f(u.uGrid, opt.grid ? 1 : 0); gl.uniform4f(u.uTrack, this.track[0] + .5, this.track[1] + .5, 31, 0); this.blank(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.wires(table, L, this.vp);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms.fb); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    if (g.ao) { const px = x => gl.uniform2f(x.uPx, 1 / this.occ.w, 1 / this.occ.h); this.full(P.ao, this.occ, null, px); this.full(P.blur, this.occ2, { uSrc: this.occ.tex[0] }, px); }
    this.full(P.fog, this.mist); this.full(P.combine, this.hdr2, { uScene: this.scene.tex[0], uAO: this.occ2?.tex[0], uFog: this.mist.tex[0] });
    if (g.steady) { const to = this.hist[this.tick & 1], from = this.hist[this.tick & 1 ^ 1]; this.full(P.steady, to, { uSrc: this.hdr2.tex[0], uPast: from.tex[0] }, x => { gl.uniformMatrix4fv(x.uPastVP, false, this.pastVP || this.vp); gl.uniform1f(x.uFresh, this.pastVP ? 0 : 1); }); this.pastVP = this.vp; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdr2.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr2.fb); }
    this.use(P.quad); this.common(P.quad); gl.uniform2f(P.quad.u.uAtlas, this.atlas[0], this.atlas[1]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.drawParticles(opt.dt); gl.blendFunc(gl.ONE, gl.ONE); this.quads(L.glow, table, 0); gl.disable(gl.BLEND);
    const B = this.blooms; let src = this.hdr2; B.forEach((b, i) => { this.full(P.down, b, { uSrc: src.tex[0] }, x => { gl.uniform2f(x.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(x.uFirst, i ? 0 : 1.25); }); src = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) this.full(P.up, B[i - 1], { uSrc: B[i].tex[0] }, x => { gl.uniform2f(x.uPx, 1 / B[i].w, 1 / B[i].h); gl.uniform1f(x.uGain, .82); }); gl.disable(gl.BLEND);
    this.full(P.film, null, { uSrc: this.hdr2.tex[0], uBloom: B[0].tex[0] }, x => gl.uniform1f(x.uGlow, .17 + .12 * this.night));
    // Labels stay crisp and true to colour: drawn after the film, but still hidden by what stands in front.
    this.use(P.quad); this.common(P.quad); gl.uniform2f(P.quad.u.uAtlas, this.atlas[0], this.atlas[1]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.quads(L.bar, table, 2); this.quads(L.mark, table, 1); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null); for (let i = 0; i < 16; i++) gl.bindSampler(i, null);
  }
  // Particles: {x,y,z,vx,vy,vz,size,grow,life,max,r,g,b,a,drag,fall,glow}
  spark(p) { if (this.particles.length < 1400) this.particles.push(Object.assign({ vx: 0, vy: 0, vz: 0, size: .1, grow: 0, life: 1, r: 1, g: 1, b: 1, a: 1, drag: .98, fall: 0 }, p, { max: p.life || 1 })); }
  drawParticles(dt) {
    const a = this.particles; if (!a.length) return; if (!this.pdata) this.pdata = new Float32Array(1400 * 8); let n = 0;
    for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; p.life -= dt; if (p.life <= 0) { a[i] = a[a.length - 1]; a.pop(); continue; } p.vy -= p.fall * dt; p.vx *= p.drag; p.vz *= p.drag; p.x += p.vx * dt; p.y = Math.max(.03, p.y + p.vy * dt); p.z += p.vz * dt; p.size += p.grow * dt; const t = p.life / p.max; const f = Math.min(1, (1 - t) * 6) * Math.min(1, t * 2); this.pdata.set([p.x, p.y, p.z, p.size, p.r, p.g, p.b, p.a * f * (p.glow ? -1 : 1)], n * 8); n++; }
    if (!n) return; const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.parts); gl.bufferData(gl.ARRAY_BUFFER, this.pdata.subarray(0, n * 8), gl.STREAM_DRAW); this.quads(0, null, 3, this.parts, n);
  }
}
