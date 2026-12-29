// A second, small GPU canvas for flat engraved drawings: gears, enamel, icons and words, all in one draw call per layer.
// The chart and the orrery share the one canvas, because a browser only allows a few.
const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
const N = 24, WORDS = 2048; // floats an instance; size of the sheet words are kept on
export const K = { box: 0, disc: 1, icon: 2, word: 3, line: 4, gear: 5, medal: 6, arc: 7, glow: 8, ball: 9, art: 10, arrow: 11, hull: 12, block: 13 };
const hexes = new Map();
export const hex = s => { let c = hexes.get(s); if (!c) { const n = parseInt(s.slice(1), 16); hexes.set(s, c = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]); } return c; };

// iP: place in the drawing, then an offset in pixels. iQ: half size in the drawing, then half size in pixels (a line: far end, width px, width in the drawing).
const VS = HEAD + `
layout(location=0) in vec4 iP; layout(location=1) in vec4 iQ; layout(location=2) in vec4 iR; layout(location=3) in vec4 iU; layout(location=4) in vec4 iC; layout(location=5) in vec4 iD;
uniform vec4 uV; uniform vec2 uS; uniform float uF;
out vec2 vL; flat out vec2 vH; flat out vec4 vR, vU, vC, vD; flat out float vA;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1., c=iP.xy*uV.z+uV.xy+iP.zw, h, x=vec2(cos(iR.y),sin(iR.y)); int k=int(iR.x);
  if(k==4){ vec2 e=iQ.xy*uV.z+uV.xy+iP.zw, d=e-c; float l=length(d); x=l>0.?d/l:vec2(1.,0.); h=vec2(l*.5+iU.y,(iQ.z+iQ.w*uV.z)*.5); c=(c+e)*.5; }
  else h=iQ.xy*uV.z+iQ.zw;
  if(k==5) x=vec2(1.,0.);
  float pad=k==3||k==8?0.:1.5+(k==4?0.:k==5?h.x*.07:0.); vec2 g=h+pad; vL=q*g; vH=h; vR=iR; vU=iU; vC=iC; vD=iD; vA=iR.y; if(k==4&&iU.z>0.) vR.zw=vec2(iR.z,mod(iR.w*uF,iR.z))*uV.z;
  vec2 p=c+mat2(x,vec2(-x.y,x.x))*vL;
  gl_Position=iC.a+iD.a<=0.?vec4(2.,2.,2.,1.):vec4((p/uS*2.-1.)*vec2(1.,-1.),0.,1.);
}`;
// Metal is a fixed sheen around each round part, so wheels turn under the light instead of carrying it with them.
export const METAL = `
uniform vec2 uL;
float sheen(float a){ float l=atan(uL.y,uL.x), x=abs(cos(a-l)), y=abs(cos(a-l+1.05)), z=abs(cos(a-l-.7)); return .66+.5*pow(x,9.)+.26*pow(y,14.)+.16*pow(z,22.)-.16*pow(abs(sin(a-l)),6.); }
vec3 metal(vec3 c,float s){ return s<1.?c*s:mix(c,vec3(1.,.97,.88),min(1.,(s-1.)*1.7)); }
`;
const FS = HEAD + METAL + `
in vec2 vL; flat in vec2 vH; flat in vec4 vR, vU, vC, vD; flat in float vA; uniform float uD, uA; uniform sampler2D uIcons, uWords, uArt; out vec4 o;
float cov(float d){ return clamp(.5-d*uD,0.,1.); }
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec4 over(vec4 a,vec4 b){ return b+a*(1.-b.a); }
vec4 ink(vec3 c,float a){ return vec4(c*a,a); }
void paint();
void main(){ paint(); o*=uA; }
void paint(){ int k=int(vR.x); vec2 p=vL; float r=length(p), an=atan(p.y,p.x);
  if(k==0){ float d=box(p,vH,vR.z), a=cov(d); o=ink(vC.rgb,vC.a*a); if(vR.w>0.) o=over(o,ink(vD.rgb,vD.a*a*cov(-d-vR.w))); return; }
  if(k==1){ float d=r-vH.x, a=cov(d); o=ink(vC.rgb,vC.a*a); if(vR.z>0.) o=ink(vC.rgb,vC.a*a*cov(-d-vR.z)); if(vR.w>0.) o=over(o,ink(vD.rgb,vD.a*a*cov(-d-vR.w))); return; }
  if(k==2){ vec2 u=mix(vU.xy,vU.zw,p/vH*.5+.5); if(any(greaterThan(abs(p),vH))) discard; vec4 t=texture(uIcons,u); float g=dot(t.rgb,vec3(.3,.6,.1)); t.rgb=mix(vec3(g)*vC.rgb,t.rgb*vC.rgb,vR.z); o=t*vC.a; return; }
  if(k==3){ vec2 t=texture(uWords,mix(vU.xy,vU.zw,p/vH*.5+.5)).rg; o=over(ink(vD.rgb,min(1.,t.g*1.15)*vD.a),ink(vC.rgb,t.r*vC.a)); return; }
  if(k==10){ vec4 t=texture(uArt,mix(vU.xy,vU.zw,p/vH*.5+.5)); if(any(greaterThan(abs(p),vH))) discard; t.rgb*=vC.rgb; o=t*vC.a; return; }
  if(k==4){ float a=cov(abs(p.y)-vH.y)*cov(abs(p.x)-vH.x-.35); if(vR.z>0.){ float s=p.x+vH.x-vR.w; float on=clamp(.5+(abs(fract(s/vR.z)-.5)*vR.z-vR.z*(.5-vU.x*.5))*-uD,0.,1.); a*=vU.z>0.?mix(vU.x,on,smoothstep(2.5,6.,vR.z)):on; }
    vec4 b=ink(vC.rgb,vC.a*a); if(vD.a>0.) b=over(b,ink(vD.rgb,vD.a*a*cov(abs(p.y)-vH.y*.42))); o=b; return; }
  if(k==5){ // a wheel: vR.z teeth, vR.w spokes, vU.x root of the teeth, vU.y inside of the rim, vU.z hub, vU.w shape of the teeth (0 square cut, 1 raked like an escape wheel)
    float R=vH.x, q=r/R, a=an-vA, n=vR.z, t=fract(a*n/6.2831853); float up=vU.w>.5?smoothstep(.0,.62,t)*(1.-smoothstep(.86,.98,t)):smoothstep(.12,.34,t)*(1.-smoothstep(.66,.88,t));
    float d=(q-mix(vU.x,1.,up))*R; float hole=1e3; if(vR.w>.5){ float s=abs(fract(a*vR.w/6.2831853+.5)-.5)*6.2831853/vR.w*r; float w=R*.052*(1.+1.2*smoothstep(vU.y*.8,vU.y,q)+1.4*(1.-smoothstep(vU.z,vU.z*1.8,q))); hole=max(max(q-vU.y,vU.z-q)*R,w-s); }
    d=max(d,-hole); float w=max(fwidth(d),.5/uD), A=clamp(.5-d/w,0.,1.); if(A<=0.){ float s=smoothstep(R*.07+3.,0.,d)*.34*vC.a; o=vec4(0.,0.,0.,s*step(d,R*.2)); return; }
    vec2 g=vec2(dFdx(d),-dFdy(d)); g/=max(length(g),1e-4); float e=smoothstep(-min(3.4,R*.03),0.,d), l=dot(g,normalize(uL));
    float s=sheen(an)*(.93+.07*sin(q*R*1.1)); s=mix(s,1.02+l*.72,e*.85); s*=1.-.34*smoothstep(R*.012,0.,abs(q-vU.y-.045)*R-.4); vec3 c=metal(vC.rgb,s);
    float J=vU.z*.5; if(q<J){ float z=q/J; c=mix(vD.rgb*(1.35-.9*z),vec3(1.,.9,.86),smoothstep(.45,.0,length(p/R/J-uL*vec2(.4)))*.9); c=mix(c,metal(vC.rgb,sheen(an)*1.1),smoothstep(.72,.8,z)); }
    o=ink(c,A*vC.a); return; }
  if(k==6){ // an enamel medallion in a metal rim: vU.x progress round the rim, vU.y how brightly lit, vU.z how deep the shadow, vU.w rim width
    float R=vH.x/1.5, d=r-R; float A=cov(d), sh=smoothstep(R*.42,-R*.1,length(p-vec2(0.,R*.13))-R)*vU.z; o=vec4(0.,0.,0.,sh*.55*vC.a);
    if(vU.y>0.){ float g=smoothstep(R*1.5,R*.94,r); o+=vec4(vec3(1.,.84,.5)*g*g*vU.y*.62*vC.a,0.); } if(A<=0.) return;
    float W=vU.w*R, i=cov(r-(R-W)); vec3 m=metal(vC.rgb,sheen(an)*mix(.8,1.18,smoothstep(0.,1.,.5-.5*dot(p/max(r,1e-3),vec2(.0,1.))))); m*=1.-.35*cov(abs(r-(R-W*.5))-W*.11-.3)*step(5.,W); m=mix(m,m*1.25+.06,cov(abs(d+.8)-.5));
    if(vU.x>0.){ float t=fract(an/6.2831853+.25), on=clamp((vU.x-t)*6.2831853*r*uD+.5,0.,1.); m=mix(m,mix(vec3(.75,.21,.13),vec3(1.,.5,.36),smoothstep(W*.5,0.,abs(r-(R-W*.5)))*.5),on); }
    float z=r/max(1.,R-W); vec2 h=p/R-uL*.42; vec3 e=vD.rgb*(1.05-.17*z*z-.05*p.y/R); e=mix(e,vec3(1.),.42*smoothstep(.5,.0,length(h*vec2(1.,1.5)))*vD.a); e*=1.-.32*smoothstep(R-W*2.2,R-W,r)*step(.0,dot(p,-uL)+R*.6)*.8;
    o=over(o,ink(mix(m,e,i),A*vC.a)); return; }
  if(k==7){ float w=vH.x*vR.w, d=abs(r-(vH.x-w*.5))-w*.5, t=fract((an-vA)/6.2831853+.25), on=clamp((vR.z-t)*6.2831853*r*uD+.5,0.,1.)*step(1e-4,vR.z), a=cov(d); o=over(ink(vD.rgb,vD.a*a),ink(vC.rgb,vC.a*a*on)); return; }
  if(k==8){ float x=clamp(1.-length(p/vH),0.,1.); x=x*x*(3.-2.*x); if(vR.z>0.) x*=smoothstep(vR.z,vR.z+.12,length(p/vH)); o=vec4(vC.rgb*x*vC.a,x*vC.a*vR.w); return; }
  if(k==9){ float R=vH.x, d=r-R, A=cov(d); if(A<=0.){ o=vec4(0.); return; } vec3 n=vec3(p/R,sqrt(max(0.,1.-dot(p,p)/R/R))); vec3 l=normalize(vec3(uL*.9,.55)); float f=max(0.,dot(n,l)); vec3 v=reflect(-l,n);
    float b=.92+.08*sin(n.y*9.+sin(n.x*4.+vA)*1.2); vec3 c=vC.rgb*b*(.2+.95*f)+vec3(1.,.95,.85)*pow(max(0.,v.z),26.)*.75+vC.rgb*pow(1.-n.z,3.)*.35; o=ink(c,A*vC.a); return; }
  if(k==11){ vec2 q=p/vH; q.x=abs(q.x); float t=(q.y+1.)*.5, e=max(q.x-t*.82,q.y-.78+.62*(1.-q.x/.82)*0.+(.34*(1.-q.x)))*vH.y*.8; float A=cov(e), i=cov(e+2.2); o=over(ink(vD.rgb,vD.a*A),ink(vC.rgb*(q.x*sign(p.x)>0.?.86:1.08),vC.a*i)); return; }
  if(k==12){ // a broken hull seen from above
    vec2 q=p/vH; float y=q.x, w=.86*sqrt(max(0.,1.-pow(abs(y),2.6)))*(1.-.18*y), d=(abs(q.y)-w)*vH.y, gap=abs(y-.12+.16*sin(q.y*7.))-.075; d=max(d,-gap*vH.x); float A=cov(d), e=cov(d+1.4); float rib=cov((abs(fract(y*7.+.5)-.5)/7.*vH.x)-.55); float keel=cov(abs(p.y)-.7);
    vec3 c=mix(vD.rgb,vC.rgb,max(max(1.-e,rib*.75),keel)); o=ink(c,A*vC.a); return; }
  if(k==13){ // a building in ink: outline, wash, and a hatched shadow side
    float d=box(p,vH,vR.z), A=cov(d), e=cov(-d-vR.w), h=fract((p.x+p.y)/max(3.2,vU.x)); float s=smoothstep(.05,.45,(p.x/vH.x+p.y/vH.y)*.5+.12); float hat=clamp((abs(h-.5)-.33)*max(3.2,vU.x)*uD+.5,0.,1.)*s*vU.y; vec3 c=mix(vC.rgb*(1.12-.22*(p.y/vH.y*.5+.5)),vD.rgb,max(hat*.7,e)); o=ink(c,A*mix(vC.a,vD.a,max(hat*.6,e))); return; }
  o=vec4(1.,0.,1.,1.);
}`;

const QUAD = HEAD + `out vec2 vT; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vT=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;

// One layer: a growing list of instances. Static layers are sent once and moved by the view alone.
export class Layer {
  constructor(ink, cap = 256) { this.ink = ink; this.a = new Float32Array(cap * N); this.n = 0; this.dirty = true; const gl = ink.gl; this.buf = gl.createBuffer(); this.vao = gl.createVertexArray(); this.cap = 0; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, N * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); }
  clear() { this.n = 0; this.dirty = true; return this; }
  add(kind, x, y, dx, dy, q0, q1, q2, q3, rot, a, b, u0, u1, u2, u3, c, ca, d, da) {
    let o = this.n++ * N, A = this.a; if (o + N > A.length) { const B = new Float32Array(A.length * 2); B.set(A); A = this.a = B; }
    A[o] = x; A[o + 1] = y; A[o + 2] = dx; A[o + 3] = dy; A[o + 4] = q0; A[o + 5] = q1; A[o + 6] = q2; A[o + 7] = q3; A[o + 8] = kind; A[o + 9] = rot; A[o + 10] = a; A[o + 11] = b; A[o + 12] = u0; A[o + 13] = u1; A[o + 14] = u2; A[o + 15] = u3;
    A[o + 16] = c[0]; A[o + 17] = c[1]; A[o + 18] = c[2]; A[o + 19] = ca; A[o + 20] = d[0]; A[o + 21] = d[1]; A[o + 22] = d[2]; A[o + 23] = da; this.dirty = true;
  }
  // w and h, r: half sizes. World sizes first, then pixels.
  box(x, y, dx, dy, w, h, pw, ph, c, ca = 1, round = 0, d = c, stroke = 0, da = 1) { this.add(K.box, x, y, dx, dy, w, h, pw, ph, 0, round, stroke, 0, 0, 0, 0, c, ca, d, da); }
  disc(x, y, dx, dy, w, pw, c, ca = 1, d = c, stroke = 0, da = 1) { this.add(K.disc, x, y, dx, dy, w, w, pw, pw, 0, 0, stroke, 0, 0, 0, 0, c, ca, d, da); }
  ring(x, y, dx, dy, w, pw, thick, c, ca = 1) { this.add(K.disc, x, y, dx, dy, w, w, pw, pw, 0, thick, 0, 0, 0, 0, 0, c, ca, c, 0); }
  glow(x, y, dx, dy, w, pw, c, ca = 1, hole = 0, solid = 0) { this.add(K.glow, x, y, dx, dy, w, w, pw, pw, 0, hole, solid, 0, 0, 0, 0, c, ca, c, 0); }
  line(x0, y0, x1, y1, px, w, c, ca = 1, dash = 0, phase = 0, on = .5, d = c, da = 0, dx = 0, dy = 0) { this.add(K.line, x0, y0, dx, dy, x1, y1, px, w, 0, dash, phase, on, 0, 0, 0, c, ca, d, da); }
  // Dashes that belong to the drawing and run along it: every `gap` units, `speed` units a second.
  flow(x0, y0, x1, y1, w, c, gap, speed, on = .5, ca = 1) { this.add(K.line, x0, y0, 0, 0, x1, y1, 0, w, 0, gap, speed, on, 0, 1, 0, c, ca, c, 0); }
  icon(i, x, y, dx, dy, w, pw, a = 1, colour = 1, tint = WHITE) { const c = i % 16, r = i / 16 | 0, e = .004; this.add(K.icon, x, y, dx, dy, w, w, pw, pw, 0, colour, 0, (c + e) / 16, (r + e) / 14, (c + 1 - e) / 16, (r + 1 - e) / 14, tint, a, tint, 0); }
  // A word made by ink.word. Sizes are its own, times k.
  word(w, x, y, dx, dy, c, ca = 1, d = WHITE, da = 0, rot = 0, k = 1) { if (!w) return; const D = this.ink.dpr; if (this.ink.still && !rot && k === 1) { const v = this.ink.view; dx = Math.round((x * v[2] + v[0] + dx - w.w / 2) * D) / D + w.w / 2 - x * v[2] - v[0]; dy = Math.round((y * v[2] + v[1] + dy - w.h / 2) * D) / D + w.h / 2 - y * v[2] - v[1]; } this.add(K.word, x, y, dx, dy, 0, 0, w.w / 2 * k, w.h / 2 * k, rot, 0, 0, w.u0, w.v0, w.u1, w.v1, c, ca, d, da); }
  gear(x, y, dx, dy, w, pw, rot, teeth, spokes, c, a = 1, { root = .9, inner = .76, hub = .2, rake = 0, jewel = RUBY } = {}) { this.add(K.gear, x, y, dx, dy, w, w, pw, pw, rot, teeth, spokes, root, inner, hub, rake, c, a, jewel, 1); }
  medal(x, y, dx, dy, w, pw, rim, face, a = 1, prog = 0, lit = 0, shade = 1, wide = .15) { this.add(K.medal, x, y, dx, dy, w * 1.5, w * 1.5, pw * 1.5, pw * 1.5, 0, 0, 0, prog, lit, shade, wide, rim, a, face, 1); }
  sweep(x, y, dx, dy, w, pw, share, thick, c, ca, d, da, rot = 0) { this.add(K.arc, x, y, dx, dy, w, w, pw, pw, rot, share, thick, 0, 0, 0, 0, c, ca, d, da); }
  ball(x, y, dx, dy, w, pw, c, a = 1, spin = 0) { this.add(K.ball, x, y, dx, dy, w, w, pw, pw, spin, 0, 0, 0, 0, 0, 0, c, a, c, 0); }
  art(q, x, y, dx, dy, w, h, pw, ph, a = 1, rot = 0, c = WHITE) { this.add(K.art, x, y, dx, dy, w, h, pw, ph, rot, 0, 0, q[0], q[1], q[2], q[3], c, a, c, 0); }
  free() { this.ink.gl.deleteBuffer(this.buf); this.ink.gl.deleteVertexArray(this.vao); }
}
export const WHITE = [1, 1, 1], BLACK = [0, 0, 0], RUBY = hex('#9c1f22');

export class Ink {
  static one() { if (!Ink.it || Ink.it.lost) Ink.it = new Ink(); return Ink.it; }
  constructor() {
    const c = this.canvas = document.createElement('canvas'), gl = this.gl = c.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw Error('no second canvas');
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); this.view = new Float32Array([0, 0, 1, 1]); this.light = [-.55, -.83]; this.words = new Map(); this.backs = {}; this.still = true; this.dpr = 1; this.flow = 0;
    this.p = this.program(VS, FS); this.empty = gl.createVertexArray(); this.scratch = document.createElement('canvas'); this.sg = this.scratch.getContext('2d', { willReadFrequently: true });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.tIcons = this.texture(null, true); this.tArt = this.texture(null, true); this.sheet();
  }
  program(vs, fs) { const gl = this.gl, p = gl.createProgram(), q = []; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); q.push(o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('shader: ' + q.map(o => gl.getShaderInfoLog(o)).join(' ') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; }
  texture(src, mips, near) { const gl = this.gl, t = gl.createTexture(); this.fill(t, src, mips, near); return t; }
  fill(t, src, mips, near) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); if (mips && src) gl.generateMipmap(gl.TEXTURE_2D); this.wrap(mips && src ? gl.LINEAR_MIPMAP_LINEAR : near ? gl.NEAREST : gl.LINEAR, near ? gl.NEAREST : gl.LINEAR); }
  wrap(min, mag) { const gl = this.gl; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  // A plain table of numbers for a background shader: n bytes a cell, or 'f' for one real number.
  table(t, w, h, bytes, n = 4, near) { const gl = this.gl; t ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); const f = n === 'f' ? [gl.R16F, gl.RED, gl.FLOAT] : n === 1 ? [gl.R8, gl.RED, gl.UNSIGNED_BYTE] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], bytes); this.wrap(near ? gl.NEAREST : gl.LINEAR, near ? gl.NEAREST : gl.LINEAR); return t; }
  icons(c) { if (this.iconSrc === c) return; this.iconSrc = c; this.fill(this.tIcons, c, true); }

  // Words are drawn once and kept: letters in red, the halo round them in green.
  sheet() { const gl = this.gl; this.tWords ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tWords); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WORDS, WORDS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.wrap(gl.LINEAR, gl.LINEAR); this.words.clear(); this.wx = this.wy = 1; this.wh = 0; this.age = (this.age || 0) + 1; }
  word(s, size = 13, { face = 'Jost', weight = 500, halo = 3, track = 0, lines = 0, lead = 1.14, slant = 0 } = {}) {
    const key = s + '|' + size + face + weight + halo + track + lines + slant; let w = this.words.get(key); if (w) return w; const g = this.sg, D = this.dpr, font = `${weight} ${size * D}px ${face},Jost,sans-serif`; g.font = font; const sp = track * D, wide = t => { let x = 0; if (!sp) return g.measureText(t).width; for (const ch of t) x += g.measureText(ch).width + sp; return x - sp; };
    const L = lines > 1 ? fold(s, lines, wide, lines === 9) : [s], ws = L.map(wide), pad = Math.ceil((halo + 1) * D) + 1, lh = size * lead * D, tw = Math.max(1, ...ws), W = Math.min(WORDS - 2, Math.ceil(tw + pad * 2 + Math.abs(slant) * size * D)), H = Math.ceil(lh * (L.length - 1) + size * 1.3 * D + pad * 2);
    this.scratch.width = W; this.scratch.height = H; g.font = font; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter'; if (slant) g.setTransform(1, 0, -slant, 1, slant * H * .5, 0);
    const each = f => L.forEach((t, i) => { let x = (W - ws[i]) / 2; const y = pad + size * 1.0 * D + i * lh; if (!sp) return f(t, x, y); for (const ch of t) { f(ch, x, y); x += g.measureText(ch).width + sp; } });
    if (halo) { g.strokeStyle = '#0f0'; g.lineWidth = halo * 2 * D; g.globalAlpha = .5; each((t, x, y) => g.strokeText(t, x, y)); g.lineWidth = halo * D; g.globalAlpha = 1; each((t, x, y) => g.strokeText(t, x, y)); } g.fillStyle = '#f00'; each((t, x, y) => g.fillText(t, x, y));
    if (this.wx + W + 1 > WORDS) { this.wx = 1; this.wy += this.wh + 1; this.wh = 0; } if (this.wy + H + 1 > WORDS) { this.sheet(); this.full = true; } const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tWords); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, this.wx, this.wy, gl.RGBA, gl.UNSIGNED_BYTE, this.scratch);
    w = { u0: this.wx / WORDS, v0: this.wy / WORDS, u1: (this.wx + W) / WORDS, v1: (this.wy + H) / WORDS, w: W / D, h: H / D, tw: tw / D, th: (lh * (L.length - 1) + size * D) / D, n: L.length }; this.wx += W + 1; this.wh = Math.max(this.wh, H); this.words.set(key, w); return w;
  }

  // Fits the canvas to its place on the page, which may itself be shown larger. Returns true if it changed size.
  fit(w, h, most = 2, by = 0) { const r = by || (this.canvas.isConnected && this.canvas.getBoundingClientRect().width / w) || 1, k = Math.min(most, (devicePixelRatio || 1) * r), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)); this.w = w; this.h = h; if (this.dpr !== k) { this.dpr = k; this.sheet(); } if (this.canvas.width === W && this.canvas.height === H) return false; this.canvas.width = W; this.canvas.height = H; return true; }
  begin() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.disable(gl.BLEND); }
  ready(name, fs) { return this.backs[name] ??= this.program(QUAD, HEAD + METAL + fs); }
  back(name, fs, set) { const gl = this.gl, q = this.ready(name, fs), u = q.u; gl.useProgram(q.p); gl.uniform4fv(u.uV, this.view); gl.uniform2f(u.uS, this.w, this.h); if (u.uD) gl.uniform1f(u.uD, this.dpr); if (u.uL) gl.uniform2fv(u.uL, this.light); set(gl, u); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  bind(unit, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.activeTexture(gl.TEXTURE0); }
  draw(L, alpha = 1, view = this.view) {
    if (!L.n) return; const gl = this.gl, u = this.p.u; gl.bindBuffer(gl.ARRAY_BUFFER, L.buf); if (L.dirty) { L.dirty = false; const f = L.a.subarray(0, L.n * N); if (L.cap < L.n) { L.cap = L.a.length / N; gl.bufferData(gl.ARRAY_BUFFER, L.a.byteLength, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, f); }
    gl.useProgram(this.p.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform4fv(u.uV, view); gl.uniform2f(u.uS, this.w, this.h); gl.uniform1f(u.uD, this.dpr); gl.uniform1f(u.uA, alpha); gl.uniform1f(u.uF, this.flow); gl.uniform2fv(u.uL, this.light); this.bind(0, this.tIcons); this.bind(1, this.tWords); this.bind(2, this.tArt); gl.uniform1i(u.uIcons, 0); gl.uniform1i(u.uWords, 1); gl.uniform1i(u.uArt, 2);
    gl.bindVertexArray(L.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.n); gl.bindVertexArray(null);
  }
}
// Breaks a name over two lines, as evenly as it can. Short names stay on one.
function fold(s, most, wide) { if (s.length < 13 || !s.includes(' ')) return [s]; const w = s.split(' '); let best = [s], b = 1e9; for (let i = 1; i < w.length; i++) { const L = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(...L.map(wide)); if (m < b) { b = m; best = L; } } return best; }

// A view you can throw: drag, wheel about the pointer, and it runs on and settles. Positions are in the drawing; z is pixels a unit.
export class Throw {
  constructor(o) { Object.assign(this, { x: 0, y: 0, z: 1, min: .2, max: 2, cx: 0, cy: 0, vx: 0, vy: 0, drag: null, trip: null, ax: null, moved: 0 }, o); this.zt = this.z; }
  put(x, y, z = this.z) { this.x = x; this.y = y; this.z = this.zt = z; this.vx = this.vy = 0; this.trip = null; this.ax = null; }
  screen(x, y) { return [this.cx + (x - this.x) * this.z, this.cy + (y - this.y) * this.z]; }
  world(sx, sy) { return [this.x + (sx - this.cx) / this.z, this.y + (sy - this.cy) / this.z]; }
  grab(sx, sy, t) { this.drag = { sx, sy, x: this.x, y: this.y, t, far: 0, log: [[t, sx, sy]] }; this.vx = this.vy = 0; this.trip = null; }
  pull(sx, sy, t) { const d = this.drag; if (!d) return false; d.far = Math.max(d.far, Math.hypot(sx - d.sx, sy - d.sy)); if (d.far > 4) { this.x = d.x - (sx - d.sx) / this.z; this.y = d.y - (sy - d.sy) / this.z; d.log.push([t, sx, sy]); while (d.log.length > 2 && t - d.log[0][0] > 90) d.log.shift(); } return d.far > 4; }
  let(t) { const d = this.drag; this.drag = null; if (!d) return 0; const a = d.log[0], b = d.log[d.log.length - 1], s = (b[0] - a[0]) / 1000; if (d.far > 4 && s > .01 && t - b[0] < 60) { this.vx = -(b[1] - a[1]) / s / this.z; this.vy = -(b[2] - a[2]) / s / this.z; } return d.far; }
  zoomBy(sx, sy, k) { this.trip = null; this.zt = Math.max(this.min, Math.min(this.max, this.zt * k)); this.ax = [sx, sy]; this.vx = this.vy = 0; }
  // Two fingers: what was under them stays under them.
  pinch(x0, y0, x1, y1, k) { const [wx, wy] = this.world(x0, y0); this.trip = null; this.z = this.zt = Math.max(this.min, Math.min(this.max, this.z * k)); this.x = wx - (x1 - this.cx) / this.z; this.y = wy - (y1 - this.cy) / this.z; }
  // Flies there: pulls back far enough to see both ends, then comes down.
  fly(x, y, z = this.z, ms = 620, back = true) { z = Math.max(this.min, Math.min(this.max, z)); const d = Math.hypot(x - this.x, y - this.y), wide = Math.min(this.z, z, Math.max(this.min, Math.min(this.w || 900, this.h || 700) * .62 / (d + 1))); this.vx = this.vy = 0; this.drag = null; this.ax = null; this.trip = { x0: this.x, y0: this.y, z0: this.z, x, y, z, dip: back ? Math.max(0, Math.log(Math.min(this.z, z) / wide)) : 0, t: 0, ms }; }
  busy() { return !!(this.trip || this.drag || Math.abs(this.vx) + Math.abs(this.vy) > .5 / this.z || Math.abs(Math.log(this.zt / this.z)) > .002); }
  // Returns true while it moves.
  step(dt) {
    const T = this.trip; if (T) { T.t = Math.min(1, T.t + dt * 1000 / T.ms); const s = T.t, e = s < .5 ? 8 * s * s * s * s : 1 - Math.pow(-2 * s + 2, 4) / 2; this.x = T.x0 + (T.x - T.x0) * e; this.y = T.y0 + (T.y - T.y0) * e; this.z = this.zt = Math.exp(Math.log(T.z0) + (Math.log(T.z) - Math.log(T.z0)) * e - T.dip * Math.sin(Math.PI * e)); if (T.t >= 1) { this.trip = null; this.x = T.x; this.y = T.y; this.z = this.zt = T.z; } return true; }
    let go = !!this.drag; const f = Math.log(this.zt / this.z); if (Math.abs(f) > .0008) { const o = this.z; this.z *= Math.exp(f * (1 - Math.exp(-15 * dt))); if (this.ax && !this.drag) { this.x += (this.ax[0] - this.cx) * (1 / o - 1 / this.z); this.y += (this.ax[1] - this.cy) * (1 / o - 1 / this.z); } go = true; } else if (this.z !== this.zt) this.z = this.zt;
    if (!this.drag && (this.vx || this.vy)) { this.x += this.vx * dt; this.y += this.vy * dt; const k = Math.exp(-4.2 * dt); this.vx *= k; this.vy *= k; if (Math.hypot(this.vx, this.vy) * this.z < 6) this.vx = this.vy = 0; go = true; }
    if (this.reach && !this.drag) { const [x0, y0, x1, y1] = this.reach, k = 1 - Math.exp(-11 * dt), bx = this.x < x0 ? x0 - this.x : this.x > x1 ? x1 - this.x : 0, by = this.y < y0 ? y0 - this.y : this.y > y1 ? y1 - this.y : 0; if (bx || by) { this.x += bx * k; this.y += by * k; if (Math.abs(bx) + Math.abs(by) > .5 / this.z) go = true; if (bx) this.vx *= .8; if (by) this.vy *= .8; } }
    return go;
  }
}

// Hands a canvas to a view: drag, wheel, pinch, tap, and the other button (or a long press) for the second meaning.
export function wire(c, v, { tap, alt, hover, wake }) {
  const P = new Map(); let gap = null, hold = 0; const at = e => { const b = c.getBoundingClientRect(), k = c.clientWidth / b.width || 1; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; }, two = () => { const [a, b] = [...P.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
  c.onpointerdown = e => { const q = at(e); c.setPointerCapture?.(e.pointerId); P.set(e.pointerId, q); clearTimeout(hold); if (P.size === 2) { v.drag = null; gap = two(); } else if (P.size === 1) { v.grab(...q, e.timeStamp); v.drag.b = e.button; if (e.pointerType === 'touch') { hover?.(...q); hold = setTimeout(() => { if (v.drag && v.drag.far < 6) { v.drag = null; alt?.(...q); } }, 480); } } wake?.(); };
  c.onpointermove = e => { const q = at(e); if (P.has(e.pointerId)) P.set(e.pointerId, q); if (P.size === 2) { const t = two(); v.pinch(gap[0], gap[1], t[0], t[1], t[2] / Math.max(1, gap[2])); gap = t; } else if (v.drag) { if (v.pull(...q, e.timeStamp)) { clearTimeout(hold); hover?.(-1, -1); } } else hover?.(...q); wake?.(); };
  const up = e => { const was = P.size; P.delete(e.pointerId); clearTimeout(hold); if (was !== 1 || !v.drag) { v.drag = null; return; } const b = v.drag.b, far = v.let(e.timeStamp), q = at(e); if (e.type === 'pointerup' && far < 5) (b === 2 ? alt : b === 0 ? tap : null)?.(...q, e); wake?.(); };
  c.onpointerup = up; c.onpointercancel = up; c.onpointerleave = () => { if (!P.size) hover?.(-1, -1); };
  c.onwheel = e => { e.preventDefault(); const d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; v.zoomBy(...at(e), Math.exp(-Math.max(-160, Math.min(160, d)) * (e.ctrlKey ? .011 : .0021))); wake?.(); };
}
// The small buttons in the corner of a drawing, engraved with one pen.
const PEN = { in: 'M10 4v12M4 10h12', out: 'M4 10h12', me: 'M10 2v4M10 14v4M2 10h4M14 10h4M10 6a4 4 0 1 0 .01 0', all: 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4', keep: 'M10 3v9M6 9l4 4 4-4M3 16h14' };
export function corner(list) { const z = document.createElement('div'); z.className = 'zoom'; for (const [pen, name, f] of list) { const b = document.createElement('button'); b.type = 'button'; b.dataset.tip = name; b.setAttribute('aria-label', name); b.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${PEN[pen]}"/></svg>`; b.onclick = f; z.append(b); } return z; }
