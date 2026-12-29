// Every shader in the game. gl.js decides the order they run in:
// noise maps once, then sky map, lamp map, sun shadows, mirrored pass, HDR scene, occlusion, fog, combine, smoke, bloom, film.
import { SPACE } from './space.js';
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler2DArray;
`;
const FULL = HEAD + `out vec2 vT; out vec2 vT0; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vT=vT0=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;

// ---- 01 procedural noise. Tiling height fields, drawn once into textures with mipmaps.
const TILE_NOISE = `
float H(vec2 p,float P){ p=mod(p,P); vec3 q=fract(vec3(p.xyx)*.1031+P*.0017); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float N(vec2 u,float P){ u*=P; vec2 i=floor(u),f=fract(u); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(H(i,P),H(i+vec2(1,0),P),f.x),mix(H(i+vec2(0,1),P),H(i+vec2(1,1),P),f.x),f.y); }
float F(vec2 u,float P){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*N(u,P); P*=2.; a*=.5; } return s/.97; }
vec2 W(vec2 u,float P){ u*=P; vec2 i=floor(u),f=fract(u); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=vec2(x,y); vec2 o=vec2(H(i+c,P),H(i+c+57.,P)); float d=length(c+o-f); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return vec2(a,b); }
float scratch(vec2 u){ float s=0.; for(int i=0;i<34;i++){ float k=float(i); vec2 a=vec2(H(vec2(k,3.),97.),H(vec2(k,11.),97.)); float t=H(vec2(k,19.),97.)*6.283, l=.05+.22*H(vec2(k,29.),97.); vec2 d=fract(u-a+.5)-.5, e=vec2(cos(t),sin(t)); float x=dot(d,e), y=dot(d,vec2(-e.y,e.x))+x*x*(H(vec2(k,31.),97.)-.5)*2.; s=max(s,smoothstep(.0028,.0004,abs(y))*smoothstep(l,l*.4,abs(x))*(.3+.7*H(vec2(k,41.),97.))); } return s; }
float crack(vec2 u){ vec2 w=vec2(N(u,14.),N(u+.37,14.))-.5; vec2 c=W(u+w*.045,5.); vec2 d=W(u+w*.02+.21,13.); float e=c.y-c.x, g=d.y-d.x; return max(smoothstep(.030,.004,e)*.75+smoothstep(.10,.0,e)*.25,.6*smoothstep(.055,.008,g)*smoothstep(.46,.56,N(u,6.))); }
float smoothH(vec2 u){ return F(u,5.)*.62+N(u,34.)*.055+N(u,71.)*.02-scratch(u)*.045; }
float roughH(vec2 u){ return F(u,7.)*.55+F(u,34.)*.32-smoothstep(.34,.0,W(u,26.).x)*.16-crack(u)*.30; }`;
const FS_NOISE = HEAD + `in vec2 vT; out vec4 o;` + TILE_NOISE + `
void main(){ o=vec4(F(vT,4.),scratch(vT),crack(vT),N(vT,150.)*.6+N(vT,61.)*.4); }`;
// ---- 02 normal mapping. Slopes of the same height fields: rg for metal and enamel, ba for stone, wood and salt.
const FS_BUMP = HEAD + `in vec2 vT; out vec4 o;` + TILE_NOISE + `
void main(){ float e=1./1024.; float a=smoothH(vT), b=roughH(vT); vec2 s=vec2(smoothH(vT+vec2(e,0.))-a,smoothH(vT+vec2(0.,e))-a)/e, r=vec2(roughH(vT+vec2(e,0.))-b,roughH(vT+vec2(0.,e))-b)/e; o=vec4(s*.05,r*.03)*.5+.5; }`;

// One gust for everything: a front about a hundred tiles long that crosses the view every half minute, with calm between.
const GUST = `uniform float uDrift,uWind; uniform vec4 uHeroAt; // where the diver is, how lively he has been, and which way he faces
float gust(vec2 p){ return uWind*pow(.5+.5*sin(uDrift*.22-p.x*.055-p.y*.022),3.); }`;
const PLACE = GUST + `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aN; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMat; layout(location=4) in vec2 aUV;
layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC;
uniform mat4 uVP; uniform int uAnim; uniform vec3 uPivot, uAxis; uniform float uRate, uAmp, uSway, uMini, uHero; uniform int uLimb;
mat3 rot(vec3 k, float a){ float c=cos(a), s=sin(a), t=1.-c;
  return mat3(c+k.x*k.x*t, k.y*k.x*t+k.z*s, k.z*k.x*t-k.y*s, k.x*k.y*t-k.z*s, c+k.y*k.y*t, k.z*k.y*t+k.x*s, k.x*k.z*t+k.y*s, k.y*k.z*t-k.x*s, c+k.z*k.z*t); }
// The diver's colour channels are orders, not paint: iB.r how fast he walks, g one blow of work, b what he is doing. phase: left boot lands at 0, right at pi.
float busy(){ return iB.b>.5&&iB.b<3.5?iB.g:0.; }
float blow(float w){ return w<.55?smoothstep(0.,.55,w)*1.35-.35:w<.82?1.:1.-pow((w-.82)/.18,2.)*1.35; } // recoil and lift, hang, strike
float limb(float ph){ float s=-cos(ph)*uAmp*iB.r; if(uLimb<3||uLimb>4) return s; float up=smoothstep(.5,1.,iB.b)*step(iB.b,3.5); return uLimb==4&&uAmp!=0.?mix(s,(-.35+blow(iB.g)*1.75)*sign(uAxis.x),up):s*(1.-.5*up); }
void frame(inout vec3 p, inout mat3 M){ float hop=abs(sin(iC.x))*.05*iB.r, lean=.13*iB.r+(busy()>0.?(.10-blow(iB.g)*.20):0.); mat3 L=rot(vec3(1.,0.,0.),-lean); p=L*p; p.y+=hop; p.y*=1.+.012*sin(iC.y*2.2)*(1.-iB.r); M=L*M; }
void place(out vec3 p, out mat3 M){
  p=aPos; M=mat3(1.); float ph=iC.x*uRate;
  if(uHero>0.&&uAnim==4) M=rot(uAxis,limb(ph)); else if(uAnim==1) M=rot(uAxis,ph); else if(uAnim==2) p+=uAxis*sin(ph)*uAmp; else if(uAnim==3) M=rot(uAxis,iC.y*uRate); else if(uAnim==4) M=rot(uAxis,sin(ph)*uAmp);
  if(uAnim==1||uAnim>2) p=M*(p-uPivot)+uPivot;
  p*=iC.z*uMini; if(uHero>0.) frame(p,M); if(iC.w>5.5){ if(iC.w<6.5){ mat3 T=rot(vec3(1.,0.,0.),-iC.y)*rot(vec3(0.,1.,0.),-iB.w); p=T*p; M=T*M; } else p.y+=(1.-iC.y)*.45; } float c=cos(iA.w), s=sin(iA.w); mat3 Y=mat3(c,0.,s,0.,1.,0.,-s,0.,c); p=Y*p; M=Y*M;
  if(uSway>0.){ float w=uDrift*1.4-iA.x*.30-iA.z*.12, b=((sin(w)*.35+sin(w*2.3+iA.z)*.15)*uWind+gust(iA.xz)*1.3)*.036*uSway*p.y*p.y; p.xz+=vec2(b,-b*.32);
    vec2 d=iA.xz-uHeroAt.xy; float l=length(d); if(l<1.1) p.xz+=d/max(l,.05)*smoothstep(1.1,.2,l)*min(p.y,1.2)*.34; } // plants lean out of his way
  p+=iA.xyz;
}`;
const VS_MESH = HEAD + PLACE + `
uniform mat4 uSunVP; uniform float uStill; flat out float vMove; out vec3 vP; out vec3 vN; out vec4 vCol; out vec4 vMat; out vec2 vUV; flat out vec4 vI; flat out vec2 vJ; out vec3 vS; out vec4 vO; out vec3 vON; flat out vec3 vX; flat out vec3 vY;
void main(){ vec3 p; mat3 M; place(p,M); vec3 n=M*aN.xyz; vP=p; vMove=uStill<.5||uAnim!=0||iC.w>5.5||fract(iC.w)>.1?1.:0.; /* a quarter on the flag: this one is on the move */ vN=n; vCol=aCol; vMat=aMat; vUV=aUV; vI=uHero>0.?vec4(1.):iB; vJ=vec2(iC.y,iC.w); vX=M[0]; vY=M[1];
  vO=vec4(aPos*iC.z*uMini+vec3(iA.x*.37,iA.x*.11+iA.z*.23,iA.z*.41)*uStill,aPos.y); vON=aN.xyz; vS=(uSunVP*vec4(p+n*.03,1.)).xyz*.5+.5; gl_Position=uVP*vec4(p,1.); }`;
const VS_SHADOW = HEAD + PLACE + `
flat out float vF; void main(){ vec3 p; mat3 M; place(p,M); vF=iC.w; gl_Position=uVP*vec4(p,1.); }`;
const FS_SHADOW = HEAD + `flat in float vF; void main(){ if(vF>.5&&vF<3.5) discard; }`;

const COLOR = `
vec3 lin(vec3 c){ return c*c*(c*.305306011+.682171111)+c*.012522878; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
uniform float uStep; // moves the grain along every frame, so that the steady pass can average it away
float ign(vec2 p){ return fract(52.9829189*fract(dot(p+uStep*5.588238,vec2(.06711056,.00583715)))); }
vec2 vogel(int i,int n,float r){ float t=float(i)*2.3999632+r; return sqrt((float(i)+.5)/float(n))*vec2(cos(t),sin(t)); }`;

// ---- The near side of the Moon, drawn once as a map: craters in five sizes, dark seas, young rays, and the great cracks.
// Seen through a projection that keeps circles round (stereographic, -1.06 to 1.06). o: slope x, slope y, height, distance to a crack; p: brightness, warmth, hollow, rays.
const FS_MOON = HEAD + `in vec2 vT; layout(location=0) out vec4 o; layout(location=1) out vec4 p;` + TILE_NOISE + `
const vec4 SEG[17]=vec4[17](vec4(-.13,.06,-.20,.30),vec4(-.20,.30,-.27,.62),vec4(-.27,.62,-.12,1.02),vec4(-.27,.62,-.52,.80),vec4(-.13,.06,-.48,-.06),vec4(-.48,-.06,-.72,-.15),vec4(-.72,-.15,-1.04,-.12),vec4(-.13,.06,.10,.02),vec4(.10,.02,.36,.14),vec4(.36,.14,.62,.26),vec4(.62,.26,1.02,.20),vec4(.62,.26,.60,.56),vec4(.60,.56,.38,.98),vec4(-.13,.06,.02,-.28),vec4(.02,-.28,-.03,-.60),vec4(-.03,-.60,.12,-1.02),vec4(.10,.02,.30,-.22));
const float WID[17]=float[17](1.,.85,.5,.4,.85,.6,.35,1.,.9,.7,.35,.55,.3,.95,.7,.35,.4);
float seg(vec2 q,vec4 e){ vec2 d=e.zw-e.xy, k=q-e.xy; return length(k-d*clamp(dot(k,d)/dot(d,d),0.,1.)); }
// Distance to the nearest crack, counted from its edge. Rock breaks in steps, so the path is bent by three sizes of noise.
float rift(vec2 s,vec2 u){ vec2 q=s+(vec2(N(u,7.),N(u+.31,7.))-.5)*.20+(vec2(N(u+.11,23.),N(u+.53,23.))-.5)*.085+(vec2(N(u+.7,71.),N(u+.2,71.))-.5)*.030+(vec2(N(u+.6,190.),N(u+.9,190.))-.5)*.010; float d=9., near=9.; for(int i=0;i<17;i++){ float k=seg(q,SEG[i]); near=min(near,k); d=min(d,k+.022*(1.-WID[i])); }
  vec2 w=W(u+(vec2(N(u,31.),N(u+.4,31.))-.5)*.05,9.), v=W(u+(vec2(N(u+.3,60.),N(u+.8,60.))-.5)*.03+.17,21.); d=min(d,(w.y-w.x)*.10+.012+smoothstep(.02,.42,near)*.13); return min(d,(v.y-v.x)*.05+.016+smoothstep(.0,.17,near)*.09); }
void pits(vec2 u,float P,float lo,float hi,float many,float deep,float seas,inout float h,inout float lit,inout float ray){ vec2 g=u*P, i=floor(g); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float a=H(c,P); if(a>many*(1.-seas*.72)) continue; float b=H(c+31.,P), e=H(c+67.,P), f=H(c+103.,P), young=H(c+151.,P); vec2 d=g-c-.5-(vec2(b,e)-.5)*.6; float R=mix(lo,hi,f*f); float n=N(u+b*.37,P*3.)-.5, r=length(d)/R*(1.+n*.26); if(r>3.2) continue; float D=R/P*deep*mix(.35,1.,young);
    float bowl=r<1.?pow(r,mix(3.2,2.,smoothstep(.12,.3,R)))-1.:0., rim=exp(-pow((r-1.)*(r<1.?7.:2.6),2.)), hill=smoothstep(.30,.0,r)*step(.26,R*step(P,12.)); h+=D*(bowl+rim*.38+hill*.55); float in_=smoothstep(1.02,.85,r); lit+=in_*(-.05+.03*young)+rim*.07*young;
    if(young>.86){ float t=atan(d.y,d.x), s=pow(N(vec2(t*.159+.5,b),19.),2.)*2.2+.2; ray+=s*exp(-r*.75)*smoothstep(.8,1.2,r)*(young-.86)*5.; lit+=in_*.10; } } }
vec2 wide_(vec2 u){ return vec2(F(u,4.),F(u+.43,4.)); }
float ground(vec2 u,out float lit,out float seas,out float ray){ vec2 s=(u-.5)*2.12, q=s+(wide_(u)-.5)*.62; seas=0.; const vec3 M[7]=vec3[7](vec3(-.42,.36,.30),vec3(-.60,.02,.26),vec3(.18,.44,.21),vec3(.46,.20,.17),vec3(.40,-.10,.15),vec3(-.24,-.36,.20),vec3(.74,.40,.11)); for(int i=0;i<7;i++) seas=max(seas,smoothstep(1.12,.80,length(q-M[i].xy)/M[i].z)); float h=(F(u,9.)-.5)*.034*(1.-seas*.8)-seas*.004+(F(u+.2,40.)-.5)*.010*(1.-seas*.6); lit=.66-.36*seas+(F(u+.6,14.)-.5)*.30; ray=0.;
  pits(u,4.,.18,.40,.75,.30,seas,h,lit,ray); pits(u+.13,8.,.16,.44,.85,.36,seas,h,lit,ray); pits(u+.29,18.,.14,.44,.90,.42,seas,h,lit,ray); pits(u+.51,42.,.13,.44,.85,.44,seas*.7,h,lit,ray); pits(u+.77,100.,.12,.42,.75,.40,seas*.4,h,lit,ray); return h; }
float top(vec2 u,out float lit,out float seas,out float ray,out float e){ float h=ground(u,lit,seas,ray); e=rift((u-.5)*2.12,u); vec2 c=floor(u*26.); h+=exp(-max(e,0.)*26.)*((N(u,26.)-.5)*.050+.006)-smoothstep(.012,-.004,e-.010)*.060; return h; }
void main(){ float l,m,r,e,l2,m2,r2,e2, k=1./1536.; float h=top(vT,l,m,r,e), x=top(vT+vec2(k,0.),l2,m2,r2,e2), y=top(vT+vec2(0.,k),l2,m2,r2,e2); float a=F(vT,20.); o=vec4(vec2(x-h,y-h)/(k*2.12),h,e); p=vec4(clamp(l+min(r,1.)*.24,.05,1.),m,clamp(.5+h*6.,0.,1.),a); }`;

// ---- The sky, with the Moon where the pools can catch it.
const SKY = `
float lum3(vec3 c){ return dot(c,vec3(.3,.5,.2)); }
uniform vec4 uMoonV; // towards the Moon, and how big it looks
uniform vec4 uMoonL; // where its light comes from (as the Moon's own right, up, and towards us), and how far the cracks have opened
uniform vec3 uZen,uHor,uHorA,uSunAt; // overhead, the horizon under the Sun and across from it, and where the Sun really is, even when it has set
uniform sampler2D uMoonA,uMoonB;
#define MOON uMoonV.xyz
vec3 moonward(vec3 d){ vec3 r=normalize(cross(MOON,vec3(0.,1.,0.))); return vec3(dot(d,r),dot(d,cross(r,MOON)),dot(d,MOON))/vec3(sin(uMoonV.w),sin(uMoonV.w),1.); }
vec4 moonAt(vec3 d,float lod,bool fine){ vec3 m3=moonward(d); vec2 q=m3.xy; float l=length(q); if(l>1.004||m3.z<0.) return vec4(0.);
  float z=sqrt(max(1.-l*l,0.)); vec2 s=q/(1.+z), t=s/2.12+.5; vec3 n=vec3(q,z), tx=normalize(vec3(1.,0.,0.)-n*n.x), ty=cross(n,tx); vec4 A=textureLod(uMoonA,t,lod), B=textureLod(uMoonB,t,lod); vec3 L=uMoonL.xyz; vec3 N=normalize(n-(tx*A.x+ty*A.y)*mix(1.,.6,l*l));
  float up=dot(n,L), day=smoothstep(-.03,.12,up)*max(dot(N,L),0.); vec2 lt=vec2(dot(L,tx),dot(L,ty)); float shade=1.; if(fine&&up<.75){ vec2 dir=normalize(lt+1e-4)*.012; float rise=max(up,.02)/max(length(lt),.05)*.012*(1.+l*l)*.5; for(int i=1;i<=9;i++){ float k=float(i)*(.55+float(i)*.12); shade=min(shade,1.-smoothstep(-.001,.004,textureLod(uMoonA,t+dir*k/2.12,lod).z-A.z-rise*k)); } } day*=shade;
  vec3 stone=mix(vec3(1.,.95,.87),vec3(.78,.83,.93),B.y)*B.x*(.80+.40*B.w)*(.55+.90*B.z); vec3 lit=vec3(1.30,1.23,1.12)*(lum3(uSunCol)*.36+.30)+vec3(.95,1.08,1.30)*uNight*1.15; vec3 m=stone*(lit*day*1.20+lit*.030+uSkyCol*.16);
  // The cracks: charred walls, then the fire at the bottom, wider as the end comes nearer.
  float e=A.w, w=uMoonL.w*.026-.013, deep=smoothstep(w+.020,w+.002,e), hot=smoothstep(w,w-.020,e); m*=1.-.93*deep; float glow=.75+.72*uNight; m+=(vec3(1.,.14,.015)*deep*.20+vec3(1.,.36,.07)*hot*1.9+vec3(1.,.78,.38)*hot*hot*2.0*uMoonL.w)*glow+vec3(1.,.24,.05)*exp(-max(e-w,0.)*42.)*.20*uMoonL.w*glow;
  return vec4(m,smoothstep(1.004,.990,l)); }
vec4 moon(vec3 d){ return moonAt(d,3.6,false); }
// The air alone: brighter towards the ground, warmer towards the Sun.
vec3 air(vec3 d){ float y=max(d.y,0.), az=dot(d.xz,uSunAt.xz)/(length(d.xz)*length(uSunAt.xz)+1e-4)*.5+.5; vec3 c=mix(mix(uHorA,uHor,az*az),uZen,1.-exp(-y*4.6)); float s=max(dot(d,uSunAt),0.); return c+uHor*(pow(s,7.)*.30+pow(s,60.)*.8)*(1.-uNight); }
vec3 sky(vec3 d){ float y=max(d.y,0.); vec3 c=air(d);
  // High ice cloud combed out by the wind, and dust lying in sheets over the horizon.
  vec2 p=mat2(.88,.47,-.47,.88)*d.xz/(y+.20); vec2 bend=vec2(textureLod(uMatA,p*.045+uDrift*.0004,2.).r,textureLod(uMatA,p*.05+.4,2.).r)-.5; float f=textureLod(uMatA,(p+bend*1.4)*vec2(.055,.16)+uDrift*vec2(.0011,.0003),0.).r*.62+textureLod(uMatA,(p+bend*2.)*vec2(.15,.50)-uDrift*.0009,0.).r*.38; float cl=smoothstep(.52,.80,f)*smoothstep(.03,.22,y); float s=dot(d,uSunAt)*.5+.5; c=mix(c,mix(uHorA,uHor,s)*(1.05+.35*s)+uSunCol*.10,cl*.60*(1.-.45*uNight));
  float az=atan(d.x,-d.z)*.15915494; float dust=smoothstep(.42,.66,textureLod(uMatA,vec2(az*3.+uDrift*.0002,y*2.6+.1),1.).r)*smoothstep(.0,.02,y)*exp(-y*9.); return mix(c,mix(uHorA,uHor,s)*vec3(1.05,.98,.90),dust*.38); }`;
const FS_ENV = HEAD + `in vec2 vT; out vec4 o; uniform vec3 uSunDir,uSunCol,uSkyCol,uGndCol; uniform float uNight,uDrift; uniform sampler2D uMatA,uMatN;` + SKY + `
void main(){ float a=(vT.x-.5)*6.2831853, e=(vT.y-.5)*3.1415927; vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));
  vec3 g=vec3(.60,.53,.43)*(uSunCol*.62+uSkyCol)*mix(.42,1.,smoothstep(.0,-.75,d.y)); float ridge=.10+.13*textureLod(uMatA,vec2(vT.x*2.,.31),2.).r; vec3 far=mix(g*.42,uSkyCol,.18);
  vec3 c=sky(vec3(d.x,max(d.y,0.),d.z)); vec4 m=moon(d); c=mix(c,m.rgb,m.a); c+=uSunCol*smoothstep(.955,.985,dot(d,uSunDir))*7.*(1.-.75*uNight); c=mix(c,far,smoothstep(ridge+.02,ridge-.02,d.y)); c=mix(c,g,smoothstep(.0,-.09,d.y)); o=vec4(c,1.); }`;

// ---- Night lamps: every glow is splatted into a map of the ground, so any number of them light everything.
const VS_LAMP = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uLampRect; out vec2 q; flat out vec4 vB; flat out vec2 vR;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vB=b; vB.a=abs(b.a)*exp(-max(a.y-2.4,0.)*.16); vR=vec2(a.w*1.25,max(a.y,.5)+.5); gl_Position=vec4(((a.xz+q*vR.x)-uLampRect.xy)*uLampRect.zw*2.-1.,0.,1.); }`;
const FS_LAMP = HEAD + `in vec2 q; flat in vec4 vB; flat in vec2 vR; layout(location=0) out vec4 o; layout(location=1) out vec4 p;
void main(){ float r=length(q); if(r>1.) discard; vec2 d=-q*vR.x; float w=(1.-r)*(1.-r)*3.2/(1.+dot(d,d)*.35); vec3 c=vB.rgb*vB.rgb*vB.a*w; vec3 l=normalize(vec3(d.x,vR.y,d.y)); o=vec4(c,1.); p=vec4(l*vB.a*w,vB.a*w); }`;

// ---- 05 soft directional shadows: search for what blocks the sun, then blur by how far away it is.
const LIGHT = `
uniform vec3 uEye,uSunDir,uSunCol,uSkyCol,uGndCol,uSR,uSU; uniform float uTime,uNight; uniform vec4 uSh; uniform vec4 uLampRect;
uniform sampler2DShadow uShadow; uniform sampler2D uShLow,uMatA,uMatN,uEnv,uLampC,uLampD,uWater;` + GUST + COLOR + SKY + `
float cloud(vec2 w){ return mix(.55,1.,smoothstep(.62,.40,textureLod(uMatA,w*.0052+uDrift*vec2(.0016,.0007),0.).r)); }
float sunlit(vec3 q,vec3 N){ if(uSh.w<=0.||q.x<.002||q.y<.002||q.x>.998||q.y>.998||q.z>1.) return 1.; float nz=max(dot(N,uSunDir),.2); vec2 g=clamp(vec2(dot(N,uSR),dot(N,uSU))/nz,-2.5,2.5)*uSh.y; float r=ign(gl_FragCoord.xy)*6.2832, bias=.014*uSh.y;
#if TAPS > 6
  vec2 b=textureLod(uShLow,q.xy,0.).rg*2.; for(int i=0;i<8;i++){ float a=float(i)*.7854+r*.125; b+=textureLod(uShLow,q.xy+vec2(cos(a),sin(a))*((i&1)==0?.72:.40)*uSh.x,0.).rg; } if(b.y<.002) return 1.; float thin=smoothstep(.002,.22,b.y), w=clamp((q.z-b.x/b.y)/uSh.y*.105,.028,.62);
#else
  float w=.05, thin=1.;
#endif
  float l=0.; for(int i=0;i<TAPS;i++){ vec2 o=vogel(i,TAPS,r)*w; l+=texture(uShadow,vec3(q.xy+o*uSh.x,q.z+dot(g,o)-bias)); } return mix(1.,l/float(TAPS),thin); }
vec3 env(vec3 d,float r){ return textureLod(uEnv,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),r*5.5).rgb; }
// Brass under a blue sky turns green on screen; the eye corrects for that, so metals see a warmer sky.
vec3 tame(vec3 c,float m){ return mix(c,mix(vec3(lum(c)),c,.35)*vec3(1.10,1.,.86),m); }
vec3 envF(vec3 f0,float r,float nv){ vec4 k=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y; vec2 b=vec2(-1.04,1.04)*a+k.zw; return f0*b.x+b.y; }
float ggx(vec3 N,vec3 V,vec3 L,float r){ vec3 H=normalize(V+L); float nh=max(dot(N,H),0.), nl=max(dot(N,L),0.), nv=max(dot(N,V),.04); float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(3.1416*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 lamp(vec3 P,vec3 N,vec3 V,float r,out vec3 sp){ vec2 u=(P.xz-uLampRect.xy)*uLampRect.zw; vec3 c=textureLod(uLampC,u,0.).rgb; vec4 d=textureLod(uLampD,u,0.); sp=vec3(0.); if(d.w<.001) return sp; vec3 L=normalize(d.xyz/d.w-vec3(0.,min(P.y,1.6)*.3,0.)); sp=c*min(ggx(N,V,L,max(r,.22)),5.)*max(dot(N,L),0.); return c*(max(dot(N,L),0.)*.75+.25); }
// ---- 08 caustics: folded sine light, the way ripples focus the sun.
float dance(vec2 p,float t){ vec2 q=mod(p*1.7,6.2831853)-250.; vec2 i=q; float c=1.; for(int n=0;n<4;n++){ float k=t*(1.-3.5/float(n+1)); i=q+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(q.x/(sin(i.x+k)/.005),q.y/(cos(i.y+k)/.005))); } c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),3.); }`;

const FS_MESH = `
in vec3 vP; in vec3 vN; in vec4 vCol; in vec4 vMat; in vec2 vUV; flat in vec4 vI; flat in vec2 vJ; in vec3 vS; in vec4 vO; in vec3 vON; flat in vec3 vX; flat in vec3 vY; flat in float vMove; out vec4 o;
uniform float uReveal,uFrom,uSoft,uClass,uVeil,uHero;` + LIGHT + `
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }
void main(){
#ifdef MIRROR
  if(vP.y<.015) discard;
#endif
  float flag=vJ.y; vec3 base=lin(vCol.rgb); float ao=vCol.a; float metal=vMat.x, rough=max(vMat.y,.08), em=vMat.z, tint=vMat.w;
  bool belt = tint>.99 && em>.001 && em<.006; vec3 N=normalize(vN), V=normalize(uEye-vP), L=uSunDir; float cls=uClass>.5&&!belt?floor(vUV.x+.5):0., edge=cls>.5?clamp(vUV.y,-1.,1.):0.;
  if(uVeil>0.){ o=vec4(mix(vec3(.018,.050,.125),vec3(1.7,1.12,.40),smoothstep(.42,.86,1.-abs(dot(N,V))))*mix(1.,.60,uNight),.60); return; } // the diver, seen through what hides him
  bool ghost=flag>.5&&flag<1.5, ok=flag>1.5&&flag<2.5, bad=flag>2.5&&flag<3.5, kill=flag>3.5&&flag<4.5;
  if(ghost&&uReveal>0.){ if(vO.w<mix(uFrom,uReveal,vI.x)) ghost=false; }
  if(ghost){ if(bayer(gl_FragCoord.xy)>.5) discard; }
  if(ok){ if(bayer(gl_FragCoord.xy)>.80) discard; } if(bad&&fract((vP.x+vP.z+vP.y*1.2)*1.7)<.34) discard; // what cannot stand here is hatched, so nobody needs to tell red from green
  // Translucency is a property of the finish: sea glass, coral, crystal, ice.
  float sss=uSoft; if(cls==5.||(cls<.5&&metal<.05&&rough<.21&&em<.01)) sss=max(sss,.75);
  if(belt){ em=0.; metal=.35; rough=.52;
    float v=vUV.y-uTime*vJ.x; float k=fract(v*4.)-.5, slat=abs(k); float c0=v*2.+abs(vUV.x)*.28, ch=abs(fract(c0)-.5), pw=.085; if(vI.g<.5){ pw=.052; ch=min(ch,abs(fract(c0+.20)-.5)); if(vI.r<.5) ch=min(ch,abs(fract(c0+.40)-.5)); } /* one chevron, two or three: how fast the belt is */ float fine=1.-smoothstep(.02,.14,fwidth(v*4.));
    vec3 dark=vec3(.075,.079,.086); base=mix(dark*.32,dark*1.3,smoothstep(.02,.09,slat)); float pt=smoothstep(pw,pw*.65,ch)*step(abs(vUV.x),.8); base=mix(base,lin(vI.rgb)*.8,pt*.85); metal*=1.-pt; ao*=mix(1.,.55,smoothstep(.09,.0,slat));
    vec3 Z=cross(vX,vY); N=normalize(N+Z*sign(k)*smoothstep(.16,.03,slat)*.55*fine); }
  else base=mix(base,base*lin(vI.rgb)*1.25,tint);
#ifdef DETAIL
  // Object-space triplanar detail, so moving parts carry their own scratches.
  vec3 on=normalize(vON), w=on*on; w*=w; w/=w.x+w.y+w.z; vec3 op=vO.xyz*.52; float stone=cls>.5?(cls==4.||cls==3.||cls==6.||cls==7.?1.:0.):smoothstep(.52,.70,rough); if(cls==3.) op*=on.y>.7?vec3(.35,1.,2.2):vec3(1.,.3,1.8);
  vec4 A=texture(uMatA,op.zy)*w.x+texture(uMatA,op.xz)*w.y+texture(uMatA,op.xy)*w.z; vec4 nx=texture(uMatN,op.zy)*2.-1., ny=texture(uMatN,op.xz)*2.-1., nz=texture(uMatN,op.xy)*2.-1.;
  vec2 gx=mix(nx.rg,nx.ba,stone), gy=mix(ny.rg,ny.ba,stone), gz=mix(nz.rg,nz.ba,stone); vec3 g=w.x*vec3(0.,gx.y,gx.x)+w.y*vec3(gy.x,0.,gy.y)+w.z*vec3(gz.xy,0.);
  vec3 gw=vX*g.x+vY*g.y+cross(vX,vY)*g.z; float big=texture(uMatA,vP.xz*.13+vP.y*.09).r;
  if(!belt){ float laid=cls==4.?smoothstep(.90,.985,max(abs(on.x),max(abs(on.y),abs(on.z)))):0.; // dressed stone and poured concrete lie flat
    float str=mix(mix(.075,.20,metal),mix(1.05,.20,laid),stone)*(1.-sss*.5); vec3 raw=N; N=normalize(N-(gw-dot(gw,N)*N)*str);
    // ---- 03 roughness: hand-polished where touched, dull where dust settled.
    rough=clamp(rough+(A.r-.5)*mix(.34,.26,stone)+(big-.5)*.24+A.g*.22*(1.-stone),.10,1.);
    float grime=smoothstep(.22,.95,(1.-ao)*1.1+(A.r-.55)*.7+max(-edge,0.)*.5); base*=mix(vec3(1.),mix(vec3(.62,.51,.40),vec3(.42,.34,.28),metal),grime*.55);
    float cu=metal*smoothstep(1.7,2.6,base.r/max(base.b,.004))*step(base.g,base.r*.92); float patina=cu*smoothstep(.66,.88,A.r*.5+big*.45+(1.-ao)*.34+max(-edge,0.)*.2)*.5; base=mix(base,vec3(.12,.33,.27),patina); metal*=1.-patina*.8; rough=mix(rough,.75,patina);
    float sand=smoothstep(.50,.74,A.r*.55+big*.55)*smoothstep(.45,.95,raw.y)*(1.-uSoft)*.26+smoothstep(.26,.0,vP.y)*smoothstep(.38,.62,A.r)*.30*(1.-uSoft); if(em<.2){ base=mix(base,vec3(.60,.53,.42),sand*.55); metal*=1.-sand*.7; rough=mix(rough,.86,sand); }
    base*=mix(1.,.80+.40*A.r,mix(.35,1.,stone)); base*=1.-A.b*.42*stone*(1.-laid*.8); base*=1.-laid*smoothstep(.60,.72,A.a)*.22; base=mix(base,mix(base*1.5,vec3(.55),.3),A.g*(1.-stone)*.42);
    float worn=smoothstep(.45,.95,edge)*smoothstep(.50,.66,A.r*.8+A.a*.2)*(1.-stone)*(1.-sss); base=mix(base,mix(vec3(.40,.37,.34),base*1.55,metal),worn*.62); rough=mix(rough,.30,worn*.6*metal); metal=mix(metal,.8,worn*.6*step(metal,.3));
  }
  vec3 dv=dFdx(N), du=dFdy(N); rough=sqrt(clamp(rough*rough+min(.5*(dot(dv,dv)+dot(du,du)),.18),0.,1.));
#endif
  float nl=max(dot(N,L),0.), nv=max(dot(N,V),.04); float cs=cloud(vP.xz);
#ifdef MIRROR
  float sh=max(nl,sss)>0.?texture(uShadow,vec3(vS.xy,vS.z-.0006)):0.;
#else
  float sh=max(dot(normalize(vN),L),sss)>0.?sunlit(vS,normalize(vN)):0.;
#endif
  sh*=cs; vec3 f0=mix(vec3(.04),base,metal), dif=base*(1.-metal);
  // Sun, hemisphere, lamps.
  vec3 sun=uSunCol*sh; vec3 F=f0+(1.-f0)*pow(1.-max(dot(V,normalize(V+L)),0.),5.); vec3 direct=dif*sun*nl+F*min(ggx(N,V,L,rough)*3.1416,mix(9.,2.2,uNight))*mix(sun,lum(sun)*vec3(1.12,1.,.86),uNight*metal*.8)*nl; // brass stays brass by moonlight
  vec3 lsp, lc=lamp(vP,N,V,rough,lsp); direct+=(dif+.02*metal)*lc+lsp*f0*3.;
  vec3 amb=mix(uGndCol,uSkyCol,N.y*.5+.5)*(1.-.22*(1.-cs)); vec3 bounce=lin(vec3(.86,.78,.66))*uSunCol*.17*max(.35-N.y*.65,0.)*exp(-vP.y*.35); vec3 R=reflect(-V,N); float so=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);
  vec3 ambient=dif*(amb+bounce)*ao+tame(env(R,rough),metal)*envF(f0,rough,nv)*so*mix(1.15,.8,rough);
  // Enamel is glass over paint: a second, sharper reflection on top.
  float coat=(1.-metal)*smoothstep(.62,.30,rough)*(belt?0.:1.)*(1.-step(.2,em)); if(coat>0.){ float cf=.04+.96*pow(1.-nv,5.); ambient=ambient*(1.-coat*cf)+env(reflect(-V,normalize(mix(N,normalize(vN),.6))),.13)*cf*coat*so*1.25; direct+=min(ggx(N,V,L,.17)*3.1416*.045,6.)*sun*nl*coat; }
  // ---- 06 subsurface scattering: light wraps round, and comes through from behind.
  if(sss>0.){ vec3 deep=normalize(base+.02)*sqrt(max(lum(base),.02))*1.15; float wrap=max((dot(N,L)+.55)/1.55,0.); float thru=pow(clamp(dot(V,-normalize(L+N*.32)),0.,1.),2.6)*1.6+max(dot(-N,L),0.)*.55; float lit=mix(.35,1.,sh)*cs; direct+=deep*deep*uSunCol*sss*(max(wrap-nl,0.)*.85*lit+thru*lit)*(.35+.65*ao); ambient+=deep*deep*uSkyCol*.34*sss; }
  // ---- 09 fresnel rim: the sky wraps the silhouette, warmer on the sun side.
  float rim=pow(1.-nv,3.5); vec3 back=uSkyCol*.55+uSunCol*.42*max(dot(-V,L)*.5+.5,0.)*mix(.4,1.,sh); ambient+=rim*back*mix(.55,.9,metal)*mix(vec3(1.),base*1.4,metal*.7)*smoothstep(-.35,.45,N.y+.2)*ao;
  // Ripple light thrown up on anything standing by the water.
  float wet=textureLod(uWater,vP.xz/320.,0.).r; if(wet>.02) direct+=dif*uSunCol*dance(vP.xz*.55+vP.y*.45,uDrift*.7)*smoothstep(.02,.4,wet)*exp(-vP.y*.7)*.42*cs*(1.-N.y*.55);
  vec3 c=direct+ambient; if(em>.1) c+=base*em*em*vI.a*(3.2+uNight*4.2)+base*em*.1;
  if(ghost) c=mix(vec3(.10,.34,.72)*(.5+.5*uSunCol.g),c,.25)+rim*vec3(.2,.5,.9);
  if(uSoft>.87&&uSoft<.93){ float tip=smoothstep(.06,.42,vO.w), by=1.+1.6*smoothstep(3.6,.4,length(vP.xz-uHeroAt.xy))*uHeroAt.z; // living coral: a slow breath of light at the tips
    c+=uNight*uNight*mix(vec3(.03,.72,.60),vec3(.16,.34,.95),step(.70,fract(vX.x*3.7+vX.z*5.1)))*tip*(.20+.80*rim+.25*max(dot(N,V),0.)*tip)*(.62+.30*sin(uDrift*.8+vP.x*1.7+vP.z*.9))*by*.62; }
  if(uHero>0.) c+=pow(1.-nv,2.6)*vec3(1.25,.78,.34)*(.16+.40*uNight)*smoothstep(-.5,.5,N.y+.3); // his lamp keeps a warm edge on him
  if(ok) c=mix(c,vec3(.16,.62,.72)*(.35+.65*nl),.42)+rim*vec3(.15,.45,.5);
  if(bad) c=mix(c,vec3(.95,.10,.06)*(.45+.55*nl),.72);
  if(kill) c=mix(c,vec3(.95,.12,.06),.5)+rim*vec3(.6,.1,.05);
#ifdef MIRROR
  o=vec4(min(c,vec3(20.)),1.);
#else
  o=vec4(min(c,vec3(20.)),clamp(lum(ambient)/max(lum(c),.001),0.,1.)*.49+(belt?.51:vMove*.51)); // above a half: this moves by itself
#endif
}`;

const VS_GROUND = HEAD + `uniform mat4 uVP,uSunVP; uniform vec4 uRect; out vec2 vW; out vec3 vS;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 w=mix(uRect.xy,uRect.zw,q); vW=w; vS=(uSunVP*vec4(w.x,0.,w.y,1.)).xyz*.5+.5; gl_Position=uVP*vec4(w.x,0.,w.y,1.); }`;
const FS_GROUND = `
in vec2 vW; in vec3 vS; out vec4 o; uniform sampler2D uTiles,uDetail,uMirror,uPrints; uniform vec4 uTrack; uniform sampler2DArray uTex; uniform vec4 uCursor; uniform float uGrid; uniform vec2 uView;` + LIGHT + `
float n1(vec2 p){ return texture(uMatA,p).r; }
// The colour a lode gives the ground around it: stone, coal, iron, copper, quartz, bauxite, rutile, uranium.
const vec3 LODE[10]=vec3[10](vec3(0.),vec3(.2),vec3(.50,.45,.37),vec3(.045,.045,.052),vec3(.105,.135,.185),vec3(.42,.155,.07),vec3(.50,.43,.57),vec3(.44,.13,.075),vec3(.17,.07,.11),vec3(.20,.42,.09));
vec4 rnd4(vec2 p){ vec4 q=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec3 soil(vec2 p,float w[6]){ vec2 uv=p*.17, uv2=mat2(.8,.6,-.6,.8)*p*.061; vec3 c=vec3(0.); float s=(w[0]+w[1]+w[2]+w[3]+.0001)*1.42; for(int k=0;k<4;k++) if(w[k]>.002){ vec3 a=texture(uTex,vec3(uv,float(k))).rgb,b=texture(uTex,vec3(uv2,float(k))).rgb; c+=w[k]/s*lin(mix(a,b,.42)); } return c; }
// ---- 07 planar reflection: the mirrored factory where there is one, the sky and Moon where there is not.
vec4 mirror4(vec3 N,vec3 V,float r){ vec2 u=gl_FragCoord.xy/uView+N.xz*vec2(.055,.05); vec3 R=reflect(-V,normalize(mix(vec3(0.,1.,0.),N,.26))); R.y=abs(R.y); vec3 s=sky(R); vec4 m=moon(R); R=reflect(-V,N); R.y=abs(R.y); float k=m.a; s=mix(s,m.rgb,m.a); s+=uSunCol*pow(max(dot(R,uSunDir),0.),900.)*14.*(1.-uNight);
#ifdef REFLECT
  vec4 f=textureLod(uMirror,clamp(u,.002,.998),r); s=mix(s,f.rgb,clamp(f.a,0.,1.)); k=max(k,f.a);
#endif
  return vec4(s,k); }
// Slopes of a small sea: seven crossing waves, broken up by slow gusts.
vec2 waves(vec2 p,float t){ vec2 s=vec2(0.); float a=.0062, f=1.5, d=.6; p+=(vec2(n1(p*.021+t*.003),n1(p*.021+.5-t*.002))-.5)*3.; for(int i=0;i<7;i++){ vec2 k=vec2(cos(d),sin(d)); s+=k*cos(dot(p,k)*f+t*(1.1+sqrt(f)*.8))*a*f*.62; f*=1.42; a*=.60; d+=2.4; } return s; }
vec3 mirror(vec3 N,vec3 V,float r){ return mirror4(N,V,r).rgb; }
void main(){
  vec2 wob=vec2(n1(vW*.031),n1(vW*.031+.37))-.5; vec2 fw=vec2(n1(vW*.13+.2),n1(vW*.13+.7))-.5; vec2 p=vW+wob*3.4+fw*.75-.5; vec2 i=floor(p), f=smoothstep(.06,.94,fract(p));
  float w[6]; for(int k=0;k<6;k++) w[k]=0.; float stain=0., ore=0.; vec3 lode=vec3(0.);
  for(int y=0;y<2;y++) for(int x=0;x<2;x++){ ivec2 t=clamp(ivec2(i)+ivec2(x,y),ivec2(0),ivec2(319)); vec4 s=texelFetch(uTiles,t,0); float g=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); w[int(s.r*255.+.5)]+=g; stain+=g*s.a; int q=int(s.g*255.+.5); if(q>0){ ore+=g; lode+=g*LODE[min(q,9)]; } } lode/=max(ore,.001);
  // Kinds of seabed run into each other in long tongues; only water and the trench keep to their tiles.
  { vec2 far=vec2(n1(vW*.0137+.11),n1(vW*.0137+.61))-.5, g4=vec2(n1(vW*.37+.4),n1(vW*.37+.9))-.5; vec2 q=vW+far*17.+wob*7.+fw*3.2+g4*1.1-.5, j=floor(q), e=smoothstep(0.,1.,fract(q)); float v[4]; for(int k=0;k<4;k++) v[k]=0.; float all=0.; for(int y=0;y<2;y++) for(int x=0;x<2;x++){ int k=int(texelFetch(uTiles,clamp(ivec2(j)+ivec2(x,y),ivec2(0),ivec2(319)),0).r*255.+.5); if(k<4){ float g=(x==0?1.-e.x:e.x)*(y==0?1.-e.y:e.y); v[k]+=g; all+=g; } }
    float land=w[0]+w[1]+w[2]+w[3]; if(all>.02) for(int k=0;k<4;k++) w[k]=v[k]/all*land; }
  vec3 V=normalize(uEye-vec3(vW.x,0.,vW.y)), L=uSunDir; float cs=cloud(vW), sh=sunlit(vS,vec3(0.,1.,0.))*cs; float wide=texture(uWater,vW/320.).r;
  vec3 col=soil(vW,w); float salt=w[0]/(w[0]+w[1]+w[2]+w[3]+.0001), water0=smoothstep(.46,.58,w[4]);
  // Layered procedural breakup, one recipe per kind of seabed: salt plates, tide-rippled sand, cracked silt, pitted reef.
  float ls=1./(w[0]+w[1]+w[2]+w[3]+.0001), sandy=w[1]*ls, silt=w[2]*ls, reef=w[3]*ls; mat2 tw=mat2(.6,.8,-.8,.6);
  vec4 A=texture(uMatA,vW*.21), B=texture(uMatA,tw*vW*.083); vec4 na=texture(uMatN,vW*.21)*2.-1., nb=texture(uMatN,tw*vW*.083)*2.-1., nf=texture(uMatN,vW*.71+.3)*2.-1.; vec3 nt=texture(uDetail,vW*.23).xyz*2.-1.;
  float big=n1(vW*.011), mid=n1(vW*.037+.4); col*=.62+.50*big+.34*(mid-.5); col=mix(col,col*vec3(1.12,.95,.80),smoothstep(.40,.68,n1(vW*.019+.13))*.8); col=mix(col,col*vec3(1.06,.90,.85),reef*.5); col*=.84+.32*A.r;
  float plates=salt*max(B.b,A.b*.25)+silt*A.b*.55; plates*=1.-stain*.6; col=mix(col,col*vec3(.55,.47,.40),plates*.62); col=mix(col,vec3(.66,.64,.60)*(.7+.4*A.r),salt*smoothstep(.45,.68,B.r)*(1.-plates)*.38); col*=.95+.10*A.a;
  vec2 slope=nt.xy*.16+na.ba*mix(vec2(.10),vec2(.34),reef+silt*.6)+nf.ba*.12; slope+=vec2(nb.b*.6+nb.a*-.8,nb.b*.8+nb.a*.6)*(salt*.42+silt*.12+reef*.2);
  float bend=n1(vW*.02)*22.+n1(vW*.057+.5)*5., rip=sin(vW.x*2.4+vW.y*6.2+bend), ra=sandy*smoothstep(.40,.60,n1(vW*.031+.7))*smoothstep(60.,24.,length(uEye-vec3(vW.x,0.,vW.y))); slope+=vec2(.30,.78)*cos(vW.x*2.4+vW.y*6.2+bend)*.34*ra; col*=1.+rip*.11*ra;
  vec2 dune=vec2(n1(vW*.024+vec2(.012,0.))-n1(vW*.024-vec2(.012,0.)),n1(vW*.024+vec2(0.,.012))-n1(vW*.024-vec2(0.,.012))); slope+=dune*1.1;
  float rough=clamp(.80+(A.r-.5)*.3-salt*.16,.3,1.); col=mix(col,col*vec3(.60,.58,.58),stain*.55);
  // A lode shows as stained, broken ground with seams of the bare mineral in it.
  float vein=0.; if(ore>.01){ float k=smoothstep(.12,.95,ore*.9+(A.r-.5)*1.3+(B.r-.5)*.9); vein=k*smoothstep(.55,.70,texture(uMatA,tw*vW*.31+.31).r+A.b*.16); col=mix(col,lode*(.7+.9*A.r),k*.46); col=mix(col,lode*(.8+.7*B.r),vein*.62); rough=mix(rough,.42,vein*.7); slope+=(na.ba*.30+nf.ba*.25)*k; }
  { vec2 q=vec2(dot(vW,vec2(.954,-.298)),dot(vW,vec2(.298,.954))); float g=gust(vW), s=smoothstep(.53,.74,n1(vec2(q.x*.043-uDrift*.12,q.y*.31+n1(q*.02)*.5))); col=mix(col,col*1.16+.035,s*g*(sandy+.55*salt)*.55*smoothstep(110.,30.,length(uEye-vec3(vW.x,0.,vW.y)))); } // sand on the wind
  float trod=0.; { vec2 q=abs(vW-uTrack.xy); if(max(q.x,q.y)<uTrack.z){ vec4 t=texture(uPrints,vW/64.); float k=smoothstep(uTrack.z,uTrack.z-3.,max(q.x,q.y))*(1.-salt*.45); trod=t.b*k; slope-=(t.rg-.502)*3.6*k; col*=1.-.30*trod; } }
  // Pebbles, shell and grit: domes in a jittered grid, thicker where the noise gathers them.
  float grit=smoothstep(.46,.64,n1(vW*.043+.21)+reef*.08+stain*.05+ore*.26), under=1.; for(int k=0;k<3;k++){ float sc=k==0?1.45:k==1?3.3:7.7; vec2 g=mat2(.86,.51,-.51,.86)*vW*sc+float(k)*7.3, c=floor(g); vec4 h=rnd4(c+float(k)*31.); if(h.x<mix(.06,k==0?.22:.55,grit)){ float tn=h.y*6.28, R=(.10+.24*h.z*h.z)*(.6+.4*grit); mat2 T=mat2(cos(tn),sin(tn),-sin(tn),cos(tn)); vec2 o=T*(fract(g)-.5-(h.zw-.5)*(1.-2.6*R)); vec2 k2=vec2(1.25+h.w*.35,1.); o*=k2; o+=(A.rg-.5)*R*.6; float l=length(o)/R; vec2 sd=T*(mat2(.86,.51,-.51,.86)*uSunDir.xz)*k2*R*.55; under*=1.-.50*smoothstep(1.35,.75,length(o+sd)/R)*(1.-water0)*smoothstep(.0,.2,l-.8); if(l<1.){ float dm=sqrt(1.-l*l); vec2 on=((o/R)*k2*T)*mat2(.86,.51,-.51,.86); vec3 pc=mix(vec3(.17,.155,.145),vec3(.50,.45,.39),h.w); pc=mix(pc,vec3(.44,.20,.15),step(.86,h.y)); pc=mix(pc,lode*(.8+.7*h.w),step(h.z,ore*.95)); float e=smoothstep(1.,.88,l); col=mix(col,pc*(.65+.6*A.r),e); slope=mix(slope,-on*.85/(dm+.45),e); rough=mix(rough,.58,e); under=mix(under,1.,e); } } }
  // Wet banks: darker, smoother, sloping into the pool.
  float water=water0; float damp=smoothstep(.02,.46,max(w[4],wide*.8))*(1.-water); damp*=smoothstep(.15,.6,damp+(B.r-.5)*.9); vec2 e=vec2(1.5,0.); vec2 bank=vec2(texture(uWater,(vW+e.xy)/320.).r-texture(uWater,(vW-e.xy)/320.).r,texture(uWater,(vW+e.yx)/320.).r-texture(uWater,(vW-e.yx)/320.).r); slope-=bank*1.2*(1.-water);
  col=mix(col,col*col*.95+col*.14,damp*.85); rough=mix(rough,.34,damp*.9); vec3 N=normalize(vec3(-slope.x*(1.-damp*.3),1.,-slope.y*(1.-damp*.3))); col*=mix(1.,under,.9);
  float nl=max(dot(N,L),0.), nv=max(dot(N,V),.05); vec3 amb=mix(uGndCol,uSkyCol,.86)*(1.-.22*(1.-cs)); vec3 lsp, lc=lamp(vec3(vW.x,0.,vW.y),N,V,rough,lsp);
  // Fine salt lets light bleed past the shadow edge.
  vec3 bleed=vec3(1.,.72,.50)*smoothstep(.0,.5,sh)*smoothstep(1.,.5,sh)*.09*(1.-water); vec3 direct=col*(uSunCol*(nl*sh+bleed)+lc)+min(ggx(N,V,L,rough)*3.1416*.04,5.)*uSunCol*nl*sh+lsp*.12; vec3 ambient=col*amb+env(reflect(-V,N),rough)*envF(vec3(.04),rough,nv)*mix(.5,1.,damp);
  float gl=texture(uMatA,vW*1.9).a*texture(uMatA,vW*2.7+V.xz*1.6).a; direct+=uSunCol*sh*smoothstep(.60,.72,gl)*max(salt,vein*1.6)*(1.-damp)*1.5*smoothstep(75.,20.,length(uEye-vec3(vW.x,0.,vW.y)));
  if(damp>.01){ float fr=.02+.5*pow(1.-nv,4.); ambient=mix(ambient,mirror(normalize(vec3(N.x*.5,1.,N.z*.5)),V,2.),fr*damp*smoothstep(.55,.35,A.r)); }
  if(wide>.01&&water<1.) direct+=col*uSunCol*dance(vW*.55,uDrift*.7)*smoothstep(.02,.45,wide)*.16*cs*(1.-water);
  vec3 c=direct+ambient; float af=clamp(lum(ambient)/max(lum(c),.001),0.,1.);
  if(water>0.){ float t=uDrift; float calm=smoothstep(.40,.66,n1(vW*.017+t*.004));
    vec2 rip=waves(vW,t)*mix(.22,.85,calm); vec3 Nw=normalize(vec3(-rip.x,1.,-rip.y)); float dep=smoothstep(.40,1.,wide)*1.5+.10*smoothstep(.5,.8,w[4]);
    vec3 rv=refract(-V,Nw,.752); vec2 bed=vW+rv.xz/max(-rv.y,.2)*dep; vec3 floorC=soil(bed*1.3,w)*.62*(.6+.6*n1(bed*.12))*(1.-texture(uMatA,bed*.11).b*.15); if(w[0]+w[1]+w[2]+w[3]<.02) floorC=lin(texture(uTex,vec3(bed*.21,2.)).rgb)*.55*(.45+.9*n1(bed*.12));
    float ca=dance(bed*.62,t*.8)*.75+dance(bed*.37+3.,t*.55)*.6; vec3 through=exp(-dep*1.7*vec3(1.75,.46,.34)); float ws=mix(sh,1.,.12);
    vec3 under=floorC*(uSunCol*ws*(.34+ca*2.1*exp(-dep*.45))+amb*.85+lc)*through+vec3(.003,.052,.066)*(uSunCol*ws*.62+uSkyCol*1.1)*(1.-through.g);
    float fr=.045+.90*pow(1.-max(dot(Nw,V),0.),5.); vec4 re=mirror4(Nw,V,0.); vec3 wc=mix(under,re.rgb*mix(vec3(1.),vec3(.78,.94,1.08),re.a*uNight),clamp(fr*mix(1.05,6.5,re.a),0.,mix(.60,.27,uNight))*mix(1.,clamp(.80+(rip.y*1.3-rip.x)*9.,.25,1.2),re.a)); wc+=uSunCol*sh*min(ggx(Nw,V,L,.11)*.12,8.);
    float lip=smoothstep(.70,.50,w[4]), foam=lip*smoothstep(.40,.60,texture(uMatA,vW*.42+t*.012).r+lip*.12)*.34; wc=mix(wc,vec3(.60,.60,.56)*(uSunCol*sh*.8+amb),foam);
    // At night the last of the sea is alive: a slow line of light at the shore, sparks of it further out, brighter where somebody walks.
    if(uNight>.05){ float bw=.5+.5*sin(wide*26.-t*.9+n1(vW*.06)*9.), by=1.+2.4*uHeroAt.z*exp(-dot(vW-uHeroAt.xy,vW-uHeroAt.xy)*.10), near=length(uEye-vec3(vW.x,0.,vW.y)), sp=0.; for(int k=0;k<2;k++){ float sc=k==0?1.9:4.3; vec2 g=mat2(.8,.6,-.6,.8)*(vW+vec2(n1(vW*.03+t*.002),n1(vW*.03+.5-t*.002))*3.)*sc, id=floor(g); vec4 h=rnd4(id+float(k)*17.); float R=.05+.05*h.z, w=max(R,near*.0011*sc); sp+=step(h.x,.42)*smoothstep(1.,0.,length(fract(g)-.5-(h.yz-.5)*.6)/w)*(R*R)/(w*w)*(.35+.65*pow(.5+.5*sin(t*(.5+h.w)+h.y*40.),2.)); }
      wc+=uNight*uNight*vec3(.02,.62,.55)*(lip*(.16+.95*bw*bw*bw)*smoothstep(.34,.62,n1(vW*.21+t*.006))*1.15+smoothstep(1.,.55,wide)*bw*.05+sp*(.25+.75*bw)*smoothstep(.30,.60,n1(vW*.045+t*.003))*2.2)*by; }
    c=mix(c,wc,water); af=mix(af,.08,water); }
  if(uNight>.05&&damp>.01) c+=uNight*uNight*vec3(.02,.55,.48)*damp*(trod*1.5+.035)*(1.-water); // wet footprints glow for a while
  // The trench: follow the eye down past the lip until it meets the cliff, or only mist.
  if(w[5]>.3){ float cut=smoothstep(.46,.54,w[5]+(A.r-.5)*.16); vec2 dn=-V.xz/max(V.y,.2); float hit=-1.; for(int k=1;k<=14;k++){ float h=float(k)*.42; vec2 q=vW+dn*h+wob*3.4+fw*.75; q+=(texture(uMatA,vec2(q.x+q.y,h*3.)*.045).r-.5)*1.1; ivec2 t=ivec2(floor(q)); if(any(lessThan(t,ivec2(0)))||any(greaterThan(t,ivec2(319)))) break; if(int(texelFetch(uTiles,t,0).r*255.+.5)!=5){ hit=h; break; } }
    vec3 mist=(uSkyCol*vec3(.13,.19,.24)+uSunCol*vec3(.012,.016,.02))*(.35+1.3*smoothstep(.38,.70,n1(vW*.016+dn*.03+uDrift*vec2(.0021,.0008))*.65+n1(vW*.041-uDrift*.0016)*.35)); vec3 pit=mist;
    if(hit>0.){ vec2 q=vW+dn*hit; vec4 rk=texture(uMatA,vec2((q.x+q.y)*.12,hit*.34)); float band=.5+.5*sin(hit*7.+rk.r*5.); vec3 stone=mix(vec3(.20,.135,.10),vec3(.40,.31,.23),band*.6+rk.r*.4)*(1.-rk.b*.6); pit=mix(mist,stone*(uSunCol*.30*cs+amb*.8)*exp(-hit*.30),exp(-hit*.22)); }
    c=mix(c,pit,cut); af=mix(af,1.,cut); }
  if(uGrid>0.){ vec2 q=abs(fract(vW)-.5); float ln=smoothstep(.482,.5,max(q.x,q.y)); float fall=smoothstep(11.,2.,length(vW-uCursor.xy-.5)); c=mix(c,vec3(.03,.05,.08),ln*.6*fall*uGrid); }
  o=vec4(min(c,vec3(20.)),af*.49);
}`;

const VS_WIRE = HEAD + `layout(location=0) in vec3 a; layout(location=1) in vec3 b; uniform mat4 uVP; out vec3 vN; out float vK;
vec3 at(float t){ vec3 p=mix(a,b,t); float l=length(b-a); p.y-=(1.-pow(2.*t-1.,2.))*(.12+l*.055); return p; }
void main(){ int s=gl_VertexID>>1; float t=float(s)/12.; vec3 p=at(t), d=normalize(at(min(t+.02,1.02))-at(t)); vec3 n=normalize(cross(d,vec3(0.,.6,.8))); vK=float(gl_VertexID&1)*2.-1.; p+=n*vK*.026; vN=n; gl_Position=uVP*vec4(p,1.); }`;
const FS_WIRE = HEAD + `in vec3 vN; in float vK; uniform vec3 uSunCol,uSkyCol,uSunDir; out vec4 o; void main(){ vec3 N=normalize(vN*vK+vec3(0.,.6,.8)*sqrt(max(1.-vK*vK,0.))); vec3 b=vec3(.30,.12,.055); float s=pow(max(dot(N,normalize(uSunDir+vec3(0.,.8,.6))),0.),40.); o=vec4(b*(uSunCol*max(dot(N,uSunDir),0.)+uSkyCol*.6)+uSunCol*vec3(1.,.55,.3)*s*1.1,.15); }`;

// A small, smooth map of how high the things are that block the sun; it decides how soft each shadow is.
const FS_LOW = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uShRaw; uniform vec2 uPx; void main(){ vec2 s=vec2(0.); for(int y=0;y<9;y++) for(int x=0;x<9;x++){ vec2 q=vec2(x,y)-4.; float d=textureLod(uShRaw,vT+q*uPx*.45,0.).r, k=(5.-abs(q.x))*(5.-abs(q.y)); if(d<.9999) s+=vec2(d,1.)*k; } o=vec4(s/625.,0.,1.); }`;
// Turning depth back into places.
const VIEW = `uniform sampler2D uDepth; uniform vec3 uEye,uFwd,uRight,uUp; uniform vec4 uCam; // tan x, tan y, near, far
float far(vec2 u){ float z=textureLod(uDepth,u,0.).r*2.-1.; return 2.*uCam.z*uCam.w/(uCam.w+uCam.z-z*(uCam.w-uCam.z)); }
vec3 ray(vec2 u){ vec2 q=u*2.-1.; return uFwd+uRight*q.x*uCam.x+uUp*q.y*uCam.y; }`;
// ---- 04 ambient occlusion, on top of what is baked into the models: corners between things.
const FS_AO = HEAD + `in vec2 vT0; out vec4 o; ` + VIEW + `uniform vec2 uPx;
vec2 snap(vec2 u){ vec2 s=vec2(textureSize(uDepth,0)); return (floor(u*s)+.5)/s; }
vec3 at(vec2 u){ u=snap(u); return ray(u)*far(u); }
void main(){ vec2 vT=snap(vT0); float z=far(vT); if(z>400.){ o=vec4(1.,z,0.,1.); return; } vec3 P=ray(vT)*z; vec3 r=at(vT+vec2(uPx.x,0.))-P,l=P-at(vT-vec2(uPx.x,0.)),t=at(vT+vec2(0.,uPx.y))-P,b=P-at(vT-vec2(0.,uPx.y)); vec3 dx=abs(dot(r,uFwd))<abs(dot(l,uFwd))?r:l, dy=abs(dot(t,uFwd))<abs(dot(b,uFwd))?t:b; vec3 N=normalize(cross(dx,dy));
  ivec2 c=ivec2(gl_FragCoord.xy)&3; float ph=float((c.x*4+c.y*7+(c.x^c.y)*5)&15)/16.*6.2832; float s=0.; const float R=1.25; vec2 k=R/z/uCam.xy*.5; for(int i=0;i<AO;i++){ float a=(float(i)+.5)/float(AO), g=ph+a*AOTURN; vec2 u=vT+vec2(cos(g),sin(g))*a*a*k+vec2(cos(g),sin(g))*uPx; vec3 v=at(u)-P; float vv=dot(v,v), vn=dot(v,N)-.015-z*.0006, f=max(R*R-vv,0.); s+=f*f*f*max(vn/(vv+.012),0.); }
  o=vec4(pow(max(0.,1.-s*5./(pow(R,6.)*float(AO))*.72),1.35),z,0.,1.); }`;
const FS_BLUR = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; void main(){ vec2 c=textureLod(uSrc,vT,0.).rg; float s=0.,w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 q=textureLod(uSrc,vT+(vec2(x,y)+.5)*uPx,0.).rg; float k=max(0.,1.-abs(q.g-c.g)*2.2)+.001; s+=q.r*k; w+=k; } o=vec4(s/w,c.g,0.,1.); }`;
// ---- 10 volumetric fog: walk each ray through drifting sea mist, asking the shadow map where the sun gets in.
const FS_FOG = HEAD + `in vec2 vT; out vec4 o; ` + VIEW + `uniform mat4 uSunVP; uniform vec3 uSunDir,uSunCol,uSkyCol; uniform float uNight,uDrift,uMist; uniform vec4 uLampRect,uSh; uniform sampler2DShadow uShadow; uniform sampler2D uMatA,uLampC,uWater;` + COLOR + `
void main(){ vec3 d=ray(vT); float z=min(far(vT),240.); const float TOP=5.5; float t0=d.y<-.001?max((TOP-uEye.y)/d.y,0.):0.; if(uEye.y<TOP) t0=0.; if(t0>=z){ o=vec4(0.,0.,0.,1.); return; } float len=length(d), dt=(z-t0)/float(FOG), t=t0+dt*ign(gl_FragCoord.xy); vec3 dir=d/len; float mu=dot(dir,uSunDir); float g=.62, ph=.10+.62*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.22; vec3 s=vec3(0.); float T=1.;
  for(int i=0;i<FOG;i++){ vec3 p=uEye+d*t; float n=textureLod(uMatA,p.xz*.021+vec2(uDrift*.0042,p.y*.03),0.).r*.6+textureLod(uMatA,p.xz*.063-vec2(uDrift*.006,uDrift*.002),1.).r*.4; float wet=textureLod(uWater,p.xz/320.,0.).r; float den=exp(-max(p.y,0.)*.62)*(1.-.85*smoothstep(50.,170.,t*len))*(smoothstep(.40,.72,n)*1.9+.12+wet*.8)*uMist;
    vec3 q=(uSunVP*vec4(p,1.)).xyz*.5+.5; float sh=uSh.w<=0.||q.x<0.||q.y<0.||q.x>1.||q.y>1.?1.:texture(uShadow,vec3(q.xy,q.z-.001)); vec3 l=uSunCol*sh*ph*3.1+uSkyCol*.62+textureLod(uLampC,(p.xz-uLampRect.xy)*uLampRect.zw,0.).rgb*(.85-.6*min(wet*1.5,1.))*exp(-p.y*.25); float a=1.-exp(-den*dt*len); s+=T*a*l; T*=1.-a; t+=dt; }
  o=vec4(s,T); }`;
// What only a camera that looks up can see: stars, the wreckage round the Moon, and the far side of the drained sea.
const HEAVENS = `
vec4 rnd(vec2 p){ vec4 q=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec3 stars(vec3 d,float px){ if(uNight<.5||d.y<.01) return vec3(0.); vec2 u=d.xz/(1.+d.y); vec3 c=vec3(0.); float veil=smoothstep(.01,.30,d.y)*smoothstep(.5,.98,uNight); float band=dot(d,normalize(vec3(.62,.36,.70))), milk=exp(-band*band*14.); float cloud=textureLod(uMatA,u*1.3+.3,0.).r; c+=vec3(.030,.036,.062)*milk*smoothstep(.34,.75,cloud)*1.1;
  for(int k=0;k<2;k++){ float K=k==0?46.:104.; vec2 g=u*K+float(k)*17.3, i=floor(g); vec4 h=rnd(i+3.); if(h.x>(k==0?.55:.50+.4*milk)) continue; vec2 o=(fract(g)-.5-(h.yz-.5)*.7)/K; float r=length(o)*(1.+d.y)*.72, b=pow(h.w,k==0?9.:5.), w=px*(.75+1.5*b); c+=mix(vec3(1.,.80,.62),vec3(.72,.84,1.),fract(h.y*7.))*exp(-r*r/(w*w))*(k==0?.10+3.2*b:.05+.5*b); }
  return c*veil; }
float ridge(float az,float n,float row,float lod){ return textureLod(uMatA,vec2(az*n,row),lod).r; }
// Three ranges of dead hills, each paler than the one before it. Shaded by the slope of their own outline.
vec3 hills(vec3 d,vec3 c,vec3 hz,float px){ float az=atan(d.x,-d.z)*.15915494; if(d.y>.13) return c; vec3 land=vec3(.52,.40,.31), sh=vec3(.30,.27,.30); float side=dot(normalize(vec2(d.z,-d.x)),uSunAt.xz);
  for(int k=0;k<3;k++){ float f=float(k), n=k==0?3.:k==1?5.:8., row=.17+f*.29, a=ridge(az,n,row,1.), b=ridge(az,n*5.,row+.11,1.), h=(k==0?.090:k==1?.055:.026)*(pow(max(a-.28,0.)*1.9,1.6)+.16+(b-.5)*.22), e=smoothstep(h+px,h-px,d.y); if(e<=0.) continue;
    float sl=(ridge(az+.0016,n,row,1.)-ridge(az-.0016,n,row,1.))*7.+(ridge(az+.0005,n*5.,row+.11,1.)-ridge(az-.0005,n*5.,row+.11,1.))*2.2, gul=textureLod(uMatA,vec2(az*n*11.+(h-d.y)*n*.6,(h-d.y)*n*2.2+row),1.).r-.5; float lit=clamp(.55-sl*side*1.3+gul*1.5*smoothstep(0.,.5,(h-d.y)/h),0.,1.); vec3 g=mix(sh,land,lit)*(uSunCol*(.06+.50*lit)*(1.-uNight*.6)+uSkyCol*.90); g=mix(g,hz,max(k==0?.58:k==1?.38:.18,exp(-d.y*95.))); c=mix(c,g,e); }
  return c; }
// Pieces of the Moon that have come away: a ragged ring of dust and rock, behind the disc on one side and before it on the other.
vec4 wreckage(vec3 d,float px){ vec3 m3=moonward(d); vec2 q=m3.xy; float l=length(q); if(m3.z<.2||l>2.7) return vec4(0.); const float C=.906, S=.423, I=.150; vec2 k=vec2(q.x*C+q.y*S,-q.x*S+q.y*C), p=vec2(k.x,k.y/I); float rr=length(p), one=px/sin(uMoonV.w); bool back=k.y>0.; vec3 L=uMoonL.xyz; L=vec3(L.x*C+L.y*S,-L.x*S+L.y*C,L.z); vec3 lit=vec3(1.25,1.12,.95)*(lum3(uSunCol)*.34+.30)+vec3(.95,1.05,1.25)*uNight*.9; vec4 o=vec4(0.); float far_=smoothstep(2.65,2.2,l);
  if(rr>1.2&&rr<2.6&&!(back&&l<1.)){ float az=atan(p.y,p.x)*.15915494, lod=max(0.,log2(1024.*one/I*.5)-1.5); float lanes=smoothstep(.36,.62,textureLod(uMatA,vec2(rr*.55,.23),lod).r), clump=textureLod(uMatA,vec2(az*4.+uDrift*.0005,rr*.30),max(lod-1.,0.)).r, grain=textureLod(uMatA,vec2(az*18.+uDrift*.002,rr*1.4),lod).r; float arc=.25+.75*pow(max(.5+.5*cos(6.2831*(az-.06)),0.),1.3); float den=smoothstep(1.24,1.40,rr)*smoothstep(2.55,1.75,rr)*(.25+.75*lanes)*smoothstep(.30,.72,clump*.7+grain*.35)*arc; vec3 P=vec3(k.x,k.y,-p.y*sqrt(1.-I*I)); float b=dot(P,L), sh=b<0.?smoothstep(.92,1.04,length(P-L*b)):1.; float edge=smoothstep(2.,8.,1./(one/I+1e-4)*.02+4.); o=vec4(vec3(.62,.56,.49)*lit*(.10+.95*sh),1.)*den*.62*edge; }
  for(int i=0;i<30;i++){ float f=float(i); vec4 h=rnd(vec2(f*3.7+1.,f*1.3+9.)); float a=h.x*6.2831+uDrift*.0035*(1.4-h.y), R=1.30+.95*h.y*h.y; vec2 c=vec2(cos(a)*R,sin(a)*R*I+(h.z-.5)*.16); float sz=.007+.040*pow(h.w,5.); vec2 e=(k-c)/sz; float r=length(e); if(r>1.6||(sin(a)>0.&&l<1.)) continue; float an=atan(e.y,e.x)+uDrift*.05*(h.z-.5)+h.x*9.; r*=1.+.16*sin(an*3.+h.y*9.)+.10*sin(an*5.+h.z*20.)+.06*sin(an*9.); float aa=one/sz; if(r>1.+aa) continue; vec3 N=normalize(vec3(e,sqrt(max(1.05-r*r,.0))+.25)); N=normalize(N+(vec3(sin(e.x*4.+f),sin(e.y*5.+f*2.),0.))*.35); vec3 P=vec3(c,sin(a)*-R); float b=dot(P,L), sh=b<0.?smoothstep(.92,1.04,length(P-L*b)):1.; vec3 g=vec3(.60,.55,.49)*lit*(max(dot(N,L),0.)*1.1*sh+.05); float al=smoothstep(1.+aa,1.-aa,r); o=vec4(mix(o.rgb,g,al),mix(o.a,1.,al)); }
  return o*far_; }`;
const FS_COMBINE = HEAD + `in vec2 vT; out vec4 o; ` + VIEW + `uniform sampler2D uScene,uAO,uFog,uMatA,uMatN; uniform vec2 uHalf,uView; uniform float uFar; uniform vec3 uSunDir,uSunCol,uSkyCol,uGndCol; uniform float uNight,uDrift;` + SKY + HEAVENS + SPACE + `
void main(){ vec4 c=textureLod(uScene,vT,0.); float mv=step(.5,c.a), z=far(vT); c.a=(c.a-mv*.51)*2.04; vec3 d=normalize(ray(vT)), h=normalize(vec3(d.x,.02,d.z)), hz=air(h); hz=mix(hz,hz*vec3(1.03,.97,.90),.5);
  if(z>700.){ float px=2.*uCam.y/uView.y, y=max(d.y,0.); vec3 up=vec3(d.x,y,d.z), s=sky(up); s+=stars(d,px); float R=uMoonV.w, far_=max(acos(clamp(dot(d,MOON),-1.,1.))-R,0.)/R, thin=smoothstep(-.02,.30,d.y); vec4 m=moonAt(d,max(0.,log2(724.*px/R)),true), w=wreckage(d,px); vec3 veil=air(up);
    s+=(vec3(.62,.72,.95)*uNight*.16+vec3(1.,.42,.16)*uMoonL.w*uNight*.05+uHor*(1.-uNight)*.05)*(exp(-far_*2.6)+.35*exp(-far_*.8))*(1.-m.a);
    // By day the air in front of the Moon is as bright as the sky beside it; low down it sinks into the dust.
    float day=1.-uNight; s=mix(s,m.rgb*mix(.45,1.,thin)+veil*mix(.60,.36,thin)*day+veil*(1.-thin)*.35*uNight,m.a); s=s*(1.-w.a*mix(.35,1.,thin))+(w.rgb+veil*.22*day*w.a)*mix(.35,1.,thin);
    s+=uSunCol*smoothstep(.99985,.99992,dot(d,uSunAt))*24.*day; c.rgb=hills(d,s,hz,px); c.rgb=mix(c.rgb,hz,smoothstep(.004,-.002,d.y)); if(uSpace.x>0.) c.rgb=mix(c.rgb,space(d,px),uSpace.x); }
  else {
#if AO > 0
    vec2 q=vT/uHalf-.5, f=fract(q); q=(floor(q)+.5)*uHalf; float s=0.,w=0.; for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 a=textureLod(uAO,q+vec2(x,y)*uHalf,0.).rg; float k=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*max(.0,1.-abs(a.g-z)*2.)+.0005; s+=a.r*k; w+=k; } float ao=s/w; c.rgb*=mix(vec3(1.),mix(vec3(ao),vec3(1.),vec3(.10,.05,.02)*(1.-ao)),clamp(c.a*1.0+.34,0.,1.));
#endif
    float far_=1.-exp(-max(z-uFar,0.)*.0075); far_*=1.-uSpace.x; if(far_>0.) c.rgb=mix(c.rgb,hz,far_); }
  vec4 g=vec4(0.); for(int i=0;i<4;i++) g+=textureLod(uFog,vT+(vec2(i&1,i>>1)*2.-1.)*uHalf*1.0,0.)*.25; o=vec4(c.rgb*g.a+g.rgb,z>700.?0.:mv); }`;

// ---- Steady: the last picture is moved to where the camera is now and averaged in. Grain in shadows, mist and fine brass melts away;
// whatever no longer fits the colours around it is dropped, so moving things leave no trail.
const FS_STEADY = HEAD + `in vec2 vT; out vec4 o; ` + VIEW + `uniform sampler2D uSrc,uPast; uniform mat4 uPastVP; uniform float uFresh;` + COLOR + `
vec3 tame(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))*.5); } vec3 wild(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b))*.5,.02); }
vec3 ycc(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),c.r-c.b,-.5*c.r+c.g-.5*c.b); } vec3 rgb(vec3 c){ float t=c.x-c.z*.5; vec3 q; q.g=c.z+t; q.b=t-c.y*.5; q.r=q.b+c.y; return q; }
vec3 past(vec2 u){ vec2 S=vec2(textureSize(uPast,0)), p=u*S, c=floor(p-.5)+.5, f=p-c; vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), m=w1+w2, a=(c-1.)/S, b=(c+w2/m)/S, d=(c+2.)/S;
  vec4 r=vec4(textureLod(uPast,vec2(b.x,b.y),0.).rgb,1.)*m.x*m.y+vec4(textureLod(uPast,vec2(b.x,a.y),0.).rgb,1.)*m.x*w0.y+vec4(textureLod(uPast,vec2(a.x,b.y),0.).rgb,1.)*w0.x*m.y+vec4(textureLod(uPast,vec2(d.x,b.y),0.).rgb,1.)*w3.x*m.y+vec4(textureLod(uPast,vec2(b.x,d.y),0.).rgb,1.)*m.x*w3.y; return max(r.rgb/r.a,0.); }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy), hi=textureSize(uSrc,0)-1; vec4 raw=texelFetch(uSrc,i,0); vec3 c=ycc(tame(raw.rgb)), m=vec3(0.), v=vec3(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 q=ycc(tame(texelFetch(uSrc,clamp(i+ivec2(x,y),ivec2(0),hi),0).rgb)); m+=q; v+=q*q; } m/=9.; v=sqrt(max(v/9.-m*m,0.))*1.35+.002;
  vec4 q=uPastVP*vec4(uEye+ray(vT)*min(far(vT),850.),1.); vec2 u=q.xy/q.w*.5+.5; if(uFresh>.5||q.w<=0.||min(u.x,u.y)<0.||max(u.x,u.y)>1.){ o=raw; return; }
  vec3 h=ycc(tame(past(u))), d=h-m; vec3 e=abs(d)/v; float k=max(e.x,max(e.y,e.z)); if(k>1.) h=m+d/k; o=vec4(wild(rgb(mix(h,c,max(mix(.09,.34,smoothstep(1.,3.5,k)),raw.a*.6)))),1.); }`;

// ---- Tracks: what walks here presses the seabed down. A square of ground that follows the camera, wrapped at its edges.
const VS_PRINT = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 q; flat out vec4 vB; void main(){ q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.25; vB=b; float c=cos(a.z), s=sin(a.z); vec2 p=q*a.w*vec2(b.y>2.5?1.:.60,1.); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y); gl_Position=vec4((a.xy+p)/64.*2.-1.,0.,1.); }`;
const FS_PRINT = HEAD + `in vec2 q; flat in vec4 vB; out vec4 o; // b: strength, kind (0 boot, 1 scuff, 2 claw, 3 crater), cos, sin
float sole(vec2 p){ float t=length((p-vec2(0.,-.26))/vec2(.86,.66)), h=length((p-vec2(0.,.64))/vec2(.66,.34)), d=min(t,h); return smoothstep(1.08,.62,d)-.5*smoothstep(.30,.0,abs(d-1.12)); }
float crater(vec2 p){ float a=atan(p.y,p.x), l=length(p)*(1.+.03*sin(a*3.+1.)+.02*sin(a*8.)); return smoothstep(.72,.05,l)*1.1-exp(-pow((l-.76)*5.,2.))*(.50+.10*sin(a*2.+.7)+.06*sin(a*5.)); }
float press(vec2 p){ return vB.y>2.5?crater(p): vB.y<.5?sole(p):vB.y<1.5?smoothstep(1.,.2,length(p))*(.6+.4*sin(p.x*17.)):smoothstep(.5,.1,length(p)); }
void main(){ if(vB.x<0.){ o=vec4(.5,.5,0.,-vB.x); return; } float e=.10, h=press(q); vec2 g=vec2(press(q+vec2(e,0.))-h,press(q+vec2(0.,e))-h)/e; g=vec2(vB.z*g.x-vB.w*g.y,vB.w*g.x+vB.z*g.y); float a=smoothstep(1.24,1.0,max(abs(q.x),abs(q.y)))*max(smoothstep(.04,.30,abs(h)),min(length(g),1.)); o=vec4(clamp(g*.13,-.5,.5)+.5,max(h,0.),a*vB.x); }`;

// Flat things: 0 the haze of a lamp, 1 badges, 2 what lies on the ground (progress bars, areas, brackets, rings), 3 particles.
const VS_QUAD = HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 e; uniform mat4 uVP; uniform vec3 uRight,uUp,uEye; uniform highp int uKind; uniform vec2 uAtlas; out vec2 q; out vec2 uv; flat out vec4 vB; flat out vec4 vA; flat out vec4 vE; out float vZ;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; q=c; vB=b; vA=a; vE=e; vec3 p=a.xyz;
  if(uKind==2){ p.x+=c.x*(a.w*.5+(b.y>15.5?.35:0.)); p.z+=c.y*(b.y>8.?b.x*.5+(b.y>15.5?.35:0.):.055); }
  else if(uKind==1) p+=(uRight*c.x+uUp*c.y)*a.w*(b.w>.5?.56:.5);
  else if(uKind==0) p+=(uRight*c.x+uUp*c.y)*a.w*(b.a<0.?0.:.55);
  else if(e.w<-.5){ vec3 w=normalize(cross(e.xyz,p-uEye)); float t=c.y*.5+.5; p+=w*c.x*a.w*.5*(1.-.8*t)-e.xyz*t*a.w*-e.w; }
  else if(e.w>.5){ float k=cos(e.x), m=sin(e.x); vec2 o=c*vec2(.5,.9)*mix(.45,1.,abs(cos(e.x*1.7))); p+=(uRight*(o.x*k-o.y*m)+uUp*(o.x*m+o.y*k))*a.w; }
  else p+=(uRight*c.x+uUp*c.y)*a.w;
  if(uKind==1){ float id=b.x>.5?uAtlas.y-8.+b.y:b.y; float col=mod(id,uAtlas.x), row=floor(id/uAtlas.x), k=b.w>.5?.70:.5; uv=(vec2(col,row)+vec2(c.x*k+.5,.5-c.y*k))*vec2(1./uAtlas.x,1./ceil(uAtlas.y/uAtlas.x)); }
  gl_Position=uVP*vec4(p,1.); vZ=gl_Position.w; if(uKind==1) gl_Position.z-=.02*gl_Position.w; }`;
const FS_QUAD = HEAD + `in vec2 q; in vec2 uv; flat in vec4 vB; flat in vec4 vA; flat in vec4 vE; in float vZ; uniform highp int uKind; uniform float uTime,uPatterns; uniform sampler2D uIcons,uMatA; uniform vec2 uView; uniform vec3 uSunDir,uSunCol,uSkyCol; out vec4 o; ` + VIEW + `
vec4 over(vec4 a,vec3 c,float k){ return vec4(mix(a.rgb,c,k),a.a+(1.-a.a)*k); } // paint on top, colours not yet multiplied
// A badge that is a small dial: the ring shows how far the work is, and its colour what the machine is doing.
vec4 badge(){ float r=length(q), w=fwidth(r)*1.2, st=floor(vB.w+.001), pr=fract(vB.w+.001), dial=step(.5,st), in_=mix(.86,.72,dial); vec4 t=texture(uIcons,uv); vec3 c=vB.x>.5?vec3(.71,.25,.16):vec3(.94,.90,.82); c*=1.-.10*smoothstep(-.2,.9,-q.y);
  c=mix(c,t.rgb/max(t.a,.001),t.a*step(r,in_)); float turn=fract(atan(q.x,q.y)/6.2831853);
  if(dial>.5){ vec3 hue=st<1.5?vec3(.40,.80,.50):st<2.5?vec3(.30,.55,.95):st<3.5?vec3(1.,.72,.18):st<4.5?vec3(.86,.22,.13):vec3(1.,.47,.12); float done=st<1.5||st>4.5?smoothstep(-.006,.006,pr-turn):1.;
    if(st>2.5&&st<3.5) done*=smoothstep(.10,.16,abs(fract(turn*12.)-.5)); float gap=smoothstep(.0,.012,min(turn,1.-turn)-.004); if(st>3.5&&st<4.5) done*=.72+.28*sin(uTime*6.2832);
    vec3 ring=mix(vec3(.085,.11,.155),hue,done*mix(1.,gap,step(st,1.5))); c=mix(c,ring,smoothstep(in_-w,in_+w,r)); c=mix(c,vec3(.80,.62,.30)*(.72+.5*(q.y*.5+.5)),smoothstep(.925-w,.925+w,r)+smoothstep(.035,.0,abs(r-in_))*.8); }
  else c=mix(c,vec3(.55,.42,.2)*(.8+.5*(q.y*.5+.5)),smoothstep(in_-w,in_+w,r));
  return vec4(c,1.)*smoothstep(1.,1.-w*1.5,r)*vB.z; }
// Areas on the ground. Every reason has its own colour, and its own weave for those who cannot tell the colours apart.
vec4 area(){ float k=vB.y; vec2 size=vec2(vA.w,vB.x), m=q*(size*.5+(k>15.5?.35:0.)), e=size*.5-abs(m); float d=min(e.x,e.y), px=max(fwidth(m.x),fwidth(m.y)), line=max(.045,px*1.6); vec4 c=vec4(0.);
  if(k>17.5){ // where the diver is, and the way he faces
    float R=size.x*.5*.68, r=length(m), u=R/.42, w=max(.028*u,px*1.15); vec2 f=vec2(sin(vB.w),-cos(vB.w)); float fy=dot(m,f), fx=abs(m.x*f.y-m.y*f.x), tri=max(fx*.9+fy-R-.17*u,R+.03*u-fy), on=max(smoothstep(w*.5+px,w*.5,abs(r-R)),smoothstep(px,-px,tri)), sh=max(smoothstep(w*.5+px*3.,w*.5+px,abs(r-R)),smoothstep(px*3.,0.,tri))*.45; c=over(vec4(.06,.07,.10,sh),vec3(1.,.90,.68),on); return vec4(c.rgb*c.a,c.a)*vB.z; }
  if(k>16.5){ float r=length(m), R=size.x*.5, t=fract(atan(m.x,-m.y)/6.2831853), n=max(vB.w,0.), on=smoothstep(line*.5+px,line*.5,abs(r-R)), cut=n>1.5?smoothstep(.045,.02,(.5-abs(fract(t*n)-.5))*6.2832*R/n):0.; vec3 g=mix(vec3(.10,.12,.17),vec3(1.,.80,.40),smoothstep(-.004,.004,vB.z-t)); return vec4(g,1.)*on*(1.-cut)*.92; }
  if(k>15.5){ // brackets at the four corners, a hair outside the edge
    vec2 a=size*.5+.07-abs(m); float w=max(.055,px*2.), arm=min(.26,min(size.x,size.y)*.30); float on=max(smoothstep(-px,0.,a.x)*smoothstep(w+px,w,a.x)*smoothstep(-px,0.,a.y)*smoothstep(arm+px,arm,a.y),smoothstep(-px,0.,a.y)*smoothstep(w+px,w,a.y)*smoothstep(-px,0.,a.x)*smoothstep(arm+px,arm,a.x)); vec2 h=a+vec2(px*1.2); float sh=max(step(-.02,h.x)*step(h.x,w+.05)*step(-.02,h.y)*step(h.y,arm+.05),step(-.02,h.y)*step(h.y,w+.05)*step(-.02,h.x)*step(h.x,arm+.05)); c=over(vec4(0.,0.,0.,sh*.35),vB.w>.5?vec3(.90,.24,.13):vec3(1.,.82,.44),on); return vec4(c.rgb*c.a,c.a)*vB.z; }
  bool arm=k>13.5; vec3 hue=k<9.5?vec3(.95,.75,.30):k<10.5?vec3(.24,.46,.80):k<11.5?vec3(.90,.58,.20):k<12.5?vec3(.26,.66,.42):k<13.5?vec3(.58,.42,.84):k<14.5?vec3(.30,.58,.92):vec3(.42,.80,.48);
  float weave=0.; vec2 g=vA.xz+m; if(k<9.5) weave=0.; else if(k<10.5) weave=smoothstep(.09,.05,length(fract(g)-.5)); else if(k<11.5) weave=smoothstep(.10,.04,abs(fract((g.x+g.y)*.5)-.5)); else if(k<12.5) weave=smoothstep(.09,.03,abs(fract(length(m)*.8)-.5)); else if(k<13.5) weave=smoothstep(.06,.02,min(abs(fract(g.x*.5+.25)-.5),abs(fract(g.y*.5+.25)-.5))*2.);
  float far_=smoothstep(.35,.08,px); c=vec4(hue,arm?.20:.13); c=over(c,hue*1.15,weave*far_*(.16+.55*uPatterns)); c=over(c,mix(hue,vec3(1.,.92,.72),.45),smoothstep(line+px,line,d)*(arm?.95:.80));
  if(arm){ float r=length(m); c=k<14.5?over(c,vec3(.95,.97,1.),smoothstep(px,0.,abs(r-.22)-.035)):over(c,vec3(.95,1.,.94),smoothstep(px,0.,r-.16)); }
  return vec4(c.rgb*c.a,c.a)*vB.z; }
void main(){
  vec2 s=gl_FragCoord.xy/uView;
  if(uKind==0){ float r=length(q); float g=pow(max(1.-r,0.),3.); o=vec4(vB.rgb*vB.rgb*vB.a*g*.42,0.); }
  else if(uKind==1){ if(textureLod(uDepth,s,0.).r<gl_FragCoord.z) discard; o=badge(); }
  else if(uKind==2){ if(vB.y<17.5&&textureLod(uDepth,s,0.).r<gl_FragCoord.z-.00001) discard; if(vB.y>8.) o=area(); else { float on=step(q.x*.5+.5,vB.x); vec3 c=vB.y<1.5?vec3(.42,.72,.45):vB.y<2.5?vec3(.30,.50,.78):vB.y<3.5?vec3(.93,.68,.25):vec3(.75,.25,.18); o=vec4(mix(vec3(.12,.13,.14),c,on),1.)*.9; } }
  else { float gap=far(s)-vZ; if(gap<-.02) discard; bool hot=vB.a<0.; float a=abs(vB.a); vec3 c=vB.rgb*vB.rgb;
    if(vE.w<-.5){ float x=1.-abs(q.x), t=q.y*.5+.5; a*=smoothstep(0.,.55,x)*pow(1.-t,1.4)*smoothstep(0.,.06,t+.02); c*=hot?vec3(7.*(.4+.6*x)):uSunCol*.6+uSkyCol; o=vec4(c*a,a*(hot?.6:.95)); return; }
    if(vE.w>.5){ vec2 e=abs(q); float s=vE.z; bool leaf=vE.y>.5; a*=smoothstep(.05,-.05,leaf?e.x-(1.-q.y*q.y)*.95:max(max(e.x,e.y)-.95,(e.x+e.y-1.10-.66*(q.x*q.y>0.?s:fract(s*7.7)))*.7)); if(a<.01) discard; c*=leaf?.82+.32*step(0.,q.x):mix(1.2,.70,step(.05,q.x*(s-.5)*2.4+q.y*.7+s*.4-.2)); float up=.5+.5*sin(vE.x*3.); c*=hot?6.:1.; if(!hot) c*=uSunCol*(.30+.75*up)*(.75+.25*q.y)+uSkyCol*1.05; o=vec4(c*a,a); return; }
    float r=length(q); if(r>1.) discard; float n=textureLod(uMatA,q*.16+vA.xz*.21+vA.y*.13,0.).r; float body=hot?1.3*pow(1.-r,1.7):smoothstep(1.,.25,r+(n-.5)*1.25*smoothstep(.06,.2,vA.w)); a*=body*smoothstep(-.02,max(vA.w*.8,.02),gap);
    if(hot) c*=6.*(.35+.9*body); else { float big=smoothstep(.4,1.6,vA.w); c*=mix(1.,.36+.95*smoothstep(.36,.66,textureLod(uMatA,q*.30+vA.xz*.13-vA.y*.05,0.).r),big); vec3 N=normalize(uRight*q.x+uUp*q.y-uFwd*sqrt(max(1.-r*r,.05))+(n-.5)*.8); float w=max(dot(N,uSunDir)*.6+.4,0.), th=pow(max(dot(uFwd,uSunDir)*.5+.5,0.),3.); c*=uSunCol*(w*mix(1.05,.72,big)+th*.5*(1.-body*.6))+uSkyCol*.95; } o=vec4(c*a,a*.95); }
}`;

// ---- 11 emissive bloom: only light brighter than white spills, through a chain of blurred halves.
const FS_DOWN = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uFirst; vec3 S(float x,float y){ vec3 c=textureLod(uSrc,vT+vec2(x,y)*uPx,0.).rgb; if(uFirst>0.){ float m=max(c.r,max(c.g,c.b)); float k=max(m-uFirst,0.); c*=k/(m+.0001); c/=1.+max(c.r,max(c.g,c.b))*.10; } return c; }
void main(){ vec3 c=S(0.,0.)*.125+(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*.125+(S(-2.,0.)+S(2.,0.)+S(0.,-2.)+S(0.,2.))*.0625+(S(-2.,-2.)+S(2.,-2.)+S(-2.,2.)+S(2.,2.))*.03125; o=vec4(c,1.); }`;
const FS_UP = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uGain; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=textureLod(uSrc,vT+vec2(x,y)*uPx,0.).rgb*float((2-abs(x))*(2-abs(y)))/16.; o=vec4(c*uGain,1.); }`;
// ---- 12 ACES filmic tone mapping (Stephen Hill's fit), then a light grade.
const FS_FILM = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uSrc,uBloom; uniform float uExp,uNight,uGlow; uniform vec2 uView;` + COLOR + `
vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 a=c*(c+.0245786)-.000090537, b=c*(.983729*c+.4329510)+.238081; c=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
void main(){ vec3 c=textureLod(uSrc,vT,0.).rgb+textureLod(uBloom,vT,0.).rgb*uGlow; vec2 q=vT-.5; c*=uExp*(1.-dot(q,q)*.42); c=aces(c); float l=lum(c); c=max(mix(vec3(l),c,1.14),0.); c=mix(c,c*vec3(.95,1.0,1.07)+vec3(0.,.003,.008),smoothstep(.45,.0,l)*.6);
  c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(ign(gl_FragCoord.xy)-.5)/255.; o=vec4(c,1.); }`;

export { HEAD, FULL, FS_MOON, FS_NOISE, FS_BUMP, VS_MESH, FS_MESH, VS_SHADOW, FS_SHADOW, FS_ENV, VS_LAMP, FS_LAMP, VS_GROUND, FS_GROUND, VS_WIRE, FS_WIRE, FS_AO, FS_LOW, FS_BLUR, FS_FOG, FS_COMBINE, FS_STEADY, VS_PRINT, FS_PRINT, VS_QUAD, FS_QUAD, FS_DOWN, FS_UP, FS_FILM };
