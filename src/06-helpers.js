/* ================= Helpers ================= */
const isEmptyish=t=>t===0;
function setCell(i,t,T){
  wake(i);if(t===WHEEL||t===BOULDER)cVeh[ckOf(i)]=1;
  type[i]=t;store[i]=0;vAtt[i]=0;pil[i]=0;temp[i]=T===undefined?(mSpawnT[t]===AMB?ambAt(i):mSpawnT[t]):T;vx[i]=0;vy[i]=0;life[i]=mLife[t]?mLife[t]+((rnd()*mLife[t]*0.5)|0):0;flags[i]=0;aux[i]=0;
}
function changeType(i,t){
  wake(i);type[i]=t;life[i]=mLife[t]?mLife[t]+((rnd()*mLife[t]*0.5)|0):0;flags[i]=0;aux[i]=0;
}
function swap(i,j){
  wake(i);wake(j);
  let a=type[i];type[i]=type[j];type[j]=a;
  let f=temp[i];temp[i]=temp[j];temp[j]=f;
  f=vx[i];vx[i]=vx[j];vx[j]=f; f=vy[i];vy[i]=vy[j];vy[j]=f;
  a=life[i];life[i]=life[j];life[j]=a; a=aux[i];aux[i]=aux[j];aux[j]=a;
  a=flags[i];flags[i]=flags[j];flags[j]=a; a=shade[i];shade[i]=shade[j];shade[j]=a; a=store[i];store[i]=store[j];store[j]=a;
  stamp[j]=fs;stamp[i]=fs;
}
function spawnNear(i,x,y,t,T,up){
  for(let k=0;k<4;k++){
    const d=up&&k<2?3:(rnd()*8)|0; const nx=x+DX8[d],ny=y+DY8[d];
    if(nx<0||ny<0||nx>=W||ny>=H)continue; const j=ny*W+nx;
    if(type[j]===0){setCell(j,t,T);if(t===FIREM)aux[j]=0;stamp[j]=fs;return j}
  }
  return -1;
}
function fireNear(i,x,y,tint){const j=spawnNear(i,x,y,FIREM,undefined,true);if(j>=0)aux[j]=tint;}

/* ================= Explosions ================= */
const flashes=[];let boomBudget=0;
function explode(cx,cy,power,nuclear){
  if(boomBudget<=0){const i=cy*W+cx;temp[i]+=power*150;return}
  boomBudget--;
  const r=Math.min(46,(power*2.3)|0)+2,r2=r*r;wakeRect(cx-r-1,cy-r-1,cx+r+1,cy+r+1);
  flashes.push({x:cx,y:cy,r,t:0,n:!!nuclear});if(power>3)shake(Math.min(5,power*0.22)*Math.max(0,1-Math.hypot(cx-VX-viewW()/2,cy-VY-viewH()/2)/(viewW()+200)));
  for(let k=0,m=Math.min(60,power*7);k<m;k++){const a=rnd()*6.283,v=rnd()*power*0.16+0.15;fxP(cx,cy,Math.cos(a)*v,Math.sin(a)*v-0.25,30+rnd()*70,0.3+rnd()*0.6,k&3?'#ffb057':'#fff1c4',{g:0.014,add:true,streak:3.5,drag:0.012})}
  for(let k=0,m=Math.min(26,power*3);k<m;k++){const a=rnd()*6.283,v=rnd()*0.35;fxP(cx+Math.cos(a)*r*0.4,cy+Math.sin(a)*r*0.4,Math.cos(a)*v,Math.sin(a)*v-0.08,120+rnd()*160,r*0.3+rnd()*r*0.25,'#4a4541',{drag:0.02,a:0.34,grow:0.02})}
  for(let dy=-r;dy<=r;dy++){const y=cy+dy;if(y<0||y>=H)continue;
    for(let dx=-r;dx<=r;dx++){const x=cx+dx;if(x<0||x>=W)continue;const d2=dx*dx+dy*dy;if(d2>r2)continue;
      const i=y*W+x,t=type[i],d=Math.sqrt(d2),f=1-d/r;if(pPass(t))addP(i,power*0.4*f);
      temp[i]=Math.min(9000,temp[i]+power*110*f);
      if(t===0){if(f>0.45&&rnd()<0.55){setCell(i,FIREM);life[i]=(10+rnd()*25)|0}continue}
      if(mBoom[t]>0){temp[i]=Math.max(temp[i],mBoomT[t]+10);continue}
      const s=power*f*1.6;
      if(mVeh[t]){if(f>(t===ARMOR?0.6:0.3))damagePart(i);if(mHard[type[i]]<s*0.5&&f>0.5&&type[i]!==0){flags[i]|=LOOSE;const inv=d>0?1/d:0;vx[i]+=dx*inv*s*0.5;vy[i]+=dy*inv*s*0.5-0.6}continue}
      if(mHard[t]<s){
        if(f>0.55&&mHard[t]<s*0.35){setCell(i,rnd()<0.6?FIREM:SMOKE);continue}
        if(mStatic[t]&&mState[t]===SOLID)flags[i]|=LOOSE;
        if(mState[t]!==SPECIAL){const inv=d>0?1/d:0;vx[i]+=dx*inv*s*0.7;vy[i]+=dy*inv*s*0.7-0.6}
      }
    }}
  for(const n of npcs){const ddx=n.x-cx,ddy=(n.y-n.h*0.4)-cy,d=Math.hypot(ddx,ddy);if(d<r*1.4){const f=1-d/(r*1.4);n.hp-=power*14*f;n.vx+=(ddx/(d||1))*power*0.5*f;n.vy+=(ddy/(d||1))*power*0.5*f-1;n.air=true;if(f>0.4)n.burn=Math.max(n.burn,60)}}
  if(units.length)uBlast(cx,cy,power,r);
  hook('boom',cx,cy,power);sfx('boom',cx,cy,Math.min(1,0.25+power/14));
  if(nuclear){for(let k=0;k<40;k++)emit(cx,cy,0,3);for(let k=0;k<20;k++)emit(cx,cy,1,1.6)}
}
function detonate(i,x,y,t){const p=mBoom[t];setCell(i,FIREM);temp[i]=1500;explode(x,y,p,false)}
