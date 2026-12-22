/* =====================================================================
   TERRA ERRA · motor
   WebGL 2 puro. O planeta é desenhado como mapa impresso: primeiro o
   fotolito (cor chapada, retícula e traço em camadas separadas), depois o
   prelo, que imprime cada chapa no papel com o seu próprio registro.
   ===================================================================== */
export const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  mist = (a, b, t) => a + (b - a) * t,
  suave = (a, b, x) => {
    x = lim((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  linha = (a, b, x) => lim((x - a) / (b - a)),
  mola = (v, alvo, dt, l) => v + (alvo - v) * (1 - Math.exp(-dt * l)),
  RAD = Math.PI / 180;
export const dedo = matchMedia('(pointer:coarse)').matches;
export function sorteio(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const cor = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/* vista: w,h = janela segura em px css; H = altura do canvas; d = densidade; e = escala do traço em px reais */
export const V = {w: 0, h: 0, H: 0, d: 1, W: 0, A: 0, e: 1, ec: 1};
export let gl = null;
let fino = false;

/* ---------------------------------------------------------------- shaders */
const BASE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`;
/* lado da folha: 0 = página que sai, 1 = página que entra. A lombada é o eixo da Terra */
const FOLHA = `
uniform vec4 uFolha;uniform vec3 uLomba;
float ladoF(vec2 p){return uLomba.z<.5?0.:step(uFolha.z,dot(p-uFolha.xy,uLomba.xy));}
float ladoG(vec3 n){return uLomba.z<.5?0.:step(uFolha.w,atan(dot(n.xy,uLomba.xy),n.z+1e-5));}
`;
const TELA = BASE + `out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

/* contorno de letra -> campo de distância */
const FS_SDF =
  BASE +
  `in vec2 v;uniform sampler2D uAr;uniform ivec2 uF;uniform vec4 uCx;out vec4 o;
void main(){vec2 p=uCx.xy+v*uCx.zw;float d=1e9,w=0.;
for(int i=0;i<uF.y;i++){int j=uF.x+i;vec4 e=texelFetch(uAr,ivec2(j&1023,j>>10),0);vec2 a=e.xy,b=e.zw,ba=b-a,pa=p-a;
float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-12),0.,1.);vec2 q=pa-ba*h;d=min(d,dot(q,q));
if((a.y<=p.y)!=(b.y<=p.y)){float x=a.x+(p.y-a.y)/(b.y-a.y)*(b.x-a.x);if(p.x<x)w=1.-w;}}
o=vec4(sqrt(d)*(w>.5?1.:-1.));}`;

/* relevo: 11 bits de altura em raiz, 8 bits de distância até a costa */
const FS_RELEVO =
  BASE +
  `in vec2 v;uniform sampler2D uImg;uniform float uHim;out vec4 o;
void main(){ivec2 t=ivec2(gl_FragCoord.xy);vec3 c=floor(texelFetch(uImg,t,0).rgb*255.+.5);
if(uHim>.5){float q=(c.r*256.+c.g)/10.8;o=vec4(q*q*.001,.98,0.,1.);return;}
float hi=mod(c.r,8.),q=hi*256.+c.g-640.;float h=q>0.?q*q/81.:-q*q/36.;o=vec4(h*.001,(c.b-127.5)/127.,0.,1.);}`;
const FS_MASCARA =
  BASE +
  `in vec2 v;uniform sampler2D uImg;out vec4 o;
void main(){vec2 s=vec2(0.);ivec2 t=ivec2(gl_FragCoord.xy)*2;for(int j=0;j<2;j++)for(int i=0;i<2;i++){float r=floor(texelFetch(uImg,t+ivec2(i,j),0).r*255.+.5);s+=vec2(mod(floor(r/16.),8.)/7.,step(127.5,r));}o=vec4(s*.25,0.,1.);}`;

/* letras: cada uma é uma ilha */
const VS_LETRA =
  BASE +
  `layout(location=0) in vec2 q;layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;layout(location=4) in vec4 i3;layout(location=5) in vec4 i4;
uniform vec2 uTela,uDesl;uniform float uFolga,uFolgaPx;out vec2 vG;out vec4 v1,v2,v3,v4;out vec2 vPx;
void main(){float h=i1.x;vec2 f=vec2(uFolga+uFolgaPx/h);vec2 g=mix(-f,vec2(i1.z,1.)+f+vec2(0.,.3),q);vec2 r=(g-vec2(i1.z*.5,.5))*h;
vec2 p=i0.xy+vec2(r.x*i0.z-r.y*i0.w,r.x*i0.w+r.y*i0.z)+uDesl;vG=g;v1=i1;v2=i2;v3=i3;v4=i4;vPx=p;gl_Position=vec4(p/uTela*2.-1.,0.,1.);}`;
const AMOSTRA = `
uniform sampler2D uSdf,uRuido;uniform vec4 uCx;uniform vec2 uCelT;in vec2 vG;in vec4 v1,v2,v3,v4;in vec2 vPx;
float am(vec2 g,vec3 c){vec4 t=texture(uSdf,c.xy+(g-uCx.xy)/uCx.zw*uCelT);return dot(t,vec4(lessThan(abs(vec4(0.,1.,2.,3.)-c.z),vec4(.5))));}
float dist(vec2 g){vec2 c=clamp(g,uCx.xy+.02,uCx.xy+uCx.zw-.02);float s=am(c,v2.xyz);if(v3.w>.002)s=mix(s,am(c,v3.xyz),v3.w);return s-length(g-c);}
vec2 sopra(vec2 g){if(v4.z<.001)return g;vec4 n=texture(uRuido,vec2(vPx.x*.0007+v4.w,vPx.y*.0031));vec4 m=texture(uRuido,vec2(vPx.x*.002-v4.w,vPx.y*.009));return g-vec2(v4.z*(.35+n.r*1.3)*(n.g*1.5-.25+m.r*.5),v4.z*(m.g-.5)*.18);}
`;
const FS_CAMPO =
  BASE +
  AMOSTRA +
  FOLHA +
  `uniform float uK,uEc;out vec4 o;
void main(){float h=v1.x;float d=max((-dist(sopra(vG)))*h+v1.y,0.);float q=exp(-d/uK)*v1.w;o=v2.w<.5?vec4(q,0.,0.,0.):vec4(0.,q,0.,0.);}`;
const FS_LETRA =
  BASE +
  AMOSTRA +
  FOLHA +
  `uniform float uModo,uE,uTmp;uniform vec3 uLet[6];uniform vec4 uLetL[2];layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){float lado=v2.w;if(uLomba.z>.5&&abs(ladoF(gl_FragCoord.xy)-lado)>.5)discard;
vec2 g=sopra(vG);float s=dist(g);float px=s*v1.x-v1.y;float cov=clamp(px+.5,0.,1.)*step(.004,v1.w);if(cov<=0.)discard;
if(uModo>.5){o0=vec4(0.);o1=vec4(cov*.36,0.,0.,0.);return;}
float a=px/uE;vec4 n=texture(uRuido,vPx/uE/560.+v4.w),m=texture(uRuido,vPx/uE/190.-v4.w);
float el=a+clamp(a/9.,0.,1.)*((n.r-.5)*34.+(m.g-.5)*13.);
float w=max(fwidth(el),1e-3);int b=lado>.5?3:0;
vec3 c=uLet[b];float t1=clamp((el-10.)/w+.5,0.,1.),t2=clamp((el-24.)/w+.5,0.,1.);c=mix(mix(c,uLet[b+1],t1),uLet[b+2],t2);
vec4 il=lado>.5?uLetL[1]:uLetL[0];float ps=4.8*il.w;float f=el/ps,k=floor(f+.5),dl=abs(f-k)*ps/w,gr=(mod(k,5.)<.5?1.5:.82)*il.z;float l=clamp(gr*uE*.5-dl+.5,0.,1.)*step(2.2,el)*step(w,3.);
vec2 q=vec2(dFdx(px),dFdy(px));q/=max(length(q),1e-3);float bd=clamp(2.*uE-px,0.,1.)*clamp(px,0.,1.);float lz=dot(q,vec2(.62,-.78));
float esc=l*max(il.x,0.)+bd*max(-lz,0.)*.35,cla=l*max(il.y,0.)+bd*max(lz,0.)*.7;
o0=vec4(c,cov);o1=vec4(esc,cla,lado,cov);}`;

/* fundo: a folha inteira é mar, com curva de profundidade em volta de tudo que é terra */
const FS_FUNDO =
  BASE +
  FOLHA +
  `in vec2 v;uniform sampler2D uCampo,uRuido;uniform vec2 uTela;uniform vec4 uDisco,uPlaca;uniform vec4 uCaixa[6];uniform vec2 uCaixaP[6];
uniform vec3 uMar[16];uniform vec4 uRastro;uniform float uRastroL;uniform float uNiv[7];uniform float uK,uE,uEF,uTmp;uniform vec4 uFun[2];layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){vec2 p=gl_FragCoord.xy;float lado=ladoF(p);int b=lado>.5?8:0;vec4 fu=lado>.5?uFun[1]:uFun[0];
vec2 qq=texture(uCampo,p/uTela).rg;float q=lado>.5?qq.g:qq.r;
float dg=length(p-uDisco.xy)-uDisco.z;q+=uDisco.w*exp(-max(dg,0.)/uK);
vec2 r=abs(p-uPlaca.xy)-uPlaca.zw;if(uPlaca.z>1.)q+=exp(-length(max(r,0.))/uK);
for(int i=0;i<6;i++){vec4 c=uCaixa[i];if(uCaixaP[i].x>.001&&abs(uCaixaP[i].y-lado)<.5){vec2 z=abs(p-c.xy)-c.zw;q+=uCaixaP[i].x*exp(-length(max(z,0.))/uK);}}
float d=min(-uK*log(q+1.2e-7),uEF*174.)/uEF;
vec2 u=p/uEF;float am=clamp(d/32.,0.,1.);float t=uTmp;
vec4 n1=texture(uRuido,u/760.+vec2(t*.0021,t*.0009)),n2=texture(uRuido,u/260.-vec2(t*.0030,-t*.0017)),n3=texture(uRuido,u/84.+.37);
d+=am*fu.w*((n1.r-.5)*46.+(n2.g-.5)*17.+(n3.r-.5)*3.6);
vec2 g=vec2(dFdx(d),dFdy(d));float w=clamp(length(g),.02,3.);
float k=0.,ks=0.;float d2=d+dot(g,vec2(-2.1,2.7)*uE);
for(int i=0;i<7;i++){k+=clamp((d-uNiv[i])/w+.5,0.,1.);ks+=clamp((d2-uNiv[i])/w+.5,0.,1.);}
int i0=int(floor(k)),i1=min(i0+1,7);vec3 c=mix(uMar[b+i0],uMar[b+i1],fract(k));
float so=clamp(k-ks,0.,1.);c*=1.-so*fu.x;
float f=d/7.,kk=floor(f+.5),dl=abs(f-kk)*7./w;float l=clamp(.42*uE-dl+.5,0.,1.)*step(3.,d)*(1.-smoothstep(128.,172.,d));
float tom=0.;
if(uDisco.w>.01){float ds=length(p-uDisco.xy-vec2(9.,-13.)*uE*min(uDisco.z/(150.*uE),1.6))-uDisco.z;tom=max(tom,.6*fu.z*clamp(-ds/uE+.5,0.,1.)*uDisco.w);}
/* rastro: linhas de movimento atrás do planeta */
if(uRastro.w>.001&&abs(uRastroL-lado)<.5){vec2 ex=uRastro.xy;vec2 rr=p-uDisco.xy;float al=dot(rr,ex),tr=dot(rr,vec2(-ex.y,ex.x))/uDisco.z;if(al>0.&&abs(tr)<1.){float ln=tr*uRastro.z;float id=floor(ln);float h=fract(sin(id*91.7)*4375.5),h2=fract(sin(id*37.1)*931.3);float ini=sqrt(1.-tr*tr)*uDisco.z;float x=(al-ini)/uDisco.z;float comp=(.4+h*3.2)*uRastro.w;float esp=.5-abs(fract(ln)-.5);float lar=.36*(1.-smoothstep(comp*.2,comp,x));float fw=uRastro.z/uDisco.z;l=max(l,clamp((esp-(.5-lar))/fw+.5,0.,1.)*step(0.,x)*step(.12,h2));}}
/* a folha virando: sombra na página de baixo e curva na de cima */
if(uLomba.z>.5){float dd=dot(p-uFolha.xy,uLomba.xy);float se=sqrt(max(1.-uLomba.z*0.,0.));float bo=uFolha.z;float al=clamp(1.-abs(bo)/(uTela.x*.9),0.,1.);
float x=(dd-bo)/uE;if(x>0.)tom=max(tom,.62*exp(-x/38.)*al*step(0.,bo));if(x<0.&&bo>0.&&dd>0.)tom=max(tom,.34*al*smoothstep(0.,1.,dd/max(bo,1.))*al);
if(bo<0.&&dd<0.&&x>0.)tom=max(tom,.3*al*smoothstep(0.,1.,dd/min(bo,-1.)));if(bo<0.&&x<0.)tom=max(tom,.62*exp(x/38.)*al);
l*=1.;float bl=clamp(1.2*uE-abs(dd-bo),0.,1.);o1=vec4(max(bl*.8,l*max(-fu.y,0.)),l*max(fu.y,0.)*(1.-bl),lado,1.);}
else o1=vec4(l*max(-fu.y,0.),l*max(fu.y,0.),lado,1.);
o0=vec4(c,tom);}`;

/* o globo: a mesma malha vira esfera, gomos, carta plana e Mercator */
const FORMA = `
uniform float uLon0,uKap,uGomo,uAbre,uMerc;uniform mat3 uIncl,uG;uniform vec4 uGlobo;uniform vec2 uTela;uniform float uDC;
vec3 dobra(float lg,float dl,float fi,out vec3 n){float k=max(uKap,.0015);float ap=mix(1.,cos(fi)/max(cos(k*fi),.02),uGomo);float la=lg+dl*ap;
float f=mix(fi,log(tan(.7853982+clamp(fi,-1.462,1.462)*.5)),uMerc);
n=vec3(sin(k*la)*cos(k*f),sin(k*f),cos(k*la)*cos(k*f));vec3 p=n/k;p.z+=k-1./k;p+=vec3(sin(k*lg),0.,cos(k*lg))*uAbre;return p;}
vec4 poe(vec3 p){float s=uDC/(uDC-p.z);vec2 q=uGlobo.xy+p.xy*s*uGlobo.z*uGlobo.w;return vec4(q/uTela*2.-1.,clamp(-p.z/8.,-1.,1.),1.);}
float volta(float a){return mod(a+3.14159265,6.2831853)-3.14159265;}
`;
const VS_GRADE =
  BASE +
  FORMA +
  `layout(location=0) in vec3 a;out vec3 vP,vN,vX;out float vQ;void main(){float lo=a.x+a.y;vP=vec3(cos(a.z)*cos(lo),cos(a.z)*sin(lo),sin(a.z));vec3 n;vec3 p=dobra(volta(a.x-uLon0),a.y,a.z,n);vN=uIncl*n;p=uIncl*p;vX=p;vQ=0.;gl_Position=poe(p);}`;
const VS_PLACA =
  BASE +
  FORMA +
  `layout(location=0) in vec3 a;layout(location=1) in float aP;layout(location=2) in float aI;uniform sampler2D uQ;uniform float uIdade;uniform float uSo,uAltP;out vec3 vP,vN,vX;out float vQ;
void main(){vP=a;vec4 q=texelFetch(uQ,ivec2(int(aP+.5),0),0);vec3 v=normalize(a);v+=2.*cross(q.yzw,cross(q.yzw,v)+q.x*v);vec3 n,p;
if(uKap>.999){n=v;p=uG*v*(1.+uAltP);vN=uG*v;}else{float la=atan(v.y,v.x),fi=asin(clamp(v.z,-1.,1.));p=uIncl*dobra(volta(la-uLon0),0.,fi,n);p.z+=.02;vN=uIncl*n;}
vX=p;vQ=aP;bool some=aI<uIdade||(uSo>=0.&&abs(aP-uSo)>.5);gl_Position=some?vec4(2.,2.,2.,1.):poe(p);}`;
const VS_SERRA =
  BASE +
  FORMA +
  `layout(location=0) in vec2 a;uniform sampler2D uRel;uniform vec4 uJan;uniform float uExag;out vec3 vP,vN,vX;out float vQ;
void main(){float lo=(uJan.x+a.x*uJan.z),fi=(uJan.y-a.y*uJan.w);vP=vec3(cos(fi)*cos(lo),cos(fi)*sin(lo),sin(fi));float h=textureLod(uRel,a,.6).r;
vec2 b=smoothstep(vec2(0.),vec2(.06),a)*smoothstep(vec2(0.),vec2(.06),1.-a);float x=1.+h/6371.*uExag*b.x*b.y+.0004;vN=uG*vP;vX=uG*(vP*x);vQ=h;gl_Position=poe(vX);}`;
const FS_GLOBO =
  BASE +
  FOLHA +
  `in vec3 vP,vN,vX;in float vQ;uniform sampler2D uRel,uMasc,uRuido;uniform float uModo,uTmp,uE,uLodB,uSerra,uKap,uPlanoL,uDest,uSoL;uniform vec2 uMarL,uDerL,uGroL;float uMarN,uDeriva,uGro;uniform vec4 uJan;uniform vec3 uLuz,uSol;
uniform vec3 uGC[28];uniform vec3 uGelo[2],uAlaga[2];uniform vec4 uEst[2],uEst2[2];uniform vec4 uFuro;uniform vec3 uFuroN;uniform vec3 uCam[5];uniform mat3 uG;uniform float uExag;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
const float LM[5]=float[5](-5.6,-4.6,-3.4,-2.,-.3);const float LT[7]=float[7](.25,.5,1.,1.7,2.7,3.9,4.9);
float marI(float h,float w){float k=0.;for(int i=0;i<5;i++)k+=clamp((h-LM[i])/w+.5,0.,1.);return k;}
float terI(float h,float w){float k=0.;for(int i=0;i<7;i++)k+=clamp((h-LT[i])/w+.5,0.,1.);return k;}
float tot(vec2 r){return r.y>0.&&(uMarN<=0.||r.x>uMarN)?6.+terI(r.x,.02):marI(r.x,.05);}
void main(){vec3 p=normalize(vP);float lado=uPlanoL>.5?ladoF(gl_FragCoord.xy):ladoG(normalize(vN));int s=lado>.5?1:0,b=s*14;if(uSoL>=0.&&abs(uSoL-lado)>.5)discard;uMarN=s==1?uMarL.y:uMarL.x;uDeriva=uModo>.5?0.:s==1?uDerL.y:uDerL.x;uGro=uModo>.5?0.:s==1?uGroL.y:uGroL.x;vec4 es=uEst[s],e2=uEst2[s];
vec2 uv=vec2(atan(p.y,p.x)*.15915494+.5,.5-asin(clamp(p.z,-1.,1.))*.31830989);
vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);vec3 px=dFdx(p),py=dFdy(p);float lx=length(px),ly=length(py);
/* o furo: um poço reto até o outro lado do planeta */
if(uFuro.w>.0005&&uSerra<.5){vec3 n=normalize(vN);float al=dot(n,uFuroN);vec3 pe=n-uFuroN*al;float dr=length(pe);if(dr<uFuro.w&&al>0.){
vec3 o=n,di=vec3(0.,0.,-1.);vec3 op=pe,dp=di-uFuroN*dot(di,uFuroN);float A=dot(dp,dp),B=dot(op,dp),C=dot(op,op)-uFuro.w*uFuro.w;float tt=A<1e-5?9.:(-B+sqrt(max(B*B-A*C,0.)))/A;vec3 h=o+di*tt;float rr=length(h);if(rr>1.0)discard;
float w=fwidth(rr);vec3 c=uCam[0];c=mix(uCam[1],uCam[0],clamp((rr-.994)/w+.5,0.,1.));c=mix(uCam[2],c,clamp((rr-.895)/w+.5,0.,1.));c=mix(uCam[3],c,clamp((rr-.546)/w+.5,0.,1.));c=mix(uCam[4],c,clamp((rr-.191)/w+.5,0.,1.));
float f=rr*34.,k=floor(f+.5);float l=clamp(.5*uE-abs(f-k)/max(fwidth(f),1e-4)+.5,0.,1.)*.5;vec3 nn=-(h-uFuroN*dot(h,uFuroN));nn/=max(length(nn),1e-4);float t=clamp(.6-dot(nn,uLuz)*.75,0.,1.)*.42+clamp((o.z-h.z)*.09,0.,.18);
float bo=clamp((dr-uFuro.w)/fwidth(dr)+2.*uE,0.,1.);o0=vec4(c,t);o1=vec4(max(l,bo),0.,lado,1.);return;}}
float lod=.5*(log2(max(lx,1e-6))+log2(max(ly,1e-6)))+log2(1280./3.14159265)+uLodB;vec2 u=uv;
if(uSerra>.5){vec2 q=vec2((uv.x-.5)*6.2831853,(.5-uv.y)*3.14159265);u=vec2((q.x-uJan.x)/uJan.z,(uJan.y-q.y)/uJan.w);vec2 es2=vec2(6.2831853/uJan.z,3.14159265/uJan.w);dx*=es2;dy*=es2;lod=log2(max(length(dy)*650.,1e-4))+uLodB;}
vec2 r=textureLod(uRel,u,lod).rg;float w=max(fwidth(r.x),1e-4);
float dkm=80.*r.y/(1.-min(abs(r.y),.995)),kpx=max(.5*(lx+ly),1e-6)*6371.,dp=dkm/kpx;
if(uMarN>0.)dp=min(dp,(r.x-uMarN)/w);
float gro=0.;if(uGro>.001){gro=texture(uMasc,uv).g*uGro;}
float cov=clamp(dp+.5,0.,1.);float ks=marI(r.x,w),kl=terI(max(r.x,0.),w);if(uMarN>0.&&r.y>0.)ks=5.;
float T0=mix(ks,6.+kl,step(.5,cov));vec2 fz=vec2(1.,-1.)*uE;
vec2 ra=textureLod(uRel,u+dx*(-2.3*uE)+dy*(2.9*uE),lod).rg,rb=textureLod(uRel,u+dx*(-1.2*uE)+dy*(1.6*uE),lod).rg;
float sh=clamp(tot(ra)-T0,0.,1.),li=clamp(T0-tot(rb),0.,1.)*cov;
int m0=int(floor(ks)),t0=int(floor(kl));vec3 cm=mix(uGC[b+m0],uGC[b+min(m0+1,5)],fract(ks)),cl=mix(uGC[b+6+t0],uGC[b+6+min(t0+1,7)],fract(kl));
float ge=uSerra>.5?0.:smoothstep(.35,.6,texture(uMasc,uv).r)*e2.w;cl=mix(cl,uGelo[s],ge);
float esc=0.,cla=0.;
/* linhas d'água */
float f=-dkm+uTmp*0.;float ln=0.;if(dkm<0.){float q=f/62.,k=floor(q+.5);ln=clamp(.5*uE-abs(q-k)*62./kpx+.5,0.,1.)*step(.5,k)*clamp(1.-f/430.,0.,1.)*step(kpx*5.,62.);}
if(uMarN>0.)ln=0.;
/* malha de 15 em 15 graus */
float gx=abs(fract(uv.x*24.-.5)-.5)/24./max(length(vec2(dx.x,dy.x)),1e-7),gy=abs(fract(uv.y*12.-.5)-.5)/12./max(length(vec2(dx.y,dy.y)),1e-7);if(uSerra>.5){gx=9.;gy=9.;}
float gr=max(clamp(.45*uE-gx+.5,0.,1.)*clamp(1./24./max(length(vec2(dx.x,dy.x)),1e-7)/(14.*uE)-.5,0.,1.),clamp(.45*uE-gy+.5,0.,1.));
float costa=clamp(.62*uE-abs(dp)+.5,0.,1.);
if(uMarN>0.&&r.y>0.&&cov<.999)cm=uAlaga[s];
vec3 c;float a=1.;
if(uModo<.5){float cv=cov*(1.-uDeriva)*(1.-gro);cm=mix(cm,uGC[b+3],uDeriva);c=mix(cm,cl,cv);sh*=1.-uDeriva;li*=(1.-uDeriva)*(1.-gro);ln*=1.-uDeriva;
 float fa=max(uDeriva,gro)*clamp(1.05*uE-abs(dp)+.5,0.,1.);cla=max(cla,fa);}
else{if(cov<.5&&r.x<-.45)discard;c=mix(mix(cm,uGC[b+5],.65),cl,cov);ln=0.;a=1.;}
esc=max(esc,sh*es.z);cla=max(cla,li*e2.x);
if(uModo<.5||cov>.5)esc=max(esc,costa*e2.z*(1.-uDeriva*step(uModo,.5)));
float lg=ln*(1.-cov);cla=max(cla,lg*max(es.x,0.));esc=max(esc,lg*max(-es.x,0.));cla=max(cla,gr*max(es.y,0.));esc=max(esc,gr*max(-es.y,0.));
vec3 N=normalize(vN);float l=dot(N,uLuz);float tom=pow(clamp(1.-l*1.36,0.,1.),1.12)*es.w*uKap;
if(uSerra>.5){vec2 t=1.6*max(exp2(lod),1.)/vec2(1000.,650.);float x1=textureLod(uRel,u+vec2(t.x,0.),lod).r,x0=textureLod(uRel,u-vec2(t.x,0.),lod).r,y1=textureLod(uRel,u-vec2(0.,t.y),lod).r,y0=textureLod(uRel,u+vec2(0.,t.y),lod).r;
float cl2=max(length(p.xy),.1);vec2 sl=vec2((x1-x0)/(2.*t.x*uJan.z*cl2),(y1-y0)/(2.*t.y*uJan.w))/6371.*uExag;vec3 le=normalize(vec3(-p.y,p.x,0.)),ln2=cross(p,le);vec3 fn=normalize(uG*(p-le*sl.x-ln2*sl.y));float q=dot(fn,normalize(vec3(-.72,.42,.55)));tom=clamp(.62-q*1.02,0.,1.)*.96;}
else{float nd=dot(p,uSol);tom=max(tom,e2.y*(1.-smoothstep(-.13,.09,nd)));}
if(uDest>.5&&uModo>.5){tom*=.0;}
o0=vec4(c,tom);o1=vec4(esc,cla,lado,a);}`;

/* fluxos: vento e corrente como traço de gravura */
const VS_FLUXO =
  BASE +
  FORMA +
  `layout(location=0) in vec2 q;layout(location=1) in vec4 a0;layout(location=2) in vec4 a1;layout(location=3) in vec2 a2;uniform float uRaio,uE;uniform vec2 uLarg;out vec4 v;out float vD,vH,vS;
void main(){vec3 A=uG*a0.xyz*(uRaio+a2.y*uRaio*0.),B=uG*a1.xyz*uRaio;float sa=uDC/(uDC-A.z),sb=uDC/(uDC-B.z);vec2 pa=uGlobo.xy+A.xy*sa*uGlobo.z*uGlobo.w,pb=uGlobo.xy+B.xy*sb*uGlobo.z*uGlobo.w;
vec2 d=pb-pa;float L=max(length(d),1e-3);d/=L;vec2 n=vec2(-d.y,d.x);float hw=(uLarg.x+uLarg.y*a2.y)*uE*.5;float ex=hw+1.;vec2 p=mix(pa-d*.6,pb+d*.6,q.x)+n*(q.y*2.-1.)*ex;
v=vec4(mix(a0.w,a1.w,q.x),a2.x,a2.y,0.);vD=(q.y*2.-1.)*ex;vH=hw;vec3 M=mix(A,B,q.x);vS=dot(normalize(M),vec3(0.,0.,1.));gl_Position=vec4(p/uTela*2.-1.,clamp(-M.z/8.-.0006,-1.,1.),1.);}`;
const FS_FLUXO =
  BASE +
  FOLHA +
  `in vec4 v;in float vD,vH,vS;uniform float uTmp,uFreq,uVel,uCanal,uLado,uAlfa,uCauda;uniform vec3 uCorF;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){if(uLomba.z>.5&&uLado>=0.&&abs(ladoF(gl_FragCoord.xy)-uLado)>.5)discard;float f=fract(v.x*uFreq-uTmp*uVel+v.y);float t=f/uCauda;float sh=f<uCauda?pow(t,.55)*clamp((1.-t)*14.,0.,1.):0.;float hw=vH*sh;float c=clamp(hw-abs(vD)+.5,0.,1.)*step(.02,sh)*uAlfa;if(c<=.003)discard;
if(uCanal<.5){o0=vec4(0.);o1=vec4(c,0.,0.,0.);}else if(uCanal<1.5){o0=vec4(0.);o1=vec4(0.,c,0.,0.);}else{o0=vec4(uCorF,c);o1=vec4(0.,0.,max(uLado,0.),c);}}`;
/* rota: linha grossa com começo e fim, mais pontos */
const FS_ROTA =
  BASE +
  FOLHA +
  `in vec4 v;in float vD,vH,vS;uniform float uAte,uTraco,uLado;uniform vec3 uCorF;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){if(uLomba.z>.5&&uLado>=0.&&abs(ladoF(gl_FragCoord.xy)-uLado)>.5)discard;bool ja=v.x<=uAte;if(!ja&&fract(v.x*uTraco)>.42)discard;float h=ja?vH:vH*.34;float c=clamp(h-abs(vD)+.5,0.,1.);if(c<=.003)discard;o0=vec4(uCorF,c);o1=vec4(0.,0.,max(uLado,0.),c);}`;

/* cidades: um ponto para cada uma */
const VS_CIDADE =
  BASE +
  FORMA +
  `layout(location=0) in vec4 a;uniform vec3 uSol;uniform float uE,uTam;out float vA;
void main(){float la=a.x,fi=a.y;vec3 g=vec3(cos(fi)*cos(la),cos(fi)*sin(la),sin(fi));vec3 p;if(uKap>.999)p=uG*g*1.002;else{vec3 n;float lg=(floor(la/.26179939)+.5)*.26179939;p=uIncl*dobra(volta(lg-uLon0),la-lg,fi,n);p.z+=.01;}
vA=1.-smoothstep(-.14,.02,dot(g,uSol));gl_Position=poe(p);gl_PointSize=uE*uTam*(.7+a.z*2.1);if(uKap>.999&&p.z<.03)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS_CIDADE =
  BASE +
  FOLHA +
  `in float vA;uniform vec3 uCorF;uniform float uLado;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){if(uLomba.z>.5&&uLado>=0.&&abs(ladoF(gl_FragCoord.xy)-uLado)>.5)discard;float r=length(gl_PointCoord-.5)*2.;float c=clamp((1.-r)*3.,0.,1.)*step(.35,vA);if(c<.02)discard;o0=vec4(uCorF,c);o1=vec4(0.,0.,max(uLado,0.),c);}`;

/* objetos soltos: pato, fuselo, alfinete, sol */
const VS_OBJ =
  BASE +
  `layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec2 c;uniform mat3 uRot;uniform vec4 uPos;uniform vec2 uTela;uniform float uBate,uDobra;out vec3 vN;out float vC;
vec2 gi(vec2 p,float g){float s=sin(g),k=cos(g);return vec2(p.x*k-p.y*s,p.x*s+p.y*k);}
void main(){vec3 p=a,m=n;if(c.y>0.){float l=sign(p.x),x=abs(p.x);float g=uBate;vec2 q=gi(vec2(x,p.z),g);vec2 mm=gi(vec2(m.x*l,m.z),g);if(x>uDobra){vec2 o=gi(vec2(uDobra,0.),g);float g2=g*.35-uBate*.9*0.+(-g)*.9;q=o+gi(vec2(x-uDobra,p.z),g2);mm=gi(vec2(m.x*l,m.z),g2);}p.x=q.x*l;p.z=q.y;m.x=mm.x*l;m.z=mm.y;}
p=uRot*p;vN=uRot*m;vC=c.x;vec2 s=uPos.xy+p.xy*uPos.z;gl_Position=vec4(s/uTela*2.-1.,clamp(uPos.w-p.z*.02,-1.,1.),1.);}`;
const FS_OBJ =
  BASE +
  FOLHA +
  `in vec3 vN;in float vC;uniform vec3 uPal[4];uniform vec3 uLuz;uniform float uLado,uTomO;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){if(uLomba.z>.5&&uLado>=0.&&abs(ladoF(gl_FragCoord.xy)-uLado)>.5)discard;vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 c=uPal[int(vC+.5)];float l=dot(N,uLuz);float t=clamp(.62-l*.86,0.,1.)*uTomO;o0=vec4(c,t);o1=vec4(0.,smoothstep(.93,.97,l)*.8*step(vC,1.5),max(uLado,0.),1.);}`;

/* prelo: cada chapa entra com o seu registro */
const FS_PRELO =
  BASE +
  `in vec2 v;uniform sampler2D uA,uB,uRuido;uniform vec2 uTela;uniform vec2 uReg[5];uniform vec3 uKey[2],uWht[2];uniform float uCel,uE,uEntra;uniform vec2 uGraoO;out vec4 o;
float ret(vec2 p,float cel){vec2 q=vec2(p.x+p.y,p.y-p.x)*(.70710678*6.2831853/cel);return .5+.25*(cos(q.x)+cos(q.y));}
void main(){vec2 p=gl_FragCoord.xy,px=1./uTela;vec3 c=vec3(texture(uA,(p+uReg[0])*px).r,texture(uA,(p+uReg[1])*px).g,texture(uA,(p+uReg[2])*px).b);
float tom=texture(uA,(p+uReg[3])*px).a;vec4 l=texture(uB,(p+uReg[3])*px);float lw=texture(uB,(p+uReg[4])*px).g;vec3 K=mix(uKey[0],uKey[1],l.b),W=mix(uWht[0],uWht[1],l.b);
float r=ret(p,uCel),g=uCel*.36;float cv=clamp((tom-r)*g+.5,0.,1.)*smoothstep(.015,.075,tom);cv=max(cv,smoothstep(.93,.985,tom));
vec4 n=texture(uRuido,p/uE/256.+uGraoO),m=texture(uRuido,p/uE/900.);
c=mix(c,W,lw);c=mix(c,K,max(cv,l.r));
c+=(n.b-.5)*.05+(m.r-.5)*.022;c=mix(c,c*c*(3.-2.*c),.06);
o=vec4(c,1.);}`;

/* ---------------------------------------------------------------- utilidades de GL */
const TIPO = {5126: 'uniform1f', 35664: 'uniform2fv', 35665: 'uniform3fv', 35666: 'uniform4fv', 35675: 'uniformMatrix3fv', 35676: 'uniformMatrix4fv', 5124: 'uniform1i', 35667: 'uniform2iv', 35678: 'uniform1i'};
function programa(v, f) {
  const p = gl.createProgram(),
    s = [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ].map(([t, c]) => {
      const o = gl.createShader(t);
      gl.shaderSource(o, c);
      gl.compileShader(o);
      gl.attachShader(p, o);
      return o;
    });
  gl.linkProgram(p);
  let u = null;
  return {
    usa(...ob) {
      if (!u) {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(s.map(o => gl.getShaderInfoLog(o)).join('\n') + gl.getProgramInfoLog(p));
        u = {};
        for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
          const a = gl.getActiveUniform(p, i);
          u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.size > 1 && a.type == 5126 ? 'uniform1fv' : TIPO[a.type]];
        }
      }
      gl.useProgram(p);
      for (const o of ob)
        for (const k in o) {
          const a = u[k];
          if (a) a[1][7] == 'M' ? gl[a[1]](a[0], false, o[k]) : gl[a[1]](a[0], o[k]);
        }
    },
  };
}
const P = {},
  T = {}; // programas e texturas
let vazio, msaa, fms, r0, r1, rz, vaL, vbL;
const liga = (u, t) => {
  gl.activeTexture(gl.TEXTURE0 + u);
  gl.bindTexture(gl.TEXTURE_2D, t);
};
const cheia = () => {
  gl.bindVertexArray(vazio);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};
function textura(w, h, fi, fo, ti, dado, {filtro = gl.LINEAR, mip = false, rep = false} = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, fi, w, h, 0, fo, ti, dado);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filtro);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  return t;
}
function alvo(w, h, f16, op) {
  const t = f16 ? textura(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, op) : textura(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, op),
    f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return {t, f, w, h};
}
const solta = a => {
  if (a) {
    gl.deleteTexture(a.t);
    gl.deleteFramebuffer(a.f);
  }
};
const amortece = () => gl.finish();

export function abreGL(tela) {
  gl = tela.getContext('webgl2', {alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance'});
  if (!gl) return false;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  gl.getExtension('EXT_float_blend');
  vazio = gl.createVertexArray();
  const a = alvo(4, 4, true);
  fino = gl.checkFramebufferStatus(gl.FRAMEBUFFER) == gl.FRAMEBUFFER_COMPLETE;
  solta(a);
  if (!fino) return false;
  P.sdf = programa(TELA, FS_SDF);
  P.relevo = programa(TELA, FS_RELEVO);
  P.mascara = programa(TELA, FS_MASCARA);
  P.campo = programa(VS_LETRA, FS_CAMPO);
  P.letra = programa(VS_LETRA, FS_LETRA);
  P.fundo = programa(TELA, FS_FUNDO);
  P.globo = programa(VS_GRADE, FS_GLOBO);
  P.placa = programa(VS_PLACA, FS_GLOBO);
  P.serra = programa(VS_SERRA, FS_GLOBO);
  P.fluxo = programa(VS_FLUXO, FS_FLUXO);
  P.rota = programa(VS_FLUXO, FS_ROTA);
  P.cidade = programa(VS_CIDADE, FS_CIDADE);
  P.obj = programa(VS_OBJ, FS_OBJ);
  P.prelo = programa(TELA, FS_PRELO);
  fazRuido();
  fazGrade();
  // instâncias de letra
  vaL = gl.createVertexArray();
  gl.bindVertexArray(vaL);
  const q = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, q);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  T.quad = q;
  vbL = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbL);
  gl.bufferData(gl.ARRAY_BUFFER, 48 * 80, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 5; i++) {
    gl.enableVertexAttribArray(1 + i);
    gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 80, i * 16);
    gl.vertexAttribDivisor(1 + i, 1);
  }
  gl.bindVertexArray(null);
  return true;
}
/* ruído que se repete: r,g = ondas largas; b = grão de papel; a = livre */
function fazRuido() {
  const n = 256,
    d = new Uint8Array(n * n * 4),
    r = sorteio(5),
    oit = [4, 8, 16, 32],
    g = [0, 1].map(() => oit.map(f => Float32Array.from({length: f * f}, r)));
  const fs = x => x * x * x * (x * (x * 6 - 15) + 10);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      for (let c = 0; c < 2; c++) {
        let s = 0,
          a = 1,
          t = 0;
        for (let q = 0; q < 4; q++) {
          const f = oit[q],
            X = (x / n) * f,
            Y = (y / n) * f,
            x0 = X | 0,
            y0 = Y | 0,
            G = g[c][q],
            x1 = (x0 + 1) % f,
            y1 = (y0 + 1) % f,
            fx = fs(X - x0),
            fy = fs(Y - y0);
          s += a * mist(mist(G[y0 * f + x0], G[y0 * f + x1], fx), mist(G[y1 * f + x0], G[y1 * f + x1], fx), fy);
          t += a;
          a *= 0.45;
        }
        d[i + c] = lim((s / t - 0.5) * 1.55 + 0.5) * 255;
      }
      d[i + 2] = lim(0.5 + (r() + r() + r() - 1.5) * 0.55) * 255;
      d[i + 3] = r() * 255;
    }
  T.ruido = textura(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, {mip: true, rep: 2});
  gl.generateMipmap(gl.TEXTURE_2D);
}
/* 24 gomos de 15 graus, separados desde o começo */
const Grade = {};
function fazGrade() {
  const nx = 10,
    ny = 96,
    v = [],
    ix = [];
  for (let g = 0; g < 24; g++) {
    const b = v.length / 3,
      c = (-172.5 + g * 15) * RAD;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(c, (-7.5 + (i / nx) * 15) * RAD, (90 - (j / ny) * 180) * RAD);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = b + j * (nx + 1) + i;
        ix.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
      }
  }
  Grade.va = malha(new Float32Array(v), [[0, 3, gl.FLOAT, 0, 0]], new Uint16Array(ix));
  Grade.n = ix.length;
}
function malha(dado, atr, ix) {
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, dado, gl.STATIC_DRAW);
  for (const [l, n, t, s, o, nor] of atr) {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, t, !!nor, s, o);
  }
  if (ix) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return va;
}

/* ---------------------------------------------------------------- letras */
const CX = [-0.42, -0.4, 2.5, 1.875],
  CW = 320,
  CA = 240;
export const Letras = {
  G: null,
  cel: {},
  abre(j) {
    this.G = j.letras;
    this.anos = j.anos;
    const segs = [],
      it = [];
    const poe = (k, cs) => {
      const i = segs.length / 4;
      for (const c of cs)
        for (let a = 0; a < c.length; a++) {
          const b = c[(a + 1) % c.length];
          segs.push(c[a][0], c[a][1], b[0], b[1]);
        }
      it.push([k, i, segs.length / 4 - i]);
    };
    const ordem = [...'ERTAV', ...Object.keys(j.letras).filter(c => !'ERTAV'.includes(c))];
    for (const c of ordem) poe(c, j.letras[c].c);
    for (const c in j.derrete) {
      const D = j.derrete[c];
      j.anos.forEach((ano, n) => {
        if (!n) return;
        const a = D.a[n],
          cs = [];
        let k = 0;
        for (const q of D.n) {
          cs.push(Array.from({length: q}, (_, i) => [a[2 * (k + i)], a[2 * (k + i) + 1]]));
          k += q;
        }
        poe(c + n, cs);
      });
    }
    const n = segs.length / 4,
      w = 1024,
      h = Math.ceil(n / w),
      d = new Float32Array(w * h * 4);
    d.set(segs);
    T.aresta = textura(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, d, {filtro: gl.NEAREST});
    this.col = 4;
    this.lin = Math.ceil(it.length / 4 / this.col);
    this.at = alvo(this.col * CW, this.lin * CA, true);
    gl.clearColor(-1, -1, -1, -1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.fila = it.map(([k, i, m], q) => {
      const c = q >> 2,
        x = c % this.col,
        y = (c / this.col) | 0;
      this.cel[k] = {u: x / this.col, v: y / this.lin, c: q & 3, x, y, i, m, ok: false};
      return k;
    });
  },
  /* calcula alguns campos por quadro, para não travar a abertura */
  passo(n = 2) {
    if (!this.fila?.length) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.at.f);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    while (n-- && this.fila.length) {
      const e = this.cel[this.fila.shift()];
      gl.viewport(e.x * CW, e.y * CA, CW, CA);
      gl.colorMask(e.c == 0, e.c == 1, e.c == 2, e.c == 3);
      liga(0, T.aresta);
      P.sdf.usa({uAr: 0, uF: [e.i, e.m], uCx: CX});
      cheia();
      e.ok = true;
    }
    gl.colorMask(true, true, true, true);
    return true;
  },
  larg(c) {
    return c == ' ' ? 0.4 : (this.G[c]?.l ?? 1);
  },
};
/* linha de letras encostadas, como um continente só. Devolve centros em px css, y para baixo */
export function fileira(txt, x, y, w, hmax, {al = 0.5, alv = 0, vao = 0} = {}) {
  const cs = [...txt],
    soma = cs.reduce((a, c) => a + Letras.larg(c), 0) + vao * (cs.length - 1);
  const h = Math.min(w / soma, hmax),
    tot = soma * h;
  let px = x + (w - tot) * al;
  const o = [];
  for (const c of cs) {
    const l = Letras.larg(c) * h;
    if (c != ' ') o.push({ch: c, x: px + l / 2, y: y + h / 2 + alv * (hmax - h), h, r: 0, niv: 0, peso: 1});
    px += l + vao * h;
  }
  o.h = h;
  o.w = tot;
  return o;
}
const bufL = new Float32Array(48 * 20);
function sobeLetras(ls) {
  const n = Math.min(ls.length, 48),
    D = V.d;
  for (let i = 0; i < n; i++) {
    const l = ls[i],
      a = Letras.cel[l.ch],
      b = l.ch2 ? Letras.cel[l.ch2] : a,
      k = i * 20,
      c = Math.cos(-l.r),
      s = Math.sin(-l.r);
    bufL.set([l.x * D, V.A - l.y * D, c, s, l.h * D, l.niv * D, Letras.larg(l.ch), a.ok ? l.peso : 0, a.u, a.v, a.c, l.lado || 0, b.u, b.v, b.c, l.mix || 0, 0, 0, l.vento || 0, l.sem || 0], k);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, vbL);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, bufL.subarray(0, n * 20));
  return n;
}

/* ---------------------------------------------------------------- relevo, placas, campos */
export const Terra = {pronta: false, placas: false};
async function imagem(url, prog) {
  const r = await fetch(url);
  if (!r.ok) throw Error(url);
  let b;
  if (prog && r.body) {
    const n = +r.headers.get('content-length') || 2127184, // tamanho do relevo.webp, se o servidor não disser
      l = r.body.getReader(),
      p = [];
    let s = 0;
    for (;;) {
      const {done, value} = await l.read();
      if (done) break;
      p.push(value);
      s += value.length;
      prog(lim(s / n));
    }
    b = new Blob(p, {type: 'image/webp'});
  } else b = await r.blob();
  prog?.(1);
  try {
    return await createImageBitmap(b, {premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
  } catch {
    // Safari antigo não aceita as opções
    const i = new Image();
    i.src = URL.createObjectURL(b);
    await i.decode();
    return i;
  }
}
function sobeImagem(bm) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bm);
  for (const [a, b] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
    [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, a, b);
  return t;
}
/* imagem -> textura de altura em meio-float com níveis */
function decodifica(prog, img, w, h, fi, fo, ti, rep, U) {
  let t = textura(w, h, fi, fo, ti, null, {mip: true, rep}),
    f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) != gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteTexture(t);
    t = textura(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, {mip: true, rep});
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  }
  gl.viewport(0, 0, w, h);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  liga(0, img);
  prog.usa({uImg: 0, ...U});
  cheia();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.deleteFramebuffer(f);
  return t;
}
const b64 = (s, C) => {
  const b = atob(s),
    u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return C ? new C(u.buffer) : u;
};
export async function abreRelevo(prog) {
  const bm = await imagem('dados/relevo.webp', prog),
    t = sobeImagem(bm);
  T.rel = decodifica(P.relevo, t, bm.width, bm.height, gl.RG16F, gl.RG, gl.HALF_FLOAT, true, {uHim: 0});
  T.masc = decodifica(P.mascara, t, bm.width >> 1, bm.height >> 1, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, true);
  gl.deleteTexture(t);
  bm.close?.();
  Terra.pronta = true;
}
const Serra = {};
export async function abreSerra() {
  const bm = await imagem('dados/himalaia.webp'),
    t = sobeImagem(bm);
  T.him = decodifica(P.relevo, t, bm.width, bm.height, gl.RG16F, gl.RG, gl.HALF_FLOAT, false, {uHim: 1});
  gl.deleteTexture(t);
  bm.close?.();
  const nx = 460,
    ny = 300,
    v = new Float32Array((nx + 1) * (ny + 1) * 2),
    ix = new Uint32Array(nx * ny * 6);
  let k = 0;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      v[k++] = i / nx;
      v[k++] = j / ny;
    }
  k = 0;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      ix.set([a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2], k);
      k += 6;
    }
  Serra.va = malha(v, [[0, 2, gl.FLOAT, 0, 0]], ix);
  Serra.n = ix.length;
  Serra.jan = [66 * RAD, 44 * RAD, 40 * RAD, 26 * RAD];
}
export const Placas = {
  abre(j) {
    const v = b64(j.v, Int16Array),
      p = b64(j.p, Uint16Array),
      a = b64(j.a),
      t = b64(j.t, Uint16Array),
      n = j.n,
      d = new Float32Array(n * 5);
    this.q = b64(j.q, Int16Array);
    this.np = j.placas;
    this.passos = j.passos;
    this.passo = j.passo;
    this.gro = j.gro;
    this.sam = j.sam;
    for (let i = 0; i < n; i++) d.set([v[i * 3] / 32767, v[i * 3 + 1] / 32767, v[i * 3 + 2] / 32767, p[i], a[i] >= 250 ? 999 : a[i]], i * 5);
    this.va = malha(
      d,
      [
        [0, 3, gl.FLOAT, 20, 0],
        [1, 1, gl.FLOAT, 20, 12],
        [2, 1, gl.FLOAT, 20, 16],
      ],
      t,
    );
    this.n = t.length;
    this.v = v;
    this.p = p;
    this.t = t;
    this.at = new Float32Array(this.np * 4);
    T.q = textura(this.np, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, this.at, {filtro: gl.NEAREST});
    Terra.placas = true;
  },
  /* índice da placa embaixo de um ponto */
  qual(x) {
    const {v, t: T, p} = this,
      g = i => [v[i * 3] / 32767, v[i * 3 + 1] / 32767, v[i * 3 + 2] / 32767],
      det = (a, b) => (a[1] * b[2] - a[2] * b[1]) * x[0] + (a[2] * b[0] - a[0] * b[2]) * x[1] + (a[0] * b[1] - a[1] * b[0]) * x[2];
    for (let k = 0; k < T.length; k += 3) {
      const a = g(T[k]);
      if (a[0] * x[0] + a[1] * x[1] + a[2] * x[2] < 0.97) continue;
      const b = g(T[k + 1]),
        c = g(T[k + 2]),
        s = [det(a, b), det(b, c), det(c, a)];
      if (s.every(q => q >= -1e-6) || s.every(q => q <= 1e-6)) return p[T[k]];
    }
    return -1;
  },
  leva(x, i, Q = this.at, o = i * 4, e = 1) {
    const w = Q[o] * e,
      u = [Q[o + 1] * e, Q[o + 2] * e, Q[o + 3] * e],
      cr = (m, n) => [m[1] * n[2] - m[2] * n[1], m[2] * n[0] - m[0] * n[2], m[0] * n[1] - m[1] * n[0]],
      k1 = cr(u, x).map((z, i) => z + w * x[i]),
      k2 = cr(u, k1);
    return x.map((z, i) => z + 2 * k2[i]);
  },
  antes(x, t) {
    const i = this.qual(x);
    return i < 0 ? null : this.leva(x, i, this.q, (i * this.passos + Math.round(t / this.passo)) * 4, 1 / 32767);
  },
  /* quatérnios de cada placa na idade t (milhões de anos), com giro extra para uma delas */
  gira(t, extra) {
    const j = lim(t / this.passo, 0, this.passos - 1.001),
      a = j | 0,
      f = j - a,
      o = this.at;
    for (let i = 0; i < this.np; i++) {
      const k = (i * this.passos + a) * 4;
      let s = 0;
      for (let c = 0; c < 4; c++) {
        const x = mist(this.q[k + c], this.q[k + 4 + c], f);
        o[i * 4 + c] = x;
        s += x * x;
      }
      s = 1 / Math.sqrt(s);
      for (let c = 0; c < 4; c++) o[i * 4 + c] *= s;
    }
    if (extra) o.set(extra, this.gro * 4);
    gl.bindTexture(gl.TEXTURE_2D, T.q);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.np, 1, gl.RGBA, gl.FLOAT, o);
  },
};
export const vet = (lo, la) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)];
/* segue o campo e devolve segmentos; o tempo anda igual em todas as linhas, então a mais rápida é a mais comprida */
export const Fluxos = {};
export function fazFluxo(nome, c, {n, passos, dt, min, sem, vmax, lat}) {
  const u = b64(c.u, Int8Array),
    v = b64(c.v, Int8Array),
    r = sorteio(sem),
    pega = (lo, la) => {
      const y = c.lat0 - la;
      if (y < 0 || y > c.ny - 1.001) return null;
      const x = (((lo + 180) % 360) + 360) % 360,
        i = x | 0,
        j = y | 0,
        fx = x - i,
        fy = y - j,
        i1 = (i + 1) % c.nx,
        a = j * c.nx,
        b = a + c.nx,
        f = t => mist(mist(t[a + i], t[a + i1], fx), mist(t[b + i], t[b + i1], fx), fy) * c.esc;
      return [f(u), f(v)];
    },
    o = [];
  let q = 0,
    tent = 0;
  while (q < n && tent++ < n * 30) {
    let lo = r() * 360 - 180,
      la = Math.asin(2 * r() - 1) / RAD;
    if (Math.abs(la) > (lat || 84)) continue;
    const w0 = pega(lo, la);
    if (!w0) continue;
    const s0 = Math.hypot(...w0);
    if (s0 < min || r() > 0.25 + (0.75 * s0) / vmax) continue;
    const pts = [];
    for (let i = 0; i <= passos; i++) {
      const w = pega(lo, la);
      if (!w) break;
      const s = Math.hypot(...w);
      if (s < min * 0.35 || Math.abs(la) > 87) break;
      pts.push([...vet(lo, la), i / passos, s / vmax]);
      const co = Math.max(Math.cos(la * RAD), 0.05),
        w2 = pega(lo + (w[0] * dt * 0.5) / co, la + w[1] * dt * 0.5) || w;
      lo += (w2[0] * dt) / co;
      la += w2[1] * dt;
    }
    if (pts.length < 6) continue;
    const f = r();
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        b = pts[i + 1];
      o.push(a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3], f, lim((a[4] + b[4]) / 2) ** (c.curva || 1));
    }
    q++;
  }
  Fluxos[nome] = segmentos(new Float32Array(o));
}
export function segmentos(d) {
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  gl.bindBuffer(gl.ARRAY_BUFFER, T.quad);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
  [
    [1, 4, 0],
    [2, 4, 16],
    [3, 2, 32],
  ].forEach(([l, n, o]) => {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o);
    gl.vertexAttribDivisor(l, 1);
  });
  gl.bindVertexArray(null);
  return {va, n: d.length / 10};
}
/* caminho pela esfera passando por pontos lon/lat */
export function caminho(pts, n = 220) {
  const v = pts.map(p => vet(...p)),
    ac = [0],
    ang = (a, b) => Math.acos(lim(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  for (let i = 1; i < v.length; i++) ac.push(ac[i - 1] + ang(v[i - 1], v[i]));
  const tot = ac.at(-1),
    em = t => {
      const s = lim(t) * tot;
      let i = 1;
      while (i < v.length - 1 && ac[i] < s) i++;
      const p = [v[Math.max(i - 2, 0)], v[i - 1], v[i], v[Math.min(i + 1, v.length - 1)]],
        f = (s - ac[i - 1]) / (ac[i] - ac[i - 1] || 1),
        r = [0, 1, 2].map(k => {
          const [a, b, c, d] = p.map(z => z[k]);
          return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
        }),
        m = Math.hypot(...r);
      return r.map(x => x / m);
    },
    o = [];
  for (let i = 0; i < n; i++) o.push(...em(i / n), i / n, ...em((i + 1) / n), (i + 1) / n, 0, 1);
  return {...segmentos(new Float32Array(o)), em, tot};
}
export const Cidades = {};
export function abreCidades(d) {
  Cidades.va = malha(d, [[0, 4, gl.FLOAT, 0, 0]]);
  Cidades.n = d.length / 4;
}
export const Objetos = {};
export function fazObjeto(nome, d, ix) {
  Objetos[nome] = {
    va: malha(
      new Float32Array(d),
      [
        [0, 3, gl.FLOAT, 32, 0],
        [1, 3, gl.FLOAT, 32, 12],
        [2, 2, gl.FLOAT, 32, 24],
      ],
      new Uint16Array(ix),
    ),
    n: ix.length,
  };
}

/* ---------------------------------------------------------------- tamanho da tela */
let fA, fB, campo;
export let escalaQ = 1;
export const poeEscala = v => (escalaQ = v);
export function dimensiona(tela, w, h, H, forca) {
  V.w = w;
  V.h = h;
  V.H = H;
  let d = forca || Math.min(devicePixelRatio || 1, 2);
  if (!forca) d = Math.min(d, Math.sqrt((dedo ? 1.75e6 : 2.9e6) / (w * H))) * escalaQ;
  V.d = d;
  V.ec = lim(Math.min(w, h * 0.56) / 400, 0.82, 1.75);
  V.e = V.ec * d;
  V.ef = V.e * (w > h ? 1.5 : 1);
  const W = Math.max(2, Math.round(w * d)),
    A = Math.max(2, Math.round(H * d));
  if (W == V.W && A == V.A) return;
  V.W = W;
  V.A = A;
  if (tela) {
    tela.width = W;
    tela.height = A;
  }
  if (!fms) {
    fms = gl.createFramebuffer();
    r0 = gl.createRenderbuffer();
    r1 = gl.createRenderbuffer();
    rz = gl.createRenderbuffer();
    msaa = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fms);
  [
    [r0, gl.RGBA8, gl.COLOR_ATTACHMENT0],
    [r1, gl.RGBA8, gl.COLOR_ATTACHMENT1],
    [rz, gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT],
  ].forEach(([r, f, a]) => {
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, msaa, f, W, A);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r);
  });
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  [fA, fB, campo].forEach(solta);
  fA = alvo(W, A);
  fB = alvo(W, A);
  campo = alvo(Math.ceil(W / 4), Math.ceil(A / 4), true);
}

/* ---------------------------------------------------------------- quadro */
const mat3 = (a, b) => {
  const o = [];
  for (let c = 0; c < 3; c++) for (let l = 0; l < 3; l++) o.push(a[l] * b[c * 3] + a[l + 3] * b[c * 3 + 1] + a[l + 6] * b[c * 3 + 2]);
  return o;
};
/* matrizes do globo: lon/lat no centro da vista e giro do eixo (em graus) */
export function gira(lon, lat, rol) {
  const a = lat * RAD,
    r = rol * RAD,
    ca = Math.cos(a),
    sa = Math.sin(a),
    cr = Math.cos(r),
    sr = Math.sin(r),
    // colunas
    In = [1, 0, 0, 0, ca, sa, 0, -sa, ca],
    Ro = [cr, -sr, 0, sr, cr, 0, 0, 0, 1],
    incl = mat3(Ro, In),
    l = lon * RAD,
    M = [-Math.sin(l), 0, Math.cos(l), Math.cos(l), 0, Math.sin(l), 0, 1, 0];
  return {incl, G: mat3(incl, M)};
}
export const aplica = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const LUZ = [-0.497, 0.547, 0.676];
export const DC = 7;
/* ponto do globo (lon/lat) na tela, em px css; vale para esfera, gomos e carta plana */
export function naTela(g, lo, la, r = 1) {
  const m = g.m || (g.m = gira(g.lon, g.lat, g.rol)),
    k = Math.max(g.kap ?? 1, 0.0015);
  let p;
  if (k > 0.999) p = aplica(m.G, vet(lo, la)).map(x => x * r);
  else {
    const c = g.gomo > 0 ? (Math.floor(lo / 15) + 0.5) * 15 : lo,
      lg = ((((c - g.lon + 180) % 360) + 360) % 360) - 180,
      fi = la * RAD,
      ap = mist(1, Math.cos(fi) / Math.max(Math.cos(k * fi), 0.02), g.gomo || 0),
      l = (lg + (lo - c) * ap) * RAD,
      f = mist(fi, Math.log(Math.tan(Math.PI / 4 + lim(fi, -1.462, 1.462) / 2)), g.merc || 0),
      q = [(Math.sin(k * l) * Math.cos(k * f)) / k, Math.sin(k * f) / k, (Math.cos(k * l) * Math.cos(k * f)) / k + k - 1 / k];
    p = aplica(m.incl, q);
  }
  const s = (DC / (DC - p[2])) * g.r * Math.sqrt(1 - 1 / DC / DC);
  return {x: g.x + p[0] * s, y: g.y - p[1] * s, z: k > 0.999 ? p[2] : 1};
}
const junta = (a, b, k) => {
  const o = [];
  for (const c of [a, b || a]) for (const x of k(c)) o.push(...x);
  return o;
};
const cacheC = new Map();
const cores = (a, b, campo) => {
  const k = campo + a.id + '|' + (b || a).id;
  let v = cacheC.get(k);
  if (!v) {
    v = junta(a, b, c => (Array.isArray(c[campo]) ? c[campo] : [c[campo]]).map(cor));
    cacheC.set(k, v);
  }
  return v;
};
const MISTURA = {
  opaco: () => gl.disable(gl.BLEND),
  /* cobre cor e traço, apaga a retícula */
  cobre: () => {
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  },
  maximo: () => {
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
  },
  soma: () => {
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
  },
};
/*  q = {A, B, folha:{t}, globo, letras, caixas, fluxos, rotas, objetos, tempo, reg, placas, serra, ...}  */
export function desenha(q, saida = null) {
  const {A, B, globo: g} = q,
    D = V.d,
    m = (g.m = gira(g.lon, g.lat, g.rol)),
    cx = g.x * D,
    cy = V.A - g.y * D,
    R = g.r * D,
    KR = Math.sqrt(1 - 1 / DC / DC),
    kap = g.kap ?? 1;
  /* folha virando em torno do eixo de 23,4 graus */
  const ei = (q.eixo ?? 23.44) * RAD,
    pe = [Math.cos(ei), -Math.sin(ei)],
    t = q.folha,
    ativa = B && t > 0 ? 1 : 0,
    W = Math.max(...[0, V.W].flatMap(x => [0, V.A].map(y => Math.abs((x - cx) * pe[0] + (y - cy) * pe[1])))) + 4,
    borda = W * Math.cos(Math.PI * lim(t || 0));
  const F = {uFolha: [cx, cy, borda, Math.PI / 2 - Math.PI * lim(t || 0)], uLomba: [...pe, ativa]};
  q.F = {cx: g.x, cy: g.y, pe, borda: borda / D, ativa};
  const S = B || A,
    tmp = q.tempo,
    U = {
      uTela: [V.W, V.A],
      uE: V.e,
      uTmp: tmp,
      uRuido: 5,
      uCx: CX,
      uCelT: [1 / Letras.col, 1 / Letras.lin],
      uSdf: 4,
      uEF: V.ef,
      uK: 11 * V.ef,
      uLuz: LUZ,
      ...F,
    };
  liga(5, T.ruido);
  if (Letras.at) liga(4, Letras.at.t);
  /* campo de distância das letras, em um quarto da resolução */
  const ls = q.letras || [],
    tras = ls.filter(l => !l.frente),
    fren = ls.filter(l => l.frente);
  gl.bindFramebuffer(gl.FRAMEBUFFER, campo.f);
  gl.viewport(0, 0, campo.w, campo.h);
  gl.clearColor(0, 0, 0, 0);
  gl.disable(gl.SCISSOR_TEST);
  gl.disable(gl.DEPTH_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (ls.length) {
    const n = sobeLetras([...tras, ...fren]);
    MISTURA.soma();
    P.campo.usa(U, {uDesl: [0, 0], uFolga: 0.05, uFolgaPx: 175 * V.ef, uTela: [V.W, V.A]});
    gl.bindVertexArray(vaL);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  /* fotolito */
  gl.bindFramebuffer(gl.FRAMEBUFFER, fms);
  gl.viewport(0, 0, V.W, V.A);
  gl.depthMask(true);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  MISTURA.opaco();
  liga(0, campo.t);
  const cxs = (q.caixas || []).slice(0, 6),
    cC = [],
    cP = [];
  for (let i = 0; i < 6; i++) {
    const c = cxs[i];
    cC.push(...(c ? [(c.x + c.w / 2) * D, V.A - (c.y + c.h / 2) * D, (c.w / 2) * D, (c.h / 2) * D] : [0, 0, 0, 0]));
    cP.push(c ? c.p : 0, c ? c.lado : 0);
  }
  P.fundo.usa(U, {
    uCampo: 0,
    uDisco: [cx, cy, R, g.disco ?? lim((kap - 0.6) / 0.4)],
    uPlaca: g.placa ? [cx, cy, g.placa[0] * D, g.placa[1] * D] : [0, 0, 0, 0],
    uCaixa: cC,
    uCaixaP: cP,
    uMar: cores(A, S, 'mar'),
    uNiv: q.niv || [5, 15, 30, 50, 75, 106, 144],
    uFun: [...A.fun, ...S.fun],
    uRastro: q.rastro || [1, 0, 1, 0],
    uRastroL: q.rastroL || 0,
  });
  cheia();
  const pinta = (l, de, n) => {
    if (!n) return;
    const L = {uLet: cores(A, S, 'let'), uLetL: [...A.letL, ...S.letL], uFolga: 0.03, uFolgaPx: 2};
    // as instâncias já estão na ordem trás, frente: basta deslocar o começo
    gl.bindVertexArray(vaL);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbL);
    for (let i = 0; i < 5; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 80, de * 80 + i * 16);
    MISTURA.maximo();
    P.letra.usa(U, L, {uModo: 1, uDesl: [3.8 * V.e, -5 * V.e]});
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    MISTURA.cobre();
    P.letra.usa({uModo: 0, uDesl: [0, 0]});
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    for (let i = 0; i < 5; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 80, i * 16);
  };
  pinta(tras, 0, Math.min(tras.length, 48));
  /* planeta */
  if (Terra.pronta && g.r > 1 && !g.some) {
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    liga(0, T.rel);
    liga(1, T.masc);
    const O = {
      uRel: 0,
      uMasc: 1,
      uLon0: g.lon * RAD,
      uKap: kap,
      uGomo: g.gomo || 0,
      uAbre: g.abre || 0,
      uMerc: g.merc || 0,
      uIncl: m.incl,
      uG: m.G,
      uGlobo: [cx, cy, R, KR],
      uDC: DC,
      uPlanoL: kap < 0.7 ? 1 : 0,
      uGC: cores(A, S, 'glo'),
      uGelo: cores(A, S, 'gelo'),
      uAlaga: [...cor(A.alaga || '#2c73c5'), ...cor(S.alaga || '#2c73c5')],
      uEst: [...A.est, ...S.est],
      uEst2: [...A.est2, ...S.est2],
      uSol: q.sol || [1, 0, 0],
      uLodB: q.lod || 0,
      uMarL: q.mar || [0, 0],
      uDerL: q.deriva || [0, 0],
      uSoL: -1,
      uModo: 0,
      uSerra: 0,
      uGroL: q.gro ? (q.placasL == 1 ? [0, 1] : [1, 0]) : [0, 0],
      uDest: 0,
      uFuro: [0, 0, 0, q.furo?.r || 0],
      uFuroN: q.furo?.n || [0, 0, 1],
      uCam: CAMADAS,
    };
    MISTURA.opaco();
    P.globo.usa(U, O);
    gl.bindVertexArray(Grade.va);
    if (kap > 0.99 && !(g.abre > 0)) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.frontFace(gl.CCW);
    }
    gl.drawElements(gl.TRIANGLES, Grade.n, gl.UNSIGNED_SHORT, 0);
    if (q.placas != null && Terra.placas) {
      liga(2, T.q);
      Placas.gira(q.placas, q.gro);
      liga(1, T.masc);
      liga(0, T.rel);
      gl.disable(gl.DEPTH_TEST);
      P.placa.usa(U, O, {uQ: 2, uModo: 1, uIdade: q.placas + 0.01, uSo: q.gro ? Placas.gro : -1, uAltP: 0, uSoL: q.placasL ?? -1, uDest: q.gro ? 1 : 0});
      gl.bindVertexArray(Placas.va);
      gl.drawElements(gl.TRIANGLES, Placas.n, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.disable(gl.CULL_FACE);
    if (q.serra > 0.001 && T.him) {
      liga(0, T.him);
      P.serra.usa(U, O, {uJan: Serra.jan, uExag: q.serra, uSerra: 1, uLodB: 0, uSoL: q.serraL ?? -1});
      gl.bindVertexArray(Serra.va);
      gl.drawElements(gl.TRIANGLES, Serra.n, gl.UNSIGNED_INT, 0);
    }
    for (const f of q.rotas || []) {
      MISTURA.cobre();
      P.rota.usa(U, O, {uRaio: 1.006, uLarg: [f.larg || 3, 0], uAte: f.ate, uTraco: f.traco || 60, uCorF: cor(f.cor), uLado: f.lado ?? -1});
      gl.bindVertexArray(f.c.va);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.c.n);
    }
    for (const f of q.fluxos || []) {
      const x = Fluxos[f.nome];
      if (!x || f.alfa < 0.01) continue;
      f.canal == 2 ? MISTURA.cobre() : MISTURA.maximo();
      gl.depthMask(false);
      P.fluxo.usa(U, O, {uRaio: f.raio || 1.004, uLarg: f.larg, uFreq: f.freq || 1, uVel: f.vel, uTmp: f.t ?? tmp, uCanal: f.canal, uLado: f.lado ?? -1, uAlfa: f.alfa ?? 1, uCauda: f.cauda || 0.55, uCorF: cor(f.cor || '#ffffff')});
      gl.bindVertexArray(x.va);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(x.n * (f.parte || 1)));
      gl.depthMask(true);
    }
    if (q.cidades && Cidades.va) {
      MISTURA.cobre();
      gl.depthMask(false);
      if (kap > 0.99) gl.disable(gl.DEPTH_TEST);
      P.cidade.usa(U, O, {uTam: q.cidades.tam, uCorF: cor(q.cidades.cor), uLado: q.cidades.lado ?? -1});
      gl.bindVertexArray(Cidades.va);
      gl.drawArrays(gl.POINTS, 0, Cidades.n);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }
    MISTURA.opaco();
  }
  for (const o of q.objetos || []) {
    const x = Objetos[o.nome];
    if (!x) continue;
    gl.enable(gl.DEPTH_TEST);
    MISTURA.opaco();
    P.obj.usa(U, {uRot: o.rot, uPos: [o.x * D, V.A - o.y * D, o.esc * D, o.z ?? -0.6], uBate: o.bate || 0, uDobra: o.dobra || 9, uPal: o.pal.flatMap(cor), uLado: o.lado ?? -1, uTomO: o.tom ?? 1});
    gl.bindVertexArray(x.va);
    gl.drawElements(gl.TRIANGLES, x.n, gl.UNSIGNED_SHORT, 0);
  }
  gl.disable(gl.DEPTH_TEST);
  pinta(fren, tras.length, Math.min(fren.length, 48 - tras.length));
  /* resolve as duas chapas */
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fms);
  [fA, fB].forEach((f, i) => {
    gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.f);
    gl.blitFramebuffer(0, 0, V.W, V.A, 0, 0, V.W, V.A, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  });
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT]);
  /* prelo */
  gl.bindFramebuffer(gl.FRAMEBUFFER, saida);
  gl.viewport(0, 0, V.W, V.A);
  MISTURA.opaco();
  liga(0, fA.t);
  liga(1, fB.t);
  const r = q.reg || [0, 0],
    e = V.e;
  P.prelo.usa(U, {
    uA: 0,
    uB: 1,
    uReg: [
      [-0.8, 0.35],
      [0.62, -0.72],
      [0.25, 0.95],
      [0, 0],
      [0.7, 0.3],
    ].flatMap(([x, y]) => [x * r[0] * e + x * 0.15 * r[1] * e, y * r[0] * e + y * r[1] * e]),
    uKey: [...cor(A.k), ...cor(S.k)],
    uWht: [...cor(A.w), ...cor(S.w)],
    uCel: Math.max(3.4 * V.e, 4.2),
    uGraoO: [0, 0],
  });
  cheia();
}
const CAMADAS = ['#7a4a2b', '#ff7a2f', '#ff4a2b', '#ffd23f', '#fff7e0'].flatMap(cor);
/* desenha num alvo fora da tela e devolve os pixels (para o pôster) */
export function fotografa(q, w, h) {
  const guarda = {...V};
  dimensiona(null, w, h, h, 1);
  const o = alvo(w, h);
  desenha(q(), o.f);
  const px = new Uint8Array(w * h * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.f);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  solta(o);
  V.W = 0;
  dimensiona(null, guarda.w, guarda.h, guarda.H, guarda.d);
  const im = new ImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  return im;
}
