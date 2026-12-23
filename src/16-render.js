/* ================= Rendering =================
   Cells live in one GPU texture the size of the world. Each frame only chunks that changed and are in view are
   coloured (colorChunk) and sent. The picture is then built per screen pixel, at the screen's own resolution or UHD:
     1 background   sky, sun, clouds and parallax hills in the biome's colours; rock wall below ground
     2 glow         what gives off light, blurred at two sizes
     3 composite    rounds cell edges, adds material detail, water, light and glow
   Light is worked out on the CPU on a coarse grid (one texel per 4 x 4 cells) around the view.
   A cell texel is RGB colour plus one byte: kind (top 3 bits) and strength (low 5 bits). */
const cv=document.getElementById('cv'),ov=document.getElementById('ov'),ctx=ov.getContext('2d');
const K_POW=1<<5,K_SOL=2<<5,K_MET=3<<5,K_LIQ=4<<5,K_GAS=5<<5,K_FIRE=6<<5,K_PLANT=7<<5;
const SCX=4,SCY=4;let quality='qhd',OS=1,DPX=1,rc=0;
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const BB=new Uint32Array(700);
{const st=[[400,90,8,0],[700,190,30,0],[1000,250,90,5],[1400,255,160,40],[2000,255,215,120],[3000,255,240,210],[6000,215,228,255],[7400,200,215,255]];
 for(let k=0;k<700;k++){const T=400+k*10;let a=st[0],b=st[st.length-1];for(let s=0;s<st.length-1;s++)if(T>=st[s][0]&&T<=st[s+1][0]){a=st[s];b=st[s+1];break}
  const f=Math.min(1,Math.max(0,(T-a[0])/(b[0]-a[0]||1)));BB[k]=pack(cl(a[1]+(b[1]-a[1])*f),cl(a[2]+(b[2]-a[2])*f),cl(a[3]+(b[3]-a[3])*f))}}
function mix(a,b,f){const ar=a&255,ag=(a>>8)&255,ab=(a>>16)&255;const r=ar+(((b&255)-ar)*f)|0,g=ag+((((b>>8)&255)-ag)*f)|0,bl=ab+((((b>>16)&255)-ab)*f)|0;return 0xff000000|(bl<<16)|(g<<8)|r}
function scaleC(c,f){let r=((c&255)*f)|0,g=(((c>>8)&255)*f)|0,b=(((c>>16)&255)*f)|0;if(r>255)r=255;if(g>255)g=255;if(b>255)b=255;return 0xff000000|(b<<16)|(g<<8)|r}
const withA=(c,a)=>(c&0xffffff)|((a<0?0:a>255?255:a|0)<<24);
function heatCol(T){
  let r,g,b;
  if(T<AMB){const f=Math.min(1,(AMB-T)/250);r=30*(1-f);g=40+120*f;b=60+195*f}
  else{const f=Math.min(1,(T-AMB)/1500);r=30+225*Math.min(1,f*2.2);g=20+235*Math.max(0,f*1.6-0.35);b=40+200*Math.max(0,f*2-1.2)}
  return pack(cl(r),cl(g),cl(b));
}
const FLPK=FLAMEP.map(c=>pack(c[0],c[1],c[2]));const WHITE=pack(255,250,235),SPARK=pack(255,248,170),GAMMA=pack(200,255,170),NEUT=pack(130,175,255),PROT=pack(255,120,150),SHADOW=pack(0,0,0);
let heatView=false,glowOn=true,showFlashes=true;const ENGHOT=pack(255,140,60),BULL=pack(255,226,160);
let safeMode=false;try{const v=localStorage.getItem('crucible.safe');safeMode=v===null?!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches):v==='1'}catch(e){}
const jr=()=>safeMode?0.85:0.7+rnd()*0.3;
/* ---- realistic, vibrant colours ---- */
const RECOL={'Sand':'#e3c07a','Dirt':'#5f3c20','Stone':'#7c7872','Water':'#1f74ee','Salt water':'#2b86e2','Ice':'#bfe6fb','Snow':'#f6faff','Oil':'#3d2609','Lava':'#ff5212','Wood':'#8a5a2e',
 'Glass':'#bfe3ea','Ash':'#8f8a86','Smoke':'#4a4644','Steam':'#e4ebf3','Gunpowder':'#2d2b2a','Acid':'#7dff3a','Plant':'#3aa63c','Seed':'#b58a4a','Rust':'#9c4320','Salt':'#f7f5ef'};
const vivDone=new Uint8Array(MAXM),isMet=new Uint8Array(MAXM),isOpaq=new Uint8Array(MAXM),KIND=new Uint8Array(MAXM);const gCol=new Uint32Array(MAXM);
function vivid(t){
  vivDone[t]=1;const o=M[t];if(!o)return;
  isMet[t]=o.el&&o.el.metal&&o.phase==='s'?1:0;const ms=mState[t];isOpaq[t]=t&&(ms===SOLID||ms===POWDER||ms===LIQUID)?1:0;
  if(RECOL[o.name]&&!o.custom&&!mPlant[t]){const c=hexRGB(RECOL[o.name]);o.rgb=c;const vary=mState[t]===POWDER?0.13:mState[t]===SOLID?0.05:0.04;
    for(let s=0;s<4;s++){const f=1+([-1.3,-0.4,0.45,1.25][s])*vary;mCol[t*4+s]=pack(cl(c[0]*f),cl(c[1]*f),cl(c[2]*f))}}
  else if(mAlpha[t]<1){const c=o.rgb;for(let s=0;s<4;s++){const f=1+([-1.3,-0.4,0.45,1.25][s])*0.05;mCol[t*4+s]=pack(cl(c[0]*f),cl(c[1]*f),cl(c[2]*f))}}
  KIND[t]=((mPlant[t]&&mPlant[t]!==PL_SOIL&&mPlant[t]!==PL_DEAD)||o.leafy?7:isMet[t]?3:ms===POWDER?1:ms===LIQUID?4:2)<<5;
  const k=mPlant[t]?1.1:1.22;
  for(let s=0;s<4;s++){const c=mCol[t*4+s];let r=c&255,g=(c>>>8)&255,b=(c>>>16)&255;const l=(r*0.3+g*0.59+b*0.11);
    r=l+(r-l)*k;g=l+(g-l)*k;b=l+(b-l)*k;mCol[t*4+s]=pack(cl(r*1.03),cl(g*1.03),cl(b*1.03))}
  const c=o.rgb;let r=c[0],g=c[1],b=c[2];const l=r*0.3+g*0.59+b*0.11;gCol[t]=pack(cl(l+(r-l)*1.2),cl(l+(g-l)*1.2),cl(l+(b-l)*1.2));
}
for(let t=0;t<M.length;t++)vivid(t);


/* ---- light grid ---- */
const LG=4,LW=W/LG,LH=H/LG,LC=CS/LG,lOcc=new Uint8Array(LW*LH),lEm=new Uint8Array(LW*LH*3),LT=512;
const lBuf=new Uint8Array(LT*LT*4),lR=new Float32Array(LT*LT),lG_=new Float32Array(LT*LT),lB=new Float32Array(LT*LT),lA=new Float32Array(LT*LT);
let lX=0,lY=0,lS=1,lWn=1,lHn=1;
function solveLight(){
  const vx0=Math.max(0,Math.floor(VX/LG)-28),vy0=Math.max(0,Math.floor(VY/LG)-28),vx1=Math.min(LW,Math.ceil((VX+viewW())/LG)+28),vy1=Math.min(LH,Math.ceil((VY+viewH())/LG)+28);
  let s=1;while((vx1-vx0)/s>LT-1||(vy1-vy0)/s>LT-1||(vx1-vx0)*(vy1-vy0)/(s*s)>70000)s*=2;
  const X0=Math.floor(vx0/s),Y0=Math.floor(vy0/s),w=Math.min(LT,Math.ceil(vx1/s)-X0),h=Math.min(LT,Math.ceil(vy1/s)-Y0),ss=s*s;
  const air=Math.pow(0.945,s),sol=Math.pow(0.80,s);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let oc=0,r=0,g=0,b=0;
    for(let q=0;q<s;q++){const yy=(Y0+y)*s+q;if(yy>=LH)break;for(let p=0;p<s;p++){const j=yy*LW+(X0+x)*s+p,e=j*3;oc+=lOcc[j];if(lEm[e]>r)r=lEm[e];if(lEm[e+1]>g)g=lEm[e+1];if(lEm[e+2]>b)b=lEm[e+2]}}
    const k=y*LT+x,o=oc/(255*ss);lA[k]=air+(sol-air)*o;lR[k]=r/110;lG_[k]=g/110;lB[k]=b/110}
  // sunlight straight down each column
  for(let x=0;x<w;x++){let sun=1;const lx=(X0+x)*s;
    for(let y=0;y<Y0*s&&sun>0.02;y+=1){const o=lOcc[y*LW+lx]/255;if(o>0)sun*=1-o*0.3}
    for(let y=0;y<h&&sun>0.02;y++){const k=y*LT+x;const o=(air-lA[k])/(air-sol||1);if(o>0)sun*=Math.pow(1-Math.min(1,o)*0.3,s);if(sun>lR[k])lR[k]=sun;if(sun*0.985>lG_[k])lG_[k]=sun*0.985;if(sun*0.95>lB[k])lB[k]=sun*0.95}}
  // extra lights: a lamp at the pointer below ground, and blasts
  const spot=(cx,cy,r,g,b)=>{const x=Math.floor(cx/(LG*s))-X0,y=Math.floor(cy/(LG*s))-Y0;if(x<0||y<0||x>=w||y>=h)return;const k=y*LT+x;lR[k]=Math.max(lR[k],r);lG_[k]=Math.max(lG_[k],g);lB[k]=Math.max(lB[k],b)};
  if(mouse.in)spot(mouse.x,mouse.y,0.95,0.88,0.74);
  for(const f of flashes)spot(f.x,f.y,2,1.5,0.9);
  for(let k=0;k<fxL.length;k+=5)spot(fxL[k],fxL[k+1],fxL[k+2],fxL[k+3],fxL[k+4]);fxL.length=0;
  for(const L of [lR,lG_,lB])for(let it=0;it<2;it++){
    for(let y=0;y<h;y++){let k=y*LT;for(let x=0;x<w;x++,k++){const a=lA[k],d=a*a*(1.52-0.52*a);let v=L[k],t;
      if(x>0&&(t=L[k-1]*a)>v)v=t;if(y>0){if((t=L[k-LT]*a)>v)v=t;if(x>0&&(t=L[k-LT-1]*d)>v)v=t;if(x<w-1&&(t=L[k-LT+1]*d)>v)v=t}L[k]=v}}
    for(let y=h-1;y>=0;y--){let k=y*LT+w-1;for(let x=w-1;x>=0;x--,k--){const a=lA[k],d=a*a*(1.52-0.52*a);let v=L[k],t;
      if(x<w-1&&(t=L[k+1]*a)>v)v=t;if(y<h-1){if((t=L[k+LT]*a)>v)v=t;if(x<w-1&&(t=L[k+LT+1]*d)>v)v=t;if(x>0&&(t=L[k+LT-1]*d)>v)v=t}L[k]=v}}}
  for(let y=0;y<h;y++){let k=y*LT,o=y*w*4;for(let x=0;x<w;x++,k++,o+=4){const r=lR[k]*127.5,g=lG_[k]*127.5,b=lB[k]*127.5;lBuf[o]=r>255?255:r;lBuf[o+1]=g>255?255:g;lBuf[o+2]=b>255?255:b;lBuf[o+3]=255}}
  lX=X0;lY=Y0;lS=s;lWn=w;lHn=h;
}

/* ---- colouring one chunk: 64 x 64 texels into cb ---- */
const cb=new Uint32Array(CS*CS),cbU8=new Uint8Array(cb.buffer),colD=new Uint8Array(CS),emR=new Float32Array(LC*LC),emG=new Float32Array(LC*LC),emB=new Float32Array(LC*LC),ocN=new Uint16Array(LC*LC);
const MMW=W>>3,MMH=H>>3,mmC=mk(MMW,MMH),mmx=mmC.getContext('2d'),mmI=mmx.createImageData(8,8),mmB=new Uint32Array(mmI.data.buffer);
const tex=(c,a)=>(c&0xffffff)|(a<<24);
function colorChunk(c){
  const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB,hv=heatView,amb=cAmb[c];ocN.fill(0);emR.fill(0);emG.fill(0);emB.fill(0);let any=0,emi=0;
  for(let k=0;k<CS;k++){let d=0;if(y0>0){let i=((y0-1)<<WB)+x0+k;const t=type[i];if(t&&isOpaq[t]){const liq=mState[t]===LIQUID,m=liq?28:7;while(d<m&&i>=0&&(liq?mState[type[i]]===LIQUID:type[i]===t)){d++;i-=W}}}colD[k]=d}
  for(let r=0;r<CS;r++){const y=y0+r;let i=(y<<WB)+x0,o=r<<CB;
    for(let k=0;k<CS;k++,i++,o++){const t=type[i],x=x0+k;
      if(t===0){colD[k]=0;let v=0;if(hv){const T=temp[i];if(T>amb+3||T<amb-3)v=tex(heatCol(T),K_GAS|12)}cb[o]=v;continue}
      any=1;if(!vivDone[t])vivid(t);
      const st=mState[t];
      if(hv){cb[o]=tex(heatCol(temp[i]),st===GAS||st===FIRE?K_GAS|22:K_SOL);continue}
      let c0,kd,e=0;const T=temp[i];
      if(st===GAS){colD[k]=0;
        c0=gCol[t];let a=mAlpha[t]*31;const gc=mGlowCol[t];kd=K_GAS;
        if(t===SMOKE&&life[i]>0)a*=Math.min(1,life[i]/120);
        if(gc&&life[i]>0){c0=mix(c0,gc,Math.min(1,life[i]/8));a=20;kd=K_FIRE}
        if(mGlow[t]>0){c0=mix(c0,0xffffffff,mGlow[t]*0.3*jr());a=Math.max(a,22);kd=K_FIRE}
        if(T>460){const q=Math.min(699,((T-400)/10)|0);c0=mix(c0,BB[q],Math.min(1,(T-460)/700));if(T>600){kd=K_FIRE;a=Math.min(31,8+(T-600)*0.012)}}
        if(elec[i]&&!safeMode){c0=SPARK;kd=K_FIRE;a=31}
        e=a|0;cb[o]=tex(c0,kd|(e>31?31:e));
      }else if(st===FIRE){colD[k]=0;
        const a=aux[i],l=life[i];let q=(((vx[i]>T?vx[i]:T)-400)/10+((a&16)?40:0))|0;q=q<0?0:q>699?699:q;c0=BB[q];if(a&15)c0=mix(c0,FLPK[a&15],0.6);
        e=26;if(l<8&&!(a&64))e=7+l*2;if(a&64)e=31;kd=K_FIRE;cb[o]=tex(c0,K_FIRE|e);
      }else{
        c0=mCol[t*4+(shade[i]&3)];kd=KIND[t];const upT=y>0?type[i-W]:0,upS=mState[upT];
        if(st===LIQUID){const d=colD[k]=upS===LIQUID?Math.min(60,colD[k]+1):0;c0=scaleC(c0,1.06-Math.min(0.45,d*0.014))}
        else{const d=colD[k]=upT===t?Math.min(9,colD[k]+1):0;let f=d<7?1.08-d*0.014:0.98;
          if(kd===K_MET&&!(flags[i]&LOOSE)){const band=((x-y+8192)%22);f+=band<3?0.16:band<6?0.06:0}
          f*=1+((((shade[i]>>2)&31)-16)*0.0035);c0=scaleC(c0,f)}
        if(T>460){const q=Math.min(699,((T-400)/10)|0),f=Math.min(1,(T-460)/650);c0=mix(c0,BB[q],t===LAVA?f*0.3:f);if(f>0.2)e=6+f*(t===LAVA?15:22)}
        if(flags[i]&BURN){if(life[i]&&(st===SOLID||st===POWDER)&&!mPlant[t])c0=mix(c0,0xff0d0d0d,life[i]*0.006);if(flags[i]&8)c0=mix(c0,BB[Math.min(699,Math.max(0,((T-300)/10)|0))],safeMode?0.5:0.4+rnd()*0.25);else c0=mix(c0,FLPK[mTint[t]],safeMode?0.55:0.35+rnd()*0.4);e=22}
        if(mGlow[t]>0){c0=mix(c0,0xffffffff,mGlow[t]*0.25);e=Math.max(e,8+mGlow[t]*20)}
        const gc=mGlowCol[t],bh=mBeh[t];
        if(gc&&life[i]>0&&bh===B_LAMP){c0=safeMode?mix(c0,gc,0.6):gc;e=31}
        if(bh===B_REP||bh===B_NOT||bh===B_ACC){if(((x+y)&1)===0)c0=mix(c0,0xff000000,0.25);if(life[i]>0&&bh===B_REP&&!safeMode)c0=mix(c0,SPARK,0.5);
          if(bh===B_ACC){const d=aux[i]&3,along=d&1?y:x,ph=((along+(d>=2?frame:-frame)*0.5)%6+6)%6;if(ph<1.5)c0=mix(c0,0xffffe0a0,0.35);if(life[i]>0&&!safeMode){c0=mix(c0,0xffffb0ff,0.6);e=26}}}
        if(t===WHEEL){if((x+y)&1)c0=scaleC(c0,1.7)}
        else if(mMech[t]||mDirM[t]){const on=life[i]>0||t===BOOST;if(((x+y)&1)===0)c0=mix(c0,0xff000000,0.16);
          if(mDirM[t]){const d=aux[i]&3,along=d&1?y:x,sg=d>=2?1:-1,ph=(((along+sg*(on&&!safeMode?(frame>>2):0))%5)+5)%5;if(ph<1)c0=mix(c0,0xffffffff,0.25)}
          else if(on&&!safeMode&&((x+y+(frame>>3))&3)===0)c0=mix(c0,0xffffffff,0.18);
          if(on&&bh===B_ENG)c0=mix(c0,ENGHOT,0.22)}
        if(elec[i]&&!safeMode){c0=SPARK;e=31}
        e=e>31?31:e|0;cb[o]=tex(c0,kd|e);
        ocN[(r>>2)*LC+(k>>2)]+=st===LIQUID?6:kd===K_PLANT?8:16;
      }
      if(e>0&&kd!==K_GAS){const l=(r>>2)*LC+(k>>2),w=e*(kd===K_FIRE?0.0023:0.0032);emR[l]+=(c0&255)*w;emG[l]+=((c0>>8)&255)*w;emB[l]+=((c0>>16)&255)*w;emi=1}
    }}
  if(pressView&&cP[c])for(let r=0;r<CS;r++)for(let k=0;k<CS;k++){const p=PR[((y0+r)<<WB)+x0+k];if(p>0.05)cb[(r<<CB)+k]=tex(mix(0xffffd040,0xffff40c0,Math.min(1,p/8)),K_GAS|Math.min(28,8+p*3))}
  // coarse light grid
  for(let r=0;r<LC;r++){let j=((y0>>2)+r)*LW+(x0>>2);for(let k=0;k<LC;k++,j++){const l=r*LC+k;lOcc[j]=Math.min(255,ocN[l]);const e=j*3;if(emi){const m=v=>v>255?255:v;lEm[e]=m(emR[l]*14);lEm[e+1]=m(emG[l]*14);lEm[e+2]=m(emB[l]*14)}else{lEm[e]=lEm[e+1]=lEm[e+2]=0}}}
  // mini map: one sample per 8 x 8 cells
  for(let r=0;r<8;r++)for(let k=0;k<8;k++){const p=cb[((r*8+4)<<CB)+k*8+4],x=x0+k*8,y=y0+r*8,kd=(p>>>29);mmB[r*8+k]=kd===0||kd===5?(y<surfY[x]?0xff4a3a2c:0xff120e0c):0xff000000|(p&0xffffff)}
  mmx.putImageData(mmI,x0>>3,y0>>3);
  cDirty[c]=0;return any;
}

/* ---- shaders ---- */
const GLSL=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
float hs(ivec2 p){uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u;n=(n^(n>>15u))*2246822519u;n^=n>>13u;return float(n&0xffffffu)/16777215.;}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+ivec2(1,0)),f.x),mix(hs(i+ivec2(0,1)),hs(i+ivec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+17.)*.28+vn(p*4.1+31.)*.15+vn(p*8.3+5.)*.07;}
`;
const VS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS_BG=GLSL+`
uniform vec2 uCam,uRes,uMid2;uniform float uPx,uTime,uH;uniform vec3 uSkyT,uSkyL,uHaze,uFar,uMid,uNear,uCave;uniform vec4 uHill;uniform float uTree;uniform sampler2D tSurf;
out vec4 o;
float f1(float x){return vn(vec2(x,3.5))*.6+vn(vec2(x*2.1,9.5))*.27+vn(vec2(x*4.7,21.5))*.13;}
float hill(float x,float sd){float a=f1(x+sd),b=1.-abs(2.*f1(x*.9+sd*3.1)-1.);float v=mix(a,b*b*1.1,uHill.y);float q=v*5.;float m=(floor(q)+smoothstep(.0,.3,fract(q)))/5.;return mix(v,m,uHill.z);}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec2 w=uCam+fc/uPx;
  int xi=clamp(int(floor(w.x)),0,textureSize(tSurf,0).x-2);float sy=mix(texelFetch(tSurf,ivec2(xi,0),0).r,texelFetch(tSurf,ivec2(xi+1,0),0).r,fract(w.x));
  float d=w.y-sy;float cave=smoothstep(1.,6.,d+(vn(w*.35)-.5)*2.);
  vec3 sky=vec3(0.),wall=vec3(0.);
  if(cave<1.){
    vec2 p=(fc-.5*uRes)/uRes.y;p.y=-p.y;float dy=(uMid2.y-620.)*.00042;
    float hz=-.13+dy*.5;
    sky=mix(uSkyL,uSkyT,smoothstep(-.12,.62,p.y-hz));
    vec2 sp=p-vec2(.42,.27+dy*.2);float sd=length(sp);sky+=vec3(1.,.86,.62)*(.42*exp(-sd*9.)+.16*exp(-sd*2.2));sky=mix(sky,vec3(1.,1.,.95),smoothstep(.040,.036,sd));
    for(int k=0;k<2;k++){float fk=float(k);vec2 q=vec2(p.x*(1.25+fk*.9)+uMid2.x*(.00005+fk*.00006)+uTime*(.004+fk*.003)+fk*7.,(p.y-dy*.3)*(2.3+fk*1.5)+fk*3.);
      q+=.16*vec2(fbm(q*3.1+3.),fbm(q*3.3+8.));float n=fbm(q*2.)+.09*(vn(q*31.)-.5)+.05*(vn(q*63.)-.5);float c=smoothstep(.53,.70,n)*smoothstep(-.06,.2,p.y-hz)*(.92-.35*fk);if(c<=0.)continue;
      float up=fbm(q*2.+vec2(-.09,.17));float lit=clamp((n-up)*3.4+.55,0.,1.);sky=mix(sky,mix(mix(uSkyL,uSkyT,.35)*.86,vec3(1.,.99,.97),.3+.7*lit),c);}
    float par[3]=float[3](.00012,.00027,.00052);float bs[3]=float[3](.02,-.07,-.19);float am[3]=float[3](.40,.26,.15);float fr[3]=float[3](1.7,2.6,4.2);
    vec3 cl[3]=vec3[3](uFar,uMid,uNear);
    for(int k=0;k<3;k++){float fk=float(k);float X=p.x*fr[k]+uMid2.x*par[k]*fr[k]*1.6,sd=11.+fk*23.7;float h=hill(X,sd)+(vn(vec2(X*19.,fk))-.5)*.035*(uHill.y+.25*uHill.z);
      float top=bs[k]+dy*(.55+fk*.45)+h*am[k]*uHill.x;vec3 c=cl[k];float hit=0.;float hz2=.5-fk*.19;
      if(k>0&&uTree>.02){// rows of trees down the slope, nearest row in front
        float sz=k==1?.017:.036,fq=k==1?74.:33.;if(p.y>top+sz*1.3)continue;
        for(int r=6;r>=0;r--){float fr2=float(r);float tx=X*fq*(1.+fr2*.06)/fr[k]*2.2+fr2*3.7;float id=floor(tx),q=(fract(tx)-.5)*2.;float hh=hs(ivec2(int(id)+r*331,k*77+r));
          float ht=sz*(.55+.75*hh)*min(1.,uTree+.25*hh);float sh=mix(1.-abs(q),sqrt(max(0.,1.-q*q)),step(1.,uTree*.9+hh*.45));float gap=step(hh,.35+uTree*.75);
          float ty=top-fr2*sz*.62+ht*sh*gap;float al=smoothstep(-.0011,.0011,ty-p.y);if(al<=0.)continue;
          float dp=(ty-p.y)/sz;vec3 t=c*(.72+.5*hs(ivec2(int(id)*7+r,k+9)))*(1.12-.34*clamp(dp,0.,1.3)+.16*q*-1.)*(.92+.2*vn(vec2(tx*5.,p.y*160.)));
          t=mix(t,uHaze,clamp(hz2*(1.-fr2*.05)+.10*clamp(dp*.3,0.,1.),0.,.9));sky=mix(sky,t,al);hit=max(hit,al*step(1.,fr2));}
        float a=smoothstep(-.0012,.0012,top-6.*sz*.62-p.y);if(a>0.){float n=fbm(vec2(X*9.,p.y*40.));vec3 t=mix(c*(.62+.55*n),uHaze,clamp(hz2+.18*smoothstep(0.,.3,top-p.y),0.,.9));sky=mix(sky,t,a);}
      }else{float a=smoothstep(-.0012,.0012,top-p.y);if(a<=0.)continue;
        float dp=top-p.y;vec2 q=vec2(X*5.,p.y*11.+h*4.);float n=fbm(q),n2=fbm(q+vec2(.12,.05));float face=clamp((n-n2)*7.*(.35+uHill.y)+(hill(X+.02,sd)-h)*6.,-.5,.5);
        c*=1.+face*.85+(n-.5)*.35;
        c*=1.+uHill.z*(.22*sin(p.y*150.+n*5.)+.12*sin(p.y*61.));
        if(uHill.w>0.)c=mix(c,vec3(.95,.97,1.)*(.86+face*.5),uHill.w*smoothstep(.40,.56,h-dp*1.5+(n-.5)*.35)*(k==2?.5:1.));
        c=mix(c,uHaze,clamp(hz2+.35*smoothstep(0.,.32,dp),0.,.92));sky=mix(sky,c,a);}
    }
  }
  if(cave>0.){vec2 q=w-uMid2*.1;float n=fbm(q*.055);float m=fbm(q*.21+4.);float dep=clamp((w.y-sy)/1300.,0.,1.);
    vec3 b=mix(uCave,mix(vec3(.17,.17,.21),vec3(.26,.12,.09),smoothstep(.45,1.,dep)),smoothstep(.02,.3,dep));
    float ledge=smoothstep(.46,.5,n)-smoothstep(.5,.62,n)*.6;wall=b*(.42+.5*m+.28*n)*(1.-.35*ledge);wall*=.86+.2*vn(vec2(q.x*.05,q.y*.45+n*5.));}
  o=vec4(mix(sky,wall,cave),cave);
}`;
const FS_GLOW=GLSL+`
uniform sampler2D tCell;uniform vec2 uCam,uRes;uniform float uPx;out vec4 o;
void main(){vec2 w=uCam+vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uPx;vec3 s=vec3(0.);ivec2 sz=textureSize(tCell,0);
  for(int k=0;k<4;k++){vec2 q=w+(vec2(k&1,k>>1)-.5)*.5/uPx;ivec2 p=ivec2(floor(q));if(p.x<0||p.y<0||p.x>=sz.x||p.y>=sz.y)continue;vec4 c=texelFetch(tCell,p,0);int a=int(c.a*255.+.5),kd=a>>5;if(kd!=5)s+=c.rgb*float(a&31)/31.*(kd==6?.75:1.);}
  o=vec4(s*.25,1.);}`;
const FS_BLUR=GLSL+`
uniform sampler2D tSrc;uniform vec2 uDir;uniform vec2 uRes;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 s=texture(tSrc,u).rgb*.196;s+=(texture(tSrc,u+uDir*1.411).rgb+texture(tSrc,u-uDir*1.411).rgb)*.297;s+=(texture(tSrc,u+uDir*3.294).rgb+texture(tSrc,u-uDir*3.294).rgb)*.094;s+=(texture(tSrc,u+uDir*5.18).rgb+texture(tSrc,u-uDir*5.18).rgb)*.011;o=vec4(s,1.);}`;
const FS_MAIN=GLSL+`
uniform sampler2D tCell,tLight,tBg,tG0,tG1,tSpr;uniform float uSprOn;uniform vec2 uCam,uRes;uniform float uPx,uTime,uAmb,uGlow,uFlat,uDet;uniform vec4 uLR;uniform vec4 uFl[8];uniform int uFn;
out vec4 o;
ivec2 SZ;
vec4 cell(ivec2 p){return texelFetch(tCell,clamp(p,ivec2(0),SZ-1),0);}
vec3 light(vec2 w){return texture(tLight,(w*uLR.z-uLR.xy)*uLR.w).rgb*2.;}
bool isS(int k){return k==1||k==2||k==3||k==7;}
void main(){
  SZ=textureSize(tCell,0);
  vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),w=uCam+fc/uPx,uv=gl_FragCoord.xy/uRes;vec3 add=vec3(0.);
  for(int k=0;k<uFn;k++){vec2 d=w-uFl[k].xy;float r=length(d),R=uFl[k].z,a=abs(uFl[k].w);float ring=exp(-pow((r-R*1.05)/(R*.09+.6),2.));w-=d/max(r,.01)*ring*a*min(2.5,R*.1);
    vec3 c=uFl[k].w<0.?vec3(.55,1.,.45):vec3(1.,.58,.2);float g=max(0.,1.-r/R);add+=(mix(c,vec3(1.,.96,.86),g)*g*g*1.5+c*ring*.22)*a;}
  vec4 bg=texture(tBg,uv);vec3 L=light(w);vec3 Lm=uAmb+(1.-uAmb)*L;vec3 col=mix(bg.rgb,bg.rgb*(uAmb*.75+L*.62),bg.a);
  if(uFlat>.5)col=vec3(.03);
  if(w.x<0.||w.x>=float(SZ.x)||w.y>=float(SZ.y)){o=vec4(w.y>=float(SZ.y)?vec3(.02):col*.35,1.);return;}
  vec3 glow=(texture(tG0,uv).rgb*.75+texture(tG1,uv).rgb*1.15)*uGlow;
  if(w.y<0.){o=vec4(col+glow+add,1.);return;}
  if(uPx<1.6){// far view: average the cells under the pixel
    int n=uPx<.3?4:uPx<.6?3:2;vec3 s=vec3(0.);
    for(int a=0;a<n;a++)for(int b=0;b<n;b++){vec2 q=w+(vec2(a,b)+.5)/float(n)/uPx-.5/uPx;vec4 c=cell(ivec2(floor(q)));int m=int(c.a*255.+.5),k=m>>5;float e=float(m&31)/31.;
      if(k==0)s+=col;else if(k==5)s+=mix(col,c.rgb*Lm,e);else if(k==6)s+=col+c.rgb*e;else if(k==4)s+=mix(col,c.rgb*Lm,.88)+c.rgb*e*.6;else s+=uFlat>.5?c.rgb:c.rgb*Lm+c.rgb*e*.6;}
    col=s/float(n*n);
  }else{
    vec2 g=w-.5;ivec2 b=ivec2(floor(w));vec2 f=w-vec2(b)-.5;
    // 3 x 3 cells around the pixel, weighted by a smooth curve: outlines come out round, not stepped
    vec3 bx=vec3(.5*(.5-f.x)*(.5-f.x),.75-f.x*f.x,.5*(.5+f.x)*(.5+f.x)),by=vec3(.5*(.5-f.y)*(.5-f.y),.75-f.y*f.y,.5*(.5+f.y)*(.5+f.y));
    float aa=clamp(.7/uPx,.02,.3),sS=0.,gA=0.,fA=0.,ws=0.,es=0.;vec3 cS=vec3(0.),cG=vec3(0.),cF=vec3(0.);int kn=0;float bw=-1.;vec2 gr=vec2(0.);
    for(int y=0;y<3;y++)for(int x=0;x<3;x++){vec4 c=cell(b+ivec2(x-1,y-1));int a=int(c.a*255.+.5),kd=a>>5;if(kd==0)continue;float e=float(a&31)/31.,q=bx[x]*by[y];
      if(isS(kd)){sS+=q;gr+=vec2(x-1,y-1)*q;float r=q*q*q+1e-6;cS+=c.rgb*r;es+=e*r;ws+=r;if(q>bw){bw=q;kn=kd;}}
      else if(kd==5){gA+=q*e;cG+=c.rgb*q*e;}else if(kd==6){fA+=q*e;cF+=c.rgb*q*e;}}
    // liquid: looked up with a gentle wave so the surface moves
    vec2 gl=g+vec2(sin(w.y*.7+uTime*1.3)*.05,sin(w.x*.31+uTime*1.9)*.16+sin(w.x*.83-uTime*2.7)*.07);ivec2 lb=ivec2(floor(gl));vec2 lf=gl-vec2(lb);
    float lA=0.,lW=0.,lE=0.,lT=0.;vec3 cL=vec3(0.);
    for(int k=0;k<4;k++){ivec2 of=ivec2(k&1,k>>1);vec4 c=cell(lb+of);int a=int(c.a*255.+.5),kd=a>>5;float q=(of.x==1?lf.x:1.-lf.x)*(of.y==1?lf.y:1.-lf.y);
      if(kd==4){lA+=q;lW+=q;cL+=c.rgb*q;lE+=float(a&31)/31.*q;if(of.y==0)lT+=q;}else if(isS(kd)){lA+=q;}}
    if(lW>.001){float a=smoothstep(.5-aa,.5+aa,lA)*step(.02,lW);cL/=lW;lE/=lW;
      if(a>0.){float n=vn(w*vec2(.22,.5)+vec2(uTime*.55,uTime*.21))*vn(w*vec2(.31,.42)-vec2(uTime*.4,-uTime*.3));vec3 back=texture(tBg,uv+vec2(sin(w.y*.6+uTime*1.7),cos(w.x*.5+uTime*1.4))*.003).rgb*mix(vec3(1.),uAmb*.75+L*.62,bg.a);
        vec3 q;if(lE>.12){float m=fbm(w*.23+vec2(uTime*.12,-uTime*.07));q=cL*(.45+1.1*m)*(.35+1.35*lE)+vec3(1.,.5,.12)*pow(m,3.)*lE;}
        else{q=mix(back*cL*1.6,cL*Lm,.74)*(1.+.7*smoothstep(.22,.6,n)*L)+cL*lE;float sf=smoothstep(.98,.55,lA)*step(lT,.55);q+=(vec3(.75,.85,.92)*L)*sf*.42;}
        col=mix(col,q,a);}}
    if(sS>.001){float th=.43,a=smoothstep(th-aa,th+aa,sS);
      if(a>0.){vec3 c=cS/ws;float e=es/ws;
        if(uFlat<.5){
          float rim=smoothstep(.98,.5,sS);float lit=dot(gr,vec2(.33,.94))*2.2;
          float dt=uDet;
          if(kn==1){float n=vn(w*2.7)*.6+vn(w*6.1+9.)*.4;c*=1.+(n-.5)*.42*dt;c+=step(.93,hs(ivec2(floor(w*3.))))*.1*dt;}
          else if(kn==2){float n=fbm(w*.62)-.5,m=vn(w*2.3+3.)-.5;float cr=smoothstep(.035,.0,abs(vn(w*.34+11.)-.5));c*=1.+(n*.55+m*.26)*dt-cr*.07*dt;}
          else if(kn==3){float n=vn(vec2(w.x*.35,w.y*5.))-.5;float sp=pow(max(0.,sin((w.x-w.y)*.29)),14.);c*=1.+n*.22*dt;c+=sp*.16*dt*L;}
          else{float n=vn(w*1.4)*.6+vn(w*3.7+5.)*.4;c*=1.+(n-.5)*.6*dt;}
          c*=1.+rim*clamp(lit,-.7,.9)*.62;
          c=c*Lm+c*e*(1.1+.25*sin(uTime*5.+w.x*.7+w.y*.4)*step(.3,e)*uGlow);
        }
        col=mix(col,c,a);}}
    if(gA>.002){float n=.72+.56*fbm(w*.16+vec2(uTime*.12,uTime*.2));vec3 c=cG/gA;col=mix(col,uFlat>.5?c:c*Lm,clamp(gA*n,0.,.93));}
    if(fA>.002){vec3 c=cF/fA;float n=.75+.5*vn(w*vec2(.7,.4)+vec2(0.,uTime*5.));float q=clamp(fA*n*1.5,0.,1.);col=mix(col,c*1.25,q*.85)+c*q*.35;}
  }
  if(uSprOn>.5){vec4 sp=texture(tSpr,uv);if(sp.a>.003){vec3 lit=uFlat>.5?vec3(1.):max(Lm,vec3(.34));col=col*(1.-sp.a)+sp.rgb*lit;}}
  if(uFlat<.5){col+=glow;col+=add;vec2 v=uv-.5;col*=1.-dot(v,v)*.32;float mx=max(col.r,max(col.g,col.b));if(mx>1.)col=mix(col/mx,vec3(1.),clamp((mx-1.)*.45,0.,.85));}
  col+=(hs(ivec2(gl_FragCoord.xy))-.5)/255.;o=vec4(col,1.);
}`;

/* soft round or stretched dots and lines, many at once */
const VS_FX=`#version 300 es
precision highp float;layout(location=0) in vec4 aP;layout(location=1) in float aW;layout(location=2) in vec4 aC;uniform vec2 uCam,uV;out vec2 q;out vec4 c;flat out float len;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 d=aP.zw;float L=length(d),r=aW*.5;vec2 u=L>.001?d/L:vec2(1.,0.),n=vec2(-u.y,u.x);float s=mix(-r,L+r,k.x),t=mix(-r,r,k.y);vec2 w=aP.xy+u*s+n*t;q=vec2(s,t)/r;len=L/r;c=aC;vec2 z=(w-uCam)/uV*2.-1.;gl_Position=vec4(z.x,-z.y,0.,1.);}`;
const FS_FX=`#version 300 es
precision highp float;in vec2 q;in vec4 c;flat in float len;uniform float uAdd;out vec4 o;
void main(){float x=q.x<0.?q.x:max(0.,q.x-len);float d=length(vec2(x,q.y));if(d>=1.)discard;float a=1.-d;a=uAdd>.5?a*a*(1.+a):smoothstep(0.,.75,a);if(len>0.)a*=mix(1.,1.-clamp(q.x/len,0.,1.)*.85,.8);o=vec4(c.rgb*c.a*a,uAdd>.5?0.:c.a*a);}`;

/* ---- GPU set-up ---- */
let fxVA=null,noVA=null,fxVB=null,sprT=null,gl=null,P={},TX={},FB={},glDead=false,softGL=false; // softGL: no graphics card, the processor draws
function glInit(){
  gl=cv.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance',desynchronized:true});if(!gl)return false;
  {const x=gl.getExtension('WEBGL_debug_renderer_info');softGL=/swiftshader|llvmpipe|software|basic render/i.test(x?gl.getParameter(x.UNMASKED_RENDERER_WEBGL):'')}
  tqx=gl.getExtension('EXT_disjoint_timer_query_webgl2');tq=null;tqBusy=false;
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<W){gl=null;return false}
  const sh=(k,s)=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error('Shader: '+gl.getShaderInfoLog(o));return o};
  const prog=(f,v)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v||VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;for(let k=0;k<n;k++){const a=gl.getActiveUniform(p,k).name.replace('[0]','');u[a]=gl.getUniformLocation(p,a)}return{p,u}};
  P={bg:prog(FS_BG),glow:prog(FS_GLOW),blur:prog(FS_BLUR),main:prog(FS_MAIN),fx:prog(FS_FX,VS_FX)};
  fxVA=gl.createVertexArray();fxVB=gl.createBuffer();gl.bindVertexArray(fxVA);gl.bindBuffer(gl.ARRAY_BUFFER,fxVB);gl.bufferData(gl.ARRAY_BUFFER,fxA.byteLength,gl.DYNAMIC_DRAW);
  for(const [l,n,o] of [[0,4,0],[1,1,16],[2,4,20]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,FXS*4,o);gl.vertexAttribDivisor(l,1)}
  noVA=gl.createVertexArray();gl.bindVertexArray(noVA);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  const t2=(w,h,ifmt,lin)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,ifmt,w,h);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,lin?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_MAG_FILTER,lin?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
  sprT=null;TX={cell:t2(W,H,gl.RGBA8,false),light:t2(LT,LT,gl.RGBA8,true),surf:t2(W,1,gl.R32F,false),t2};FB={};cDirty.fill(1);surfDirty=true;
  return true;
}
let surfDirty=true;
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();glDead=true});
cv.addEventListener('webglcontextrestored',()=>{glDead=false;try{glInit();fit()}catch(e){glDead=true}});
function target(name,w,h){let f=FB[name];if(f&&f.w===w&&f.h===h)return f;if(f){gl.deleteTexture(f.t);gl.deleteFramebuffer(f.f)}const t=TX.t2(w,h,gl.RGBA8,true),fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return FB[name]={t,f:fb,w,h}}

/* ---- fitting the picture to the window ---- */
/* Quality sets the target size of the picture. drs (dynamic resolution) shrinks it a little when the graphics card
   cannot keep up with 120 frames a second, and grows it back when there is room. */
let drs=1,gpuMs=0,cpuMs=0,paceN=0;
const QPIX={fast:1280*720,qhd:2560*1440,uhd:3840*2160};
function fit(){
  const r=cv.parentElement.getBoundingClientRect();const cx=VX+viewW()/2,cy=VY+viewH()/2;CSSW=Math.max(200,r.width);CSSH=Math.max(120,r.height);
  const dpr=window.devicePixelRatio||1;let s=quality==='high'?Math.min(3,dpr):Math.sqrt(QPIX[quality]/(CSSW*CSSH));
  s=Math.min(s,4)*drs;const mp=CSSW*CSSH*s*s;if(mp>9.2e6)s*=Math.sqrt(9.2e6/mp);if(softGL&&!window.__fullres)s=Math.min(s,0.5);
  cv.width=Math.round(CSSW*s);cv.height=Math.round(CSSH*s);DPX=cv.width/CSSW;OS=Math.max(1,Math.min(2,dpr));ov.width=Math.round(CSSW*OS);ov.height=Math.round(CSSH*OS);
  lookAt(cx,cy);
}
/* measures the graphics card where the browser allows it */
let tq=null,tqx=null,tqBusy=false;
function gpuBegin(){if(!tqx||tqBusy)return false;if(!tq)tq=gl.createQuery();gl.beginQuery(tqx.TIME_ELAPSED_EXT,tq);return true}
function gpuEnd(){gl.endQuery(tqx.TIME_ELAPSED_EXT);tqBusy=true}
function gpuRead(){if(!tqBusy)return;if(gl.getQueryParameter(tq,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(tqx.GPU_DISJOINT_EXT)){const v=gl.getQueryParameter(tq,gl.QUERY_RESULT)/1e6;gpuMs=gpuMs?gpuMs*0.9+v*0.1:v}tqBusy=false}}
/* twice a second: keep the picture inside the time a 120 Hz frame has */
function paceTick(){
  if(softGL||document.hidden||genBusy())return;
  if(gpuMs>0){if(gpuMs>6.4){if(++paceN>=2&&drs>0.6){paceN=0;drs=Math.max(0.6,drs*Math.max(0.85,Math.sqrt(5.6/gpuMs)));fit()}}else if(gpuMs<4.4&&drs<1){if(++paceN>=6){paceN=0;drs=Math.min(1,drs*1.07);fit()}}else paceN=0}
  else if(fps<50){if(++paceN>=4&&drs>0.6){paceN=0;drs=Math.max(0.6,drs*0.88);fit()}}else paceN=0;
}
function onQuality(){drs=1;gpuMs=0;fit()}
window.addEventListener('resize',fit);
try{glInit()}catch(e){console.error(e);gl=null}

/* ---- sprites: walkers, units and rays are drawn as cells over the chunk colours ---- */
let spN=0;const SPM=1<<17,spI=new Int32Array(SPM),spC=new Uint32Array(SPM),spX=new Int32Array(SPM),spH=new Int32Array(NC).fill(-1),spT=new Int32Array(NC).fill(-1);let spL=[],spP=[];
function put(x,y,c,g){putK(x,y,tex(c,g?K_SOL|20:K_SOL))}
function putK(x,y,v){if(x<0||y<0||x>=W||y>=H||spN>=SPM)return;const c=((y>>CB)<<CWB)|(x>>CB);if((x>>CB)<nvX0||(x>>CB)>nvX1||(y>>CB)<nvY0||(y>>CB)>nvY1)return;const k=spN++;spI[k]=((y&CM)<<CB)|(x&CM);spC[k]=v;spX[k]=-1;if(spH[c]<0){spH[c]=k;spL.push(c)}else spX[spT[c]]=k;spT[c]=k}
function collectSprites(){
  for(const c of spL)spH[c]=-1;const o=spP;spP=spL;spL=o;spL.length=0;spN=0;
  for(const c of spP)cDirty[c]=1;
  for(const n of npcs)drawNPC(n);
  drawUnits();
  for(let p=0;p<pn;p++){const x=px[p]|0,y=py[p]|0,k=pk[p];let c=k===3?BULL:k===2?PROT:k?NEUT:GAMMA;
    if(k===2||k===3){const sp=Math.hypot(pvx[p],pvy[p]);if(sp>9)c=mix(c,0xffffffff,Math.min(0.8,(sp-9)/6));const n=Math.min(5,sp|0);for(let s=1;s<=n;s++)putK((px[p]-pvx[p]/sp*s)|0,(py[p]-pvy[p]/sp*s)|0,tex(c,K_FIRE|Math.max(4,24-s*4)))}
    putK(x,y,tex(c,K_FIRE|31))}
}
let upN=0;
function sendChunks(){
  let n=0;const t0=performance.now();upN=0;
  const one=c=>{colorChunk(c);for(let k=spH[c];k>=0;k=spX[k])cb[spI[k]]=spC[k];if(gl){gl.texSubImage2D(gl.TEXTURE_2D,0,(c&(CW-1))<<CB,(c>>CWB)<<CB,CS,CS,gl.RGBA,gl.UNSIGNED_BYTE,cbU8)}upN++};
  for(let cy=nvY0;cy<=nvY1;cy++)for(let cx=nvX0;cx<=nvX1;cx++){const c=cy*CW+cx;if(cT[c]||cDirty[c]||spH[c]>=0||(pressView&&cP[c])){one(c);if((++n&15)===0&&performance.now()-t0>14)return}}
  // spare time: colour the rest of the map, so travelling and the mini map are ready
  for(let k=0;k<NC&&performance.now()-t0<3.5;k++){idleC=(idleC+1)%NC;if(cDirty[idleC])one(idleC)}
}
let idleC=0;

/* ---- background colours, blended where biomes meet ---- */
const KINDP={forest:[1,.25,0,0,1],plains:[.62,.05,0,0,.45],desert:[.6,.12,0,0,0],snow:[1.35,.95,0,1,.6],jungle:[1.1,.35,0,0,1.25],canyon:[1.15,.3,.95,0,0],volcano:[1.4,.85,0,0,0],mushroom:[.95,.1,0,0,.8],ocean:[.3,.05,0,0,0]};
const BGK=['skyTop','skyLow','haze','far','mid','near','cave'],bgV={},DEFBG={skyTop:'#2f6fc0',skyLow:'#b9d9ee',haze:'#a9c6da',far:'#6f8fa8',mid:'#4f7a5c',near:'#2f5638',cave:'#3a2c20',kind:'forest'};
function bgBlend(x){const L=typeof BIOMES!=='undefined'&&BIOMES.length?BIOMES:[{x0:0,x1:W,bg:DEFBG}];const out={hill:[0,0,0,0],tree:0};for(const k of BGK)out[k]=[0,0,0];let ws=0;const R=260;
  for(const b of L){const w=Math.max(0,Math.min(1,(x-b.x0+R)/(2*R)))*Math.max(0,Math.min(1,(b.x1+R-x)/(2*R)));if(w<=0)continue;ws+=w;const g=b.bg||DEFBG,p=KINDP[g.kind]||KINDP.forest;
    for(const k of BGK){const c=bgV[g[k]]||(bgV[g[k]]=hexRGB(g[k]||DEFBG[k]).map(v=>v/255));for(let q=0;q<3;q++)out[k][q]+=c[q]*w}for(let q=0;q<4;q++)out.hill[q]+=p[q]*w;out.tree+=p[4]*w}
  if(ws>0){for(const k of BGK)for(let q=0;q<3;q++)out[k][q]/=ws;for(let q=0;q<4;q++)out.hill[q]/=ws;out.tree/=ws}return out}

/* ---- smooth sprites: a canvas over the view, in cells, lit like the world ---- */
const spc=mk(4,4),sg=spc.getContext('2d');let sprUsed=false;
function drawSprites(){
  const w=cv.width,h=cv.height;if(spc.width!==w||spc.height!==h){spc.width=w;spc.height=h}else{sg.setTransform(1,0,0,1,0,0);sg.clearRect(0,0,w,h)}
  const k=w/viewW();sg.setTransform(k,0,0,k,-CX0*k,-CY0*k);sg.lineCap='round';sg.lineJoin='round';
  hook('back',sg);
  for(const u of units){const K=UK[u.kind];if(!K.draw||u.riding)continue;const b=uBox(u);if(b[1]<CX0-20||b[0]>CX0+viewW()+20||b[3]<CY0-20||b[2]>CY0+viewH()+20)continue;
    sg.save();sg.translate((u.ox-u.x)*(1-RA),(u.oy-u.y)*(1-RA));if(u.hit>2)sg.filter='brightness(1.5)';try{K.draw(sg,u)}catch(e){if(!K.err){K.err=1;console.error(u.kind,e)}}sg.restore()}
  hook('draw',sg);
}
/* additive or plain batch of light effects into the bound target */
function drawFx(add,fb,w,h){const n=add?fxBn:fxAn;if(!n)return;const u=draw(P.fx,fb,w,h);gl.bindVertexArray(fxVA);gl.bindBuffer(gl.ARRAY_BUFFER,fxVB);gl.bufferSubData(gl.ARRAY_BUFFER,0,add?fxB:fxA,0,n*FXS);
  gl.uniform2f(u.uCam,CX0,CY0);gl.uniform2f(u.uV,viewW(),viewH());gl.uniform1f(u.uAdd,add?1:0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);gl.disable(gl.BLEND);gl.bindVertexArray(noVA)}

/* ---- one frame ---- */
let CX0=0,CY0=0; // top left of the picture, with shake
function draw(p,fb,w,h){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.useProgram(p.p);return p.u}
const bindT=(u,k,t)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(u,k)},tri=()=>gl.drawArrays(gl.TRIANGLES,0,3);
let ambLight=0.4;
function render(){
  const rt0=performance.now();
  rc++;if(gl&&glDead)return;
  const sk=G.shake;CX0=VX+(sk?Math.sin(rc*1.9)*sk:0);CY0=VY+(sk?Math.cos(rc*2.3)*sk:0);
  collectSprites();
  if(gl){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,TX.cell)}
  sendChunks();
  if(safeMode)flashes.length=0;
  drawSprites();
  if(gl){gpuRead();const q=gpuBegin();renderGL();if(q)gpuEnd()}else render2D();
  fxAn=fxBn=0;
  for(let k=flashes.length-1;k>=0;k--)if(++flashes[k].t>14)flashes.splice(k,1);
  drawOverlay();
  if(rc%12===0)drawMini();
  cpuMs=cpuMs*0.95+(performance.now()-rt0)*0.05;
}
function renderGL(){
  const t=safeMode?0:performance.now()/1000%3600,w=cv.width,h=cv.height,hv=heatView?1:0;
  if(surfDirty){surfDirty=false;gl.bindTexture(gl.TEXTURE_2D,TX.surf);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,1,gl.RED,gl.FLOAT,Float32Array.from(surfY))}
  if((rc&1)||camGo){solveLight();gl.bindTexture(gl.TEXTURE_2D,TX.light);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,lWn,lHn,gl.RGBA,gl.UNSIGNED_BYTE,lBuf)}
  const bs=quality==='fast'?0.5:Math.min(1,(quality==='uhd'?2560:1600)/w),bw=Math.max(2,Math.round(w*bs)),bh=Math.max(2,Math.round(h*bs)),cx=VX+viewW()/2,cy=VY+viewH()/2;
  if(!hv){const T=target('bg',bw,bh),u=draw(P.bg,T.f,bw,bh),b=bgBlend(cx);gl.uniform2f(u.uCam,CX0,CY0);gl.uniform2f(u.uRes,bw,bh);gl.uniform2f(u.uMid2,cx,cy);gl.uniform1f(u.uPx,PX*bw/CSSW);gl.uniform1f(u.uTime,t);
    gl.uniform3fv(u.uSkyT,b.skyTop);gl.uniform3fv(u.uSkyL,b.skyLow);gl.uniform3fv(u.uHaze,b.haze);gl.uniform3fv(u.uFar,b.far);gl.uniform3fv(u.uMid,b.mid);gl.uniform3fv(u.uNear,b.near);gl.uniform3fv(u.uCave,b.cave);gl.uniform4fv(u.uHill,b.hill);gl.uniform1f(u.uTree,b.tree);bindT(u.tSurf,0,TX.surf);tri()}
  const gs=Math.min(0.25,480/w),gw=Math.max(2,Math.round(w*gs)),gh=Math.max(2,Math.round(h*gs)),g2=Math.max(2,gw>>2),h2=Math.max(2,gh>>2);
  const A=target('g0',gw,gh),A2=target('g0b',gw,gh),B=target('g1',g2,h2),B2=target('g1b',g2,h2);
  {const u=draw(P.glow,A.f,gw,gh);gl.uniform2f(u.uCam,CX0,CY0);gl.uniform2f(u.uRes,gw,gh);gl.uniform1f(u.uPx,PX*gw/CSSW);bindT(u.tCell,0,TX.cell);tri()}
  drawFx(true,A.f,gw,gh);
  const blur=(s,d,dx,dy)=>{const u=draw(P.blur,d.f,d.w,d.h);gl.uniform2f(u.uRes,d.w,d.h);gl.uniform2f(u.uDir,dx/s.w,dy/s.h);bindT(u.tSrc,0,s.t);tri()};
  blur(A,B,1.5,0);blur(B,B2,0,1.3);blur(B2,B,1.6,0);blur(B,B2,0,1.6);blur(A,A2,1,0);blur(A2,A,0,1);
  if(!sprT)sprT=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sprT);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,spc);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  const u=draw(P.main,null,w,h);gl.uniform2f(u.uCam,CX0,CY0);gl.uniform2f(u.uRes,w,h);gl.uniform1f(u.uPx,PX*w/CSSW);gl.uniform1f(u.uTime,t);gl.uniform1f(u.uAmb,ambLight);gl.uniform1f(u.uGlow,glowOn&&!hv?(safeMode?0.5:1):0);gl.uniform1f(u.uFlat,hv);
  gl.uniform1f(u.uDet,Math.max(0,Math.min(1,(PX*w/CSSW-1.6)/4)));gl.uniform4f(u.uLR,lX,lY,1/(LG*lS),1/LT);
  const F=new Float32Array(32),fn=Math.min(8,flashes.length);for(let k=0;k<fn;k++){const f=flashes[flashes.length-1-k];F[k*4]=f.x+0.5;F[k*4+1]=f.y+0.5;F[k*4+2]=f.r*(0.6+f.t/10);F[k*4+3]=(1-f.t/14)*(f.n?-1:1)}
  gl.uniform4fv(u.uFl,F);gl.uniform1i(u.uFn,fn);
  bindT(u.tCell,0,TX.cell);bindT(u.tLight,1,TX.light);bindT(u.tBg,2,FB.bg?FB.bg.t:TX.light);bindT(u.tG0,3,A.t);bindT(u.tG1,4,B2.t);gl.uniform1f(u.uSprOn,1);bindT(u.tSpr,5,sprT);tri();gl.activeTexture(gl.TEXTURE0);drawFx(false,null,w,h);drawFx(true,null,w,h);
}
/* plain picture for browsers without WebGL2 */
let c2=null,o2=null;
function render2D(){if(!c2){c2=cv.getContext('2d');o2=mk(4,4)}const x0=Math.max(0,VX|0),y0=Math.max(0,VY|0),w=Math.min(W-x0,Math.ceil(viewW())+1),h=Math.min(H-y0,Math.ceil(viewH())+1),st=Math.max(1,Math.ceil(Math.sqrt(w*h/1.2e6)));
  const sw=Math.floor(w/st),shh=Math.floor(h/st);o2.width=sw;o2.height=shh;const o=o2.getContext('2d'),im=o.createImageData(sw,shh),b=new Uint32Array(im.data.buffer);
  for(let y=0;y<shh;y++)for(let x=0;x<sw;x++){const i=((y0+y*st)<<WB)+x0+x*st,t=type[i];b[y*sw+x]=t?mCol[t*4+(shade[i]&3)]:(y0+y*st<surfY[x0+x*st]?0xffd9b48a:0xff17120f)}
  o.putImageData(im,0,0);c2.imageSmoothingEnabled=false;c2.fillStyle='#050505';c2.fillRect(0,0,cv.width,cv.height);const k=PX*DPX;c2.drawImage(o2,(x0-VX)*k,(y0-VY)*k,sw*st*k,shh*st*k)}

/* ---- pointer, aim lines, health bars: drawn over the picture ---- */
function drawOverlay(){
  const k=PX*OS/SCX;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ov.width,ov.height);ctx.setTransform(k,0,0,k,-CX0*PX*OS,-CY0*PX*OS);
  const thin=1.4*OS/k;
  if(mouse.in&&!mouse.line){ctx.strokeStyle='rgba(0,0,0,.45)';ctx.lineWidth=thin*2.2;ctx.beginPath();ctx.arc((mouse.x+0.5)*SCX,(mouse.y+0.5)*SCY,Math.max(1.5,brush-0.5)*SCX,0,6.2832);ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=thin;ctx.stroke()}
  if(mouse.aim){const pts=aimPath();if(pts.length>1){ctx.save();ctx.strokeStyle='rgba(255,226,160,0.85)';ctx.lineWidth=Math.max(thin,SCX*0.5);ctx.setLineDash([SCX*2,SCX*2]);ctx.beginPath();ctx.moveTo(pts[0][0]*SCX,pts[0][1]*SCY);for(const q of pts)ctx.lineTo(q[0]*SCX,q[1]*SCY);ctx.stroke();ctx.restore()}}
  if(war.on)drawWar(ctx);
  drawPilot(ctx);
  drawUnitsHud(ctx);
  hook('hud',ctx);
  if(mouse.line){const le=lineEnd();ctx.save();ctx.strokeStyle=mouse.lineBtn===2?'rgba(255,90,60,1)':'rgba(237,237,237,1)';ctx.globalAlpha=0.5;ctx.lineCap='round';ctx.lineWidth=Math.max(1,brush*2-1)*SCX;ctx.beginPath();ctx.moveTo((mouse.line.x0+0.5)*SCX,(mouse.line.y0+0.5)*SCY);ctx.lineTo((le[0]+0.5)*SCX,(le[1]+0.5)*SCY);ctx.stroke();ctx.restore()}
  ctx.setTransform(1,0,0,1,0,0);
}
const miniC=document.getElementById('mini'),mctx=miniC?miniC.getContext('2d'):null;
function drawMini(){if(!mctx)return;const r=Math.min(2,window.devicePixelRatio||1),mw=Math.round((miniC.clientWidth||256)*r),mh=Math.round((miniC.clientHeight||68)*r);if(miniC.width!==mw||miniC.height!==mh){miniC.width=mw;miniC.height=mh}
  mctx.imageSmoothingEnabled=true;mctx.imageSmoothingQuality='high';mctx.drawImage(mmC,0,0,mw,mh);
  const x=VX/W*mw,y=VY/H*mh,w=viewW()/W*mw,h=viewH()/H*mh;mctx.strokeStyle='#ededed';mctx.lineWidth=r;mctx.strokeRect(Math.max(0.5,x),Math.max(0.5,y),Math.max(3,Math.min(mw-1,w)),Math.max(3,Math.min(mh-1,h)))}
fit();
