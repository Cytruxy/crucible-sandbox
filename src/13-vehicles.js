/* ================= Machines and vehicles =================
   A vehicle is a group of touching car parts (chassis, wheels, engines, motors, tanks, batteries, lamps)
   with at least one wheel. Running engines push it along when a wheel is on the ground. */
function mechPush(i,x,y,L){
  if(x<W-1){const j=i+1;if(mMech[type[j]]&&life[j]<L)life[j]=L}
  if(x>0){const j=i-1;if(mMech[type[j]]&&life[j]<L)life[j]=L}
  if(y<H-1){const j=i+W;if(mMech[type[j]]&&life[j]<L)life[j]=L}
  if(y>0){const j=i-W;if(mMech[type[j]]&&life[j]<L)life[j]=L}
}
function fuelAt(tb,j){return tb!==0&&mFlam[tb]>0&&!mBoom[tb]&&(mState[tb]===LIQUID||mState[tb]===GAS)&&!(flags[j]&BURN)}
function eatCell(j){wake(j);type[j]=0;flags[j]=0;life[j]=0;aux[j]=0;vx[j]=0;vy[j]=0}
function airAround(x,y){for(let d=0;d<8;d++){const nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;const t=type[ny*W+nx];if(t===0||mOx[t])return true}return false}
const VCAP=8000;
const VTM=1<<20,vLab=new Int32Array(N),vTouched=new Int32Array(VTM),vStk=new Int32Array(VCAP+8),vBuf=new Int32Array(VCAP+8);
const vV=new Float32Array(N),vF=new Float32Array(N),vY=new Float32Array(N),vStat=new Uint8Array(N),vAtt=new Uint8Array(N),pil=new Uint8Array(N);let vTN=0;
let carSpeed=4;try{const v=+localStorage.getItem('crucible.carspeed');if(v>=1&&v<=10)carSpeed=v}catch(e){}
const VSTAT=['','driving','','no wheel is resting on the ground','blocked by something too tall to climb','it has no engine or motor','out of fuel: pour oil or methane onto the fuel tank','the engine needs air on at least one side','the motor has no power: put a battery against it','the steam engine needs steam, or a fuel tank and a water tank on the car','wrecked: its engines are destroyed'];
const vFT=[],vWT=[],vEN=[];
const vHoles=[];function vHole(i){wake(i);if(vLab[i]&&vHoles.length<4000)vHoles.push(i)}
function vPass(t){return t===0||mState[t]===GAS||mState[t]===FIRE||mState[t]===LIQUID}
function vTake(list,amt){let got=0;for(const j of list){if(got>=amt)break;const m=Math.min(store[j],amt-got);store[j]-=m;got+=m}return got}
function vMove(k,d,c){const i=vBuf[k],j=i+d;swap(i,j);const tj=type[j];if(tj===WHEEL||tj===BOULDER||pil[i]===255)cVeh[ckOf(j)]=1;const at=vAtt[i];vAtt[i]=vAtt[j];vAtt[j]=at;const pq=pil[i];pil[i]=pil[j];pil[j]=pq;vLab[j]=c;vLab[i]=0;vV[i]=0;vF[i]=0;vY[i]=0;vBuf[k]=j;if(vTN<VTM)vTouched[vTN++]=j}
function vShift(c,len,d){
  const dx=d===1?1:d===-1?-1:0;
  for(let k=0;k<len;k++){const i=vBuf[k],j=i+d;if(j<0||j>=N)return false;if(dx){const x=i%W+dx;if(x<0||x>=W)return false}
    if(vLab[j]!==c&&!vPass(type[j]))return false}
  if(d>0){for(let k=len-1;k>=0;k--)vMove(k,d,c)}else{for(let k=0;k<len;k++)vMove(k,d,c)}
  return true;
}
function vRun(c,len){
  vFT.length=0;vWT.length=0;vEN.length=0;
  let v=0,f=0,vy=0,thrust=0,trac=0,support=false,liq=0,blocked=false,turbo=0,boost=0,wr=0,fx=0,fy=0,mass=0;
  for(let k=0;k<len;k++){const i=vBuf[k];if(temp[i]>650)damagePart(i);const t=type[i];
    {const xx=i%W;mass+=mDen[t];const mv=vV[i];if(mv>0.3&&xx>1&&vLab[i-1]!==c&&pPass(type[i-1])&&pPass(type[i-2])&&PR[i-2]>0.2)PR[i-1]=Math.max(PR[i-1],PR[i-2]*0.96);else if(mv<-0.3&&xx<W-2&&vLab[i+1]!==c&&pPass(type[i+1])&&pPass(type[i+2])&&PR[i+2]>0.2)PR[i+1]=Math.max(PR[i+1],PR[i+2]*0.96);if(xx>0&&vLab[i-1]!==c&&pPass(type[i-1]))fx+=PR[i-1];if(xx<W-1&&vLab[i+1]!==c&&pPass(type[i+1]))fx-=PR[i+1];if(i>=W&&vLab[i-W]!==c&&pPass(type[i-W]))fy+=PR[i-W];if(i+W<N&&vLab[i+W]!==c&&pPass(type[i+W]))fy-=PR[i+W]}
    if(t===WRECK){wr++;if(temp[i]>200&&rnd()<0.02)spawnNear(i,i%W,(i/W)|0,SMOKE,250,true)}
    if(Math.abs(vV[i])>Math.abs(v)){v=vV[i];f=vF[i]}if(vY[i]>vy)vy=vY[i];
    const b=i+W;
    if(b>=N){support=true;if(t===WHEEL)trac++}
    else if(vLab[b]!==c){const tb=type[b];if(!vPass(tb)){support=true;if(t===WHEEL){trac++;if(tb===BOOST){const bd=aux[b]&3;boost+=bd===2||bd===3?-1:1}}}else if(tb&&mState[tb]===LIQUID)liq++}
    const bh=mBeh[t];
    if(bh===B_TANK)vFT.push(i);else if(bh===B_WTANK)vWT.push(i);
    else if(bh===B_ENG||bh===B_STEAM||bh===B_MOTOR){vEN.push(i);if(life[i]>0){const d=aux[i]&3,sg=d===2||d===3?-1:1;if(aux[i]&4)turbo=1;thrust+=sg*(bh===B_ENG?((aux[i]&4)?2.2:1):bh===B_STEAM?0.8:0.6)}}
  }
  let pid=0;for(let k=0;k<len;k++){const q=pil[vBuf[k]];if(q>pid&&q<251)pid=q}
  if(pid){pilotScan(pid,len);const dr=pid===pilot.id?pilotDrive():0;thrust=dr*Math.max(1,Math.abs(thrust))}
  else if(thrust){for(let k=0;k<len;k++){const i=vBuf[k];if(mWeap[type[i]]&&life[i]<20)life[i]=20}}
  for(const e of vEN){const bh=mBeh[type[e]];
    if(bh===B_ENG&&store[e]<40&&vFT.length)store[e]+=vTake(vFT,80);
    else if(bh===B_STEAM&&store[e]<40&&vFT.length&&vWT.length){let fa=0,wa=0;for(const j of vFT)fa+=store[j];for(const j of vWT)wa+=store[j];
      if(fa>=20&&wa>=10){vTake(vFT,20);vTake(vWT,10);store[e]+=60;spawnNear(e,e%W,(e/W)|0,STEAM,140,true)}}}
  if(!support)vy=Math.min(vy+0.18,liq?0.5:4);else vy=Math.min(0,vy);
  vy+=fy*10/Math.max(1,mass);if(support&&vy>0)vy=0;if(vy<-8)vy=-8;
  v+=fx*10/Math.max(1,mass);
  if(trac){v+=thrust*0.05*(carSpeed/4)/(1+len/250);v*=thrust?0.985:0.9}else v*=support?(vEN.length?0.97:0.99):0.995;
  if(boost)v+=Math.sign(boost)*0.14*(carSpeed/4);
  if(vEN.length){const VMX=carSpeed*0.4*(turbo?1.7:1),BMX=VMX*2.2;
    if(v>BMX)v=BMX;if(v<-BMX)v=-BMX;
    if(v>VMX)v=Math.max(VMX,v*0.99);if(v<-VMX)v=Math.min(-VMX,v*0.99)}
  else{if(v>8)v=8;if(v<-8)v=-8}if(Math.abs(v)<0.01)v=0;
  vBuf.subarray(0,len).sort();
  if(vy>0){let n=vy>=1?vy|0:(rnd()<vy?1:0);while(n--){if(!vShift(c,len,W)){vy=0;break}}}
  else if(vy<0){let n=-vy>=1?(-vy)|0:(rnd()<-vy?1:0);while(n--){if(!vShift(c,len,-W)){vy=0;break}}}
  f+=v;
  while(f>=1||f<=-1){const dx=f>0?1:-1;
    if(vShift(c,len,dx)){f-=dx;continue}
    if(trac&&vShift(c,len,-W)){if(vShift(c,len,dx)){f-=dx;continue}vShift(c,len,W)}
    if(Math.abs(v)>3.5){const pr=(Math.abs(v)-3.2)*0.1;for(let k=0;k<len;k++){const i=vBuf[k],j=i+dx;if(j>=0&&j<N&&vLab[j]!==c&&!vPass(type[j])&&rnd()<pr){damagePart(i);temp[j]+=40;const tj=type[j];if(tj!==WALL&&!mVeh[tj]&&mState[tj]!==SPECIAL&&mHard[tj]<Math.abs(v)*(mass/len)*3){flags[j]|=LOOSE;vx[j]+=dx*Math.abs(v)*0.6;vy[j]-=0.6}}}}
    v=0;f=0;blocked=true;break}
  let sc=1;
  if(!trac)sc=3;
  else if(!thrust){if(!vEN.length)sc=wr?10:5;else{let hE=0,hM=0,fu=0;for(const e of vEN){const bh=mBeh[type[e]];if(bh===B_ENG){hE=1;fu+=store[e]}else if(bh===B_MOTOR)hM=1}for(const j of vFT)fu+=store[j];sc=hE?(fu>0?7:6):hM?8:9}}
  else if(blocked||Math.abs(v)<0.02)sc=4;
  for(let k=0;k<len;k++){const i=vBuf[k];vV[i]=v;vF[i]=f;vY[i]=vy;stamp[i]=0;vStat[i]=sc}
}
