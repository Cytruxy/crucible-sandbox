/* ================= Rigid-body physics (optional "Real physics" mode) =================
   Connected blocks of non-loose solids are treated as rigid bodies. A body that is not
   attached to a wall/device and not resting on something falls with gravity, carries
   momentum between steps, sinks or floats in liquids by density, and on landing breaks
   into rubble, throws sand and liquid aside, sets off shock-sensitive explosives and
   knocks walkers. Cells only ever move by swap(), so nothing is created or destroyed
   except where a landing loosens cells into rubble. */
let realPhysics=false;
const RG_G=0.16,RG_VMAX=10,RG_VUP=1.6;
let rgN=0,rgLab,rgStack,rgCells,rgV,rgF,RG_MC,rgStart,rgLen,rgMass,rgAnch,rgCV,rgCF;
function rgAlloc(){rgN=N;rgLab=new Int32Array(N);rgStack=new Int32Array(1<<21);rgCells=new Int32Array(1<<21);rgV=new Float32Array(N);rgF=new Float32Array(N);RG_MC=1<<16;
 rgStart=new Int32Array(RG_MC);rgLen=new Int32Array(RG_MC);rgMass=new Float32Array(RG_MC);rgAnch=new Uint8Array(RG_MC);
 rgCV=new Float32Array(RG_MC);rgCF=new Float32Array(RG_MC)}
let rgLastMs=0,rgBusy=0,rgTick=0,rgUsed=0,rgSN=0;
let rgRT=null,rgMC=0;
function rgTables(){rgRT=new Uint8Array(mState.length);for(let t=1;t<mState.length;t++)rgRT[t]=t===WALL||mState[t]===SPECIAL||mBeh[t]||mVeh[t]||t===TRACK||t===BOOST?2:mState[t]===SOLID?1:0}
function rgIsRigid(i){return rgRT[type[i]]===1&&!(flags[i]&LOOSE)}
function rgIsAnchor(j){return rgRT[type[j]]===2}
function rgPassDown(t){return t===0||mState[t]===GAS||mState[t]===FIRE||mState[t]===LIQUID}
function rgPassUp(t){return t===0||mState[t]===GAS||mState[t]===FIRE||mState[t]===LIQUID}
function rigidStep(){
  if(!realPhysics){rgBusy=0;return}
  // when nothing is falling, look for newly unsupported blocks every 3rd step only
  if(!rgBusy&&(rgTick++%3)){rgLastMs=0;return}
  rgBusy=0;
  const t0=performance.now();
  if(!rgRT||rgRT.length!==mState.length||rgMC!==M.length){rgTables();rgMC=M.length}
  if(rgN!==N){rgAlloc();rgUsed=0}
  // pass 1: clear last step's labels, drop stale velocities on cells that are not rigid
  for(let k=0;k<rgUsed;k++)rgLab[rgCells[k]]=0;for(let k=0;k<rgSN;k++)rgLab[rgStack[k]]=0;
  // pass 2: label 4-connected rigid pieces, starting only from awake chunks. A piece that touches a wall or device,
  // or is bigger than RG_CAP cells, is part of the ground and stays put
  const RG_CAP=14000;let nc=0,nCells=0,sp=0;
  for(let wc=0;wc<NC;wc++){if(!cT[wc])continue;const bx=(wc&(CW-1))<<CB,by=(wc>>CWB)<<CB;
  for(let y=Math.max(1,by);y<by+CS;y++)for(let s=(y<<WB)+bx,e=s+CS;s<e;s++){
    const rig=rgIsRigid(s);if(!rig){if(rgV[s]!==0||rgF[s]!==0){rgV[s]=0;rgF[s]=0}continue}
    if(rgLab[s])continue;
    if(nc>=RG_MC-1||nCells>1900000)break;
    {const l=rgLab[s-1]||rgLab[s-W];if(l&&rgAnch[l]){rgLab[s]=l;rgCells[nCells++]=s;continue}} // next to known ground: ground too
    const c=++nc;rgStart[c]=nCells;let len=0,mass=0,anch=0,bv=0,bf=0;sp=0;
    rgStack[sp++]=s;rgLab[s]=c;
    const see=j=>{const l=rgLab[j];if(l===c)return;if(l){if(rgAnch[l])anch=1;return}if(rgIsRigid(j)){rgLab[j]=c;rgStack[sp++]=j}else if(rgIsAnchor(j))anch=1};
    while(sp&&!anch){
      const i=rgStack[--sp];rgCells[nCells+len++]=i;mass+=mDen[type[i]];
      const v=rgV[i];if(Math.abs(v)>Math.abs(bv)){bv=v;bf=rgF[i]}
      const x=i&WM;
      if(x>0)see(i-1);if(x<WM)see(i+1);if(i>=W)see(i-W);if(i+W<N)see(i+W);
      if(len>RG_CAP)anch=1;
    }
    while(sp)rgCells[nCells+len++]=rgStack[--sp];
    rgLen[c]=len;rgMass[c]=mass;rgAnch[c]=anch;rgCV[c]=bv;rgCF[c]=bf;nCells+=len;
  }}
  rgUsed=nCells;rgSN=0;
  // pass 3: move every free component
  for(let c=1;c<=nc;c++){
    const st=rgStart[c],len=rgLen[c];
    if(rgAnch[c]){if(rgCV[c]!==0)rgSet(c,0,0);continue}
    const D=rgMass[c]/len;
    let v=rgCV[c],f=rgCF[c];
    // support and buoyancy survey
    let support=false,perim=0,liq=0,lden=0;
    for(let k=st;k<st+len;k++){
      const i=rgCells[k],x=i%W;
      const b=i+W;
      if(b>=N){support=true;perim++}
      else if(rgLab[b]!==c){const tb=type[b];perim++;
        if(rgIsAnchor(b)||(tb!==0&&(mState[tb]===POWDER||mState[tb]===SOLID)))support=true;
        else if(tb!==0&&mState[tb]===LIQUID){liq++;lden+=mDen[tb]}}
      if(i>=W){const j=i-W;if(rgLab[j]!==c){perim++;const tj=type[j];if(tj!==0&&mState[tj]===LIQUID){liq++;lden+=mDen[tj]}}}else perim++;
      if(x>0){const j=i-1;if(rgLab[j]!==c){perim++;const tj=type[j];if(tj!==0&&mState[tj]===LIQUID){liq++;lden+=mDen[tj]}}}else perim++;
      if(x<W-1){const j=i+1;if(rgLab[j]!==c){perim++;const tj=type[j];if(tj!==0&&mState[tj]===LIQUID){liq++;lden+=mDen[tj]}}}else perim++;
    }
    const sub=perim?liq/perim:0,Ld=liq?lden/liq:1;
    const acc=RG_G*(1-sub*Ld/D);
    if(support&&acc>=0){
      if(v>1.2)rgImpact(c,v);
      if(v!==0||f!==0)rgSet(c,0,0);
      continue;
    }
    v=v*(1-0.14*sub)+acc;
    if(v>RG_VMAX)v=RG_VMAX;if(v<-RG_VUP)v=-RG_VUP;
    if(support&&v>0)v=0;
    f+=v;let moves=f>0?Math.floor(f):Math.ceil(f);f-=moves;
    if(moves!==0){
      // sort cells by index so we can move bottom-up (down) or top-down (up)
      const sl=rgCells.subarray(st,st+len);sl.sort();
      const down=moves>0;let n=Math.abs(moves);
      while(n--){
        let ok=true;
        if(down){
          for(let k=st;k<st+len;k++){const b=rgCells[k]+W;if(b>=N||(rgLab[b]!==c&&(!rgPassDown(type[b])||rgIsAnchor(b)))){ok=false;break}}
          if(!ok){if(v>1.2)rgImpact(c,v);v=0;f=0;break}
          if(v>1.5)rgEnter(c,v,st,len);
          for(let k=st+len-1;k>=st;k--){const i=rgCells[k],j=i+W;const lj=rgLab[j];swap(i,j);rgLab[j]=c;rgLab[i]=lj===c?c:lj;rgCells[k]=j}
          // labels of bubbles: any cell we vacated that is not ours must not keep our label
          for(let k=st;k<st+len;k++){const i=rgCells[k]-W;if(i>=0&&rgLab[i]===c&&!rgOwn(c,i,st,len))rgLab[i]=0}
          rgHitWalkers(c,v);
        }else{
          for(let k=st;k<st+len;k++){const a=rgCells[k]-W;if(a<0||(rgLab[a]!==c&&(!rgPassUp(type[a])||rgIsAnchor(a)))){ok=false;break}}
          if(!ok){v=0;f=0;break}
          for(let k=st;k<st+len;k++){const i=rgCells[k],j=i-W;const lj=rgLab[j];swap(i,j);rgLab[j]=c;rgLab[i]=lj===c?c:lj;rgCells[k]=j}
          for(let k=st;k<st+len;k++){const i=rgCells[k]+W;if(i<N&&rgLab[i]===c&&!rgOwn(c,i,st,len))rgLab[i]=0}
        }
      }
    }
    rgCV[c]=v;rgCF[c]=f;rgSet(c,v,f);if(v!==0||f!==0)rgBusy=1;
  }
  rgLastMs=performance.now()-t0;
}
// is cell i one of component c's cells (cells are sorted ascending)
function rgOwn(c,i,st,len){let lo=st,hi=st+len-1;while(lo<=hi){const m=(lo+hi)>>1,v=rgCells[m];if(v===i)return true;if(v<i)lo=m+1;else hi=m-1}return false}
function rgSet(c,v,f){const st=rgStart[c],len=rgLen[c];for(let k=st;k<st+len;k++){const i=rgCells[k];rgV[i]=v;rgF[i]=f}}
function rgBBox(c){const st=rgStart[c],len=rgLen[c];let x0=W,x1=-1,y0=H,y1=-1;for(let k=st;k<st+len;k++){const i=rgCells[k],x=i%W,y=(i/W)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}return[x0,x1,y0,y1]}
// a falling body running into walkers shoves them aside and hurts them
function rgHitWalkers(c,v){
  if(!npcs.length)return;
  const [x0,x1,y0,y1]=rgBBox(c);const D=rgMass[c]/rgLen[c],len=rgLen[c];
  for(const n of npcs){const h=n.h||7;
    if(n.x<x0-0.5||n.x>x1+1.5)continue;
    if(n.y<y0||n.y-h>y1+0.5)continue;
    const side=n.x<(x0+x1+1)/2?-1:1;
    {const k=Math.min(2.6,0.8+v*0.25);if(n.vx*side<k)n.vx=side*k}n.vy=Math.max(n.vy,0.5);
    if(n.hp>0)n.hp-=Math.min(45,v*D*Math.sqrt(len)*0.08);
  }
}
// landing: rubble, splashes, heat, shock-sensitive explosives, walkers
function rgImpact(c,v){
  const st=rgStart[c],len=rgLen[c];const D=rgMass[c]/len;
  const [x0,x1,y0,y1]=rgBBox(c);
  const heat=Math.min(160,v*v*2.2);
  for(let k=st;k<st+len;k++){
    const i=rgCells[k],b=i+W;if(b<N&&rgLab[b]===c)continue;
    const t=type[i],tb=b<N?type[b]:WALL;
    if(b>=N){temp[i]+=heat*0.5;const hd=mHard[t];if(hd<1e5){const thr=2+hd*0.35;if(v>thr&&rnd()<Math.min(0.55,(v-thr)*0.12*Math.min(2,D/1.5+0.5))){flags[i]|=LOOSE;vy[i]=-rnd()*v*0.25;vx[i]=(rnd()-0.5)*v*0.45}}if(mShock[t]>0&&v>mShock[t]*0.8)temp[i]=Math.max(temp[i],mBoomT[t]+10);continue}
    temp[b]+=heat;temp[i]+=heat*0.5;
    if(tb!==0&&mShock[tb]>0&&v>mShock[tb]*0.8)temp[b]=Math.max(temp[b],mBoomT[tb]+10);
    if(mShock[t]>0&&v>mShock[t]*0.8)temp[i]=Math.max(temp[i],mBoomT[t]+10);
    if(tb!==0&&(mState[tb]===POWDER||mState[tb]===LIQUID||(flags[b]&LOOSE))){vy[b]=-(0.4+rnd())*v*0.3;vx[b]=(rnd()-0.5)*v*0.7}
    const hd=mHard[t];
    if(hd<1e5){const thr=2+hd*0.35;if(v>thr&&rnd()<Math.min(0.55,(v-thr)*0.12*Math.min(2,D/1.5+0.5))){flags[i]|=LOOSE;vy[i]=-rnd()*v*0.25;vx[i]=(rnd()-0.5)*v*0.45}}
  }
  // throw loose material beside the landing point outward and up
  const r=Math.min(9,1+(v*0.8)|0);
  for(let y=y1-1;y<=y1+1;y++){if(y<0||y>=H)continue;
    for(let side=-1;side<=1;side+=2){
      for(let d=1;d<=r;d++){const x=side<0?x0-d:x1+d;if(x<0||x>=W)break;const j=y*W+x,tj=type[j];
        if(tj===0||mState[tj]===GAS||mState[tj]===FIRE)continue;
        if(mState[tj]===POWDER||mState[tj]===LIQUID||(flags[j]&LOOSE)){const f=1-d/(r+1);vx[j]=side*(0.4+rnd())*v*0.5*f;vy[j]=-(0.3+rnd())*v*0.45*f}
        else break}}}
  // walkers nearby get knocked over, ones underneath are hurt badly
  if(npcs.length){const mass=rgMass[c];
    for(const n of npcs){const h=n.h||7;if(Math.abs(n.y-(y1+1))>h)continue;
      if(n.x>=x0-0.5&&n.x<=x1+1.5){if(n.hp>0)n.hp-=Math.min(90,v*Math.sqrt(mass)*0.6);n.vx+=(n.x<(x0+x1+1)/2?-1:1)*v*0.3}
      else if(n.x>x0-r-1&&n.x<x1+r+2){const side=n.x<x0?-1:1;n.vx+=side*v*0.35;n.vy-=v*0.25}}}
}
// a fast body entering a liquid: shock-sensitive liquids go off, the surface splashes
function rgEnter(c,v,st,len){
  for(let k=st;k<st+len;k++){const i=rgCells[k],b=i+W;if(b>=N||rgLab[b]===c)continue;const tb=type[b];
    if(tb===0||mState[tb]!==LIQUID)continue;
    if(mShock[tb]>0&&v>mShock[tb]*0.8)temp[b]=Math.max(temp[b],mBoomT[tb]+10);
    // the liquid we push past ends up just above the body: throw it up as spray
    let a=i-W;while(a>=0&&rgLab[a]===c)a-=W;
    if(a>=0&&rnd()<0.5){const ta=type[a];if(ta!==0&&mState[ta]===LIQUID){vy[a]=-(0.3+rnd())*v*0.35;vx[a]=(rnd()-0.5)*v*0.5}}
  }
}
