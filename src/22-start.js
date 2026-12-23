/* ================= World generator =================
   newWorld(seed) starts a job that runs a few milliseconds per frame (genTick), so the page never freezes.
   Everything comes from the seed. Rock is solid, liquids are filled level by flood fill, and powders are only
   left where they already rest, so a fresh world is asleep and stays put when it is woken. */
let worldSeed=1,genJob=null,genDone=1;
const BIOMES=[],biomeOf=new Uint8Array(W);
const biomeAt=x=>biomeOf[x<0?0:x>=W?W-1:x|0];
const genProgress=()=>genJob?genDone:1;
function genBusy(){if(genJob)genTick();return!!genJob}
function genTick(){const t0=performance.now();while(genJob&&performance.now()-t0<14)if(genJob.next().done)genJob=null}
function buildWalls(){for(let x=0;x<W;x++){setCell(x,WALL);setCell((H-1)*W+x,WALL)}for(let y=0;y<H;y++){setCell(y*W,WALL);setCell(y*W+W-1,WALL)}}
const BDEF={
  snow:{name:'Frozen peaks',air:-14,off:-120,bg:{skyTop:'#3f6fa8',skyLow:'#cfe3f2',haze:'#dcebf6',far:'#9db9d3',mid:'#6f90b0',near:'#43627f',cave:'#2a3644',kind:'snow'}},
  forest:{name:'Pine forest',air:16,off:-18,bg:{skyTop:'#2f6db3',skyLow:'#bfe0ee',haze:'#cfe6e6',far:'#86aeb4',mid:'#4f8274',near:'#285241',cave:'#2c2a28',kind:'forest'}},
  plains:{name:'Green plains',air:22,off:0,bg:{skyTop:'#2a78cf',skyLow:'#c4e6f7',haze:'#dcefe9',far:'#93bcc4',mid:'#68a27b',near:'#3f7a49',cave:'#2e2722',kind:'plains'}},
  ocean:{name:'Deep ocean',air:22,off:0,bg:{skyTop:'#1f6fc4',skyLow:'#bfe9f5',haze:'#d4f0f3',far:'#8fc3d6',mid:'#4d93b8',near:'#24638d',cave:'#1c2b38',kind:'ocean'}},
  jungle:{name:'Jungle',air:29,off:-26,bg:{skyTop:'#2b7f9e',skyLow:'#cfeccb',haze:'#cfe6b8',far:'#7fae7c',mid:'#3f7f49',near:'#1c4f2b',cave:'#2a281c',kind:'jungle'}},
  mushroom:{name:'Mushroom vale',air:24,off:-6,bg:{skyTop:'#3b2f73',skyLow:'#e3a6c8',haze:'#d9a4cf',far:'#8f77b8',mid:'#5d4a92',near:'#35295f',cave:'#2a2138',kind:'mushroom'}},
  canyon:{name:'Red canyon',air:32,off:-70,bg:{skyTop:'#3f7fc0',skyLow:'#f6d3a8',haze:'#f3c79a',far:'#d08e68',mid:'#a65a3c',near:'#6e3323',cave:'#3a2119',kind:'canyon'}},
  desert:{name:'Golden desert',air:38,off:-16,bg:{skyTop:'#3a8fd6',skyLow:'#fbe6b4',haze:'#f8dfa6',far:'#dcb678',mid:'#bd8f50',near:'#8a6233',cave:'#3a2a1a',kind:'desert'}},
  volcano:{name:'Volcano',air:45,off:-20,bg:{skyTop:'#221620',skyLow:'#b04a30',haze:'#7c3a34',far:'#553036',mid:'#3a2329',near:'#211418',cave:'#24161a',kind:'volcano'}},
};
const BORDER=W>=4096?['snow','forest','plains','ocean','jungle','mushroom','canyon','desert','volcano']:['snow','plains','desert'];
const RSTRIP=[REDROCK,SANDST,REDROCK,CLAY,REDROCK,REDROCK,SANDST,LIME];

function newWorld(seed){
  worldSeed=(seed||((Math.random()*2147483646)|0)+1)>>>0;genJob=null;wipeWorld();genDone=0;genShown=false;
  genJob=generate(worldSeed);
  genJob.next(); // the land outline comes first, so the camera already has somewhere to look
}
function*generate(seed){
  /* ---- random numbers and noise ---- */
  let st=seed||1;const rng=()=>{st=(st+0x6D2B79F5)|0;let t=Math.imul(st^(st>>>15),1|st);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
  const R=new Float32Array(4096);for(let k=0;k<4096;k++)R[k]=rng();
  const sm=f=>f*f*(3-2*f);
  const n1=(x,k)=>{const i=Math.floor(x),f=sm(x-i);const a=R[(i*31+k*977)&4095],b=R[((i+1)*31+k*977)&4095];return a+(b-a)*f};
  const h2=(ix,iy,k)=>R[(Math.imul(ix,374761393)+Math.imul(iy,668265263)+Math.imul(k,1274126177)>>>13)&4095];
  const n2=(x,y,k)=>{const i=Math.floor(x),j=Math.floor(y),f=sm(x-i),g=sm(y-j);const a=h2(i,j,k),b=h2(i+1,j,k),c=h2(i,j+1,k),d=h2(i+1,j+1,k);return a+(b-a)*f+(c-a+(a-b-c+d)*f)*g};
  const ri=(a,b)=>a+Math.floor(rng()*(b-a+1)),rf=(a,b)=>a+rng()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v;

  /* ---- biomes across the width ---- */
  const nb=BORDER.length,VS=clamp(H/2176,0.34,1),base=Math.round(H>2000?610:H>1000?360:235),SEA=Math.round(base+70*VS);
  BIOMES.length=0;const edge=[0];for(let k=1;k<nb;k++)edge.push(Math.round(W*(k+(rng()-0.5)*0.24)/nb));edge.push(W);
  const bw=W/nb,BL=Math.min(110,bw*0.16);
  for(let k=0;k<nb;k++){const d=BDEF[BORDER[k]];BIOMES.push({id:BORDER[k],name:d.name,x0:edge[k],x1:edge[k+1],home:[(edge[k]+edge[k+1])>>1,base],air:d.air,bg:d.bg})}
  const bi=n=>BORDER.indexOf(n);
  const B_OC=bi('ocean'),B_DES=bi('desert'),B_CAN=bi('canyon'),B_SNOW=bi('snow'),B_VOL=bi('volcano'),B_JUN=bi('jungle'),B_MUSH=bi('mushroom'),B_FOR=bi('forest'),B_PL=bi('plains');
  // weight of biome k at x, blended over BL cells each side of an edge
  const wt=(k,x)=>{let w=1;if(k>0)w*=sm(clamp((x-edge[k]+BL)/(2*BL),0,1));if(k<nb-1)w*=1-sm(clamp((x-edge[k+1]+BL)/(2*BL),0,1));return w};

  /* ---- ground line ---- */
  const hx=W>=8192?1:W>=4096?0.6:0.45,AV=clamp(VS*1.1,0.4,1);
  const shape=[];
  for(const n of BORDER){const k=bi(n),mid=(edge[k]+edge[k+1])/2,half=(edge[k+1]-edge[k])/2;
    shape.push(n==='plains'?x=>(n1(x/(210*hx),1)-0.5)*46+(n1(x/47,2)-0.5)*7
      :n==='forest'?x=>(n1(x/(150*hx),3)-0.5)*90+(n1(x/38,4)-0.5)*16
      :n==='snow'?x=>{const r=1-Math.abs(n1(x/(105*hx),5)*2-1),q=0.55+n1(x/(260*hx),23)*0.75;const c=1-Math.abs(n1(x/31,25)*2-1),e=1-Math.abs(n1(x/12,26)*2-1);return-r*r*250*q+66+(n1(x/52,6)-0.5)*40-(c*c*26+e*e*11)*(0.35+r*0.9)+(n1(x/5,7)-0.5)*4}
      :n==='ocean'?x=>{const u=clamp(Math.abs(x-mid)/(half*0.98),0,1);const d=1-u*u*u;return 70+Math.max(-10,(330*d-40))+(n1(x/(90*hx),8)-0.5)*70*d+(n1(x/29,9)-0.5)*14*d}
      :n==='jungle'?x=>(n1(x/(120*hx),10)-0.5)*110+(n1(x/33,11)-0.5)*20
      :n==='mushroom'?x=>(n1(x/(180*hx),12)-0.5)*70+(n1(x/60,13)-0.5)*14
      :n==='canyon'?x=>{const v=n1(x/(120*hx),14)*0.75+n1(x/(44*hx),15)*0.25,q=v*5,f=q-Math.floor(q);return-(Math.floor(q)+sm(clamp((f-0.7)/0.3,0,1)))*52+110+(n1(x/19,16)-0.5)*5}
      :n==='desert'?x=>{const u=x/(130*hx)+n1(x/(300*hx),17)*2,f=u-Math.floor(u);return-(f<0.72?sm(f/0.72):1-sm((f-0.72)/0.28))*40*(0.5+n1(x/(400*hx),18))+10}
      :x=>{const c=mid,hw=Math.min(340,half*0.86),u=Math.abs(x-c)/hw,cone=u<1?Math.pow(1-u,1.35)*330:0;return-cone+(n1(x/37,19)-0.5)*22+(n1(x/11,20)-0.5)*5})}
  const sf=surfY,off=BORDER.map(n=>BDEF[n].off);
  for(let x=0;x<W;x++){let h=0,s=0,bw0=-1,bb=0;const xj=x+(n1(x/17,21)-0.5)*70;
    for(let k=0;k<nb;k++){const w=wt(k,x);if(w<=0)continue;h+=w*(off[k]+shape[k](x))*AV;s+=w;const wj=wt(k,xj)+(xj>=edge[k]&&xj<edge[k+1]?0.5:0);if(wj>bw0){bw0=wj;bb=k}}
    h=base+h/(s||1);if(B_OC<0||x<edge[B_OC]||x>=edge[B_OC+1])h=Math.min(h,SEA-5);
    sf[x]=Math.round(clamp(h,H*0.09,H*0.62));biomeOf[x]=bb}
  // take out one-cell spikes, and keep dunes, beaches and the sea floor gentle enough for sand to rest on
  for(let x=1;x<W-1;x++){const m=Math.min(sf[x-1],sf[x+1]),M2=Math.max(sf[x-1],sf[x+1]);if(sf[x]<m)sf[x]=m;else if(sf[x]>M2)sf[x]=M2}
  // ponds
  const ponds=[];
  for(const n of ['plains','forest','jungle','mushroom','snow']){const k=bi(n);if(k<0)continue;const cnt=W>=8192?2:1;
    for(let q=0;q<cnt;q++){const w=ri(26,58)*(W>=4096?1:0.6)|0,cx=ri(edge[k]+BL+w+10|0,edge[k+1]-BL-w-10|0);if(n==='plains'&&Math.abs(cx-(edge[k]+edge[k+1])/2)<w+90)continue;
      const L=Math.max(sf[cx-w],sf[cx+w])+2;if(Math.abs(sf[cx-w]-sf[cx+w])>14||ponds.some(p=>Math.abs(p[0]-cx)<p[2]+w+50))continue;for(let x=cx-w+1;x<cx+w;x++){const u=(x-cx)/w;sf[x]=Math.max(Math.min(sf[x],L-1),L-3+Math.round((1-u*u)*(12+w*0.35)))}for(let k=0;k<34;k++){const f=sm(1-k/34);for(const x of [cx-w-k,cx+w+k])if(x>0&&x<W)sf[x]=Math.round(sf[x]*(1-f)+(L-2)*f)}ponds.push([cx,L,w])}}
  // volcano crater and the wide flat rim around it
  let vol=null;if(B_VOL>=0){const c=(edge[B_VOL]+edge[B_VOL+1])>>1,cr=Math.min(46,bw*0.08)|0;const rim=Math.min(sf[c-cr],sf[c+cr])-3;
    for(let k=0;k<cr*9;k++)for(const x of [c-k,c+k]){if(x<2||x>W-3)continue;const u=k/cr;sf[x]=u<0.74?Math.round(rim+(1-(u/0.74)*(u/0.74))*cr*0.9):u<=1?rim-4+Math.round(Math.abs(u-0.87)*14):Math.min(sf[x],Math.round(rim-2+(k-cr)*0.95-Math.max(0,k-cr*2)*0.12+(n1(x/19,43)-0.5)*Math.min(18,(k-cr)*0.3)+(n1(x/6,44)-0.5)*Math.min(5,(k-cr)*0.1)))}
    vol={c,cr,rim}}
  // a level place to start
  const spB=B_PL>=0?B_PL:0,spx=(edge[spB]+edge[spB+1])>>1;{const y=sf[spx];for(let k=-70;k<=70;k++){const f=sm(clamp(1.6-Math.abs(k)/44,0,1));sf[spx+k]=Math.round(sf[spx+k]*(1-f)+y*f)}}
  for(const b of BIOMES){const x=(b.x0+b.x1)>>1;b.home=[x,(b.id==='ocean'?SEA:sf[x])-14]}
  if(vol)BIOMES[B_VOL].home=[vol.c,vol.rim-12];
  lookAt(spx,sf[spx]-Math.min(60,viewH()*0.2),4);
  yield;

  /* ---- temperature of every chunk ---- */
  for(let cx=0;cx<CW;cx++){const x=(cx<<CB)+32;let air=0,s=0;const wide=Math.max(BL*2.4,150);
    for(let k=0;k<nb;k++){let w=1;if(k>0)w*=sm(clamp((x-edge[k]+wide)/(2*wide),0,1));if(k<nb-1)w*=1-sm(clamp((x-edge[k+1]+wide)/(2*wide),0,1));air+=w*BIOMES[k].air;s+=w}air/=s||1;
    for(let cy=0;cy<CH;cy++){const d=(cy<<CB)+32-sf[Math.min(W-1,x)];const f=clamp(d/320,0,1),g=clamp((d-160)/(H-base-160),0,1);cAmb[cy*CW+cx]=Math.round((air+(15-air)*f+g*44)*10)/10}}

  /* ---- coarse noise, one value every 8 cells ---- */
  const GX=(W>>3)+2,GY=(H>>3)+2,FA=new Float32Array(GX*GY),FB=new Float32Array(GX*GY),FD=new Float32Array(GX*GY);
  for(let gy=0;gy<GY;gy++){for(let gx=0;gx<GX;gx++){const i=gy*GX+gx;
      FA[i]=n2(gx/24,gy/12,1)*0.58+n2(gx/9,gy/5.5,2)*0.3+n2(gx/3.4,gy/2.8,3)*0.12;
      FB[i]=n2(gx/19,gy/11,4)*0.7+n2(gx/6.5,gy/5,5)*0.3+0.34*sm(clamp((n2(gx/40,gy/30,6)-0.5)/0.3,0,1));
      FD[i]=n2(gx/16,gy/9,7)*0.68+n2(gx/5,gy/4,8)*0.32}
    if((gy&15)===15){genDone=0.02+0.13*gy/GY;yield}}
  const DT=new Float32Array(128*128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const q=(p,k)=>{const a=x/p,b=y/p,n=128/p,i=Math.floor(a),j=Math.floor(b),f=sm(a-i),g=sm(b-j),A=h2(i%n,j%n,k),B=h2((i+1)%n,j%n,k),C=h2(i%n,(j+1)%n,k),D=h2((i+1)%n,(j+1)%n,k);return A+(B-A)*f+(C-A+(A-B-C+D)*f)*g};DT[y*128+x]=q(8,9)*0.6+q(4,10)*0.4-0.5}

  /* ---- fill the ground, chunk by chunk ---- */
  const deep=H-base,BED=H-Math.max(8,Math.round(14*VS)),L1=deep*0.27,L2=deep*0.52,L3=deep*0.76,magma=H-Math.round(deep*0.17);
  const thA=new Float32Array(H),wB=new Float32Array(H);
  for(let y=0;y<H;y++){const f=clamp((y-base)/deep,0,1);thA[y]=0.72-0.085*f-(y>magma?0.075*sm(clamp((y-magma)/90,0,1)):0);wB[y]=0.012+0.011*f}
  // how deep below the ground caves may start: -9 lets a tunnel come out into the open
  const cd=new Int16Array(W);for(let x=0;x<W;x++){const b=biomeOf[x];cd[x]=b===B_OC?66:b===B_VOL?90:n1(x/60,22)>0.6?-9:30;}
  if(B_OC>=0)for(let x=Math.max(0,edge[B_OC]-160);x<Math.min(W,edge[B_OC+1]+160);x++)cd[x]=Math.max(cd[x],66);
  for(const [px] of ponds)for(let x=Math.max(0,px-90);x<Math.min(W,px+90);x++)cd[x]=Math.max(cd[x],50);
  for(let x=spx-130;x<=spx+130;x++)cd[x]=Math.max(cd[x],40);
  // slope the limit off sideways, so a cavern under a kept-solid stretch gets a natural roof and not a square cut
  for(let x=1;x<W;x++)cd[x]=Math.max(cd[x],cd[x-1]-1+(n1(x/7,24)>0.5?1:0));for(let x=W-2;x>=0;x--)cd[x]=Math.max(cd[x],cd[x+1]-1+(n1(x/7,24)>0.5?1:0));
  const TOP=BORDER.map(n=>({plains:[TURF,SOIL,26,STONE],forest:[TURF,SOIL,24,STONE],snow:[PSNOW,PERMA,34,STONE],ocean:[SAND,SANDST,26,LIME],jungle:[JTURF,JMUD,36,MOSSY],mushroom:[MYCEL,PEAT,28,SLATE],canyon:[REDROCK,REDROCK,250,STONE],desert:[SAND,SANDST,200,STONE],volcano:[BASALT,BASALT,70,BASALT]})[n]);
  const topN=BORDER.map(n=>({snow:9,ocean:5,desert:6,volcano:1,canyon:1})[n]||3);
  let minS=H;for(let x=0;x<W;x++)if(sf[x]<minS)minS=sf[x];
  for(let c=0;c<NC;c++){
    const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB,am=cAmb[c];
    for(let r=0;r<CS;r++){const a=((y0+r)<<WB)+x0;temp.fill(am,a,a+CS)}
    if(y0+CS>minS){
      for(let by=0;by<8;by++)for(let bx=0;bx<8;bx++){
        const g=((y0>>3)+by)*GX+(x0>>3)+bx,A0=FA[g],A1=FA[g+1],A2=FA[g+GX],A3=FA[g+GX+1],B0=FB[g],B1=FB[g+1],B2=FB[g+GX],B3=FB[g+GX+1],D0=FD[g],D1=FD[g+1],D2=FD[g+GX],D3=FD[g+GX+1];
        for(let r=0;r<8;r++){const y=y0+by*8+r,f=r/8,xs=x0+bx*8;let i=(y<<WB)+xs,aa=A0+(A2-A0)*f,bb=B0+(B2-B0)*f,dd=D0+(D2-D0)*f;const ax=(A1+(A3-A1)*f-aa)/8,bxs=(B1+(B3-B1)*f-bb)/8,dx=(D1+(D3-D1)*f-dd)/8,ta=thA[y],wb=wB[y];
          for(let k=0;k<8;k++,i++,aa+=ax,bb+=bxs,dd+=dx){const x=xs+k,d=y-sf[x];if(d<0)continue;
            const j=DT[((y&127)<<7)|(x&127)],mc=cd[x];
            if(y>BED+j*8){type[i]=BEDROCK;continue}
            if(d>mc){const w=bb+j*0.022-0.5;if(w<wb&&w>-wb)continue;if(d>mc+34+j*14&&aa+j*0.06>ta)continue}
            // biomes meet along a ragged line underground, not a straight one
            const b=d<14?biomeOf[x]:biomeOf[clamp(x+(dd-0.5)*150+j*26,0,W-1)|0],T=TOP[b];let t;
            if(d<topN[b]+(b===B_SNOW?j*8:0))t=T[0];
            else if(d<T[2]+j*16+(dd-0.5)*26){t=T[1];
              if(b===B_CAN)t=RSTRIP[((y+j*7+(dd-0.5)*30)/11&7)];
              else if(b===B_VOL)t=dd>0.62?OBSID:BASALT;
              else if(t===SOIL&&dd>0.66&&d>8)t=CLAY}
            else{const e=y-base+j*46+(dd-0.5)*90;
              t=e<L1?(d<T[2]+90+j*30?T[3]:STONE):e<L2?SLATE:e<L3?BASALT:DEEPST;
              if(dd>0.69+j*0.05)t=e<L2?GRANITE:OBSID;else if(dd<0.29+j*0.05&&e<L1*1.2)t=LIME}
            type[i]=t}}}
    }
    if((c&15)===15){genDone=0.15+0.5*c/NC;yield}
  }

  /* ---- tools for the finer features ---- */
  const at=(x,y)=>x<1||y<1||x>=W-1||y>=H-1?WALL:type[y*W+x];
  const setT=(x,y,t)=>{if(x<1||y<1||x>=W-1||y>=BED-2)return;type[y*W+x]=t};
  const disc=(cx,cy,r,fn)=>{const R0=Math.ceil(r);for(let dy=-R0;dy<=R0;dy++)for(let dx=-R0;dx<=R0;dx++)if(dx*dx+dy*dy<=r*r+0.4)fn(cx+dx,cy+dy)};
  const stk=new Int32Array(1<<19),lst=new Int32Array(1<<18);
  /* fills the hollow that contains (x,y) up to the level L, or changes nothing when it is too big or touches another liquid */
  const flood=(x,y,L,liq,cap)=>{if(at(x,y)!==0||y<L)return 0;let sp=0,n=0,ok=true;const s=y*W+x;type[s]=liq;stk[sp++]=s;lst[n++]=s;
    while(sp&&ok){const i=stk[--sp],yy=i>>WB;
      for(let d=0;d<4;d++){if(d===3&&yy<=L)continue;const j=i+(d===0?1:d===1?-1:d===2?W:-W),t=type[j];
        if(t===0){if(n>=cap){ok=false;break}type[j]=liq;stk[sp++]=j;lst[n++]=j}else if(t!==liq&&(mState[t]===LIQUID||mState[t]===GAS)){ok=false;break}}}
    if(!ok||n<30){for(let k=0;k<n;k++)type[lst[k]]=0;return 0}
    if(liq===LAVA)for(let k=0;k<n;k++)temp[lst[k]]=1300;
    return n};
  const area=(H-base)*W/1e6; // millions of cells of ground

  /* ---- ore veins, by how deep they lie (0 = grass, 1 = bedrock) ---- */
  const ES=s=>E(s).s,ORE=[[COAL,0.02,0.42,72,46,2.6,0.86],[ES('Fe'),0.04,0.75,62,34,2.4,0.72],[ES('Cu'),0.03,0.5,46,30,2.2,0.7],[ES('Sn'),0.05,0.45,22,24,1.9,0.66],[ES('Al'),0.06,0.4,20,28,2.3,0.6],[ES('Pb'),0.2,0.7,16,26,2,0.7],
    [ES('Ni'),0.35,0.95,16,26,2,0.66],[ES('Ag'),0.22,0.8,20,22,1.7,0.66],[ES('Au'),0.34,1,17,20,1.6,0.66],[ES('Ti'),0.45,1,15,26,2,0.6],[ES('W'),0.6,1,8,20,1.8,0.6],[ES('Pt'),0.62,1,7,16,1.5,0.6],[ES('U'),0.55,1,8,18,1.6,0.34],[ES('C'),0.5,1,9,24,2,0.7],
    [DIAMOND,0.72,1,9,7,1.1,0.6],[RUBY,0.5,0.95,9,7,1.2,0.6],[EMERALD,0.4,0.85,9,7,1.2,0.6]];
  for(const [t,d0,d1,per,len,rad,den] of ORE){const cnt=Math.round(per*area);
    for(let q=0;q<cnt;q++){let x=ri(8,W-9);const s=sf[x],h=BED-s;let y=s+h*(d0+(d1-d0)*rng());let a=rng()*6.283;const n=Math.max(2,len*(0.5+rng())/rad*0.5|0),r=rad*(0.7+rng()*0.6);let px=x,py=y;
      for(let k=0;k<n;k++){disc(px|0,py|0,r*(0.7+0.3*Math.sin(k*1.7)),(X,Y)=>{if(isRock[at(X,Y)]&&DT[((Y*2&127)<<7)|(X*2&127)]>0.36-den)setT(X,Y,t)});a+=(rng()-0.5)*1.1;px+=Math.cos(a)*r*1.3;py+=Math.sin(a)*r*0.9}
      if((q&63)===63)yield}
    genDone+=0.004;yield}
  if(B_VOL>=0)for(let q=0;q<26;q++){const x=ri(edge[B_VOL]+20,edge[B_VOL+1]-20),y=sf[x]+ri(14,220);disc(x,y,rf(2,4.5),(X,Y)=>{if(isRock[at(X,Y)]&&rng()<0.7)setT(X,Y,ES('S'))})}

  /* ---- closed pockets of oil and gas ---- */
  const pocket=(cx,cy,rx,ry,oil)=>{const Rx=rx*1.3+4|0,Ry=ry*1.3+4|0;
    for(let dy=-Ry;dy<=Ry;dy+=2)for(let dx=-Rx;dx<=Rx;dx+=2)if((dx*dx)/(Rx*Rx)+(dy*dy)/(Ry*Ry)<=1){const t=at(cx+dx,cy+dy);if(!t||mState[t]!==SOLID)return false}
    const lv=cy-Math.round(ry*0.25);for(let dy=-Ry;dy<=Ry;dy++)for(let dx=-Rx;dx<=Rx;dx++){const X=cx+dx,Y=cy+dy;if((dx*dx)/(rx*rx)+(dy*dy)/(ry*ry)<=1+DT[((Y&127)<<7)|(X&127)]*0.5)setT(X,Y,oil&&Y>=lv?OIL:METHANE)}return true};
  let got=0,want=Math.round(2.2*area);for(let q=0;q<want*8&&got<want;q++){const x=ri(60,W-61),y=sf[x]+ri(90,Math.max(100,(H-base)*0.7|0));if(y<BED-60&&pocket(x,y,rf(18,46),rf(9,20),q&1))got++}
  yield;

  /* ---- crystal caverns ---- */
  const spike=(x,y,a,len,w,t)=>{const ca=Math.cos(a),sa=Math.sin(a);for(let k=-3;k<len;k++){const r=w*(1-Math.max(0,k)/len);for(let q=-r;q<=r;q+=0.5){const X=Math.round(x+ca*k-sa*q),Y=Math.round(y+sa*k+ca*q),o=at(X,Y);if(o===0||isRock[o])setT(X,Y,t)}}};
  const CRY=[CRYB,CRYV,CRYG];
  for(let q=0,n=Math.max(2,Math.round(0.9*area));q<n;q++){const rx=ri(38,96)*(W>=4096?1:0.6)|0,ry=ri(24,46)*(W>=4096?1:0.6)|0,x=ri(rx+20,W-rx-21),y=Math.round(base+deep*(0.4+rng()*0.38)),t=CRY[ri(0,2)];
    for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){const X=x+dx,Y=y+dy;if((dx*dx)/(rx*rx)+(dy*dy)/(ry*ry)<=0.92+DT[((Y&127)<<7)|(X&127)]*0.4){const o=at(X,Y);if(isRock[o]||M[o].el)setT(X,Y,0)}}
    for(let k=0,m=26+rx/3|0;k<m;k++){const a=rng()*6.283,ex=x+Math.cos(a)*rx*0.97,ey=y+Math.sin(a)*ry*0.97;spike(ex,ey,a+Math.PI+(rng()-0.5)*0.9,rf(8,26),rf(1.4,3.4),rng()<0.85?t:CRY[ri(0,2)])}
    yield}
  genDone=0.76;yield;

  /* ---- volcano: crater lake, vent and magma chamber ---- */
  if(vol){const {c,cr,rim}=vol,chY=Math.min(BED-90,rim+Math.round(420*VS)),chR=Math.min(120,bw*0.2)|0,chH=Math.round(chR*0.5),bot=rim+cr*0.9|0;
    for(let y=rim-10;y<chY+chH+16;y++)for(let x=c-chR-18;x<=c+chR+18;x++){const inC=((x-c)*(x-c))/((chR+14)*(chR+14))+((y-chY)*(y-chY))/((chH+12)*(chH+12))<=1,inV=Math.abs(x-c)<19&&y>sf[x];if((inC||inV)&&y>=sf[x]){setT(x,y,rng()<0.7?OBSID:BASALT);temp[y*W+x]=1120}} // hot walls, so the lava does not set at once
    const lava=(x,y)=>{if(at(x,y)!==WALL){setT(x,y,LAVA);temp[y*W+x]=1300}};
    for(let y=bot-6;y<=chY;y++){const w=8+Math.round(n1(y/23,30)*4);for(let x=c-w;x<=c+w;x++)if(y>=sf[x])lava(x,y)}
    for(let dy=-chH;dy<=chH;dy++)for(let dx=-chR;dx<=chR;dx++)if((dx*dx)/(chR*chR)+(dy*dy)/(chH*chH)<=1)lava(c+dx,chY+dy);
    for(let y=rim+3;y<bot+4;y++)for(let x=c-cr;x<=c+cr;x++)if(y<sf[x]&&at(x,y)===0)lava(x,y)}
  yield;

  /* ---- buildings (before the water, so it cannot flow into them) ---- */
  const box=(x0,y0,x1,y1,t)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)setT(x,y,t)};
  const flat=(x,w)=>{let y=H;for(let k=-w;k<=w;k++)y=Math.min(y,sf[clamp(x+k,1,W-2)]);return y};
  const found=(x,w,y,t)=>{for(let k=-w;k<=w;k++)for(let Y=y;Y<sf[clamp(x+k,1,W-2)]+2;Y++)setT(x+k,Y,t)};
  const used=[[spx,60]];const free=(x,w)=>{for(const u of used)if(Math.abs(u[0]-x)<u[1]+w)return false;return true},take=(x,w)=>used.push([x,w]);
  const hut=(x,wall,roof)=>{const w=17,y=flat(x,w);take(x,w+10);found(x,w,y,BRICK);box(x-w,y-19,x+w,y-1,0);box(x-w,y-19,x-w+1,y-1,wall);box(x+w-1,y-19,x+w,y-1,wall);box(x-w,y-20,x+w,y-19,wall);
    box(x-w,y-12,x-w+1,y-1,0);box(x+w-1,y-14,x+w,y-8,GLASS);for(let k=0;k<12;k++)box(x-w-4+k*2,y-21-k,x+w+4-k*2,y-21-k,roof);box(x+3,y-5,x+11,y-4,PLANK);box(x+4,y-3,x+4,y-1,PLANK);box(x+10,y-3,x+10,y-1,PLANK);box(x-1,y-18,x+1,y-16,LANTERN)};
  const tower=(x)=>{const w=13,y=flat(x,w),h=ri(58,84);take(x,w+12);found(x,w,y,BRICK);for(let q=0;q<h;q++)for(let k=-w;k<=w;k++){const e=Math.abs(k)>w-3,fl=q%22===21;let keep=e||(fl&&Math.abs(k)>4);if(q>h-22&&(k*0.9+q-h+22)>8+n1(k/3,31)*9)keep=false;if(e&&q%22>8&&q%22<14&&rng()<0.9)keep=k<0;if(q<12&&k<-w+3)keep=false;if(keep&&rng()<0.96)setT(x+k,y-1-q,rng()<0.2?MOSSY:BRICK)}
    box(x-1,y-20,x+1,y-19,LANTERN)};
  const mine=(x)=>{const y=flat(x,12);take(x,46);const dep=Math.min(Math.round(300*VS)+60,BED-y-60);found(x,12,y,SOIL);
    for(let q=-1;q<dep;q++){box(x-6,y+q,x+6,y+q,0);setT(x-7,y+q,PLANK);setT(x+7,y+q,PLANK);if(q%26===25){box(x-6,y+q,x-3,y+q,PLANK);box(x+3,y+q,x+6,y+q,PLANK)}}
    box(x-15,y-22,x-13,y-1,WOOD);box(x+13,y-22,x+15,y-1,WOOD);for(let k=0;k<9;k++)box(x-18+k*2,y-23-k,x+18-k*2,y-23-k,PLANK);
    for(const f of [0.34,0.66,0.97]){const gy=y+Math.round(dep*f);for(const s of [-1,1]){const L=ri(70,150);for(let k=6;k<L;k++){const X=x+s*k;box(X,gy-13,X,gy,0);setT(X,gy+1,PLANK);if(k%24===20){box(X,gy-13,X,gy,WOOD);box(X,gy-9,X,gy,0)}if(at(X,gy-14)!==0||k%3)setT(X,gy-14,PLANK);if(k%48===34)box(X,gy-13,X+1,gy-12,LANTERN)}
        const t=[COAL,ES('Fe'),ES('Cu'),ES('Au')][ri(0,3)];disc(x+s*(L+5),gy-6,rf(6,9),(X,Y)=>{if(isRock[at(X,Y)]&&rng()<0.8)setT(X,Y,t)})}}
    box(x-6,y+dep,x+6,y+dep+1,PLANK)};
  const pyramid=(x)=>{const h=Math.min(78,bw*0.14)|0,y=sf[x]+10;take(x,h+14);for(let q=0;q<h;q++){const s=Math.floor(q/6)*6,w=h-s;for(let k=-w;k<=w;k++)setT(x+k,y-q,(q%6===5||(k+q*3)%13===0)?LIME:SANDST)}
    box(x-13,y-26,x+13,y-9,0);box(x-h,y-19,x-13,y-9,0);box(x-12,y-9,x+12,y-9,BRICK);for(let k=0;k<4;k++)box(x-6+k*2,y-10-k,x+6-k*2,y-10-k,ES('Au'));box(x-13,y-25,x-12,y-23,LANTERN);box(x+12,y-25,x+13,y-23,LANTERN);disc(x,y-15,1.3,(X,Y)=>setT(X,Y,RUBY));
    // blown sand must not run into the doorway
    for(let X=x-h-12;X<x-h+8;X++)for(let Y=y-24;Y<y-8;Y++)if(at(X,Y)===SAND)setT(X,Y,SANDST);for(let X=x-h-12;X<x-12;X++)for(let Y=y-19;Y<=y-9;Y++)if(at(X,Y)===SANDST&&X>=x-h)setT(X,Y,0)};
  const igloo=(x)=>{const r=15,y=flat(x,r+2);take(x,r+8);found(x,r+2,y,PSNOW);for(let dy=0;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const q=dx*dx+dy*dy;if(q<=r*r)setT(x+dx,y-1-dy,q>(r-3)*(r-3)?PSNOW:0)}box(x-r-3,y-12,x-r+5,y-1,0);box(x-r-3,y-13,x-r+3,y-12,PSNOW);box(x+4,y-10,x+5,y-9,LANTERN)};
  const spot=(k,w,tries)=>{for(let q=0;q<(tries||30);q++){const x=ri(edge[k]+BL*0.6+w|0,edge[k+1]-BL*0.6-w|0);if(!free(x,w))continue;let a=H,b=0;for(let j=-w;j<=w;j+=2){a=Math.min(a,sf[x+j]);b=Math.max(b,sf[x+j])}let wet=false;for(const p of ponds)if(Math.abs(p[0]-x)<w+66)wet=true;if(b-a<16&&!wet)return x}return-1};
  const put1=(k,w,f)=>{if(k<0)return;const x=spot(k,w);if(x>0)f(x)};
  if(B_PL>=0){const s=rng()<0.5?-1:1,hxp=spx+s*Math.min(120,bw*0.25|0);if(free(hxp,20))hut(hxp,PLANK,THATCH);put1(B_PL,24,x=>hut(x,PLANK,THATCH))}
  if(W>=4096){put1(B_FOR,40,mine);put1(B_FOR,18,x=>hut(x,WOOD,PLANK));put1(B_JUN,20,tower);put1(B_CAN,40,mine);put1(B_MUSH,20,x=>hut(x,MSTEM,MCAPR));put1(B_CAN,20,tower)}
  put1(B_DES,Math.min(80,bw*0.2)|0,pyramid);put1(B_SNOW,18,igloo);if(W>=4096)put1(B_SNOW,18,igloo);
  genDone=0.8;yield;

  /* ---- the sea ---- */
  if(B_OC>=0){for(let x=1;x<W-1;x++){if(x<edge[B_OC]-BL||x>edge[B_OC+1]+BL)continue;for(let y=SEA;y<sf[x];y++)if(!type[y*W+x])type[y*W+x]=SALTW}yield}
  for(const [cx,L] of ponds)flood(cx,sf[cx]-1,L,cAmb[(L>>CB)*CW+(cx>>CB)]<0?ICE:WATER,20000);
  if(B_CAN>=0)for(let q=0;q<3;q++){let bx=0,by=0;for(let k=0;k<60;k++){const x=ri(edge[B_CAN]+BL|0,edge[B_CAN+1]-BL|0);if(sf[x]>by&&free(x,20)){by=sf[x];bx=x}}if(bx)flood(bx,by-1,by-ri(4,9),WATER,9000)}

  /* ---- underground lakes, and magma below ---- */
  for(let q=0,n=Math.round(26*area);q<n;q++){const x=ri(4,W-5);let y=sf[x]+45+Math.floor(rng()*rng()*(magma-sf[x]-80));if(y>magma-20||y>=H-8||type[y*W+x]!==0)continue;
    let k=0;while(k<220&&at(x,y+1)===0){y++;k++}if(k>=220||y>magma)continue;const am=cAmb[(y>>CB)*CW+(x>>CB)];const liq=am>3?WATER:am<-3?ICE:0;if(!liq)continue;
    const L=y-ri(5,34);flood(x,y,Math.max(L,sf[x]+34),liq,26000);if((q&3)===3)yield}
  for(let q=0,n=Math.round(30*area);q<n;q++){const x=ri(4,W-5);let y=rng()<0.25?ri(magma-Math.round(deep*0.2),magma):ri(magma,BED-4);if(type[y*W+x]!==0)continue;
    let k=0;while(k<260&&at(x,y+1)===0){y++;k++}flood(x,y,y-ri(8,40),LAVA,60000);if((q&3)===3)yield}
  genDone=0.86;yield;

  /* ---- cave floors and ceilings: moss, glowing mushrooms, crystals, dripstone ---- */
  for(let q=0,n=Math.round(420*area);q<n;q++){const x=ri(4,W-5),y=sf[x]+30+Math.floor(rng()*(BED-sf[x]-40));if(y>=H-6||y<4||type[y*W+x]!==0)continue;
    let a=y,b=y,k=0;while(k<70&&at(x,b+1)===0){b++;k++}k=0;while(k<70&&at(x,a-1)===0){a--;k++}const fl=at(x,b+1),ce=at(x,a-1),gap=b-a,f=(y-base)/deep;
    if(isRock[fl]&&gap>8){const r=rng();
      if(f<0.34&&r<0.5){for(let j=-ri(3,12),e=ri(3,12);j<e;j++){let Y=b-8;while(Y<b+9&&at(x+j,Y)===0)Y++;if(isRock[at(x+j,Y)]&&at(x+j,Y-1)===0){setT(x+j,Y,MOSSY);if(rng()<0.5&&isRock[at(x+j,Y+1)])setT(x+j,Y+1,MOSSY)}}}
      else if(f<0.6&&r<0.78){const h=ri(2,7),w=1+(h>>1);for(let j=0;j<h;j++)setT(x,b-j,MSTEM);for(let j=-w;j<=w;j++){if(at(x+j,b-h)===0)setT(x+j,b-h,GLOWCAP);if(Math.abs(j)<w&&at(x+j,b-h-1)===0)setT(x+j,b-h-1,GLOWCAP)}}
      else if(f>0.36&&r<0.92)for(let j=0,m=ri(1,4);j<m;j++)spike(x+ri(-4,4),b+1,-1.5708+(rng()-0.5)*0.9,rf(5,Math.min(18,gap*0.5)),rf(1,2.2),CRY[(x>>9)%3]);
      else spike(x,b+2,-1.5708,rf(4,Math.min(20,gap*0.45)),rf(1.5,3.5),f<0.3?LIME:f<0.6?SLATE:BASALT)}
    if(isRock[ce]&&gap>12&&rng()<0.6)spike(x+ri(-3,3),a-2,1.5708,rf(5,Math.min(26,gap*0.45)),rf(1.5,3.6),f<0.3?LIME:f<0.6?SLATE:BASALT);
    if((q&255)===255)yield}
  genDone=0.92;yield;

  /* ---- plants and trees (they stand still; seeds and grass from the Life tab are the living kind) ---- */
  const leafy=(cx,cy,rx,ry,t,t2)=>{for(let dy=-Math.ceil(ry);dy<=ry;dy++)for(let dx=-Math.ceil(rx);dx<=rx;dx++){const X=Math.round(cx+dx),Y=Math.round(cy+dy);if((dx*dx)/(rx*rx)+(dy*dy)/(ry*ry)<=0.86+DT[((Y*2&127)<<7)|(X*2&127)]*0.75&&at(X,Y)===0)setT(X,Y,t2&&DT[((Y*3&127)<<7)|(X*3&127)]>0.16?t2:t)}};
  const limb=(x0,y0,x1,y1,w0,w1,t)=>{const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)));for(let k=0;k<=n;k++){const u=k/n,w=w0+(w1-w0)*u;for(let q=-w/2;q<w/2;q+=0.7){const X=Math.round(x0+(x1-x0)*u+q),Y=Math.round(y0+(y1-y0)*u),o=at(X,Y);if(o===0||o===LV_OAK||o===LV_JUN||o===LV_AUT||o===LV_BLOS)setT(X,Y,t)}}};
  const roots=(x,w,t)=>{for(let k=-w;k<=w;k++)for(let Y=sf[clamp(x+k,1,W-2)]-1;Y<sf[clamp(x+k,1,W-2)]+3;Y++)if(Math.abs(k)<w-1||Y>=sf[clamp(x+k,1,W-2)])setT(x+k,Y,t)};
  const oak=(x,s,lv,lv2)=>{const y=sf[x],h=s*rf(0.8,1.15),b=rf(-4,4);roots(x,Math.max(2,s*0.07|0),WOOD);limb(x,y,x+b,y-h*0.7,Math.max(3,s*0.11),Math.max(2,s*0.05),WOOD);
    const cr=s*0.3;for(const [ox,oy,r] of [[-0.75,-0.55,0.72],[0.8,-0.6,0.75],[0,-0.95,0.95],[-0.35,-0.72,0.8],[0.4,-0.78,0.8]]){if(Math.abs(ox)>0.5)limb(x+b*0.6,y-h*0.45,x+b+ox*cr,y-h*0.7+oy*cr*0.5,Math.max(2,s*0.05),1.5,WOOD);leafy(x+b+ox*cr,y-h*0.72+oy*cr*0.62,cr*r,cr*r*0.74,lv,lv2)}};
  const pine=(x,s,snow)=>{const y=sf[x];roots(x,2,WOOD);limb(x,y,x,y-s*0.94,Math.max(3,s*0.07),1.6,WOOD);const n=Math.max(4,s/11|0);for(let k=0;k<n;k++){const u=k/n,ty=y-s*0.2-u*s*0.8,w=s*0.25*(1-u*0.86),th=s/n*1.25;for(let q=0;q<th;q++){const ww=w*(q/th)+0.6;for(let j=-ww;j<=ww;j++){const X=Math.round(x+j),Y=Math.round(ty-th+q);if(rng()<0.05)continue;if(at(X,Y)===0||at(X,Y)===LV_PINE)setT(X,Y,snow&&q<th*0.34?PSNOW:LV_PINE)}}}};
  const jungleT=(x,s)=>{const y=sf[x],b=rf(-8,8);roots(x,4,WOOD);limb(x,y,x+b,y-s*0.86,Math.max(4,s*0.075),3,WOOD);const r=s*0.24;for(let k=-2;k<=2;k++){limb(x+b*0.8,y-s*0.74,x+b+k*r*0.55,y-s*0.88-(2-Math.abs(k))*3,2.5,1.4,WOOD);leafy(x+b+k*r*0.6,y-s*0.9-(2-Math.abs(k))*4,r*0.62,r*0.36,LV_JUN,LV_OAK)}
    for(let k=0;k<7;k++){const vxp=Math.round(x+b+rf(-r*1.4,r*1.4));let Y=Math.round(y-s*0.9);let q=0;while(q<40&&at(vxp,Y)!==LV_JUN&&at(vxp,Y)!==LV_OAK){Y++;q++}while(q<80&&at(vxp,Y)!==0){Y++;q++}if(q>=80)continue;for(let L=ri(10,s*0.5|0);L>0&&at(vxp,Y)===0&&Y<sf[clamp(vxp,1,W-2)]-9;L--,Y++)setT(vxp,Y,LV_JUN)}};
  const palm=(x,s)=>{const y=sf[x],b=rf(-14,14);roots(x,2,WOOD);let X=x;for(let k=0;k<s;k++){const u=k/s;X=x+b*u*u;box(Math.round(X)-1,y-k,Math.round(X)+1,y-k,WOOD)}for(let q=0;q<7;q++){const a=-2.9+q*0.43+(rng()-0.5)*0.2;let px=X,py=y-s,vx0=Math.cos(a),vy0=Math.sin(a);for(let k=0;k<s*0.42;k++){px+=vx0*0.9;py+=vy0*0.9;vy0+=0.045;const P=Math.round(px),Q=Math.round(py);if(at(P,Q)===0)setT(P,Q,LV_PALM);if(at(P,Q+1)===0)setT(P,Q+1,LV_PALM)}}};
  const cactus=(x,s)=>{const y=sf[x];limb(x,y+2,x,y-s,4,4,CACTUS);for(const d of [-1,1])if(rng()<0.75){const h=s*rf(0.35,0.6),L=ri(5,8);limb(x,y-h,x+d*L,y-h,3,3,CACTUS);box(x+Math.min(d*2,d*L),y-Math.round(h)-1,x+Math.max(d*2,d*L),y-Math.round(h)+1,CACTUS);limb(x+d*L,y-h,x+d*L,y-h-s*rf(0.2,0.36),3,3,CACTUS)}};
  const shroom=(x,s,t)=>{const y=sf[x],b=rf(-6,6);limb(x,y+2,x+b,y-s,Math.max(4,s*0.13),Math.max(3,s*0.09),MSTEM);const w=s*rf(0.38,0.52),h=w*0.62,cx=x+b,cy=y-s+2;for(let dy=-Math.ceil(h);dy<=2;dy++)for(let dx=-Math.ceil(w);dx<=w;dx++){if((dx*dx)/(w*w)+(dy*dy)/(h*h)>1||dy>2-((dx*dx)/(w*w))*1.5)continue;const X=Math.round(cx+dx),Y=Math.round(cy+dy),sp=DT[((Y*2&127)<<7)|(X*2&127)]>0.2&&dy<-2;setT(X,Y,dy>=0?MSTEM:sp?(t===MCAPV?GLOWCAP:MSTEM):t)}};
  const bush=(x,t,t2)=>{const r=rf(4,9);leafy(x,sf[x]-r*0.35,r,r*0.7,t,t2)};
  const okTree=(x,w)=>{if(!free(x,w))return false;for(const p of ponds)if(Math.abs(p[0]-x)<64)return false;const y=sf[x];if(y>=SEA-1&&biomeOf[x]===B_OC)return false;for(let k=-3;k<=3;k++){const t=at(x+k,sf[clamp(x+k,1,W-2)]+1);if(!t||mState[t]!==SOLID&&t!==SAND)return false}return Math.abs(sf[clamp(x-3,1,W-2)]-sf[clamp(x+3,1,W-2)])<7};
  const near=Math.min(150,bw*0.2);
  for(let x=10;x<W-10;x++){const b=biomeOf[x],n=BORDER[b],r=rng();
    if(n==='plains'){if(Math.abs(x-spx)<near){continue}if(r<0.013&&okTree(x,16)){oak(x,ri(48,82),rng()<0.16?LV_BLOS:LV_OAK,rng()<0.4?LV_PALM:0);take(x,17)}else if(r<0.03&&okTree(x,6))bush(x,LV_OAK,LV_PALM)}
    else if(n==='forest'){if(r<0.03&&okTree(x,11)){if(rng()<0.72)pine(x,ri(58,112),false);else oak(x,ri(56,90),rng()<0.6?LV_AUT:LV_OAK,LV_OAK);take(x,10)}else if(r<0.045&&okTree(x,5))bush(x,LV_PINE,LV_OAK)}
    else if(n==='snow'){if(r<0.017&&okTree(x,12)){pine(x,ri(46,92),cAmb[(sf[x]>>CB)*CW+(x>>CB)]<-2);take(x,12)}}
    else if(n==='jungle'){if(r<0.028&&okTree(x,13)){if(rng()<0.8)jungleT(x,ri(80,135));else oak(x,ri(50,80),LV_JUN,LV_OAK);take(x,12)}else if(r<0.06&&okTree(x,3))bush(x,LV_JUN,LV_PALM)}
    else if(n==='mushroom'){if(r<0.02&&okTree(x,13)){shroom(x,ri(34,96),rng()<0.5?MCAPR:MCAPV);take(x,14)}else if(r<0.045&&okTree(x,4)){const h=ri(4,10);for(let k=0;k<h;k++)setT(x,sf[x]-1-k,MSTEM);for(let k=-3;k<=3;k++){setT(x+k,sf[x]-1-h,GLOWCAP);if(Math.abs(k)<3)setT(x+k,sf[x]-2-h,GLOWCAP)}}}
    else if(n==='desert'){if(r<0.009&&okTree(x,14)){cactus(x,ri(22,46));take(x,14)}else if(r<0.012&&okTree(x,8))bush(x,DTURF)}
    else if(n==='canyon'){if(r<0.006&&okTree(x,12)){if(rng()<0.5)cactus(x,ri(18,34));else oak(x,ri(36,52),DTURF);take(x,12)}else if(r<0.02&&okTree(x,3))bush(x,DTURF)}
    else if(n==='ocean'){const y=sf[x];if(y<SEA-2){if(r<0.03&&okTree(x,14)){palm(x,ri(44,70));take(x,14)}}else if(y>SEA+20){const q=rng();if(r<0.05){for(let k=1,h=Math.min(y-SEA-6,ri(14,70));k<h;k++)setT(x+Math.round(Math.sin(k*0.16+x)*1.6),y-k,WEED);for(let k=0;k<3;k++)setT(x,y+k,SANDST)}else if(r<0.066){const t=q<0.5?CORALR:CORALY;for(let j=0;j<6;j++)limb(x,y+3,x+ri(-9,9),y-ri(5,16),2.4,1.4,t);const cap=(X,Y)=>{if(at(X,Y)===SALTW)setT(X,Y,t)};disc(x,y,2.5,cap)}}}
    if((x&63)===63)yield}
  // islands in the sky, each with the ground and the trees of the land below it
  for(let q=0,n=W>=8192?11:3,G2=[];q<n*6&&G2.length<n;q++){const x=ri(260,W-261),k=biomeOf[x],id=BORDER[k];if(id==='ocean'||id==='volcano'||G2.some(v=>Math.abs(v-x)<420)||Math.abs(x-spx)<260)continue;
    const w=ri(34,88),T=TOP[k],tp=T[0]===SAND?DTURF:T[0]===REDROCK?DTURF:T[0],so=T[1]===SANDST||T[1]===REDROCK?SOIL:T[1];let lo=H;for(let j=-w;j<=w;j+=4)lo=Math.min(lo,sf[x+j]);const y=lo-ri(150,230);if(y<70)continue;G2.push(x);
    const keep=[];for(let j=-w;j<=w;j++){const u=Math.abs(j)/w,X=x+j,t0=Math.round(y+(n1(X/23,40)-0.5)*9+u*u*u*7),d=Math.pow(1-u*u,0.7)*w*0.52*(0.55+n1(X/11,41)*0.75)+(n1(X/4,42)>0.8?5:0);keep.push(sf[X]);
      for(let v=0;v<d;v++)setT(X,t0+v,v<3?tp:v<4+d*0.28?so:DT[((t0+v&127)<<7)|(X&127)]>0.33?GRANITE:T[3]);sf[X]=d>=5?t0:H-9}
    const L=ri(3,6);for(let k2=0;k2<L;k2++){const X=x+ri(-w*0.7|0,w*0.7|0);if(sf[X]>y+20||cAmb[(y>>CB)*CW+(X>>CB)]<-90)continue;if(id==='snow')pine(X,ri(30,52),true);else if(id==='forest')pine(X,ri(34,60),false);else if(id==='jungle')jungleT(X,ri(44,70));else if(id==='mushroom')shroom(X,ri(24,44),k2&1?MCAPR:MCAPV);else oak(X,ri(34,54),k2&1?LV_BLOS:LV_OAK,LV_OAK)}
    for(let k2=0;k2<9;k2++){const X=x+ri(-w*0.8|0,w*0.8|0);let Y=y;while(Y<y+w&&at(X,Y)!==0)Y++;if(Y>y+6&&id!=='snow')for(let v=ri(6,26);v>0&&at(X,Y)===0;v--,Y++)setT(X,Y,LV_JUN)}
    disc(x+ri(-w*0.3|0,w*0.3|0),y+w*0.26|0,rf(2,3.6),(X,Y)=>{if(isRock[at(X,Y)])setT(X,Y,[DIAMOND,RUBY,EMERALD][q%3])});
    for(let j=-w;j<=w;j++)sf[x+j]=keep[j+w];yield}
  // coral, weed and wood were allowed to replace only air or water; limbs of coral need the water case
  if(B_OC>=0){for(let q=0,n=W>=8192?5:3;q<n;q++){const x=ri(edge[B_OC]+BL*2|0,edge[B_OC+1]-BL*2|0);if(sf[x]<SEA+60)continue;disc(x,sf[x]-2,rf(5,10),(X,Y)=>{if(at(X,Y)===SALTW)setT(X,Y,rng()<0.5?CORALR:CORALY)})}}
  genDone=0.96;yield;

  /* ---- light snow on flat snowfields; then any powder that would slide becomes solid rock ---- */
  if(B_SNOW>=0)for(let x=1;x<W-1;x++)if(biomeOf[x]===B_SNOW&&cAmb[(sf[x]>>CB)*CW+(x>>CB)]<-4&&at(x,sf[x])===PSNOW&&at(x,sf[x]-1)===0)setT(x,sf[x]-1,SNOW);
  // no snow or ice where the air is above freezing
  for(let x=1;x<W-1;x++)for(let y=Math.max(1,sf[x]-130);y<sf[x]+48;y++){const i=y*W+x,t=type[i];if((t===PSNOW||t===ICE||t===SNOW)&&cAmb[ckOf(i)]>-1.5)type[i]=t===PSNOW?(y<sf[x]?LV_PINE:y<sf[x]+3?TURF:SOIL):0}
  const hole=t=>t===0||mState[t]===LIQUID||mState[t]===GAS;
  for(let x=1;x<W-1;x++){for(let y=Math.min(H-3,sf[x]+16);y>=sf[x]-2;y--){const i=y*W+x,t=type[i];if(mState[t]!==POWDER)continue;
      const b=type[i+W];if(hole(b)||(hole(type[i-1])&&hole(type[i+W-1]))||(hole(type[i+1])&&hole(type[i+W+1])))type[i]=t===SAND?SANDST:t===SNOW?PSNOW:STONE}
    if((x&1023)===1023)yield}
  for(let x=0;x<W;x++){type[x]=WALL;type[(H-1)*W+x]=WALL}for(let y=0;y<H;y++){type[y*W]=WALL;type[y*W+W-1]=WALL}
  for(let c=0;c<NC;c+=128){indexChunks(c,Math.min(NC,c+128));yield}
  // 2 = made here but never touched since: only type and temp hold anything
  cUsed.fill(2);cT.fill(0);cF.fill(0);
  for(let k=0;k<5;k++){const x=spx+[-46,-22,18,40,64][k];addNPC(x,sf[x]-1)}
  for(const n of ['mushroom','jungle','desert']){const k=bi(n);if(k>=0){const h=BIOMES[k].home;addNPC(h[0],sf[h[0]]-1)}}
  cDirty.fill(1);clearUndo();genDone=1;
}
