const DUST=def({name:'Dust',state:'powder',color:'#9a8f86',den:0.9});


function hasAir(x,y){
  for(let d=0;d<4;d++){const nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;const t=type[ny*W+nx];if(t===0||mOx[t]||t===FIREM)return true}
  return false;
}
function canDisp(t,tb){
  if(tb===0)return true;const sb=mState[tb];
  if(sb===GAS||sb===FIRE)return mState[t]!==GAS&&mState[t]!==FIRE;
  if(sb===LIQUID){if(mDen[t]>mDen[tb])return rnd()<(mState[t]===LIQUID?0.5:0.65);return false}
  return false;
}
function ballistic(i,x,y,t){
  const ax=vx[i],ay=vy[i];const steps=Math.ceil(Math.max(Math.abs(ax),Math.abs(ay)));
  if(steps<1)return false;
  const sx=ax/steps,sy=ay/steps;let fx=x+0.5,fy=y+0.5,cur=i,hit=false;
  for(let s=0;s<steps;s++){
    fx+=sx;fy+=sy;const nx=fx|0,ny=fy|0;
    if(nx<0||ny<0||nx>=W||ny>=H){hit=true;break}
    const j=ny*W+nx;if(j===cur)continue;
    if(canDisp(t,type[j])){swap(cur,j);cur=j}else{hit=true;break}
  }
  if(hit){vx[cur]*=-0.25;vy[cur]=vy[cur]>0?0:vy[cur]*-0.2;if(mShock[t]&&Math.abs(ax)+Math.abs(ay)>mShock[t]){temp[cur]=mBoomT[t]+10}}
  else{vx[cur]*=0.9;}
  if(mState[t]!==GAS)vy[cur]+=0.3;else vy[cur]*=0.85;
  if(Math.abs(vx[cur])<0.3&&Math.abs(vy[cur])<0.4&&mState[t]===GAS){vx[cur]=0;vy[cur]=0}
  if(Math.abs(vx[cur])<0.25)vx[cur]=0;
  stamp[cur]=fs;return true;
}
function movePowder(i,x,y,t){
  if(vx[i]!==0||vy[i]<0)if(ballistic(i,x,y,t))return;
  let v=vy[i]+0.3;if(v>7)v=7;
  let steps=v|0;if(rnd()<v-steps)steps++;if(steps<1)steps=1;
  let cur=i,cy=y;
  for(let s=0;s<steps;s++){if(cy>=H-1)break;const j=cur+W;if(canDisp(t,type[j])){swap(cur,j);cur=j;cy++}else break}
  if(cur!==i){vy[cur]=v;return}
  if(mShock[t]&&vy[i]>mShock[t]){temp[i]=mBoomT[t]+10}
  vy[i]=0;if(y>=H-1)return;
  if(mState[t]===POWDER&&rnd()<0.12)return; // friction keeps steeper slopes
  const d=rnd()<0.5?1:-1;
  for(let k=0;k<2;k++){const dd=k?-d:d,nx=x+dd;if(nx<0||nx>=W)continue;const j=i+W+dd;if(canDisp(t,type[j])&&canDisp(t,type[i+dd])){swap(i,j);return}}
}
function moveLiquid(i,x,y,t){
  if(vx[i]!==0||vy[i]<0)if(ballistic(i,x,y,t))return;
  let v=vy[i]+0.3;if(v>6)v=6;
  let steps=v|0;if(rnd()<v-steps)steps++;if(steps<1)steps=1;
  let cur=i,cy=y;
  for(let s=0;s<steps;s++){if(cy>=H-1)break;const j=cur+W;if(canDisp(t,type[j])){swap(cur,j);cur=j;cy++}else break}
  if(cur!==i){vy[cur]=v;return}
  if(mShock[t]&&vy[i]>mShock[t]){temp[i]=mBoomT[t]+10}
  vy[i]=0;
  if(y<H-1){const d=rnd()<0.5?1:-1;for(let k=0;k<2;k++){const dd=k?-d:d,nx=x+dd;if(nx<0||nx>=W)continue;const j=i+W+dd;if(canDisp(t,type[j])){swap(i,j);return}}}
  if(mVisc[t]&&rnd()<mVisc[t])return;
  const ck=ckOf(i),cf=cF[ck];if(cf===0)return; // the pool is level: rest
  const d=(aux[i]&128)?-1:1;let cur2=i,n=mDisp[t];
  for(let s=1;s<=n;s++){const nx=x+d*s;if(nx<0||nx>=W)break;const j=y*W+nx;const tb=type[j];
    if(tb===0||mState[tb]===GAS||mState[tb]===FIRE){swap(cur2,j);cur2=j}
    else if(mState[tb]===LIQUID&&tb!==t&&mDen[t]>mDen[tb]&&rnd()<0.3){swap(cur2,j);cur2=j;break}
    else break}
  if(cur2===i)aux[i]^=128;else{cF[ck]=cf;const c2=ckOf(cur2);if(c2!==ck)cF[c2]=Math.max(1,cf)}
}
function moveGas(i,x,y,t){
  if(mLife[t]>0&&--life[i]<=0){type[i]=0;flags[i]=0;return}
  if(mGlowCol[t]&&life[i]>0)life[i]--;
  if(vx[i]!==0||vy[i]!==0)if(ballistic(i,x,y,t))return;
  if(y<4||(y<surfY[x]-12&&y<colY[x]-4&&rnd()<0.0025&&type[i-1]===0&&type[i+1]===0&&type[i-W]===0)){type[i]=0;flags[i]=0;return} // stray gas thins out in the open sky
  const T=temp[i];const ed=mDen[t]*295/(T+273);
  let b=(0.0012-ed)/0.0012;if(b>1)b=1;if(b<-1.5)b=-1.5;
  const pUp=0.5+b*0.42;
  let dy=0;const r=rnd();if(r<0.7){dy=rnd()<pUp?-1:1}
  const dx=((rnd()*3)|0)-1;
  if(dy===0&&dx===0)return;
  const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)return;
  const j=ny*W+nx,tb=type[j];
  if(tb===0){swap(i,j);return}
  const sb=mState[tb];
  if(sb===GAS&&tb!==t){const eb=mDen[tb]*295/(temp[j]+273);if((dy<0&&ed<eb)||(dy>0&&ed>eb)||rnd()<0.08)swap(i,j)}
  else if(sb===FIRE&&dy>0){swap(i,j)}
}
/* ================= Realistic fire (drop-in for moveFire / burn) =================
   Fire cell data:
     temp[i]  flame gas temperature in °C (vx[i] keeps the flame's core temperature) (born ~950-1500 for ordinary fuels, 2000+ for
              Mg/thermite/O2-fed; cools as it rises; dies under ~430 °C)
     life[i]  counts down every step (born 14-50); fade the last ~6 steps
     aux[i]   bits 0-3 flame-test tint (FLAMES index), bit 4 (16) sooty flame,
              bit 6 (64) ember (ballistic glowing particle using vx/vy)
   Burning fuel cells: flags bit 3 (8) = smouldering (burning without air: glow, no flame)
                       life[i] on burning solids/powders = char progress 0..100
*/
const F_TINT=15,F_SOOT=16,F_EMB=64,F_SMOL=8;
let fTurb=new Float32Array(0),fTurbF=-1;
function fireWind(x,y){
  if(fTurbF!==frame){fTurbF=frame;if(fTurb.length!==W>>2)fTurb=new Float32Array(W>>2);
    const a=frame*0.11,b=frame*0.043;
    for(let q=0,k=0;q<W>>2;q++,k+=4)fTurb[q]=0.6*Math.sin(k*0.23+a)+0.5*Math.sin(k*0.067-b+2*Math.sin(k*0.011+b*0.7));
  }
  let k=(x+(y>>2)*5)%W;if(k<0)k+=W;return fTurb[k>>2];
}
// coarse oxygen field (8x8 blocks): burning uses it up, it mixes between blocks only where gas can
// actually pass (walls seal), and blocks on the top edge breathe fresh air (open sky)
let fO2=new Float32Array(0),fBW=0,fO2F=-1;
function fOpenRow(y,x0,x1){const r=y*W;for(let x=x0;x<=x1;x++){const s=mState[type[r+x]];if(s===SOLID||s===POWDER||s===LIQUID)return false}return true}
function fOpenCol(x,y0,y1){for(let y=y0;y<=y1;y++){const s=mState[type[y*W+x]];if(s===SOLID||s===POWDER||s===LIQUID)return false}return true}
function fireO2(x,y){
  if(fO2F!==frame){fO2F=frame;const bw=(W+7)>>3,bh=(H+7)>>3;
    if(fO2.length!==bw*bh||fBW!==bw){fO2=new Float32Array(bw*bh).fill(1);fBW=bw}
    if((frame&1)===0){
      for(let c=0;c<NC;c++){if(!cT[c])continue;const bx0=(c&(CW-1))<<3,by0=(c>>CWB)<<3;
        for(let by=by0;by<by0+8;by++)for(let bx=bx0;bx<bx0+8;bx++){const a=by*bw+bx;
          if(by*8<surfY[bx*8]-4)fO2[a]+=(1-fO2[a])*0.15;
          if(bx<bw-1){const d=fO2[a+1]-fO2[a];if(d>0.003||d<-0.003){const xa=bx*8+4,xb=Math.min(W-1,xa+8);let o=0;
            for(let r=1;r<8;r+=2){const yy=by*8+r;if(yy<H&&fOpenRow(yy,xa,xb))o++}
            if(o){const f=d*0.12*o;fO2[a]+=f;fO2[a+1]-=f}}}
          if(by<bh-1){const d=fO2[a+bw]-fO2[a];if(d>0.003||d<-0.003){const ya=by*8+4,yb=Math.min(H-1,ya+8);let o=0;
            for(let q=1;q<8;q+=2){const xx=bx*8+q;if(xx<W&&fOpenCol(xx,ya,yb))o++}
            if(o){const f=d*0.12*o;fO2[a]+=f;fO2[a+bw]-=f}}}
        }}
    }}
  return (y>>3)*fBW+(x>>3);
}
function fireDie(i,a){
  const T=temp[i];
  if((a&F_SOOT)?rnd()<(T<600?0.32:0.2):rnd()<0.03){changeType(i,SMOKE);temp[i]=T>450?450:T}
  else{type[i]=0;flags[i]=0;aux[i]=0;life[i]=0;vx[i]=0;vy[i]=0}
}
function fireCanIgnite(j,tb){return mFlam[tb]>0&&!(flags[j]&BURN)&&(!mLooseFlam[tb]||flags[j]&LOOSE||mState[tb]!==SOLID)}
function moveEmber(i,x,y,a){
  if(--life[i]<=0||temp[i]<380){if(rnd()<0.12)changeType(i,ASH);else{type[i]=0;flags[i]=0;aux[i]=0;vx[i]=0;vy[i]=0}return}
  temp[i]-=(temp[i]-AMB)*0.004;
  let ux=(vx[i]+fireWind(x,y)*0.04)*0.985,uy=(vy[i]+0.04)*0.985;if(uy>1.3)uy=1.3;
  vx[i]=ux;vy[i]=uy;
  const steps=(Math.abs(ux)>1||Math.abs(uy)>1)?2:1,px=ux/steps,py=uy/steps;
  let cur=i,cx=x,cy=y;
  for(let s=0;s<steps;s++){
    const mx=rnd()<Math.abs(px)?(px>0?1:-1):0,my=rnd()<Math.abs(py)?(py>0?1:-1):0;
    if(!mx&&!my)continue;
    const nx=cx+mx,ny=cy+my;
    if(nx<0||ny<0||nx>=W||ny>=H){type[cur]=0;flags[cur]=0;aux[cur]=0;vx[cur]=0;vy[cur]=0;return}
    const j=ny*W+nx,tb=type[j];
    if(tb===0||mState[tb]===GAS){swap(cur,j);cur=j;cx=nx;cy=ny;continue}
    // landed / hit something
    if(mQuench[tb]){type[cur]=0;flags[cur]=0;aux[cur]=0;vx[cur]=0;vy[cur]=0;return}
    if(fireCanIgnite(j,tb)){if(temp[j]<temp[cur])temp[j]+=(temp[cur]-temp[j])*0.3;if(rnd()<0.08+mFlam[tb]*15)wake(j),flags[j]|=BURN}
    else if(mBoom[tb]&&!mBurnSafe[tb])temp[j]=Math.max(temp[j],mBoomT[tb]+5);
    else if(mOx[tb]){changeType(j,FIREM);temp[j]=vx[j]=1500;vy[j]=0;aux[j]=a&F_TINT;life[j]=20}
    vx[cur]*=my?0.5:-0.3;vy[cur]=my>0?0:vy[cur]*0.3;break;
  }
  stamp[cur]=fs;
}
function moveFire(i,x,y){
  const a=aux[i];
  if(a&F_EMB){moveEmber(i,x,y,a);return}
  // vx holds the flame's own core temperature (the heat pass keeps bleeding temp[] into the air,
  // so the flame is a heat source each step); 0 / junk = not initialised yet
  let T=vx[i];if(!(T>=300))T=temp[i]>900?temp[i]:900;
  if(--life[i]<=0||T<400||y===0){temp[i]=T;fireDie(i,a);return}
  // flame-front neighbours: edges of a tongue lose heat faster (narrow, cooler tips)
  const l=x>0?type[i-1]:0,r=x<W-1?type[i+1]:0;
  let edge=(l===FIREM?0:1)+(r===FIREM?0:1);
  T-=(T-AMB)*(0.011+edge*0.011);
  if((frame&3)===0){const o=fO2[fireO2(x,y)];if(o<0.4)T-=(0.4-o)*250}
  // react with one random neighbour
  const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];let cling=false;
  if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx,tb=type[j];
    if(tb!==FIREM){
      const w=d===3||d>=6?1.6:(d===2||d===4||d===5?0.6:1); // up / down / side
      if(tb!==0&&temp[j]<T)temp[j]+=(T-temp[j])*0.08*w;           // convective + radiant heating
      if(fireCanIgnite(j,tb)){cling=true;if(rnd()<(mFlam[tb]*5+0.05)*w)wake(j),flags[j]|=BURN}
      else if(mOx[tb]&&rnd()<0.3){changeType(j,FIREM);temp[j]=vx[j]=Math.min(3400,Math.max(T*1.25+250,1500));vy[j]=0;aux[j]=a&~F_SOOT;life[j]=18+((rnd()*14)|0);life[i]+=6;T+=150}
      else if(mBoom[tb]&&!mBurnSafe[tb])temp[j]=Math.max(temp[j],mBoomT[tb]+5);
      else if(mQuench[tb]&&(a&F_TINT)!==T_MG&&rnd()<(mState[tb]===GAS?0.1:0.5)){temp[i]=T>600?600:T;if(tb===WATER&&rnd()<0.3)changeType(j,STEAM);fireDie(i,a);return}
    }
  }
  temp[i]=T;vx[i]=T;
  // a flame sitting on unlit fuel clings to it and keeps heating it (piloted ignition)
  if(y<H-1){const b=i+W,tb=type[b];if(fireCanIgnite(b,tb)){if(temp[b]<T)temp[b]+=(T-temp[b])*0.08;if(rnd()<(mFlam[tb]*5+0.05)*0.6)wake(b),flags[b]|=BURN;cling=true}}
  if(cling&&rnd()<0.6)return;
  // buoyant rise with turbulent sideways drift
  const wv=fireWind(x,y)*0.7+(rnd()-0.5)*1.1;
  const dx=wv>0.5?1:wv<-0.5?-1:0;
  const rise=T>1150&&rnd()<0.35?2:(rnd()<0.92?1:0);
  let cur=i,cx=x,cy=y;
  for(let s=0;s<rise;s++){
    if(cy===0)break;
    let tx=cx+(s===0?dx:0);if(tx<0||tx>=W)tx=cx;
    let j=(cy-1)*W+tx,tb=type[j];
    if(!(tb===0||(mState[tb]===GAS&&rnd()<0.6))){j=(cy-1)*W+cx;tb=type[j];tx=cx;
      if(!(tb===0||(mState[tb]===GAS&&rnd()<0.6))){ // blocked above: creep along the ceiling
        const sx=cx+(dx||(rnd()<0.5?-1:1));if(sx<0||sx>=W)break;j=cy*W+sx;tb=type[j];
        if(tb===0||(mState[tb]===GAS&&rnd()<0.6)){swap(cur,j);cur=j;cx=sx}
        break;
      }
    }
    swap(cur,j);cur=j;cx=tx;cy--;
  }
  // plume heat: the hot gas column heats what is above it
  if(cy>0){const u=cur-W,tu=type[u];if(tu!==0&&tu!==FIREM&&temp[u]<T)temp[u]+=(T-temp[u])*0.05}
}
function burn(i,x,y,t){
  const f=flags[i];const st=mState[t];
  if(!(f&BURN)){
    if(temp[i]>=mIgn[t]&&(!mLooseFlam[t]||f&LOOSE||st!==SOLID)&&(hasAir(x,y)||mNoQuench[t]))flags[i]=f|BURN;
    return false;
  }
  // scan the 4 neighbours once: air exposure, oxygen, best spot for a flame (prefer up)
  let air=0,ox=false,up=-1,side=-1;
  for(let k=0;k<4;k++){const nx=x+DX8[k],ny=y+DY8[k];if(nx<0||ny<0||nx>=W||ny>=H)continue;
    const j=ny*W+nx,tb=type[j];
    if(tb===0){air++;if(k===3)up=j;else if(k<2)side=j}
    else if(tb===FIREM)air++;
    else if(mOx[tb]){air++;ox=true}
  }
  // smother / quench and spread via one random neighbour
  const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];
  if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx,tb=type[j];
    if(mQuench[tb]&&!mNoQuench[t]&&(st!==GAS||mState[tb]!==GAS)&&rnd()<0.3){flags[i]=f&~(BURN|F_SMOL);temp[i]=Math.min(temp[i],mIgn[t]-30);if(tb===WATER&&rnd()<0.5)changeType(j,STEAM);return false}
    if(mOx[tb])ox=true;
    if(fireCanIgnite(j,tb)){
      const w=d===3||d>=6?1.6:(d===2||d===4||d===5?0.35:1); // fire climbs, creeps sideways, barely spreads down
      if(temp[j]<temp[i])temp[j]+=(temp[i]-temp[j])*0.1*w;
      if(rnd()<(mFlam[tb]*4+0.01)*w*(air?1:0.3)&&(mState[tb]===GAS||mNoQuench[tb]||hasAir(nx,ny)))wake(j),flags[j]|=BURN;
    }
    if(mBoom[tb]&&!mBurnSafe[tb])temp[j]=Math.max(temp[j],mBoomT[tb]+5);
  }
  const selfOx=mNoQuench[t]>0;
  const ob=fireO2(x,y),o2=ox||selfOx?1:fO2[ob];
  if(o2<0.3&&!selfOx&&!ox)air=0;
  if(st!==GAS&&!air&&!selfOx){
    // no oxygen: liquids go out, solids/powders smoulder (glow, no flame, slow char, slow death)
    if(st===LIQUID){if(rnd()<0.15)flags[i]=f&~BURN;return false}
    flags[i]=f|F_SMOL;
    const tg=mIgn[t]+120;temp[i]+=(tg-temp[i])*0.05;
    if(rnd()<0.004){flags[i]=f&~(BURN|F_SMOL);return false}
    if(rnd()<mFlam[t]*0.06)return charOrConsume(i,x,y,t,st,false);
    return false;
  }
  flags[i]=f&~F_SMOL;
  const bt=mBurnT[t];
  if(temp[i]<bt)temp[i]+=(bt-temp[i])*0.25;
  // radiant pre-heating of fuel a little further up / around
  if(rnd()<0.25){const rx=x+((rnd()*5)|0)-2,ry=y-1-((rnd()*3)|0);
    if(rx>=0&&ry>=0&&rx<W){const j=ry*W+rx,tb=type[j];if(mFlam[tb]>0&&temp[j]<temp[i])temp[j]+=(temp[i]-temp[j])*0.02}}
  // flames
  const soot=st!==GAS&&mTint[t]===0;
  if(st===GAS&&o2<0.3)return false;
  const pEmit=(st===GAS?0.9:st===LIQUID?0.55:0.4)*(ox?1.6:1)*(air>1?1:0.7)*(o2<1?o2:1);
  const fj=up>=0?up:side;
  if(fj>=0&&rnd()<pEmit){
    if(!ox&&!selfOx){const v=fO2[ob]-0.011;fO2[ob]=v<0?0:v}
    let FT=bt>900?bt+250:Math.max(950,bt+400);if(ox)FT=FT*1.2+300;if(FT>3400)FT=3400;
    wake(fj);type[fj]=FIREM;temp[fj]=vx[fj]=FT*(0.9+rnd()*0.15);vy[fj]=0;flags[fj]=0;
    aux[fj]=mTint[t]|(soot?F_SOOT:0);
    life[fj]=(st===GAS?14:st===LIQUID?34:28)+((rnd()*(st===GAS?10:20))|0)+(ox?10:0);
    stamp[fj]=fs;
  }
  // embers thrown up from burning wood-like solids
  if(soot&&st!==LIQUID&&up>=0&&type[up]===FIREM&&rnd()<0.006&&y>1){
    const e=up-W;if(type[e]===0){wake(e);type[e]=FIREM;temp[e]=850+rnd()*200;flags[e]=0;aux[e]=mTint[t]|F_EMB;life[e]=60+((rnd()*110)|0);vx[e]=(rnd()-0.5)*1.8;vy[e]=-(0.9+rnd()*1.6);stamp[e]=fs}
  }
  let rate=mFlam[t]*(o2<1?o2:1);if(ox)rate*=3;if(air===1&&st!==GAS)rate*=0.6;
  if(rnd()<rate){
    if(st===GAS&&ox&&rnd()<0.25){changeType(i,STEAM);explode(x,y,2.5,false);return true}
    return charOrConsume(i,x,y,t,st,ox);
  }
  // progressive charring of solids/powders (renderer can darken by life/100)
  if((st===SOLID||st===POWDER)&&life[i]<100&&rnd()<0.2+rate*40)life[i]++;
  return false;
}
function charOrConsume(i,x,y,t,st,ox){
  const bt=mBurnTo[t];const T=temp[i];changeType(i,bt<0?0:bt);temp[i]=T;
  if(bt===0||bt===-1){
    if(rnd()<(st===GAS?0.85:0.6)){type[i]=FIREM;flags[i]=0;vy[i]=0;
      let FT=mBurnT[t]>900?mBurnT[t]+250:Math.max(950,mBurnT[t]+400);if(ox)FT=FT*1.2+300;
      temp[i]=vx[i]=Math.min(3400,FT);aux[i]=mTint[t]|(st!==GAS&&mTint[t]===0?F_SOOT:0);life[i]=(st===GAS?10:22)+((rnd()*12)|0)}
  }else if(st===GAS&&rnd()<0.6){ // gas flash: the burnt volume becomes a short-lived flame
    type[i]=FIREM;flags[i]=0;vy[i]=0;temp[i]=vx[i]=Math.min(3400,mBurnT[t]+(ox?600:300));aux[i]=mTint[t];life[i]=8+((rnd()*10)|0);
  }
  return true;
}

function react(i,x,y,t){
  const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];
  if(nx<0||ny<0||nx>=W||ny>=H)return false;
  const j=ny*W+nx,r=RX[t*MAXM+type[j]];if(!r)return false;
  const R=RL[r-1];
  if(R.minT!==undefined&&temp[i]<R.minT&&temp[j]<R.minT)return false;
  if(rnd()>R.p)return false;
  const Ti=temp[i],Tj=temp[j];
  if(R.a!==undefined&&R.a>=0){changeType(i,R.a);temp[i]=Ti}
  if(R.b!==undefined&&R.b>=0){changeType(j,R.b);temp[j]=Tj}
  if(R.heat){temp[i]+=R.heat;temp[j]+=R.heat}
  wake(j);if(R.loosen)flags[j]|=LOOSE;if(R.loosenA)flags[i]|=LOOSE;
  if(R.burnB)wake(j),flags[j]|=BURN;if(R.burnA)flags[i]|=BURN;
  if(R.cool)temp[j]-=R.cool;if(R.coolA)temp[i]-=R.coolA;
  if(R.spawn>=0&&R.spawn!==undefined)spawnNear(i,x,y,R.spawn);
  if(R.fire)fireNear(i,x,y,R.tint||0);
  if(R.boom)explode(x,y,R.boom,false);
  return type[i]!==t;
}
function radio(i,x,y,t){
  const a=mRad[t];
  if(rnd()<a){emit(x,y,rnd()<mNeut[t]?1:0,rnd()<mNeut[t]?1.7:3);temp[i]+=mRadHeat[t]}
  if(mFiss[t]>0&&temp[i]>4500){setCell(i,FIREM);explode(x,y,15,true);return true}
  if(rnd()<mDecay[t]){const d=mDecayTo[t];if(d>=0){const T=temp[i],l=flags[i]&LOOSE;changeType(i,d);temp[i]=T+20;flags[i]|=l;emit(x,y,0,3)}}
  return false;
}
function behave(i,x,y,t,b){
  if(b>=40){const f=BEHX[b];return f?f(i,x,y,t):false}
  switch(b){
    case B_CLONE:{
      if(life[i]<=0){const d=(rnd()*4)|0,nx=x+DX8[d],ny=y+DY8[d];if(nx>=0&&ny>=0&&nx<W&&ny<H){const tb=type[ny*W+nx];if(tb&&tb!==CLONE&&tb!==VOID&&tb!==WALL)life[i]=tb}}
      else if(rnd()<0.3){const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx;if(type[j]===0){setCell(j,life[i]);stamp[j]=fs}}}
      return true}
    case B_VOID:for(let d=0;d<4;d++){const nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=ny*W+nx,tb=type[j];if(tb&&tb!==VOID&&tb!==WALL&&tb!==CLONE){wake(j);type[j]=0;flags[j]=0;temp[j]=ambAt(j)}}return true;
    case B_FIX:temp[i]=mFixT[t];return true;
    case B_BATT:if(frame%6===0){if(x<W-1)sparkFrom(i,i+1);if(x>0)sparkFrom(i,i-1);if(y<H-1)sparkFrom(i,i+W);if(y>0)sparkFrom(i,i-W)}return true;
    case B_CLOCK:if(frame%40===0){elec[i]=4;if(x<W-1)sparkFrom(i,i+1);if(x>0)sparkFrom(i,i-1);if(y<H-1)sparkFrom(i,i+W);if(y>0)sparkFrom(i,i-W)}return true;
    case B_REP:if(life[i]>0){if(--life[i]===0){const d=aux[i]&3,ox=x+DIRX[d],oy=y+DIRY[d];elec[i]=3;if(ox>=0&&oy>=0&&ox<W&&oy<H)sparkFrom(i,oy*W+ox)}}return true;
    case B_NOT:if(life[i]<1000)life[i]++;if(life[i]>20&&frame%8===0){const d=aux[i]&3,ox=x+DIRX[d],oy=y+DIRY[d];elec[i]=2;if(ox>=0&&oy>=0&&ox<W&&oy<H)sparkFrom(i,oy*W+ox)}return true;
    case B_LAMP:if(life[i]>0)life[i]--;return true;
    case B_COIL:return true;
    case B_ACC:if(life[i]>0)life[i]--;return true;
    case B_ENG:{
      if(store[i]<300){const d=(rnd()*4)|0,nx=x+DX8[d],ny=y+DY8[d];if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx,tb=type[j];
        if(tb===FTANK&&store[j]>0){const m=Math.min(store[j],100);store[j]-=m;store[i]+=m}
        else if(fuelAt(tb,j)){store[i]+=mState[tb]===GAS?30:100;eatCell(j)}}}
      if(store[i]>0&&airAround(x,y)){store[i]--;life[i]=20;if(temp[i]<110)temp[i]+=2;mechPush(i,x,y,40);
        if((frame+i)%10===0)spawnNear(i,x,y,rnd()<0.6?SMOKE:CO2,220,true)}
      else if(life[i]>0)life[i]--;
      return true}
    case B_STEAM:{
      if(store[i]<200){let ft=-1,wt=-1;
        for(let d=0;d<4;d++){const nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=ny*W+nx,tb=type[j];
          if(tb===STEAM){store[i]+=15;if(rnd()<0.5){changeType(j,WATER);temp[j]=60}else eatCell(j)}
          else if(tb===FTANK&&store[j]>=10)ft=j;else if(tb===WTANK&&store[j]>=5)wt=j}
        if(ft>=0&&wt>=0){store[ft]-=10;store[wt]-=5;store[i]+=30;if(rnd()<0.3)spawnNear(i,x,y,STEAM,140,true)}}
      if(store[i]>0){store[i]--;life[i]=20;mechPush(i,x,y,40)}else if(life[i]>0)life[i]--;
      return true}
    case B_MOTOR:if(life[i]>0){life[i]--;mechPush(i,x,y,25)}return true;
    case B_TANK:{
      if(store[i]<6000){const d=(rnd()*4)|0,nx=x+DX8[d],ny=y+DY8[d];if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx,tb=type[j];if(fuelAt(tb,j)){store[i]+=mState[tb]===GAS?30:100;eatCell(j)}}}
      if(store[i]>0&&temp[i]>450){const p=Math.min(10,2+store[i]/600);vHole(i);setCell(i,FIREM);temp[i]=1500;explode(x,y,p,false)}
      return true}
    case B_WTANK:{
      if(store[i]<6000){const d=(rnd()*4)|0,nx=x+DX8[d],ny=y+DY8[d];if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx,tb=type[j];if(tb===WATER||tb===SALTW){store[i]+=100;eatCell(j)}}}
      return true}
    case B_COMP:{if(life[i]<=0)return true;life[i]--;
      if(life[i]>1)for(let q=0;q<4;q++){const ax=x+DIRX[q],ay=y+DIRY[q];if(ax<0||ay<0||ax>=W||ay>=H)continue;const a=ay*W+ax;if(type[a]===COMP&&life[a]<life[i]-1)life[a]=life[i]-1}
      const d=aux[i]&3,fx=x+DIRX[d],fy=y+DIRY[d];if(fx<0||fy<0||fx>=W||fy>=H)return true;const j=fy*W+fx;if(pPass(type[j]))addP(j,0.5);return true}
    case B_VALVE:{for(let d=0;d<4;d++){const nx=x+DIRX[d],ny=y+DIRY[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=ny*W+nx;if(PR[j]>6){burstValve(i,PR[j]);return true}}return true}
    case B_CANNON:{
      if(life[i]<=0)return true;life[i]--;
      const d=aux[i]&3,fx=x+DIRX[d],fy=y+DIRY[d];if(fx<0||fy<0||fx>=W||fy>=H)return true;
      if(type[fy*W+fx]===t)return true;
      if(++store[i]<(mWRate[t]||90)/fireRate)return true;store[i]=0;
      const ux=DIRX[d],uy=DIRY[d],k=(mWeap[t]||7)-1,md=PROJ[k][3],sx0=fx+ux,sy0=fy+uy;
      for(let q=0;q<7;q++){const qx=fx+ux*q,qy=fy+uy*q;if(qx<0||qy<0||qx>=W||qy>=H)return true;const tq=type[qy*W+qx];if(tq&&mState[tq]!==GAS&&mState[tq]!==FIRE&&mState[tq]!==LIQUID){store[i]=0;return true}}
      if(md==='mortar')fireShot(sx0,sy0-(ux?1:0),ux*5.5,uy?uy*8:-7.5,k);
      else if(md==='rocket'){for(let r=0;r<2;r++)fireShot(sx0-ux*r*2,sy0-uy*r*2,ux*2.6+(rnd()-0.5)*0.2,uy*2.6-(ux?0.25:0)+(rnd()-0.5)*0.2,k)}
      else{const sp=md==='rail'?14:md==='mini'?12:md==='auto'?13:12,spr=md==='mini'?0.08:md==='auto'?0.03:0;const an=Math.atan2(uy,ux)+(rnd()-0.5)*spr;fireShot(sx0,sy0,Math.cos(an)*sp,Math.sin(an)*sp-(ux&&k===6?0.7:0),k)}
      if(md!=='mini'&&md!=='auto')for(let q=0;q<3;q++)spawnNear(i,x,y,SMOKE,200,false);
      return true}
    case B_GEAR:case B_CONV:case B_FAN:case B_PUMP:case B_DRILL:case B_GEN:{
      if(life[i]<=0)return true;const L=life[i]-1;life[i]=L;if(L>1)mechPush(i,x,y,L-1);
      const d=aux[i]&3;
      if(b===B_CONV){if(frame&1)return true;const hd=d===2||d===3?-1:1;
        if(y>0){const a=i-W,ta=type[a];if(ta&&(mState[ta]===POWDER||mState[ta]===LIQUID||((flags[a]&LOOSE)&&mState[ta]===SOLID))){const nx=x+hd;if(nx>=0&&nx<W){const dj=a+hd,td=type[dj];if(td===0||mState[td]===GAS)swap(a,dj)}}}
        for(const n of npcs){if((n.x|0)===x&&Math.round(n.y)===y-1)n.x+=hd*0.12}}
      else if(b===B_FAN){if(frame&1)return true;const ddx=DIRX[d],ddy=DIRY[d];
        for(let k=1;k<=16;k++){const nx=x+ddx*k,ny=y+ddy*k;if(nx<0||ny<0||nx>=W||ny>=H)break;const j=ny*W+nx,tj=type[j];if(tj===0)continue;const st=mState[tj];
          if(st===SPECIAL||(st===SOLID&&!(flags[j]&LOOSE)))break;if(st===FIRE)continue;
          const s=0.7*(1-k/20);wake(j);vx[j]=Math.max(-5,Math.min(5,vx[j]+ddx*s));vy[j]=Math.max(-5,Math.min(5,vy[j]+ddy*s))}
        if(npcs.length&&(frame&3)===0)for(const n of npcs){const rx=n.x-x-0.5,ry=n.y-n.h*0.5-y,along=rx*ddx+ry*ddy,side=Math.abs(rx*ddy-ry*ddx);if(along>0&&along<16&&side<n.h*0.6+1){n.vx+=ddx*0.12;n.vy+=ddy*0.12}}}
      else if(b===B_PUMP){if(frame&1)return true;const bx=x-DIRX[d],by=y-DIRY[d],fx=x+DIRX[d],fy=y+DIRY[d];
        if(bx>=0&&by>=0&&bx<W&&by<H&&fx>=0&&fy>=0&&fx<W&&fy<H){const bj=by*W+bx,fj=fy*W+fx;if(mState[type[bj]]===LIQUID){const tf=type[fj];if(tf===0||mState[tf]===GAS)swap(bj,fj)}}}
      else if(b===B_DRILL){if(frame&3)return true;const fx=x+DIRX[d],fy=y+DIRY[d];if(fx<0||fy<0||fx>=W||fy>=H)return true;const j=fy*W+fx,tj=type[j];
        if(tj&&tj!==WALL&&!mBeh[tj]&&!mVeh[tj]&&mState[tj]!==SPECIAL&&mHard[tj]<1e5){temp[j]+=6;
          if(mState[tj]===SOLID&&!(flags[j]&LOOSE)){if(rnd()<0.5/(1+mHard[tj]*0.15)){wake(j);flags[j]|=LOOSE}}
          else if(mState[tj]===POWDER||(flags[j]&LOOSE)){wake(j);vx[j]=DIRX[d]*1.5+(rnd()-0.5);vy[j]=DIRY[d]*1.5-0.6}}}
      else if(b===B_GEN){if(L>=28&&frame%6===0){for(let k=0;k<4;k++){const nx=x+DIRX[k],ny=y+DIRY[k];if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=ny*W+nx;if(!mMech[type[j]])sparkFrom(-1,j)}}}
      return true}
  }
  return false;
}
function updateCell(i,x,y,t){
  const T=temp[i];
  if(T>mUpT[t]&&rnd()<0.25){const u=mUp[t];if(u>=0){if(mState[u]===GAS&&mState[t]!==GAS)addP(i,2);changeType(i,u);return}}
  else if(T<mDnT[t]&&rnd()<0.25){const u=mDn[t];if(u>=0){changeType(i,u);return}}
  if(mBoom[t]>0&&(T>mBoomT[t]||((flags[i]&BURN)&&!mBurnSafe[t]))){detonate(i,x,y,t);return}
  if(mRad[t]>0){if(radio(i,x,y,t))return;t=type[i]}
  if(t===ANTI&&antiStep(i,x,y))return;
  if(mPlant[t]&&plantStep(i,x,y,t))return;
  const b=mBeh[t];if(b&&behave(i,x,y,t,b))return;
  if(mFlam[t]>0&&burn(i,x,y,t))return;
  if(mReact[t]&&react(i,x,y,t))return;
  const st=mState[t];
  if(st===POWDER)movePowder(i,x,y,t);
  else if(st===LIQUID)moveLiquid(i,x,y,t);
  else if(st===GAS)moveGas(i,x,y,t);
  else if(st===FIRE)moveFire(i,x,y);
  else if(st===SOLID&&(flags[i]&LOOSE))movePowder(i,x,y,t);
}
/* heat moves between touching cells, in awake chunks only. A strong flow keeps a chunk awake and wakes its neighbour. */
function heatPair(i,j){const ti=type[i],tj=type[j],dT=temp[j]-temp[i];if(dT<0.05&&dT>-0.05)return 0;const ci=mCap[ti],cj=mCap[tj],q=dT*mK[ti]*mK[tj]*2*ci*cj/(ci+cj);temp[i]+=q/ci;temp[j]-=q/cj;return (dT>10||dT<-10)&&(q>0.5||q<-0.5)?1:0}
function heatPass(){for(let c=0;c<NC;c++)if(cT[c]&&!(lod&&rests(c&(CW-1),c>>CWB)))heatChunk(c)}
function heatRow(i,down,amb){let hot=0;
      for(let k=0;k<CS;k++,i++){const ti=type[i];
        if(elec[i])elec[i]=elec[i]>2?elec[i]-2:0;if(ecool[i])ecool[i]=ecool[i]>2?ecool[i]-2:0;
        let Ti=temp[i];const ki=mK[ti],ci=mCap[ti];
        if(k<CM){const j=i+1,tj=type[j],dT=temp[j]-Ti;if(dT>0.05||dT<-0.05){const cj=mCap[tj],q=dT*ki*mK[tj]*2*ci*cj/(ci+cj);Ti+=q/ci;temp[j]-=q/cj;if((q>0.5||q<-0.5)&&(dT>10||dT<-10))hot=1}}
        if(down){const j=i+W,tj=type[j],dT=temp[j]-Ti;if(dT>0.05||dT<-0.05){const cj=mCap[tj],q=dT*ki*mK[tj]*2*ci*cj/(ci+cj);Ti+=q/ci;temp[j]-=q/cj;if((q>0.5||q<-0.5)&&(dT>10||dT<-10))hot=1}}
        if(ti===0)Ti+=(amb-Ti)*0.024;else if(Ti>900)Ti-=(Ti-amb)*0.0008;
        temp[i]=Ti<-273?-273:Ti;
      }return hot}
function heatChunk(c){
    const cx=c&(CW-1),cy=c>>CWB,x0=cx<<CB,y0=cy<<CB,amb=cAmb[c],y1=y0+CS;let hot=0;
    for(let y=y0;y<y1;y++)hot|=heatRow((y<<WB)+x0,y<y1-1,amb);
    // heat alone keeps a chunk going only near the view: rock around far-off magma would never rest
    if(hot&&cT[c]<10&&nearView(c))cT[c]=10;
    // borders: right and bottom always, left and top only when that neighbour is asleep and will not do it
    if(cx<CW-1){let h=0;for(let y=y0,i=(y0<<WB)+x0+CM;y<y1;y++,i+=W)h|=heatPair(i,i+1);if(h&&cT[c+1]<10)softWake(c+1)}
    if(cy<CH-1){let h=0;for(let k=0,i=((y1-1)<<WB)+x0;k<CS;k++,i++)h|=heatPair(i,i+W);if(h&&cT[c+CW]<10)softWake(c+CW)}
    if(cx>0&&!cT[c-1]){let h=0;for(let y=y0,i=(y0<<WB)+x0;y<y1;y++,i+=W)h|=heatPair(i-1,i);if(h)softWake(c-1)}
    if(cy>0&&!cT[c-CW]){let h=0;for(let k=0,i=(y0<<WB)+x0;k<CS;k++,i++)h|=heatPair(i-W,i);if(h)softWake(c-CW)}
}
function softWake(c){if(!nearView(c))return;if(cGen[c]!==uGen)saveChunk(c);cT[c]=10;cUsed[c]=1}
