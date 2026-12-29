// Figures: small live pictures of the real models, lit like a plate in a catalogue, for the windows. They have a WebGL context of their
// own and copy one model at a time out of the renderer's buffers, so nothing here can disturb the world's picture. No model, no figure:
// the flat icon is drawn instead.
const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec4 aN; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMat; layout(location=4) in vec2 aUV;
uniform mat4 uVP,uLP; uniform int uAnim; uniform vec3 uPivot,uAxis; uniform float uTurn,uYaw; uniform vec2 uMid; out vec3 vP,vN,vS; out vec4 vC,vM; out vec2 vU;
mat3 rot(vec3 k,float a){ float c=cos(a),s=sin(a),t=1.-c; return mat3(c+k.x*k.x*t,k.y*k.x*t+k.z*s,k.z*k.x*t-k.y*s,k.x*k.y*t-k.z*s,c+k.y*k.y*t,k.z*k.y*t+k.x*s,k.x*k.z*t+k.y*s,k.y*k.z*t-k.x*s,c+k.z*k.z*t); }
void main(){ vec3 p=aPos; mat3 M=mat3(1.); if(uAnim==2) p+=uAxis*uTurn; else if(uAnim>0){ M=rot(uAxis,uTurn); p=M*(p-uPivot)+uPivot; } mat3 Y=rot(vec3(0.,1.,0.),uYaw); p.xz-=uMid; p=Y*p; vN=Y*M*aN.xyz; vP=p; vC=aCol; vM=aMat; vU=aUV; vec4 s=uLP*vec4(p,1.); vS=s.xyz*.5+.5; gl_Position=uVP*vec4(p,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vP,vN,vS; in vec4 vC,vM; in vec2 vU; out vec4 o; uniform vec3 uEye,uTint; uniform float uOn,uNow,uSize,uCut,uFrom; uniform int uKind; uniform sampler2DShadow uS;
vec3 lin(vec3 c){ return c*c*(c*.305306011+.682171111)+c*.012522878; }
// The studio: a warm soft box overhead, a cool strip on the left, a dark bench.
vec3 room(vec3 d,float r){ vec3 c=mix(vec3(.16,.13,.10),vec3(.62,.64,.66),smoothstep(-.35,.7,d.y)); float a=max(dot(d,normalize(vec3(.45,.78,.42))),0.); c+=vec3(3.1,2.75,2.2)*smoothstep(.78-.55*r,.92+.05*r,a)*mix(1.,.22,r); float s=smoothstep(.32+r*.6,.0,abs(d.x+.72))*smoothstep(-.25,.15,d.y)*smoothstep(1.,.55,d.y); c+=vec3(.75,.95,1.25)*s*mix(1.1,.35,r); return c; }
float lit(vec3 q){ if(q.x<.0||q.y<.0||q.x>1.||q.y>1.) return 1.; float l=0.; for(int i=0;i<12;i++){ float t=float(i)*2.4; vec2 k=vec2(cos(t),sin(t))*sqrt((float(i)+.5)/12.)*.012; l+=texture(uS,vec3(q.xy+k,q.z-.004)); } return l/12.; }
void main(){ if(vP.y>uCut||vP.y<uFrom) discard;
  if(uKind==1){ float r=length(vP.xz)/uSize, s=0.; for(int i=0;i<20;i++){ float t=float(i)*2.4; vec2 k=vec2(cos(t),sin(t))*sqrt((float(i)+.5)/20.)*.045; s+=1.-texture(uS,vec3(vS.xy+k,vS.z-.003)); } o=vec4(.10,.07,.03,1.)*(s/20.*.46*smoothstep(1.75,.9,r)); return; }
  vec3 base=lin(vC.rgb); float metal=vM.x, rough=clamp(vM.y,.14,1.), em=vM.z, tint=vM.w, ao=vC.a; vec3 N=normalize(vN), V=normalize(uEye-vP), L=normalize(vec3(.45,.78,.42));
  if(tint>.99&&em>.001&&em<.006){ em=0.; metal=.35; rough=.5; float v=vU.y-uNow*uOn*2., s=abs(fract(v*4.)-.5), c=abs(fract(v*2.-abs(vU.x)*.28)-.5); base=mix(vec3(.02),vec3(.095),smoothstep(.02,.09,s)); base=mix(base,lin(uTint)*.8,smoothstep(.085,.055,c)*step(abs(vU.x),.8)*.85); } else base=mix(base,base*lin(uTint)*1.25,tint);
  float nl=max(dot(N,L),0.), nv=max(dot(N,V),.04), sh=lit(vS); vec3 f0=mix(vec3(.04),base,metal), H=normalize(V+L); float a=rough*rough,nh=max(dot(N,H),0.),d=nh*nh*(a*a-1.)+1., k=a*.5; float spec=a*a/(3.1416*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
  vec3 sun=vec3(2.7,2.35,1.85)*sh, F=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.); vec3 c=base*(1.-metal)*(sun*nl+mix(vec3(.30,.25,.20),vec3(.50,.55,.62),N.y*.5+.5)*ao*ao*1.2)+min(spec*F*3.1416,vec3(5.))*sun*nl;
  vec3 R=reflect(-V,N); vec4 e=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float q=min(e.x*e.x,exp2(-9.28*nv))*e.x+e.y; vec2 b=vec2(-1.04,1.04)*q+e.zw; c+=room(R,rough)*(f0*b.x+b.y)*mix(ao,1.,.3); if(metal<.5&&rough<.62) c+=room(R,.12)*(.04+.6*pow(1.-nv,5.))*ao*.8;
  c+=vec3(.55,.62,.75)*pow(1.-nv,3.)*.32*ao; if(em>.1) c+=base*em*em*(.15+uOn*(3.4+.5*sin(uNow*7.)));
  c+=vec3(1.9,1.15,.35)*smoothstep(.16,.0,uCut-vP.y); c*=.60; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); if(uKind==2){ float g=pow(1.-nv,1.6); o=vec4(mix(vec3(.12,.24,.42),vec3(.24,.42,.66),g),1.)*(.09+.66*g); return; } o=vec4(c,1.); }`;
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const look = (e, t) => { const z = unit(e.map((v, i) => v - t[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const persp = (f, n, r) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); };
const ortho = (w, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / w, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);

export class Figures {
  constructor(G) { this.G = G; this.all = new Set(); this.kept = new Map(); }
  // A canvas that shows item `id`. o: size in px, yaw, spin (turns by itself), sway (follows the pointer), on 0..1, rate of its works, ghost.
  // o.stack shows several models on one spot instead: [{ model, ghost, cut }], cut the height up to which it is built.
  make(id, o = {}) { const c = document.createElement('canvas'), k = Math.min(2, devicePixelRatio || 1), s = o.size || 96; c.className = 'fig'; c.width = c.height = Math.round(s * k); c.style.width = c.style.height = s + 'px'; c.o = { yaw: -.55, on: 0, rate: 1, ph: 0, tilt: .5, ...o, id }; c.show = (id, more) => { Object.assign(c.o, more, { id }); c.of = null; c.born = 0; this.all.add(c); }; this.all.add(c); return c; }
  start() {
    if (this.gl !== undefined) return this.gl; this.gl = null; const c = document.createElement('canvas'), gl = c.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null; c.width = c.height = 64; this.c = c;
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('figure', gl.getShaderInfoLog(o)); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    this.p = p; this.u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); this.u[a.name] = gl.getUniformLocation(p, a.name); }
    const t = this.sh = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 512, 512); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.none = gl.createTexture(); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const f = this.floor = gl.createVertexArray(); gl.bindVertexArray(f); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    c.addEventListener('webglcontextlost', () => { this.gl = undefined; this.kept.clear(); for (const q of this.all) q.of = null; }); return this.gl = gl;
  }
  // One model, copied from the renderer: 32-byte vertices and 4-byte indices.
  model(id) {
    if (this.kept.has(id)) return this.kept.get(id); const r = this.G.r, m = r?.models?.[id]?.near, a = r?.gl, gl = this.gl; let out = null;
    try {
      if (m && gl && !a.isContextLost()) {
        a.bindVertexArray(m.vao); const vb = a.getVertexAttrib(0, a.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING), at = a.getVertexAttribOffset(0, a.VERTEX_ATTRIB_ARRAY_POINTER), ib = a.getParameter(a.ELEMENT_ARRAY_BUFFER_BINDING); a.bindVertexArray(null);
        const lo = Math.min(...m.parts.map(p => p.off)), hi = Math.max(...m.parts.map(p => p.off + p.n * 4)), ix = new Uint32Array((hi - lo) / 4); a.bindBuffer(a.COPY_READ_BUFFER, ib); a.getBufferSubData(a.COPY_READ_BUFFER, lo, ix); let n = 0; for (const i of ix) if (i > n) n = i; const vx = new Float32Array((n + 1) * 8); a.bindBuffer(a.COPY_READ_BUFFER, vb); a.getBufferSubData(a.COPY_READ_BUFFER, at, vx); a.bindBuffer(a.COPY_READ_BUFFER, null);
        let R = 0, y1 = 0; const b = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i <= n; i++) { const x = vx[i * 8], z = vx[i * 8 + 2]; if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (z < b[2]) b[2] = z; if (z > b[3]) b[3] = z; if (vx[i * 8 + 1] > y1) y1 = vx[i * 8 + 1]; } const mx = (b[0] + b[1]) / 2, mz = (b[2] + b[3]) / 2; for (let i = 0; i <= n; i++) R = Math.max(R, Math.hypot(vx[i * 8] - mx, vx[i * 8 + 2] - mz));
        const vao = gl.createVertexArray(), v = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, vx, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
        [[3, gl.FLOAT, false, 0], [4, gl.BYTE, true, 12], [4, gl.UNSIGNED_BYTE, true, 16], [4, gl.UNSIGNED_BYTE, true, 20], [2, gl.FLOAT, false, 24]].forEach(([k, t, q, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, t, q, 32, o); }); gl.bindVertexArray(null);
        out = { vao, v, e, R, y1, mx, mz, parts: m.parts.map(p => ({ ...p, off: p.off - lo })) };
      }
    } catch (x) { console.warn('figure', x); } if (this.kept.size > 24) { const [k, o] = this.kept.entries().next().value; if (o) { gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.v); gl.deleteBuffer(o.e); } this.kept.delete(k); } this.kept.set(id, out); return out;
  }
  // Every frame, for the figures on screen. Those that stand still are drawn once.
  frame(t) { if (!this.all.size) return; const dt = Math.min(.1, (t - (this.t || t)) / 1000); this.t = t; for (const c of this.all) { if (!c.isConnected) { if (c.born) this.all.delete(c); continue; } this.draw(c, dt, t); } }
  draw(c, dt, t) {
    const o = c.o, G = this.G, gl = this.start(), g = c.getContext('2d'), id = o.stack ? 'stack' : o.model ?? (o.id < 200 ? G.d.itemModel + o.id : -1);
    if (gl && c.of !== (o.stack || id)) { c.of = o.stack || id; const q = (o.stack || [{ model: id, ghost: o.ghost }]).map(q => ({ ...q, m: this.model(q.model) })); c.set = q.every(x => x.m) ? q : null; c.key = ''; if (c.set) { const one = q.length < 2; c.box = { R: Math.max(...q.map(x => x.m.R)), y1: Math.max(...q.map(x => x.m.y1)), mx: one ? q[0].m.mx : 0, mz: one ? q[0].m.mz : 0 }; } }
    if (!gl || !c.set) { if (c.born !== o.id) { c.born = o.id; g.clearRect(0, 0, c.width, c.height); if (G.icons && o.id) g.drawImage(G.icons, o.id % 16 * 96, (o.id / 16 | 0) * 96, 96, 96, 0, 0, c.width, c.height); } return; } if (c.set.some(q => !this.kept.has(q.model))) { c.of = null; return this.draw(c, dt, t); }
    const m = c.box, want = o.on ? 1 : 0; o.lit = (o.lit ?? want) + (want - (o.lit ?? want)) * Math.min(1, dt * 5); o.ph += dt * o.rate * o.lit; if (o.spin) o.yaw += dt * o.spin; const px = o.sway ? (G.ui.cx || 0) / innerWidth - .5 : 0; o.lean = (o.lean ?? px) + (px - (o.lean ?? px)) * Math.min(1, dt * 6);
    const yaw = o.yaw + (o.lean || 0) * (o.sway || 0), key = yaw.toFixed(3) + o.ph.toFixed(3) + o.lit.toFixed(2); if (c.born && c.key === key) return; c.key = key; c.born = o.id || 1; const W = c.width, ct = Math.cos(o.tilt), st = Math.sin(o.tilt), fit = Math.max(m.R * .9, (m.y1 * ct + m.R * 1.7 * st) / 2) * (o.fit || 1), cy = m.y1 * .5, d = fit / Math.sin(.19) * 1.02;
    if (this.c.width < W) this.c.width = this.c.height = W; const H = this.c.height, eye = [0, cy + st * d, ct * d], vp = mul(persp(.42, d * .3, d * 3), look(eye, [0, cy, 0])), L = unit([.45, .78, .42]), lp = mul(ortho(fit * 1.5, .01, fit * 8), look(L.map((v, i) => v * fit * 4 + (i === 1 ? cy : 0)), [0, cy, 0]));
    const u = this.u; gl.useProgram(this.p); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.uniformMatrix4fv(u.uLP, false, lp); gl.uniform1f(u.uYaw, yaw); gl.uniform2f(u.uMid, m.mx, m.mz); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uOn, o.lit); gl.uniform1f(u.uNow, o.ph); gl.uniform1f(u.uSize, fit); gl.uniform3fv(u.uTint, o.tint || [1, 1, 1]);
    const parts = m => { gl.bindVertexArray(m.vao); for (const q of m.parts) { const a = o.ph * 8 * q.rate; gl.uniform1i(u.uAnim, q.anim); gl.uniform3fv(u.uPivot, q.pivot); gl.uniform3fv(u.uAxis, q.axis); gl.uniform1f(u.uTurn, q.anim === 1 ? a : q.anim === 2 || q.anim === 4 ? Math.sin(a) * q.amp : q.anim === 3 ? (o.aux || 0) * q.rate : 0); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, q.off); } };
    // What is built is solid up to its cut; the rest is a drawing of itself.
    const solid = () => { gl.uniform1f(u.uFrom, -1e9); for (const q of c.set) if (!q.ghost) { gl.uniform1f(u.uCut, q.cut ?? 1e9); parts(q.m); } gl.uniform1f(u.uCut, 1e9); }, drawn = () => { for (const q of c.set) if (q.ghost || q.cut !== undefined) { gl.uniform1f(u.uFrom, q.ghost ? -1e9 : q.cut); parts(q.m); } gl.uniform1f(u.uFrom, -1e9); }, ghost = c.set.some(q => q.ghost || q.cut !== undefined), any = c.set.some(q => !q.ghost);
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, 512, 512); gl.scissor(0, 0, 512, 512); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1i(u.uKind, 0); gl.uniformMatrix4fv(u.uVP, false, lp); gl.colorMask(false, false, false, false); solid(); gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, this.sh); gl.viewport(0, 0, W, W); gl.scissor(0, 0, W, W); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.uVP, false, vp); solid();
    if (ghost) { gl.colorMask(false, false, false, false); drawn(); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(u.uKind, 2); drawn(); }
    if (any && o.floor !== false) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1i(u.uKind, 1); gl.uniform1i(u.uAnim, 0); gl.uniform1f(u.uYaw, 0); gl.uniform2f(u.uMid, 0, 0); const k = fit * 2.4; gl.uniformMatrix4fv(u.uVP, false, mul(vp, new Float32Array([k, 0, 0, 0, 0, 1, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]))); gl.uniformMatrix4fv(u.uLP, false, mul(lp, new Float32Array([k, 0, 0, 0, 0, 1, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]))); gl.uniform1f(u.uSize, fit / k); gl.bindVertexArray(this.floor); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); }
    g.clearRect(0, 0, W, W); g.drawImage(this.c, 0, H - W, W, W, 0, 0, W, W);
  }
}
