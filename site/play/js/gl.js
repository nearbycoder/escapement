// WebGL2 renderer. Blood decides what is where; this file only draws the lists it is given.
const VS_COMMON = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aN; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMat; layout(location=4) in vec2 aUV;
layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC;
uniform mat4 uVP; uniform int uAnim; uniform vec3 uPivot, uAxis; uniform float uRate, uAmp, uSway, uMini;
mat3 rot(vec3 k, float a){ float c=cos(a), s=sin(a), t=1.-c;
  return mat3(c+k.x*k.x*t, k.y*k.x*t+k.z*s, k.z*k.x*t-k.y*s, k.x*k.y*t-k.z*s, c+k.y*k.y*t, k.z*k.y*t+k.x*s, k.x*k.z*t+k.y*s, k.y*k.z*t-k.x*s, c+k.z*k.z*t); }
void place(out vec3 p, out vec3 n){
  p=aPos; n=aN.xyz; float ph=iC.x*uRate;
  if(uAnim==1){ mat3 m=rot(uAxis,ph); p=m*(p-uPivot)+uPivot; n=m*n; }
  else if(uAnim==2){ p+=uAxis*sin(ph)*uAmp; }
  else if(uAnim==3){ mat3 m=rot(uAxis,iC.y*uRate); p=m*(p-uPivot)+uPivot; n=m*n; }
  else if(uAnim==4){ mat3 m=rot(uAxis,sin(ph)*uAmp); p=m*(p-uPivot)+uPivot; n=m*n; }
  p*=iC.z*uMini;
  float c=cos(iA.w), s=sin(iA.w);
  p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); n=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);
  if(uSway>0.) p.x+=sin(iC.x+iA.x)*.035*uSway*p.y;
  p+=iA.xyz;
}`;
const VS_MESH = VS_COMMON + `
uniform mat4 uSunVP; out vec3 vP; out vec3 vN; out vec4 vCol; out vec4 vMat; out vec2 vUV; flat out vec4 vI; flat out vec2 vJ; out vec4 vS; out float vLy;
void main(){ vec3 p,n; place(p,n); vP=p; vN=n; vCol=aCol; vMat=aMat; vUV=aUV; vI=iB; vJ=vec2(iC.y,iC.w); vLy=aPos.y; vS=uSunVP*vec4(p+n*.03,1.); gl_Position=uVP*vec4(p,1.); }`;
const VS_SHADOW = VS_COMMON + `
flat out float vF; void main(){ vec3 p,n; place(p,n); vF=iC.w; gl_Position=uVP*vec4(p,1.); }`;
const FS_SHADOW = `#version 300 es
precision mediump float; flat in float vF; void main(){ if(vF>.5&&vF<3.5) discard; }`;
const LIGHT = `
uniform vec3 uEye, uSunDir, uSunCol, uSkyCol, uGndCol; uniform highp sampler2DShadow uShadow; uniform float uTime, uNight;
float shade(vec4 s){ vec3 q=s.xyz/s.w*.5+.5; if(q.x<.0||q.y<.0||q.x>1.||q.y>1.||q.z>1.) return 1.;
  float t=1./2048., r=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) r+=texture(uShadow,vec3(q.xy+vec2(i,j)*t*1.1,q.z-.0011)); return r/9.; }
vec3 lin(vec3 c){ return c*c*(c*.305306011+.682171111)+c*.012522878; }
vec3 tone(vec3 x){ x*=.92; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }`;
const FS_MESH = `#version 300 es
precision highp float;
in vec3 vP; in vec3 vN; in vec4 vCol; in vec4 vMat; in vec2 vUV; flat in vec4 vI; flat in vec2 vJ; in vec4 vS; in float vLy; out vec4 o;
uniform float uReveal;` + LIGHT + `
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }
void main(){
  float flag=vJ.y; vec3 base=lin(vCol.rgb); float ao=vCol.a; float metal=vMat.x, rough=max(vMat.y,.08), em=vMat.z, tint=vMat.w;
  bool belt = tint>.99 && em>.001 && em<.006;
  vec3 N=normalize(vN);
  if(belt){ em=0.; metal=.1; rough=.75;
    float v=vUV.y-uTime*vJ.x; float slat=abs(fract(v*4.)-.5); float ch=abs(fract(v*2.-abs(vUV.x)*.28)-.5);
    vec3 dark=vec3(.055,.058,.062); base=mix(dark*.55,dark*1.35,smoothstep(.03,.1,slat)); base=mix(base,lin(vI.rgb)*.75,smoothstep(.085,.055,ch)*step(abs(vUV.x),.8)*.8); }
  else base=mix(base,base*lin(vI.rgb)*1.25,tint);
  bool ghost=flag>.5&&flag<1.5, ok=flag>1.5&&flag<2.5, bad=flag>2.5&&flag<3.5, kill=flag>3.5&&flag<4.5;
  if(ghost&&uReveal>0.){ if(vLy<uReveal*vI.x) ghost=false; }
  if(ghost){ if(bayer(gl_FragCoord.xy)>.5) discard; }
  if(ok||bad){ if(bayer(gl_FragCoord.xy)>.78) discard; }
  vec3 V=normalize(uEye-vP), L=uSunDir, H=normalize(V+L);
  float nl=max(dot(N,L),0.), nv=max(dot(N,V),.05), nh=max(dot(N,H),0.), vh=max(dot(V,H),0.);
  float sh=nl>0.?shade(vS):0.;
  vec3 f0=mix(vec3(.04),base,metal); float a=rough*rough, a2=a*a, d=nh*nh*(a2-1.)+1.;
  float D=a2/(3.1416*d*d), k=(rough+1.)*(rough+1.)/8., G=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k); vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
  vec3 spec=min(D*G*F/(4.*nl*nv+.001),vec3(6.))*1.8;
  vec3 amb=mix(uGndCol,uSkyCol,N.y*.5+.5);
  vec3 R=reflect(-V,N); float band=smoothstep(-.1,.35,R.y); vec3 env=mix(uGndCol*.7,mix(uSkyCol*1.5,uSkyCol*.8,smoothstep(.3,1.,R.y)),band);
  vec3 c=base*(1.-metal)*(uSunCol*nl*sh+amb*ao)+spec*uSunCol*nl*sh+env*mix(f0,vec3(max(1.-rough,.04)),pow(1.-nv,5.))*ao*(1.7-rough*.9);
  c+=base*em*em*vI.a*(1.6+uNight*3.4)+base*em*.12;
  float rim=pow(1.-nv,3.);
  if(ghost) c=mix(vec3(.12,.38,.75),c,.25)+rim*vec3(.2,.5,.9);
  if(ok) c=mix(c,vec3(.35,.72,.42)*(.35+.65*nl),.35)+rim*vec3(.2,.5,.25);
  if(bad) c=mix(c,vec3(.85,.16,.1),.65);
  if(kill) c=mix(c,vec3(.9,.18,.1),.5)+rim*vec3(.5,.1,.05);
  o=vec4(tone(c),1.);
}`;
const VS_GROUND = `#version 300 es
precision highp float; uniform mat4 uVP,uSunVP; uniform vec4 uRect; out vec2 vW; out vec4 vS;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 w=mix(uRect.xy,uRect.zw,q); vW=w; vS=uSunVP*vec4(w.x,0.,w.y,1.); gl_Position=uVP*vec4(w.x,0.,w.y,1.); }`;
const FS_GROUND = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec2 vW; in vec4 vS; out vec4 o; uniform sampler2D uTiles; uniform sampler2DArray uTex; uniform sampler2D uDetail; uniform vec4 uCursor; uniform float uGrid;` + LIGHT + `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.03+7.)*.28+vn(p*4.1+3.)*.17; }
void main(){
  vec2 wob=vec2(fb(vW*.7),fb(vW*.7+31.))-.5; vec2 p=vW+wob*1.5-.5; vec2 i=floor(p), f=smoothstep(.1,.9,fract(p));
  float w[6]; for(int k=0;k<6;k++) w[k]=0.; float stain=0.; vec3 stainC=vec3(0.); float pad=0.;
  for(int y=0;y<2;y++) for(int x=0;x<2;x++){ ivec2 t=clamp(ivec2(i)+ivec2(x,y),ivec2(0),ivec2(319)); vec4 s=texelFetch(uTiles,t,0); float g=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); w[int(s.r*255.+.5)]+=g; stain+=g*s.a; stainC+=g*s.a*vec3(s.g,s.b,0.); }
  ivec2 tt=clamp(ivec2(floor(vW)),ivec2(0),ivec2(319));
  vec2 uv=vW*.17; vec2 uv2=mat2(.8,.6,-.6,.8)*vW*.061;
  vec3 col=vec3(0.); float land=w[0]+w[1]+w[2]+w[3]+.0001;
  for(int k=0;k<4;k++){ vec3 a=texture(uTex,vec3(uv,float(k))).rgb, b=texture(uTex,vec3(uv2,float(k))).rgb; col+=w[k]/land*lin(mix(a,b,.42)); }
  float big=fb(vW*.045); col*=.46+.34*big; col=mix(col,col*vec3(1.05,.97,.90),fb(vW*.11+9.));
  vec3 nt=texture(uDetail,vW*.23).xyz*2.-1.; vec3 nt2=texture(uDetail,vW*.071+.3).xyz*2.-1.; vec3 N=normalize(vec3(nt.x*.35+nt2.x*.4,1.,nt.y*.35+nt2.y*.4));
  col=mix(col,col*vec3(.62,.60,.60),stain*.55);
  float sh=shade(vS); vec3 L=uSunDir; vec3 V=normalize(uEye-vec3(vW.x,0.,vW.y));
  vec3 amb=mix(uGndCol,uSkyCol,.85);
  float water=smoothstep(.42,.62,w[4]); float shore=smoothstep(.12,.5,w[4])*(1.-water);
  col=mix(col,col*vec3(.52,.50,.46),shore);
  vec3 c=col*(uSunCol*max(dot(N,L),0.)*sh+amb);
  if(water>0.){ float dep=smoothstep(.5,1.,w[4]); vec2 q=vW*.9; float t=uTime*.35;
    vec2 g=vec2(vn(q*1.3+t)-vn(q*1.3+vec2(.35,0.)+t)+.6*(vn(q*3.1-t*1.4)-vn(q*3.1+vec2(.35,0.)-t*1.4)), vn(q*1.3+t+5.)-vn(q*1.3+vec2(0.,.35)+t+5.)+.6*(vn(q*3.1-t)-vn(q*3.1+vec2(0.,.35)-t)));
    vec3 Nw=normalize(vec3(g.x*.55,1.,g.y*.55)); vec3 deep=mix(vec3(.16,.40,.36),vec3(.028,.14,.16),dep); vec3 H=normalize(L+V); float fr=.03+.6*pow(1.-max(dot(Nw,V),0.),4.);
    float ca=pow(1.-abs(vn(q*2.2+g*2.+t)-.5)*2.,7.)*(1.-dep)*.35;
    vec3 wc=deep*(uSunCol*.55*(.4+.6*sh)+amb)+ca*uSunCol*.12*sh; wc=mix(wc,uSkyCol*1.35,fr)+uSunCol*pow(max(dot(Nw,H),0.),260.)*1.8*sh;
    float foam=smoothstep(.62,.5,w[4])*smoothstep(.45,.75,vn(vW*5.+t*2.)); wc=mix(wc,vec3(.78,.76,.68)*(uSunCol*.5+amb),foam*.55); c=mix(c,wc,water); }
  if(w[5]>.01){ float cl=smoothstep(.2,.8,w[5]); c=mix(c,vec3(.055,.06,.07)*(uSunCol*.3+amb)*(.6+.8*fb(vW*.6)),cl); }
  if(uGrid>0.){ vec2 q=abs(fract(vW)-.5); float ln=smoothstep(.485,.5,max(q.x,q.y)); float fall=smoothstep(11.,2.,length(vW-uCursor.xy-.5)); c=mix(c,vec3(.1,.13,.16),ln*.5*fall*uGrid); }
  o=vec4(tone(c),1.);
}`;
const VS_QUAD = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; uniform vec3 uRight,uUp; uniform highp int uKind; uniform vec2 uAtlas; out vec2 q; out vec2 uv; flat out vec4 vB; flat out float vW;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; q=c; vB=b; vW=a.w; vec3 p=a.xyz;
  if(uKind==2){ p.x+=c.x*a.w*.5; p.z+=c.y*(b.y>8.?a.w*.5:.055); }
  else { p+=(uRight*c.x+uUp*c.y)*a.w*(uKind==1?.5:1.); }
  if(uKind==1){ float id=b.x>.5?uAtlas.y-8.+b.y:b.y; float col=mod(id,uAtlas.x), row=floor(id/uAtlas.x); uv=(vec2(col,row)+vec2(c.x*.5+.5,.5-c.y*.5))*vec2(1./uAtlas.x,1./ceil(uAtlas.y/uAtlas.x)); }
  gl_Position=uVP*vec4(p,1.); if(uKind==1) gl_Position.z-=.02*gl_Position.w; }`;
const FS_QUAD = `#version 300 es
precision highp float; in vec2 q; in vec2 uv; flat in vec4 vB; flat in float vW; uniform highp int uKind; uniform sampler2D uIcons; out vec4 o;
void main(){
  if(uKind==0){ float r=length(q); float g=pow(max(1.-r,0.),2.2); o=vec4(vB.rgb*vB.a*g*.62,0.); }
  else if(uKind==1){ float r=length(q); vec4 t=texture(uIcons,uv); float disc=smoothstep(1.,.94,r); vec3 bg=vB.x>.5?vec3(.71,.25,.16):vec3(.94,.90,.82); float ring=smoothstep(.86,.90,r); vec3 c=mix(bg,vec3(.55,.42,.2),ring); c=mix(c,t.rgb/max(t.a,.001),t.a*step(r,.9)); o=vec4(c,1.)*disc*vB.z; }
  else if(uKind==2){ if(vB.y>8.){ vec2 e=abs(q); float ed=smoothstep(.985,.995,max(e.x,e.y)); o=vec4(.95,.75,.3,1.)*(.10+.5*ed); } else { float on=step(q.x*.5+.5,vB.x); vec3 c=vB.y<1.5?vec3(.42,.72,.45):vB.y<2.5?vec3(.30,.50,.78):vB.y<3.5?vec3(.93,.68,.25):vec3(.75,.25,.18); o=vec4(mix(vec3(.12,.13,.14),c,on),1.)*.9; } }
  else { float r=length(q); float g=smoothstep(1.,.1,r); o=vec4(vB.rgb*vB.a*g,vB.a*g*.9); }
}`;
const VS_WIRE = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 b; uniform mat4 uVP; uniform vec3 uRight; out float vT;
vec3 at(float t){ vec3 p=mix(a,b,t); float l=length(b-a); p.y-=(1.-pow(2.*t-1.,2.))*(.12+l*.055); return p; }
void main(){ int s=gl_VertexID>>1; float t=float(s)/12.; vec3 p=at(t), d=normalize(at(min(t+.02,1.02))-at(t)); vec3 n=normalize(cross(d,vec3(0.,.6,.8))); p+=n*(float(gl_VertexID&1)-.5)*.055; vT=t; gl_Position=uVP*vec4(p,1.); }`;
const FS_WIRE = `#version 300 es
precision mediump float; uniform float uNight; out vec4 o; void main(){ o=vec4(mix(vec3(.36,.22,.13),vec3(.13,.09,.09),uNight),1.); }`;

function prog(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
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
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This game needs WebGL 2.');
    this.gl = gl; this.canvas = canvas; this.scale = 1; this.shadows = true;
    this.mesh = prog(gl, VS_MESH, FS_MESH); this.shadow = prog(gl, VS_SHADOW, FS_SHADOW); this.ground = prog(gl, VS_GROUND, FS_GROUND); this.quad = prog(gl, VS_QUAD, FS_QUAD); this.wire = prog(gl, VS_WIRE, FS_WIRE);
    this.inst = gl.createBuffer(); this.instCap = 0; this.empty = gl.createVertexArray(); this.parts = gl.createBuffer(); this.particles = [];
    this.cam = { x: 160, y: 160, dist: 26, tilt: 0.98, fov: 0.5, lift: 0 }; this.tris = 0; this.smooth = [];
    this.smap = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.smap); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.smap, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.tiles = gl.createTexture(); this.tex = gl.createTexture(); this.detail = gl.createTexture(); this.icons = gl.createTexture(); this.atlas = [1, 1];
  }
  loadModels(json, bin, names, itemBase, items, sizes) {
    const gl = this.gl; const vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bin, 0, json.vertexBytes), gl.STATIC_DRAW);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(bin, json.vertexBytes, json.indexBytes), gl.STATIC_DRAW);
    this.models = []; const all = names.map((n, i) => [i, n]).concat(items.map((k, i) => [itemBase + i, k]));
    const kinds = { static: 0, spin: 1, bob: 2, aux: 3, swing: 4 }; const missing = [];
    for (const [id, name] of all) {
      if (!name) continue; const m = json.models[name] || (id >= itemBase && json.models.item_iron_plate); if (!json.models[name]) missing.push(name); if (!m) continue;
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); const o = m.vbase * 32;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, o); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 32, o + 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, o + 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, o + 20); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 32, o + 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); for (const l of [5, 6, 7]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }
      this.models[id] = { vao, name, height: m.height, sway: /^tree/.test(name) ? 1 : 0, reveal: /^ark/.test(name) ? m.height : 0, item: id >= itemBase, mini: id >= itemBase && !name.startsWith('item_') ? .3 / Math.max(...sizes[id - itemBase]) : 1, noShadow: /^(belt_|ore_|seep|ghost_arrow|pipe_)/.test(name), parts: m.parts.map(p => ({ off: p.ioff * 4, n: p.icount, anim: kinds[p.anim] ?? 0, pivot: p.pivot || [0, 0, 0], axis: p.axis || [0, 1, 0], rate: p.rate ?? 1, amp: p.amp ?? 0 })) };
    }
    gl.bindVertexArray(null); return missing;
  }
  setTiles(px) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tiles); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 320, 320, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
  setGround(imgs, detail) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, 4);
    imgs.forEach((im, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, im)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.bindTexture(gl.TEXTURE_2D, this.detail); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, detail); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  setIcons(canvas, cols, count) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.icons); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.atlas = [cols, count]; }
  resize() { const d = Math.min(window.devicePixelRatio || 1, 2) * this.scale; const w = Math.round(this.canvas.clientWidth * d), h = Math.round(this.canvas.clientHeight * d); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } }
  // Camera set-up; also returns the ground rectangle the view covers, in tiles.
  aim() {
    const c = this.cam, a = this.canvas.width / Math.max(1, this.canvas.height); const t = [c.x, c.lift, c.y];
    const e = [c.x, c.lift + Math.sin(c.tilt) * c.dist, c.y + Math.cos(c.tilt) * c.dist]; const v = look(e, t, [0, 1, 0]);
    this.eye = e; this.right = v.x; this.up = v.y; this.fwd = v.z.map(q => -q); this.vp = mul(persp(c.fov, a, 1, 900), v.m); this.aspect = a;
    const pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(p => this.pick(p[0], p[1])); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    this.rect = [x0, y0, x1, y1]; return this.rect;
  }
  pick(nx, ny, h = 0) { const t = Math.tan(this.cam.fov / 2); const d = [0, 1, 2].map(i => this.fwd[i] + this.right[i] * nx * t * this.aspect + this.up[i] * ny * t); const k = d[1] < -0.02 ? (h - this.eye[1]) / d[1] : 300; return [this.eye[0] + d[0] * k, this.eye[2] + d[2] * k]; }
  project(x, y, z) { const m = this.vp; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.canvas.clientWidth, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.canvas.clientHeight]; }
  light(sun, day) {
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); const az = day * 6.2832 + .9; const low = 1 - sun;
    this.sunDir = norm([Math.cos(az) * .55 - .25,   .60 + .16 * sun, -.38 + Math.sin(az) * .3]);
    const dusk = Math.max(0, 1 - Math.abs(sun - .35) / .35);
    this.sunCol = mix(mix([.10, .15, .30], [1.42, 1.27, 1.05], sun), [1.5, .78, .42], dusk * .6); this.sky = mix([.055, .085, .18], [.34, .42, .54], sun); this.gnd = mix([.035, .04, .07], [.30, .26, .21], sun); this.night = low;
  }
  uniforms(p) { const g = this.gl, u = p.u; g.uniformMatrix4fv(u.uVP, false, this.vp); g.uniformMatrix4fv(u.uSunVP, false, this.svp); g.uniform3fv(u.uEye, this.eye); g.uniform3fv(u.uSunDir, this.sunDir); g.uniform3fv(u.uSunCol, this.sunCol); g.uniform3fv(u.uSkyCol, this.sky); g.uniform3fv(u.uGndCol, this.gnd); g.uniform1f(u.uTime, this.time); g.uniform1f(u.uNight, this.night); g.uniform1i(u.uShadow, 0); }
  drawModels(p, table, shadow) {
    const gl = this.gl, u = p.u; gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    for (let id = 0; id < this.models.length; id++) {
      const m = this.models[id]; if (!m) continue; const n = table[id * 2 + 1] / 12; if (!n) continue; if (shadow && (m.noShadow || (m.item && this.cam.dist > 45))) continue;
      gl.bindVertexArray(m.vao); const o = table[id * 2] * 4; gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 48, o); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 48, o + 16); gl.vertexAttribPointer(7, 4, gl.FLOAT, false, 48, o + 32);
      gl.uniform1f(u.uSway, m.sway); gl.uniform1f(u.uMini, m.mini); if (!shadow) gl.uniform1f(u.uReveal, m.reveal);
      for (const q of m.parts) { gl.uniform1i(u.uAnim, q.anim); if (q.anim) { gl.uniform3fv(u.uPivot, q.pivot); gl.uniform3fv(u.uAxis, q.axis); gl.uniform1f(u.uRate, q.rate); gl.uniform1f(u.uAmp, q.amp); } gl.drawElementsInstanced(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, q.off, n); this.tris += q.n / 3 * n; }
    }
  }
  quads(list, table, kind, buf, count) { const gl = this.gl, u = this.quad.u; const n = buf ? count : table[list * 2 + 1] / 8; if (!n) return; gl.bindVertexArray(this.empty); gl.bindBuffer(gl.ARRAY_BUFFER, buf || this.inst); const o = buf ? 0 : table[list * 2] * 4; for (const [l, k] of [[0, 0], [1, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o + k); gl.vertexAttribDivisor(l, 1); } gl.uniform1i(u.uKind, kind); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  frame(data, count, table, L, opt) {
    const gl = this.gl; this.time = opt.time; this.tris = 0; this.light(opt.sun, opt.day);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); if (count * 4 > this.instCap) { this.instCap = Math.max(count * 6, 1 << 20); gl.bufferData(gl.ARRAY_BUFFER, this.instCap, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count);
    // Shadow frustum hugs the visible ground and snaps to texels so edges do not crawl.
    const r = this.rect, cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2 , half = Math.min(Math.max(r[2] - r[0], r[3] - r[1]) / 2 + 4, 75); const sv = look([cx + this.sunDir[0] * 90, this.sunDir[1] * 90, cy + this.sunDir[2] * 90], [cx, 0, cy], [0, 0, -1]); const tx = half / 1024; sv.m[12] = Math.round(sv.m[12] / tx) * tx; sv.m[13] = Math.round(sv.m[13] / tx) * tx; this.svp = mul(ortho(half, half, 1, 220), sv.m);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (this.shadows) { gl.useProgram(this.shadow.p); gl.uniformMatrix4fv(this.shadow.u.uVP, false, this.svp); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.drawModels(this.shadow, table, true); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(.05, .055, .065, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.smap);
    gl.useProgram(this.mesh.p); this.uniforms(this.mesh); this.drawModels(this.mesh, table, false);
    gl.useProgram(this.ground.p); this.uniforms(this.ground); const g = this.ground.u; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tiles); gl.uniform1i(g.uTiles, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.uniform1i(g.uTex, 2); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.detail); gl.uniform1i(g.uDetail, 3); gl.uniform4f(g.uRect, r[0] - 2, r[1] - 2, r[2] + 2, r[3] + 2); gl.uniform4f(g.uCursor, opt.cx, opt.cy, 0, 0); gl.uniform1f(g.uGrid, opt.grid ? 1 : 0); gl.bindVertexArray(this.empty); gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const wn = table[L.wire * 2 + 1] / 6; if (wn) { gl.useProgram(this.wire.p); gl.uniformMatrix4fv(this.wire.u.uVP, false, this.vp); gl.uniform1f(this.wire.u.uNight, this.night); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); const o = table[L.wire * 2] * 4; for (const [l, k] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o + k); gl.vertexAttribDivisor(l, 1); } gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 26, wn); }
    gl.useProgram(this.quad.p); const q = this.quad.u; gl.uniformMatrix4fv(q.uVP, false, this.vp); gl.uniform3fv(q.uRight, this.right); gl.uniform3fv(q.uUp, this.up); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.icons); gl.uniform1i(q.uIcons, 1); gl.uniform2f(q.uAtlas, this.atlas[0], this.atlas[1]);
    gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.quads(L.bar, table, 2); this.drawParticles(opt.dt); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); this.quads(L.glow, table, 0); gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.quads(L.mark, table, 1); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  // Particles: {x,y,z,vx,vy,vz,size,grow,life,max,r,g,b,a,drag,fall}
  spark(p) { if (this.particles.length < 1400) this.particles.push(Object.assign({ vx: 0, vy: 0, vz: 0, size: .1, grow: 0, life: 1, r: 1, g: 1, b: 1, a: 1, drag: .98, fall: 0 }, p, { max: p.life || 1 })); }
  drawParticles(dt) {
    const a = this.particles; if (!a.length) return; if (!this.pdata) this.pdata = new Float32Array(1400 * 8); let n = 0;
    for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; p.life -= dt; if (p.life <= 0) { a[i] = a[a.length - 1]; a.pop(); continue; } p.vy -= p.fall * dt; p.vx *= p.drag; p.vz *= p.drag; p.x += p.vx * dt; p.y = Math.max(.03, p.y + p.vy * dt); p.z += p.vz * dt; p.size += p.grow * dt; const t = p.life / p.max; const f = Math.min(1, (1 - t) * 6) * Math.min(1, t * 2); const lit = p.glow ? 1 : 1 - this.night * .72; this.pdata.set([p.x, p.y, p.z, p.size, p.r * lit, p.g * lit, p.b * lit, p.a * f], n * 8); n++; }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.parts); gl.bufferData(gl.ARRAY_BUFFER, this.pdata.subarray(0, n * 8), gl.STREAM_DRAW); this.quads(0, null, 3, this.parts, n);
  }
}
