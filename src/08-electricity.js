/* ================= Electricity ================= */
const SQN=1<<20,sq=new Int32Array(SQN);let sqn=0;
function sparkFrom(src,j){
  if(cT[ckOf(j)]<8)wake(j);
  const tj=type[j],b=mBeh[tj];
  if(b===B_REP||b===B_NOT){
    const x=j%W,y=(j/W)|0,d=aux[j]&3,bx=x-DIRX[d],by=y-DIRY[d];
    if(src===-1||(bx>=0&&by>=0&&bx<W&&by<H&&src===by*W+bx)){
      if(b===B_REP){if(life[j]===0)life[j]=(((aux[j]>>2)&3)+1)*4;elec[j]=Math.max(elec[j],2)}else{life[j]=0;elec[j]=2}
    }
    return;
  }
  if(b===B_ACC){if(life[j]===0){life[j]=10;elec[j]=3;accFire(j)}return}
  if(mMech[tj]){if(life[j]<25)life[j]=25;return}
  if(mElec[tj]){
    if(elec[j]===0&&ecool[j]===0){if(mElec[tj]===2&&rnd()<0.35)return;elec[j]=4;ecool[j]=9;if(sqn<SQN)sq[sqn++]=j}
    return;
  }
  if(mSparkBoom[tj])temp[j]=Math.max(temp[j],mBoomT[tj]+50);
  else if(mFlam[tj]>0&&(!mLooseFlam[tj]||flags[j]&LOOSE)&&rnd()<0.4)flags[j]|=BURN;
}
function electricity(){
  let h=0;
  while(h<sqn){
    const i=sq[h++],t=type[i],x=i%W,y=(i/W)|0;
    const b=mBeh[t];
    if(b===B_LAMP)life[i]=14;else if(b===B_COIL)temp[i]+=40;else if(b===B_MOTOR)life[i]=20;else temp[i]+=0.5;
    if(mGlowCol[t]&&mState[t]===GAS)life[i]=16;
    if((t===WATER||t===SALTW)&&rnd()<0.025){changeType(i,rnd()<0.66?HG2:O2);continue}
    if(x<W-1)sparkFrom(i,i+1);if(x>0)sparkFrom(i,i-1);if(y<H-1)sparkFrom(i,i+W);if(y>0)sparkFrom(i,i-W);
  }
  sqn=0;
}
