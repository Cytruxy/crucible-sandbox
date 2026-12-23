/* ================= Shaders =================
   The world texture holds one texel per cell: colour, and in alpha the kind (top 3 bits) and 5 bits more.
     gas, fire         5 bits of strength
     everything else   3 bits of own light, and above them 2 bits of surface type:
       powder  0 sand      1 earth      2 snow            3 rubble
       solid   0 rock      1 bark       2 ice and gems    3 plain
       metal   0 metal     1 brick      2 boards          3 machine
       plant   0 leaves    1 turf       2 petals and caps 3 stems
       liquid  0 clear     1 thick      2 molten          3 glowing
   tLight is the light grid (4 cells a texel), tSun holds what the sun reaches (r) and how solid the spot is (g). */
const GLSL=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
float hs(ivec2 p){uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u;n=(n^(n>>15u))*2246822519u;n^=n>>13u;return float(n&0xffffffu)/16777215.;}
vec2 hs2(ivec2 p){uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u;n=(n^(n>>15u))*2246822519u;n^=n>>13u;uint m=n*2654435769u;m^=m>>16u;return vec2(n&0xffffu,m&0xffffu)/65535.;}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+ivec2(1,0)),f.x),mix(hs(i+ivec2(0,1)),hs(i+ivec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+17.)*.28+vn(p*4.1+31.)*.15+vn(p*8.3+5.)*.07;}
float rdg(vec2 q){float a=1.-abs(2.*vn(q)-1.),b=1.-abs(2.*vn(q*2.1+a*.6+7.)-1.),c=1.-abs(2.*vn(q*4.3+b*.5+13.)-1.);return a*.55+b*.3+c*.15;}
// broken stone: x how close to a crack, y a random number for the block, zw which way its edge faces
vec4 blocks(vec2 p){ivec2 g=ivec2(floor(p));vec2 f=fract(p);float d1=9.,d2=9.;vec2 v=vec2(0.);float id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 o=ivec2(x,y);vec2 h=hs2(g+o);vec2 r=vec2(o)+.12+h*.76-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;v=r;id=h.x;}else if(d<d2)d2=d;}
  d1=sqrt(d1);d2=sqrt(d2);return vec4(d2-d1,fract(id*57.31),-v/max(d1,.001));}
`;
const VS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

/* sky, clouds, hills and trees in the distance, and the back wall of caves. alpha: 0 sky, 1 underground */
const FS_BG=GLSL+`
uniform vec2 uCam,uRes,uMid2,uSunP,uMoonP;uniform float uPx,uTime,uCloud,uStar,uTree,uTreeK,uWind,uSea,uFine;uniform vec3 uSkyT,uSkyL,uHaze,uFar,uMid,uNear,uCave,uDisc,uLand;uniform vec4 uHill;uniform sampler2D tSurf;
out vec4 o;
float f1(float x){return vn(vec2(x,3.5))*.6+vn(vec2(x*2.1,9.5))*.27+vn(vec2(x*4.7,21.5))*.13;}
float hill(float x,float sd){float a=f1(x+sd),b=1.-abs(2.*f1(x*.9+sd*3.1)-1.);float v=mix(a,b*b*1.1,uHill.y);float q=v*5.;float m=(floor(q)+smoothstep(.0,.3,fract(q)))/5.;return mix(v,m,uHill.z);}
// one tree: q.x across (-1..1 is its width), q.y up (0..1). returns cover and shade
vec2 tree(vec2 q,float r,float aa){
  if(uTreeK<.5){float t=q.y;if(t<0.||t>1.)return vec2(0.);float tier=fract(t*5.5+r);float hw=(1.-t)*(.62+.38*(1.-tier))+.02;float a=smoothstep(aa,-aa,abs(q.x)-hw);return vec2(a,.62+.38*tier-.38*q.x*sign(uSunP.x)*-1.);}
  if(uTreeK<1.5){vec2 c=q-vec2(0.,.62);c.y*=1.55;float b=vn(q*vec2(4.,6.)+r*40.);float d=length(c)-.62-.3*(b-.5);float a=smoothstep(aa,-aa,d);float st=smoothstep(aa,-aa,abs(q.x)-.07)*step(0.,q.y)*step(q.y,.5);
    return vec2(max(a,st),a>.5?.72+.5*b+.45*c.y+.22*q.x*sign(uSunP.x):.5);}
  float cap=max(abs(q.x)-.95,0.)+0.;vec2 c=(q-vec2(0.,.6))*vec2(1.,2.4);float d=length(c)-.95;float a=smoothstep(aa,-aa,d)*step(.6,q.y);float st=smoothstep(aa,-aa,abs(q.x)-.13)*step(0.,q.y)*step(q.y,.62);
  return vec2(max(a,st),a>.5?.8+.6*(q.y-.6)+.35*step(.72,vn(q*vec2(5.,8.)+r*30.)):.55);}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec2 w=uCam+fc/uPx;
  int xi=clamp(int(floor(w.x)),0,textureSize(tSurf,0).x-2);float sy=mix(texelFetch(tSurf,ivec2(xi,0),0).r,texelFetch(tSurf,ivec2(xi+1,0),0).r,fract(w.x));
  float d=w.y-sy;float cave=smoothstep(1.,6.,d+(vn(w*.35)-.5)*2.);
  vec3 sky=vec3(0.),wall=vec3(0.);
  if(cave<1.){
    vec2 p=(fc-.5*uRes)/uRes.y;p.y=-p.y;float dy=(uMid2.y-620.)*.00042;
    float hz=-.13+dy*.5,up=p.y-hz;
    sky=mix(uSkyL,uSkyT,smoothstep(-.10,.58,up));
    // sun
    vec2 sp=p-uSunP;float sd=length(sp);
    sky+=uDisc*(.34*exp(-sd*8.)+.20*exp(-sd*2.6)+.10*exp(-abs(up)*7.-abs(sp.x)*1.2));
    // stars, a milky band and the moon
    if(uStar>.01){vec2 q=p*mat2(.86,.5,-.5,.86);float band=exp(-pow((q.y-.12)*3.6,2.));float mk=fbm(q*5.+3.);sky+=uStar*band*(.05+.17*mk*mk)*vec3(.62,.68,1.);
      for(int k=0;k<2;k++){vec2 g=p*(k==0?95.:210.);ivec2 gi=ivec2(floor(g));vec2 h=hs2(gi+k*977);float on=step(k==0?.90:.86-.12*band,hs(gi+31+k*77));float r=length(fract(g)-.2-.6*h);float tw=.7+.3*sin(uTime*(1.+3.*h.x)+h.y*50.);
        sky+=uStar*on*tw*(k==0?smoothstep(.16+.1*h.x,.0,r)*1.2:smoothstep(.2,.0,r)*.5)*mix(vec3(.75,.85,1.),vec3(1.,.88,.72),h.y);}
      vec2 m=p-uMoonP;float md=length(m);sky+=uStar*vec3(.55,.66,.95)*(.22*exp(-md*9.)+.10*exp(-md*2.5));
      float disc=smoothstep(.0385,.0365,md);if(disc>0.){vec2 mu=m/.038;float cr=vn(mu*2.3+4.)*.6+vn(mu*5.+9.)*.4;float sh=smoothstep(-.35,.5,dot(mu,normalize(vec2(-.8,.45)))+.35);vec3 mc=vec3(.93,.94,.90)*(.70+.42*cr)*(.12+.95*sh);sky=mix(sky,mc,disc*min(1.,uStar*1.4));}}
    sky=mix(sky,min(uDisc*1.5+.35,vec3(1.25)),smoothstep(.041,.0375,sd)*step(.01,uDisc.r));
    // clouds: lit from the side of the sun, thicker in bad weather
    float cov=.57-.30*uCloud+.05*uStar*(1.-uCloud);vec2 ld=normalize(uSunP-p+vec2(0.,.12));if(uStar>.6)ld=normalize(uMoonP-p+vec2(0.,.12));
    for(int k=0;k<2;k++){float fk=float(k);vec2 q=vec2(p.x*(1.2+fk*.9)+uMid2.x*(.00005+fk*.00006)+uTime*(.004+fk*.003)*(1.+uWind*3.)+fk*7.,(p.y-dy*.3)*(2.5+fk*1.5)+fk*3.);
      q+=.17*vec2(fbm(q*3.1+3.),fbm(q*3.3+8.));float n=fbm(q*2.)+.08*(vn(q*31.)-.5)+.045*(vn(q*63.)-.5);
      float c=smoothstep(cov,cov+.16,n)*smoothstep(-.06,.16,up)*(.95-.3*fk);if(c<=0.)continue;
      float n2=fbm(q*2.+ld*vec2(.12,.20));float lit=clamp((n-n2)*3.2+.52,0.,1.);float core=smoothstep(cov+.05,cov+.34,n);
      vec3 sh=mix(uSkyL,uSkyT,.62)*(.92-.36*core*uCloud)+.05,hi=min(uSkyL*.34+uDisc*.70+.12*(1.-uStar)+vec3(.13,.16,.25)*uStar,vec3(1.12));
      vec3 cc=mix(sh,hi,(.10+.90*lit)*(1.-.45*core*uCloud));cc+=uDisc*.5*exp(-sd*5.)*(1.-core)+uStar*vec3(.34,.40,.55)*exp(-length(p-uMoonP)*7.)*(1.-core*.7);sky=mix(sky,cc,c*(1.-.35*uStar*(1.-uCloud)));}
    // three ranges of hills
    float par[3]=float[3](.00012,.00027,.00052);float bs[3]=float[3](.02,-.07,-.19);float am[3]=float[3](.40,.26,.15);float fr[3]=float[3](1.7,2.6,4.2);
    vec3 cl[3]=vec3[3](uFar,uMid,uNear);float sx=sign(uSunP.x+.001),seaA=0.;vec3 seaC=vec3(0.);
    if(uSea>.01){float st=bs[1]+dy*.7+.02;float q=st-p.y;if(q>0.){float z=1./(q+.012);vec2 wq=vec2(p.x*z*1.1+uMid2.x*.0006*z*.12,z*1.7)+vec2(uTime*.05,-uTime*.22);float wa=vn(wq*vec2(1.,2.2))*.6+vn(wq*vec2(2.3,5.1)+9.)*.4;float fr2=clamp(.92-q*3.6,.12,.92);
        vec3 c=mix(uNear*uLand*(.75+.6*wa),mix(uSkyL,uSkyT,.25),fr2*(.55+.45*wa));float gl=exp(-pow((p.x-uSunP.x)/(.035+q*.55),2.))*smoothstep(.56,.80,wa);c+=uDisc*gl*1.1;vec2 mg=p-uMoonP;c+=uStar*vec3(.5,.6,.85)*exp(-pow(mg.x/(.03+q*.5),2.))*smoothstep(.58,.8,wa)*.7;
        c=mix(c,uHaze,smoothstep(.05,0.,q)*.45);seaA=smoothstep(0.,.002,q)*uSea;seaC=c;}}
    for(int k=0;k<3;k++){if(k==1&&seaA>0.)sky=mix(sky,seaC,seaA);if(k>0&&uSea>.99)break;float fk=float(k);float X=p.x*fr[k]+uMid2.x*par[k]*fr[k]*1.6,sd2=11.+fk*23.7;float h=hill(X,sd2)+(vn(vec2(X*19.,fk))-.5)*.035*(uHill.y+.25*uHill.z)+(vn(vec2(X*47.,fk+5.))-.5)*.012*uHill.y;
      float top=bs[k]+dy*(.55+fk*.45)+h*am[k]*uHill.x;float dist=.46-fk*.19;vec3 land=uLand;
      float sz=k==0?.0095:k==1?.021:.043;bool woods=uTree>.02&&uSea<.5&&(k>0||uHill.y<.5);
      float reach=woods?sz*1.5:.002;
      if(p.y<top+.002){// the ground of this range
        float dp=top-p.y;vec2 q=vec2(X*4.2+dp*3.*(vn(vec2(X*3.,fk))-.5),dp*(9.-2.*fk)/max(.35,uHill.x)+h*2.);float r=rdg(q)*.72+rdg(q*2.9+3.)*.28,r2=rdg(q+vec2(.10*sx,-.07))*.72+rdg(q*2.9+3.+vec2(.16*sx,-.11))*.28;
        float slope=(hill(X+.03,sd2)-h)*-7.*sx;float face=clamp((r-r2)*3.4*(.35+.75*uHill.y+.35*uHill.z)+slope*.5,-.62,.62);
        vec3 c=cl[k]*(.86+.30*r);
        c*=1.+uHill.z*(.20*sin(p.y*150.+r*5.)+.12*sin(p.y*61.+h*9.));
        float snow=uHill.w*smoothstep(.34,.52,h-dp*1.35+(r-.5)*.42)*(k==2?.75:1.);c=mix(c,vec3(.93,.96,1.),snow);
        c*=(1.+face*mix(1.,.55,snow));c=mix(c,c*vec3(.78,.88,1.12),clamp(-face,0.,1.)*.7);
        c*=land;c=mix(c,uHaze,clamp(dist+.30*smoothstep(.03,.34,dp),0.,.90));
        float a=smoothstep(-.0011,.0011,dp)*(k>0?1.-uSea:1.);sky=mix(sky,c,a);}
      if(woods&&p.y<top+reach){// rows of trees, far rows first
        float fq=fr[k]>0.?(.62/sz)/fr[k]:1.;int rows=k==0?int(3.+7.*uFine):k==1?int(6.+5.*uFine):int(6.+2.*uFine);float few=1.-.85*smoothstep(.05,.16,abs(hill(X+.03,sd2)-h)*uHill.x/fr[k]*3.);
        for(int r=rows-1;r>=0;r--){}
        for(int r=0;r<rows;r++){float f2=float(r);float base=top-f2*sz*(.46+.03*f2)-sz*.10;float hh=p.y-base;if(hh<0.||hh>sz*1.6)continue;
          float tx=X*fq*(1.+f2*.05)+f2*3.37;float b0=floor(tx-.5);
          for(int j=0;j<2;j++){int id=int(b0)+j;vec2 hx=hs2(ivec2(id+r*331,k*77+r));float glade=smoothstep(.30,.46,vn(vec2(float(id)*.11+fk*9.,f2*.45+3.)));if(hx.y>(.25+uTree*.9)*few*(f2<1.?1.:.25+.9*glade))continue;float th=sz*(.72+.62*hx.x);float cx=float(id)+.5+(hx.y-.5)*.7;
            float wd=(uTreeK<.5?.62:uTreeK<1.5?.95:.8)*(.8+.4*hx.y);vec2 tq=vec2((tx-cx)/wd,hh/th);if(abs(tq.x)>1.15||tq.y>1.3)continue;
            vec2 t=tree(tq,hx.x,clamp(.0016/sz,.02,.25));if(t.x<=0.)continue;vec3 c=cl[k]*(.70+.42*hs(ivec2(id*7+r,k+9)))*t.y;
            if(uHill.w>.5)c=mix(c,vec3(.90,.95,1.),smoothstep(.55,1.05,t.y)*.42);
            c*=land;c=mix(c,uHaze,clamp(dist*(1.-f2*.04)+.10*(1.-tq.y),0.,.92));sky=mix(sky,c,t.x);}}
        float bot=top-float(rows-1)*sz*(.46+.03*float(rows-1))-sz*.1;if(p.y<bot){vec2 fq2=vec2(X*20./fr[k],p.y*26.);float fa=fbm(fq2),fb=fbm(fq2+vec2(.16*sx,-.12));float patchy=smoothstep(.40,.60,vn(vec2(X*13./fr[k],p.y*20.+3.)));vec3 c=cl[k]*mix(.58,.90,patchy);c=mix(c,vec3(.90,.94,1.),uHill.w*(.55+.30*patchy));float fn=vn(vec2(X*95./fr[k],p.y*120.)),fm=vn(vec2(X*210./fr[k],p.y*260.));c*=(1.+(fa-fb)*1.9)*(.86+.18*fn+.12*fm)*land;c=mix(c,uHaze,clamp(dist+.30*smoothstep(0.,.26,bot-p.y),0.,.90));sky=mix(sky,c,smoothstep(0.,sz*.2,bot-p.y));}}
      // mist lying between the ranges
      float ms=(.10+.22*vn(vec2(X*1.3+uTime*.01,p.y*9.)))*smoothstep(.16,.0,abs(p.y-(top-.12)))*(1.-.25*fk);sky=mix(sky,uHaze,ms*step(p.y,top));
    }
  }
  if(cave>0.){// back wall: broken rock in two depths
    vec2 q=w-uMid2*.12;float dep=clamp((w.y-sy)/1300.,0.,1.);
    vec3 b=mix(uCave,mix(vec3(.17,.17,.21),vec3(.26,.12,.09),smoothstep(.45,1.,dep)),smoothstep(.02,.3,dep));
    vec2 qq=q*.030+.35*vec2(vn(q*.02),vn(q*.021+9.));float r=rdg(qq),r2=rdg(qq+vec2(-.05,-.10));vec4 bl=blocks(q*.055+vn(q*.09)*.5);
    float rel=clamp((r-r2)*3.2,-.5,.5);float edge=(1.-smoothstep(0.,.16,bl.x));
    wall=b*(.50+.42*r+.16*(bl.y-.5))*(1.+rel*.9)*(1.-.34*edge)*(1.+.22*dot(bl.zw,vec2(-.4,-.9))*smoothstep(.35,.0,bl.x));
    wall*=.88+.24*vn(q*.8);float hole=smoothstep(.40,.30,vn(q*.017+40.)*.7+r*.3);wall*=1.-.55*hole;}
  o=vec4(mix(sky,wall,cave),cave);
}`;

/* what glows, at a quarter of the size, blurred later */
const FS_GLOW=GLSL+`
uniform sampler2D tCell;uniform vec2 uCam,uRes;uniform float uPx;out vec4 o;
void main(){vec2 w=uCam+vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uPx;vec3 s=vec3(0.);ivec2 sz=textureSize(tCell,0);
  for(int k=0;k<4;k++){vec2 q=w+(vec2(k&1,k>>1)-.5)*.5/uPx;ivec2 p=ivec2(floor(q));if(p.x<0||p.y<0||p.x>=sz.x||p.y>=sz.y)continue;vec4 c=texelFetch(tCell,p,0);int a=int(c.a*255.+.5),kd=a>>5;
    if(kd==6)s+=c.rgb*float(a&31)/31.*.75;else if(kd==4)s+=c.rgb*float(a&7)/7.*(((a>>3)&3)==2?.42:.8);else if(kd!=5&&kd!=0)s+=c.rgb*float(a&7)/7.;}
  o=vec4(s*.25,1.);}`;
const FS_BLUR=GLSL+`
uniform sampler2D tSrc;uniform vec2 uDir;uniform vec2 uRes;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 s=texture(tSrc,u).rgb*.196;s+=(texture(tSrc,u+uDir*1.411).rgb+texture(tSrc,u-uDir*1.411).rgb)*.297;s+=(texture(tSrc,u+uDir*3.294).rgb+texture(tSrc,u-uDir*3.294).rgb)*.094;s+=(texture(tSrc,u+uDir*5.18).rgb+texture(tSrc,u-uDir*5.18).rgb)*.011;o=vec4(s,1.);}`;

/* flames or gas gathered from the cells around, one texel a cell: turns loose cells into one soft cloud */
const FS_SOFT=GLSL+`
uniform sampler2D tCell;uniform vec2 uOrg;uniform float uStep;uniform int uKind;out vec4 o;
void main(){ivec2 c0=ivec2(floor(uOrg+gl_FragCoord.xy*uStep));ivec2 sz=textureSize(tCell,0);vec4 s=vec4(0.);
  for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){int r=x*x+y*y;if(r>12)continue;ivec2 p=c0+ivec2(x,y);if(p.x<0||p.y<0||p.x>=sz.x||p.y>=sz.y)continue;vec4 c=texelFetch(tCell,p,0);int a=int(c.a*255.+.5);if((a>>5)!=uKind)continue;
    float q=float(a&31)/31.*exp(-float(r)*.21)*.0697;s+=vec4(c.rgb*q,q);}
  o=vec4(s.rgb*2.,min(1.,s.a*2.));}`;

/* the picture */
const FS_MAIN=GLSL+`
uniform sampler2D tCell,tLight,tSun,tBg,tG0,tG1,tSpr,tFire,tGas;uniform vec4 uSoft;uniform float uSprOn;uniform vec2 uCam,uRes,uSunD;uniform float uPx,uTime,uAmb,uGlow,uFlat,uDet,uNight,uWind;uniform vec4 uLR,uFog;uniform vec3 uSunC,uAmbO;uniform vec4 uFl[8];uniform int uFn;
out vec4 o;
ivec2 SZ;
vec4 cell(ivec2 p){return texelFetch(tCell,clamp(p,ivec2(0),SZ-1),0);}
bool isS(int k){return k==1||k==2||k==3||k==7;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// surface of a material: colour in, colour out. l is where the light comes from
vec3 skin(vec3 c,int k,int s,vec2 w,vec2 l,vec3 Lm,float dt){
  if(k==1){
    if(s==1){float n=fbm(w*.55),m=fbm(w*.55-l*.22);c*=1.+(n-m)*2.6*dt;c*=.90+.24*vn(w*1.9)*dt;vec4 b=blocks(w*.42);float pb=step(.80,b.y)*smoothstep(.10,.30,b.x);c=mix(c,(c*.55+.17)*(1.+.55*dot(b.zw,l)),pb*.72*dt);return c;}
    if(s==2){float n=fbm(w*.30),m=fbm(w*.30-l*.4);c*=1.+(n-m)*.75*dt;c=mix(c*vec3(.86,.93,1.05),c,.45+.55*n);float g=hs(ivec2(floor(w*3.)));c+=step(.988,g)*(.5+.5*sin(uTime*2.5+g*900.))*.45*dt*Lm;return c;}
    if(s==0){float r=sin(w.y*1.7+w.x*.22+fbm(w*.16)*9.);float n=vn(w*3.1)*.6+vn(w*6.3+9.)*.4;c*=1.+(r*.055+(n-.5)*.30)*dt;float g=hs(ivec2(floor(w*3.)));c+=(step(.95,g)*.13-step(g,.05)*.10)*dt;return c;}
    vec4 b=blocks(w*.85);float n=vn(w*2.6)-.5;c*=1.+(n*.22+(b.y-.5)*.30+dot(b.zw,l)*.24*smoothstep(.5,.05,b.x)-.26*(1.-smoothstep(0.,.14,b.x)))*dt;return c;}
  if(k==2){
    if(s==0){vec2 q=w+2.4*vec2(vn(w*.21)-.5,vn(w*.21+7.)-.5);vec4 b=blocks(q*vec2(.125,.170)),f=blocks(q*vec2(.46,.56)+3.);
      float big=dot(b.zw,l),sm=dot(f.zw,l);float ma=mix(.22,1.,smoothstep(.34,.66,vn(w*.042)*.7+vn(w*.11+5.)*.3));float ly=vn(vec2(w.x*.018,w.y*.21+vn(w*.05)*2.4));c*=.90+.22*ly;float n=fbm(w*.95)-fbm(w*.95-l*.3);
      c*=1.+(b.y-.5)*.24*ma+(f.y-.5)*.15*dt;c*=1.+big*.36*ma*smoothstep(.42,.03,b.x)+sm*.20*dt*smoothstep(.34,.04,f.x)+n*1.15*dt;
      c*=1.-.48*ma*(1.-smoothstep(.0,.055,b.x))-.20*dt*(1.-smoothstep(0.,.07,f.x));return c;}
    if(s==1){float g=vn(vec2(w.x*2.1+vn(w*vec2(.3,.12))*2.2,w.y*.16));float r=abs(fract(g*2.6)-.5)*2.;float e=vn(vec2(w.x*5.,w.y*.7));c*=1.+((r-.5)*.42+(e-.5)*.24)*dt;c*=1.+.16*sin(w.x*1.3+g*4.)*l.x*dt;return c;}
    if(s==2){vec4 b=blocks(w*vec2(.30,.20)+vn(w*.2)*.4);float sp=pow(max(0.,dot(b.zw,l)),3.);c*=1.+(b.y-.5)*.42+dot(b.zw,l)*.22;c+=(sp*.32+.20*(1.-smoothstep(0.,.05,b.x)))*Lm;float tw=pow(max(0.,sin(uTime*1.7+b.y*60.+w.x*.8+w.y*.6)),24.);c+=tw*.35*step(.62,b.y)*Lm;return c;}
    c*=1.+(vn(w*1.7)-.5)*.10*dt;return c;}
  if(k==3){
    if(s==1){vec2 q=w/vec2(7.,3.5);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 f=fract(q);ivec2 id=ivec2(floor(q));vec2 e=min(f,1.-f)*vec2(7.,3.5);float m=min(e.x,e.y);float up=(f.y<.5?1.:-1.)*step(e.y,e.x)+(f.x<.5?.6:-.6)*step(e.x,e.y);
      c*=.86+.30*hs(id)+(fbm(w*.8)-.5)*.34*dt;c*=1.+up*-l.y*.26*smoothstep(1.1,.35,m);c*=1.-.42*smoothstep(.36,.10,m);return c;}
    if(s==2){float q=w.y/3.;float r=floor(q),f=fract(q);float g=vn(vec2(w.x*.22+r*9.,w.y*3.2));float j=smoothstep(.12,.03,abs(fract(w.x/19.+hs(ivec2(int(r),5))) -.5)*19.*.5);c*=.88+.24*hs(ivec2(int(r),int(floor(w.x/19.))))+(g-.5)*.42*dt;c*=1.-.45*smoothstep(.16,.03,f)-.4*j+.16*smoothstep(.12,.3,f)*smoothstep(.5,.3,f);return c;}
    float n=vn(vec2(w.x*.35,w.y*5.))-.5;float sp=pow(max(0.,sin((w.x*l.y-w.y*l.x)*.30)),14.);
    if(s==0){c*=1.+n*.20*dt;c+=sp*.20*Lm*(.4+.6*lum(c));c*=1.+.10*vn(w*.3);}
    else{vec2 f=fract(w/6.);float rv=smoothstep(.13,.07,length(f-.5));c*=1.+n*.12*dt;c+=sp*.08*Lm;c*=1.-rv*.28*dt;}
    return c;}
  if(s==1){float n=vn(vec2(w.x*3.4+sin(w.y*1.1)*.4,w.y*.9)),m=vn(w*.5);c*=.80+.42*n*dt+.22*m;c=mix(c,c*vec3(1.16,1.10,.72),smoothstep(.55,.9,vn(w*.17+3.))*.55);return c;}
  if(s==0){vec2 q=w+vec2(sin(uTime*.9+w.y*.3)*uWind*.6,0.);vec4 b=blocks(q*.26+vn(q*.3)*.5);float n=vn(q*1.5),m=vn(q*1.5-l*.55),f=vn(q*3.6+4.),g=vn(q*3.6+4.-l*.5);
    c*=.78+.26*b.y+dot(b.zw,l)*.30*smoothstep(.62,.05,b.x)+(n-m)*.80*dt+(f-g)*.55*dt+.20*n;c*=1.-.22*(1.-smoothstep(.0,.22,b.x));c=mix(c,c*vec3(1.20,1.14,.72),smoothstep(.62,.85,f)*.5);return c;}
  if(s==2){float n=vn(w*.9);c*=.92+.20*n;vec2 g=fract(w*.21+vec2(0.,floor(w.x*.21)*.37));float dt2=smoothstep(.24,.18,length(g-.5));c+=dt2*.10*Lm;return c;}
  float g=vn(vec2(w.x*2.4,w.y*.3));c*=1.+(g-.5)*.5*dt;return c;
}
void main(){
  SZ=textureSize(tCell,0);
  vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),w=uCam+fc/uPx,uv=gl_FragCoord.xy/uRes;vec3 add=vec3(0.);
  for(int k=0;k<uFn;k++){vec2 d=w-uFl[k].xy;float r=length(d),R=uFl[k].z,a=abs(uFl[k].w);float ring=exp(-pow((r-R*1.05)/(R*.09+.6),2.));w-=d/max(r,.01)*ring*a*min(2.5,R*.1);
    vec3 c=uFl[k].w<0.?vec3(.55,1.,.45):vec3(1.,.58,.2);float g=max(0.,1.-r/R);add+=(mix(c,vec3(1.,.96,.86),g)*g*g*1.5+c*ring*.22)*a;}
  vec3 g0=texture(tG0,uv).rgb,g1=texture(tG1,uv).rgb,glow=(g0*.62+g1*1.05)*uGlow;
  // hot air makes the view behind it waver
  float hot=clamp(g1.r*1.6-g1.b*1.6-.12,0.,1.)*uGlow;vec2 hv=hot*vec2(sin(w.y*.9+uTime*7.),cos(w.x*.8+uTime*6.))*.0016;
  vec4 bg=texture(tBg,uv+hv);
  vec2 lk=vec2(uLR.z*uLR.w),luv=w*lk-uLR.xy*uLR.w;vec3 L=texture(tLight,luv).rgb*2.;vec2 S=texture(tSun,luv).rg;
  vec3 A=mix(uAmbO,vec3(uAmb),bg.a);vec3 Lm=A+(1.-A)*L*.88+uSunC*S.r*.20;
  // which way the light comes from: from the bright side of the light grid, and from the sun
  vec2 e=vec2(5.,0.)*lk;vec2 gL=vec2(lum(texture(tLight,luv+e.xy).rgb)-lum(texture(tLight,luv-e.xy).rgb),lum(texture(tLight,luv+e.yx).rgb)-lum(texture(tLight,luv-e.yx).rgb));
  vec2 ld=normalize(gL*7.+uSunD*S.r*.30*lum(uSunC)+vec2(-.05,-.11));
  float oc=texture(tSun,luv+ld*vec2(3.2)*lk).g;
  vec3 col=mix(bg.rgb,bg.rgb*(A*.72+L*.62+uSunC*S.r*.10)*(1.-.42*oc),bg.a);
  col+=uSunC*S.r*bg.a*(.030+.045*vn(w*.09+vec2(uTime*.06,-uTime*.03)));
  if(uFlat>.5)col=vec3(.03);
  if(w.x<0.||w.x>=float(SZ.x)||w.y>=float(SZ.y)){o=vec4(w.y>=float(SZ.y)?vec3(.02):col*.35,1.);return;}
  float wet=0.;vec3 wetC=vec3(0.);
  if(w.y>=0.){
  if(uPx<1.6){// far view: average the cells under the pixel
    int n=uPx<.3?4:uPx<.6?3:2;vec3 s=vec3(0.);float mc=.88+.24*fbm(w*.07);{vec4 fb=blocks(w*vec2(.075,.10)+vn(w*.05)*.8);mc*=1.+(fb.y-.5)*.16+dot(fb.zw,ld)*.24*smoothstep(.40,.03,fb.x)-.26*(1.-smoothstep(0.,.07,fb.x));mc*=mix(.90,1.12,vn(vec2(w.x*.02,w.y*.16)));}
    for(int a=0;a<n;a++)for(int b=0;b<n;b++){vec2 q=w+(vec2(a,b)+.5)/float(n)/uPx-.5/uPx;vec4 c=cell(ivec2(floor(q)));int m=int(c.a*255.+.5),k=m>>5;
      if(k==0)s+=col;else if(k==5)s+=mix(col,c.rgb*Lm,float(m&31)/31.);else if(k==6)s+=col+c.rgb*float(m&31)/31.;else{float e=float(m&7)/7.;if(k==4)s+=mix(col,c.rgb*Lm,.88)+c.rgb*e*.45;else s+=uFlat>.5?c.rgb:c.rgb*mc*Lm+c.rgb*e*.6;}}
    col=s/float(n*n);
  }else{
    vec2 g=w-.5;ivec2 b=ivec2(floor(w));vec2 f=w-vec2(b)-.5;
    // 3 x 3 cells around the pixel, weighted by a smooth curve: outlines come out round, not stepped
    vec3 bx=vec3(.5*(.5-f.x)*(.5-f.x),.75-f.x*f.x,.5*(.5+f.x)*(.5+f.x)),by=vec3(.5*(.5-f.y)*(.5-f.y),.75-f.y*f.y,.5*(.5+f.y)*(.5+f.y));
    float aa=clamp(.7/uPx,.02,.3),sS=0.,ws=0.,es=0.;vec3 cS=vec3(0.);int kn=0,sb=0,mid=0;float bw=-1.;vec2 gr=vec2(0.);
    for(int y=0;y<3;y++)for(int x=0;x<3;x++){vec4 c=cell(b+ivec2(x-1,y-1));int a=int(c.a*255.+.5),kd=a>>5;if(x==1&&y==1)mid=kd;if(kd==0)continue;float q=bx[x]*by[y];
      if(isS(kd)){sS+=q;gr+=vec2(x-1,y-1)*q;float r=q*q*q+1e-6;cS+=c.rgb*r;es+=float(a&7)/7.*r;ws+=r;if(q>bw){bw=q;kn=kd;sb=(a>>3)&3;}}}
    // dark seam where the back wall meets solid ground
    col*=1.-.42*bg.a*smoothstep(0.,.45,sS);
    // liquid: looked up with a gentle wave so the surface moves
    float wv=1.+uWind*1.5;vec2 gl=g+vec2(sin(w.y*.7+uTime*1.3)*.05,(sin(w.x*.31+uTime*1.9)*.16+sin(w.x*.83-uTime*2.7)*.07)*wv);ivec2 lb=ivec2(floor(gl));vec2 lf=gl-vec2(lb);
    float lA=0.,lW=0.,lE=0.,lT=0.;vec3 cL=vec3(0.);int ls=0;
    for(int k=0;k<4;k++){ivec2 of=ivec2(k&1,k>>1);vec4 c=cell(lb+of);int a=int(c.a*255.+.5),kd=a>>5;float q=(of.x==1?lf.x:1.-lf.x)*(of.y==1?lf.y:1.-lf.y);
      if(kd==4){lA+=q;lW+=q;cL+=c.rgb*q;lE+=float(a&7)/7.*q;ls=max(ls,(a>>3)&3);if(of.y==0)lT+=q;}else if(isS(kd)){lA+=q;}}
    if(lW>.001){float a=smoothstep(.5-aa,.5+aa,lA)*step(.02,lW);cL/=lW;lE/=lW;
      if(a>0.){
        // how far below the surface
        float ds=18.;bool lid=false;for(int k=0;k<18;k++){int q=int(cell(b-ivec2(0,k)).a*255.+.5)>>5;if(q!=4){ds=max(0.,w.y-float(b.y-k+1));lid=isS(q);break;}}
        vec3 q;
        if(ls==2){// molten: dark plates drifting on bright melt
          vec2 lp=w*vec2(.085,.115)+vec2(uTime*.035,0.);lp+=.55*vec2(vn(w*.10+uTime*.05),vn(w*.11-uTime*.04));vec4 pl=blocks(lp);float m=fbm(w*.33+vec2(uTime*.10,-uTime*.05));
          float crust=smoothstep(.05,.30,pl.x+(m-.5)*.30)*(.35+.65*smoothstep(0.,5.,ds));vec3 ht=mix(cL*vec3(1.02,.72,.42),vec3(1.12,.82,.40),smoothstep(.42,.75,m));
          vec3 cr=cL*vec3(.30,.10,.06)*(.6+1.0*m);q=mix(ht,cr,crust*.82);q+=vec3(1.,.55,.18)*smoothstep(1.2,.0,ds)*.32;q=mix(cL*Lm,q,smoothstep(.05,.35,lE));}
        else{
          float t1=vn(w*vec2(.30,.46)+vec2(uTime*.55,uTime*.21)),t2=vn(w*vec2(.36,.52)-vec2(uTime*.42,-uTime*.30)+5.);float ca=pow(1.-abs(t1-t2),14.)*clamp(lum(L)*1.25-.25,0.,1.);
          vec2 rf=vec2(sin(w.y*.6+uTime*1.7),cos(w.x*.5+uTime*1.4))*.0028;vec3 back=texture(tBg,uv+rf).rgb*mix(vec3(1.),A*.75+L*.62,bg.a);
          float clr=ls==0?1.:ls==3?.6:.12;float deep=smoothstep(1.02,.45,lum(L)); // by light and not by column, so floating things leave no stripes
         q=mix(cL*Lm*(1.08-.30*deep*clr+.05*t1),back*(cL*1.25+.18),(.40-.38*deep)*clr);float sf=vn(vec2((w.x-w.y*uSunD.x/min(uSunD.y,-.3)*.9)*.055+uTime*.03,uTime*.11));q+=(cL+.10)*uSunC*L*smoothstep(.45,.95,sf)*.42*clr*smoothstep(1.,.86,lum(L));
          q+=(cL*.8+.12)*ca*(.34*S.r+.10*lum(L))*clr*lum(uSunC+.25);
          q+=cL*lE*(.75+.5*t1);
          // the sky, mirrored near the surface
          if(ds<17.){float rp=(vn(vec2(w.x*.35+uTime*.8,ds*1.6-uTime*1.2))-.5)*(.004+.0012*ds);vec3 m=texture(tBg,vec2(uv.x+rp,min(.998,uv.y+2.*ds*uPx/uRes.y))).rgb;m=mix(m,m*(A+L*.6),bg.a);
            float fr=(ls==1?.30:.72)*exp(-ds*.115)*smoothstep(17.,10.,ds);q=mix(q,m*mix(vec3(1.),cL*1.5+.15,.45),fr*(1.-.4*lE));
            float ln=lid?0.:smoothstep(.85,.15,ds);q+=(vec3(.62,.74,.82)*Lm)*ln*(.40+.45*t2);}
          wet=a*clr;wetC=cL*Lm;}
        col=mix(col,q,a);}}
    // blades of grass over turf
    if(uPx>2.2&&uFlat<.5&&mid!=1&&mid!=2&&mid!=3&&mid!=7){for(int k=1;k<=2;k++){vec4 c=cell(b+ivec2(0,k));int a=int(c.a*255.+.5),kd=a>>5;if(!isS(kd))continue;if(kd!=7||((a>>3)&3)!=1)break;
        float hh=float(b.y+k)-w.y+.12;float sw=(sin(uTime*1.7+w.x*.21)+.5*sin(uTime*3.1+w.x*.6))*.16*hh*(.6+uWind*2.4);float gA2=0.;vec3 gc=vec3(0.);
        for(int j=0;j<2;j++){float bx2=(w.x+sw)*(j==0?2.3:3.1)+float(j)*.43;ivec2 id=ivec2(int(floor(bx2)),41+j);vec2 h=hs2(id);float bh=.45+1.45*h.x*h.x+.25*h.y;if(hh>bh)continue;float q=abs(fract(bx2)-.5+(h.y-.5)*.5*hh/bh);float wd=.46*(1.-hh/bh)+.03;float al=smoothstep(wd,wd-.22,q);if(al<=gA2)continue;gA2=al;gc=c.rgb*(.62+.62*hh/bh+.25*h.y);if(h.y>.955&&hh>bh-.42)gc=h.x>.6?vec3(.98,.86,.30):h.x>.35?vec3(.95,.94,.98):vec3(.86,.42,.74);}
        col=mix(col,gc*Lm,gA2);break;}}
    // smoke and other gas, then flames, both from the soft clouds
    float fire=0.;vec4 fS=vec4(0.);
    {vec2 su=(w-uSoft.xy)*uSoft.zw;vec4 gS=texture(tGas,su);
      if(gS.a>.006){vec3 c=gS.rgb/gS.a;vec2 q=w*.13+vec2(uTime*.10,uTime*.22);q+=.5*vec2(vn(q*1.3+3.),vn(q*1.3+8.));float n=fbm(q),n2=fbm(q-ld*.42);float d=clamp(gS.a*.62*(.35+1.35*n)*1.35,0.,.95);col=mix(col,uFlat>.5?c:c*Lm*(.88+(n-n2)*2.1),smoothstep(.02,.75,d)*.95);}
      fS=texture(tFire,su+vec2((vn(vec2(w.x*.35,w.y*.3+uTime*3.))-.5)*1.6,0.)*uSoft.zw);
      if(fS.a>.006){vec3 c=fS.rgb/fS.a;vec2 q=vec2(w.x*.42+sin(uTime*2.+w.y*.21)*.35,w.y*.23+uTime*2.6);float n=vn(q)*.55+vn(q*2.1+4.)*.30+vn(q*4.3+9.)*.15;float d=fS.a*.95*(.25+1.65*n);fire=smoothstep(.10,.46,d);
        vec3 k0=c*vec3(1.0,.38,.10),k1=c*vec3(1.18,.80,.42),k2=min(c*1.1+vec3(.35,.32,.16),vec3(1.3));vec3 fc2=mix(mix(k0,k1,smoothstep(.14,.42,d)),k2,smoothstep(.40,.95,d));col=mix(col,fc2,fire*.95)+fc2*vec3(1.,.9,.6)*fire*.20;}}
    if(sS>.001){
      // each material breaks its own outline a little
      float jag=kn==7?(sb==0?.30*(vn(w*1.7+vec2(uTime*.5*uWind,0.))-.5):sb==1?.10*(vn(vec2(w.x*3.,w.y))-.5):0.):kn==2&&sb==0?.16*(vn(w*.9)-.5):kn==1&&sb!=2?.12*(vn(w*2.2)-.5):0.;
      float th=.43+jag*(uFlat>.5?0.:1.),a=smoothstep(th-aa,th+aa,sS);
      if(a>0.){vec3 c=cS/ws;float e2=es/ws*(kn==2&&sb==2?.55:1.);
        if(uFlat<.5){
          c=skin(c,kn,sb,w,ld,Lm,uDet);
          float rim=smoothstep(.99,.50,sS);vec2 nr=-gr/max(length(gr),.05);float lit=dot(nr,ld);
          c*=1.+rim*(lit>0.?lit*.34:lit*.44);c+=c*smoothstep(.43,.60,sS)*smoothstep(.96,.60,sS)*max(0.,lit)*.42*Lm;
          c=c*mix(Lm,min(Lm,vec3(.55)),clamp(e2*1.3,0.,1.))+c*e2*(1.05+.22*sin(uTime*5.+w.x*.7+w.y*.4)*step(.3,e2)*uGlow);
          if(kn==2&&sb==2)c=mix(c,c*.6+col*.6,.22);
        }
        col=mix(col,c,a);}}
    if(fire>.02){vec3 c=fS.rgb/max(fS.a,.001);col+=c*fire*.16*(1.-smoothstep(.3,.9,sS)*.5);}
  }}
  if(uSprOn>.5){vec4 sp=texture(tSpr,uv);vec2 off=vec2(-ld.x,ld.y)*1.6*uPx/uRes;float sh=texture(tSpr,uv-off).a;col*=1.-.26*sh*(1.-sp.a)*mix(.35,1.,bg.a);
    if(sp.a>.003){vec3 lit=uFlat>.5?vec3(1.):max(Lm,vec3(.30));vec3 s=sp.rgb*lit;
      // round the flat shapes off: bright towards the light, dark on the far side, in a thin and a wide band
      if(uFlat<.5){vec2 tl=vec2(ld.x,-ld.y)*uPx/uRes;float n1=1.-texture(tSpr,uv+tl*.55).a,n2=1.-texture(tSpr,uv+tl*2.6).a,f1=1.-texture(tSpr,uv-tl*.55).a,f2=1.-texture(tSpr,uv-tl*2.6).a;s*=1.+(n1*.42+n2*.16-f1*.26-f2*.20)*(1.-n1*f1);s*=.93+.14*vn(w*.8+sp.rg*9.);}
      s=mix(s,s*(wetC*1.6+.18)+wetC*.22*sp.a,wet*.62);col=col*(1.-sp.a)+s;}}
  if(uFlat<.5){
    if(uFog.a>.003){float n=fbm(w*vec2(.010,.022)+vec2(uTime*.05*(1.+uWind*5.),0.));float q=uFog.a*(.55+.75*n)*(1.-bg.a*.85);col=mix(col,uFog.rgb*(.35+.65*clamp(lum(Lm),0.,1.1)),clamp(q,0.,.9));}
    col+=glow;col+=add;
    // colour: a little contrast, cooler and calmer nights, soft highlights, darker corners
    float y=lum(col);col=mix(col,y*vec3(.70,.86,1.22),.30*uNight*(1.-bg.a)*smoothstep(.6,.1,y));col=mix(vec3(y),col,1.07);
    vec3 cc=clamp(col,0.,1.);col+=(cc*cc*(3.-2.*cc)-cc)*.22;
    vec2 v=uv-.5;col*=1.-dot(v,v)*.34;float mx=max(col.r,max(col.g,col.b));if(mx>.82){float k=.82+.18*(1.-exp(-(mx-.82)/.36));col*=k/mx;col=mix(col,vec3(k),clamp((mx-1.15)*.34,0.,.75));}}
  col+=(hs(ivec2(gl_FragCoord.xy))-.5)/255.;o=vec4(col,1.);
}`;

/* soft round or stretched dots and lines, many at once */
const VS_FX=`#version 300 es
precision highp float;layout(location=0) in vec4 aP;layout(location=1) in float aW;layout(location=2) in vec4 aC;uniform vec2 uCam,uV;out vec2 q;out vec4 c;out vec2 wp;flat out float len;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 d=aP.zw;float L=length(d),r=aW*.5;vec2 u=L>.001?d/L:vec2(1.,0.),n=vec2(-u.y,u.x);float s=mix(-r,L+r,k.x),t=mix(-r,r,k.y);vec2 w=aP.xy+u*s+n*t;q=vec2(s,t)/r;len=L/r;c=aC;wp=w;vec2 z=(w-uCam)/uV*2.-1.;gl_Position=vec4(z.x,-z.y,0.,1.);}`;
const FS_FX=GLSL+`
in vec2 q;in vec4 c;in vec2 wp;flat in float len;uniform float uAdd,uAmb;uniform vec3 uAmbO,uSunC;uniform vec4 uLR;uniform sampler2D tLight;out vec4 o;
void main(){float x=q.x<0.?q.x:max(0.,q.x-len);float d=length(vec2(x,q.y));if(d>=1.)discard;float a=1.-d;
  if(uAdd>.5){a=a*a*(1.+a);if(len>0.)a*=mix(1.,1.-clamp(q.x/len,0.,1.)*.85,.8);o=vec4(c.rgb*c.a*a,0.);return;}
  // plain ones are lit like the world, and big ones are puffs with soft, uneven edges
  a=smoothstep(0.,.8,a);if(len<=0.){float n=vn(wp*.9+c.rg*40.)*.6+vn(wp*2.1)*.4;a*=.45+.95*n;}else a*=1.-clamp(q.x/len,0.,1.)*.6;a=min(a,1.);
  vec3 L=max(uAmbO,vec3(uAmb*.8))+texture(tLight,wp*uLR.z*uLR.w-uLR.xy*uLR.w).rgb*1.5;o=vec4(c.rgb*min(L,vec3(1.35))*c.a*a,c.a*a);}`;
