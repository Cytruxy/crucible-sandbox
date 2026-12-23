/* ================= Power grid and reactors =================
   Touching grid parts (cable, panels, turbines, generators, battery banks) form a network, solved four times a second:
   what is made feeds the loads, what is left over charges the banks, and the banks cover what is missing. A network short of
   power serves its loads in turn. A live cable runs machines and sends current into wires, lamps, coils and motors that touch it.
   Units: watts and joules. A bank cell holds GCAP joules in store[i]. A turbine cell keeps its spin in life[i].
   A reactor core is a cluster of fuel rods. Its power follows its reactivity: fuel and moderator (water too) raise it, control rods
   and heat lower it. Lose the water and a core without moderator blocks calms down; one with them runs away. */
const GCAP=6000,GDT=0.25;
const CABLE=def({name:'Power cable',state:'solid',color:'#24282e',den:2,hard:6,cond:0.3,vary:0.03,beh:45,busy:0,desc:'Joins power sources, battery banks and machines over any distance. A live cable runs every machine, lamp, coil, motor and wire that touches it.'});
const SOLAR=def({name:'Solar panel',state:'solid',color:'#23457f',den:2.3,hard:5,vary:0.06,beh:45,busy:0,desc:'Makes 40 W a cell in full sun, when nothing stands between it and the sky. Clouds and dusk weaken it.'});
const WINDB=def({name:'Turbine footing',state:'solid',color:'#5b636c',den:3,hard:12,vary:0.04,beh:45,busy:0,desc:'The base of a wind turbine. Run a power cable to it.'});
const TURB=def({name:'Steam turbine',state:'solid',color:'#8a949e',den:6,hard:16,cond:0.12,vary:0.04,beh:46,busy:2,desc:'Steam that touches it turns it, gives up its heat and drips off as water. Join it to a power cable.'});
const FUEL=def({name:'Fuel rod',state:'solid',color:'#4d6a52',den:10,hard:14,cond:0.0015,cap:1,vary:0.05,beh:47,busy:2,desc:'Heats up once enough of it stands together with water or moderator blocks. Keep it under water and turn the heat into power with a steam turbine. Left dry and unchecked it melts down.'});
const CROD=def({name:'Control rod',state:'solid',color:'#3a3f45',den:4,hard:14,vary:0.04,beh:48,busy:0,desc:'Slows a reactor. The Power grid panel sets how far the rods are in, or lets them hold the core steady. Current sent into one drops them all at once.'});
const MODER=def({name:'Moderator',state:'solid',color:'#2d2f33',den:1.8,hard:8,cond:0.5,vary:0.08,mod:1,desc:'Graphite blocks. A reactor with them makes more power, and keeps running when its water is gone, which is how it melts down.'});
const RCASE=def({name:'Reactor casing',state:'solid',color:'#aab2ba',den:7,hard:55,cond:0.015,cap:2,nabs:0.6,vary:0.04,desc:'Thick wall that keeps heat, steam and radiation in.'});
const BBANK=def({name:'Battery bank',state:'solid',color:'#2b3a33',den:3,hard:10,vary:0.03,beh:45,busy:0,desc:'Stores 6000 joules a cell when the grid has power to spare, and gives it back when it runs short.'});
const SLAMP=def({name:'Street light',state:'solid',color:'#c9b98f',den:1.5,hard:4,vary:0.04,beh:49,busy:0,desc:'A bright warm light for the power grid. It uses 30 W and switches itself off in daylight.'});
mMech[CROD]=1;
const gk=new Uint8Array(MAXM);gk[CABLE]=1;gk[SOLAR]=2;gk[WINDB]=3;gk[TURB]=4;gk[BBANK]=5;gk[GEN]=6;
const loadW=new Uint16Array(MAXM);for(let t=0;t<M.length;t++)if(mMech[t])loadW[t]=150;loadW[GEN]=0;loadW[CROD]=0;loadW[PPUMP]=110;loadW[PVALVE]=0;loadW[SLAMP]=30;
const sparkW=new Uint16Array(MAXM);sparkW[WIRE]=60;for(let t=0;t<M.length;t++){const b=mBeh[t];if(b===B_LAMP)sparkW[t]=30;else if(b===B_COIL)sparkW[t]=300;else if(b===B_MOTOR)sparkW[t]=220;else if(b===B_REP||b===B_NOT)sparkW[t]=5;else if(b===B_ACC)sparkW[t]=400}
const gOf=new Map(),gNets=new Set();let gNew=[],gUndoN=0,gSel=null;
const gReg=i=>{if(!gOf.has(i)){gOf.set(i,null);gNew.push(i)}};
BEHX[45]=(i,x,y,t)=>{if(((frame+i)&7)===0&&!gOf.has(i))gReg(i);return true};
/* steam turbine: takes heat from steam beside it; cool steam turns to water */
BEHX[46]=(i,x,y,t)=>{
  if(((frame+i)&7)===0&&!gOf.has(i))gReg(i);
  let L=life[i];for(let d=0;d<4;d++){const j=i+PDX[d];if(type[j]!==STEAM)continue;const T=temp[j];if(T<128){if(rnd()<0.75){changeType(j,WATER);temp[j]=82;L+=26}}else{const q=Math.min(90,(T-100)*0.35);temp[j]=T-q;L+=q*0.3}}
  if(L>0){const j=i+PDX[(rnd()*4)|0];if(type[j]===TURB){const m=Math.floor((L-life[j])*0.5);if(m>0){life[j]+=m;L-=m}}L-=L*0.012}
  life[i]=L>1500?1500:L<=0?0:Math.floor(L+rnd());return true};
/* ---- networks ---- */
function gBuild(seed){
  const L=[seed],seen=new Set(L);for(let h=0;h<L.length&&L.length<60000;h++){const i=L[h];for(let d=0;d<4;d++){const j=i+PDX[d];if(j<0||j>=N||!gk[type[j]]||seen.has(j))continue;seen.add(j);L.push(j)}}
  L.sort((a,b)=>a-b);const n=L.length,net={n,c:Int32Array.from(L),k:new Uint8Array(n),nm:new Uint8Array(n),sol:[],tur:[],bank:[],gen:[],wind:0,sun:null,ex:0,made:0,used:0,need:0,stored:0,cap:0,on:0,turn:[0,0],owe:[0,0],run:[],spk:[],by:{},x0:W,y0:H,x1:0,y1:0,t:0};
  let st=0;for(let q=0;q<n;q++){const i=L[q],x=i&WM,y=i>>WB,old=gOf.get(i);if(old){gNets.delete(old);if(gSel===old)gSel=net}gOf.set(i,net);const k=net.k[q]=gk[type[i]];
    if(x<net.x0)net.x0=x;if(x>net.x1)net.x1=x;if(y<net.y0)net.y0=y;if(y>net.y1)net.y1=y;
    let m=0;for(let d=0;d<4;d++)if(seen.has(i+PDX[d]))m|=1<<d;net.nm[q]=m;
    if(k===2)net.sol.push(i);else if(k===4)net.tur.push(i);else if(k===5){net.bank.push(i);st+=store[i]}else if(k===6)net.gen.push(i)}
  net.stored=st;net.cap=net.bank.length*GCAP;net.sun=new Uint8Array(net.sol.length);for(let q=0;q<Math.min(net.sol.length,400);q++)net.sun[q]=skyOpen(net.sol[q]&WM,net.sol[q]>>WB)?1:0;
  // bank groups, for the charge level
  net.bg=[];const bs=new Set(net.bank);for(const a of net.bank){if(!bs.has(a))continue;const q=[a];bs.delete(a);let x0=W,x1=0,y0=H,y1=0;while(q.length){const i=q.pop(),x=i&WM,y=i>>WB;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(let d=0;d<4;d++){const j=i+PDX[d];if(bs.has(j)){bs.delete(j);q.push(j)}}}net.bg.push([x0,y0,x1,y1])}
  net.tg=[];const ts=new Set(net.tur);for(const a of net.tur){if(!ts.has(a))continue;const q=[a];ts.delete(a);let x0=W,x1=0,y0=H,y1=0;while(q.length){const i=q.pop(),x=i&WM,y=i>>WB;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(let d=0;d<4;d++){const j=i+PDX[d];if(ts.has(j)){ts.delete(j);q.push(j)}}}net.tg.push([x0,y0,x1,y1,rnd()*6])}
  gNets.add(net);return net}
function gSolve(net){
  const {n,c,k}=net;for(let q=0;q<n;q++)if(gk[type[c[q]]]!==k[q]){gBreak(net);return}
  const by={sun:0,wind:net.wind,steam:0,gen:0,cell:0};
  if(net.sol.length){const S=net.sol.length;for(let q=0;q<8;q++){net.ex=(net.ex+1)%S;const i=net.sol[net.ex];net.sun[net.ex]=skyOpen(i&WM,i>>WB)?1:0}
    const s=Math.max(0,sunH())**0.7*(1-0.7*Math.min(1,WX.cloud*0.8+WX.rain*0.3+WX.ash*0.4+WX.sand*0.4))*40;let m=0;for(let q=0;q<S;q++)m+=net.sun[q];by.sun=m*s}
  for(const i of net.tur)by.steam+=life[i];by.steam*=0.55;for(const i of net.gen)if(life[i]>=26)by.gen+=120;
  // what touches the network
  const run=[],spk=[],seen=new Set();let need=0;net.lamps=0;
  for(let q=0;q<n;q++){const m=net.nm[q];if(m===15||k[q]===6)continue;const i=c[q];for(let d=0;d<4;d++){if(m&(1<<d))continue;const j=i+PDX[d],t=type[j];if(t===0)continue;if(t===BATT){by.cell+=60;continue}
      const w=loadW[t],v=sparkW[t];if(!w&&!v)continue;if(seen.has(j))continue;seen.add(j);if(t===SLAMP&&sunH()>0.12&&skyOpen(j&WM,j>>WB)){life[j]=0;continue}
      need+=w||v;if(w)run.push(j,w);else spk.push(j,v)}}
  let made=0;for(const a in by)made+=by[a];let left=made*GDT,on=1;const want=need*GDT,st0=net.stored;
  if(left>=want){net.stored=Math.min(net.cap,net.stored+left-want);net.used=need}
  else if(net.stored>=want-left){net.stored-=want-left;net.used=need}
  else{left+=net.stored;net.stored=0;on=want>0?left/want:0;net.used=left/GDT}
  net.made=made;net.need=need;net.on=want>0?on:made>0||net.stored>0?1:0;net.by=by;net.run=run;
  if(net.bank.length){net.stored=Math.round(net.stored);if(net.stored!==st0){const B=net.bank,b=Math.floor(net.stored/B.length),r=net.stored-b*B.length;for(let q=0;q<B.length;q++){const ch=ckOf(B[q]);if(cGen[ch]!==uGen)saveChunk(ch);cUsed[ch]=1;store[B[q]]=b+(q<r?1:0)}}}
  // hand it out; when short, loads take turns and a big one waits until enough was saved up for it
  const give=(L,f,w)=>{const m=L.length/2;if(!m)return;if(on>=1){for(let q=0;q<L.length;q+=2)f(L[q]);return}
    let bud=net.owe[w];for(let q=1;q<L.length;q+=2)bud+=L[q]*on;for(let q=0;q<m&&bud>0;q++){const e=(net.turn[w]++%m)*2;bud-=L[e+1];f(L[e])}net.owe[w]=Math.min(0,bud)};
  give(run,j=>{if(cT[ckOf(j)]<8)wake(j);if(life[j]<44)life[j]=44},0);const S=[];give(spk,j=>{S.push(j)},1);net.spk=S}
function gBreak(net){gNets.delete(net);for(let q=0;q<net.n;q++){const i=net.c[q];if(gk[type[i]]){if(gOf.get(i)===net){gOf.set(i,null);gNew.push(i)}}else gOf.delete(i)}}
BEHX[49]=(i,x,y,t)=>{if(life[i]>0){life[i]--;if(!(life[i]&7))wake(i)}return true};
/* ================= Reactors ================= */
const rSet=new Set(),rCores=[];let rDirty=false;
const TMELT=2100,THOT=1050;
BEHX[47]=(i,x,y,t)=>{
  if(!rSet.has(i)){rSet.add(i);rDirty=true}
  const c=coreAt(x,y);let T=temp[i];if(c){T+=c.P*1.2;if(T>c.hot)c.hot=T}
  if(T>120){const j=i+PDX[(rnd()*4)|0],u=type[j];
    if(u===WATER||u===SALTW){if(rnd()<0.55){const S=Math.min(480,104+(T-100)*0.4);T-=(S-temp[j])*0.22+15;changeType(j,STEAM);temp[j]=S}}
    else if(u===STEAM){const q=(T-temp[j])*0.05;if(q>0){temp[j]+=q;T-=q*0.09}}}
  if(T>TMELT){temp[i]=T;meltdown(c,i);return true}
  temp[i]=T;return true};
BEHX[48]=(i,x,y,t)=>{if(life[i]>0){life[i]=0;const c=coreAt(x,y);if(c&&!c.scram)scram(c,true)}return true};
function coreAt(x,y){for(const c of rCores)if(x>=c.x0-12&&x<=c.x1+12&&y>=c.y0-12&&y<=c.y1+12)return c;return null}
function scram(c,auto){c.scram=true;c.auto=false;c.want=1;sfx('alarm',c.x,c.y,0.6);toast('Control rods dropped',auto?'Current reached a control rod.':'The reactor is shutting down.')}
function findCores(){
  rDirty=false;const B=new Map();for(const i of [...rSet]){if(type[i]!==FUEL){rSet.delete(i);continue}const k=((i>>WB)>>3)*2048+((i&WM)>>3);let a=B.get(k);if(!a)B.set(k,a=[]);a.push(i)}
  const old=rCores.slice();rCores.length=0;
  while(B.size){const k0=B.keys().next().value,q=[k0],f=[];const first=B.get(k0);B.delete(k0);f.push(...first);while(q.length){const k=q.pop();for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const e=k+dy*2048+dx,a=B.get(e);if(a){B.delete(e);f.push(...a);q.push(e)}}}
    const c={f,x0:W,y0:H,x1:0,y1:0,P:0.01,r:1,want:1,auto:true,scram:false,T:22,Tm:22,hot:0,dT:0,al:0,warn:false,W:0,C:0,k:0,C0:[]};
    for(const i of f){const x=i&WM,y=i>>WB;if(x<c.x0)c.x0=x;if(x>c.x1)c.x1=x;if(y<c.y0)c.y0=y;if(y>c.y1)c.y1=y}c.x=(c.x0+c.x1)/2;c.y=(c.y0+c.y1)/2;
    const o=old.find(o=>Math.abs(o.x-c.x)<20&&Math.abs(o.y-c.y)<20);if(o)for(const a of ['P','r','want','auto','scram','T','Tm','al','warn'])c[a]=o[a];else{const s=coreSave.find(s=>Math.abs(s.x-c.x)<20&&Math.abs(s.y-c.y)<20);if(s)Object.assign(c,{P:s.P,r:s.r,want:s.want,auto:s.auto,scram:s.scram})}
    rCores.push(c)}}
let coreSave=[];
function coreTick(c){
  let F=0,C=0,Mo=0,Wa=0,s=0;const R=8,rods=[];
  for(let y=Math.max(1,c.y0-R);y<=Math.min(H-2,c.y1+R);y++)for(let x=Math.max(1,c.x0-R),i=(y<<WB)+x;x<=Math.min(W-2,c.x1+R);x++,i++){const t=type[i];if(t===0)continue;if(t===FUEL){F++;s+=temp[i]}else if(t===CROD){C++;rods.push(i)}else if(t===MODER)Mo++;else if(t===WATER||t===SALTW)Wa++}
  if(!F){rDirty=true;return}
  const T=s/F;c.dT=(T-c.T)/GDT;c.T=T;c.Tm=Math.max(T,c.hot);c.hot=0;c.C=C;c.W=Wa;c.F=F;c.M=Mo;c.rods=rods;
  // rods: held by the regulator, set by hand, or dropped
  const base=0.7+0.55*F/(F+60)+Math.min(0.36,0.36*(Mo+Wa*0.35)/(F*1.5))-Math.max(0,T-300)/26000,worth=C?1.15*C/(F*0.6):0;
  if(c.auto&&C){const goal=Math.max(0,Math.min(1,1-(T-340)/260)),kd=1+Math.max(-0.35,Math.min(0.2,(goal-c.P)*0.5)),want=(base-kd)/worth;c.r+=Math.max(-0.06,Math.min(0.12,want-c.r))}else{const v=c.scram?0.3:0.08,d=c.want-c.r;c.r+=Math.abs(d)<v?d:Math.sign(d)*v}
  c.r=Math.max(0,Math.min(1,c.r));if(c.auto)c.want=c.r;
  const k=base-Math.min(0.95,worth*c.r);
  c.k=k;c.P=Math.max(0,Math.min(4,c.P+GDT*(c.P*(k-1)*2.4+0.006)));if(c.P<0.012&&k<1)c.P=Math.max(c.P,0.004);
  const hot=c.Tm>THOT;if(hot){if(!c.warn){c.warn=true;toast('Reactor overheating',`The core is at ${Math.round(c.Tm)} °C. Drop the control rods or bring water before it melts at ${TMELT} °C.`,8000)}if(--c.al<=0){c.al=5;sfx('alarm',c.x,c.y,0.9)}}else if(c.Tm<THOT-250)c.warn=false}
function meltdown(c,at){
  const cx=c?Math.round(c.x):at&WM,cy=c?Math.round(c.y):at>>WB,L=c?c.f:[at],p=Math.min(17,7+Math.sqrt(L.length)*0.7);
  for(const i of L){rSet.delete(i);if(type[i]!==FUEL)continue;wake(i);type[i]=0;flags[i]=0;life[i]=0}
  const k=rCores.indexOf(c);if(k>=0)rCores.splice(k,1);rDirty=true;boomBudget=Math.max(boomBudget,6);
  explode(cx,cy,p,true);if(L.length>30){explode(cx-(rnd()*14|0)-6,cy-6,p*0.6,false);explode(cx+(rnd()*14|0)+6,cy-6,p*0.6,false)}
  for(const i of L)for(let q=0;q<2;q++){const j=q?i+PDX[(rnd()*4)|0]:i,t=type[j];if((t===0||mState[t]===GAS||mState[t]===FIRE)&&rnd()<0.8)setCell(j,rnd()<0.65?WASTE:LAVA,rnd()<0.5?1900:1500)}
  toast('Meltdown','The core melted through. Nuclear waste is leaking out, keep everyone away.',9000);sfx('alarm',cx,cy,1)}
/* ---- bookkeeping ---- */
Object.assign(scanFor,{[CABLE]:gReg,[SOLAR]:gReg,[WINDB]:gReg,[TURB]:gReg,[BBANK]:gReg,[FUEL]:i=>{rSet.add(i);rDirty=true}});
on('wipe',()=>{gNets.clear();gOf.clear();gNew=[];rSet.clear();rCores.length=0;gSel=null});
on('step',()=>{
  if(undoStack.length<gUndoN){gNets.clear();gNew=[];for(const i of [...gOf.keys()]){gOf.delete(i);if(gk[type[i]]&&type[i]!==GEN)gReg(i)}rDirty=true}gUndoN=undoStack.length;
  if(gNew.length&&frame%6===3){const L=gNew;gNew=[];for(const i of L)if(gOf.has(i)&&!gOf.get(i)){if(gk[type[i]])gBuild(i);else gOf.delete(i)}}
  if(frame%30===0&&gNets.size){for(const n of gNets)n.wind=0;for(const u of units)if(u.kind==='windmill'){const n=gOf.get((Math.round(u.y)<<WB)+Math.round(u.x));if(n)n.wind+=u.w||0}}
  if(gNets.size){let q=0;for(const n of gNets){if((frame+7*q++)%30===1)gSolve(n);if(n.spk.length&&frame%6===0)for(const j of n.spk)sparkFrom(-1,j)}}
  if(rDirty&&frame%20===0)findCores();if(rCores.length&&frame%30===10)for(const c of rCores.slice())coreTick(c);
  if(panelOn==='grid'&&frame%20===0)gridShow();
});
/* ---- drawing ---- */
on('back',g=>{
  if(PX<0.9)return;const X0=VX-1,X1=VX+viewW()+1,Y0=VY-1,Y1=VY+viewH()+1,fine=PX>=2.2;
  for(const net of gNets){if(net.x1<X0||net.x0>X1||net.y1<Y0||net.y0>Y1)continue;const {n,c,k,nm}=net,on=net.on>0,ph=frame*0.22;
    let lo=0,hi=n;const want=Math.max(0,Y0|0)*W;while(lo<hi){const q=(lo+hi)>>1;if(c[q]<want)lo=q+1;else hi=q}
    for(let q=lo;q<n;q++){const i=c[q],y=i>>WB,x=i&WM;if(y>Y1)break;if(x<X0||x>X1)continue;const kk=k[q],m=nm[q];
      if(kk===1){if(!fine)continue;const l=m&4?0:0.33,r=m&1?0:0.33,t=m&8?0:0.33,b=m&2?0:0.33;g.fillStyle=on?((((x+y-ph)%14)+14)%14<3?'#ffe0a0':'#d6962f'):'#4b525a';g.fillRect(x+l,y+t,1-l-r+(r?0:0.05),1-t-b+(b?0:0.05))}
      else if(kk===2&&fine){g.fillStyle=(x%4===0||y%3===0)?'#8fb0dc':(x+y)%7===0?'#3b6cb8':'#2a559c';g.fillRect(x,y,x%4===0?0.3:1.03,1.03)}}
    const f=net.cap?net.stored/net.cap:0;for(const b of net.bg){const w=b[2]-b[0]+1,h=b[3]-b[1]+1;if(b[2]<X0||b[0]>X1)continue;g.fillStyle='#121815';g.fillRect(b[0]+0.5,b[1]+0.5,w-1,h-1);const N2=Math.max(3,Math.round(h/2)),s=(h-1.6)/N2;for(let q=0;q<N2;q++){g.fillStyle=(N2-q-0.5)/N2<=f?(f<0.2?'#e0a03a':'#43c774'):'#22302a';g.fillRect(b[0]+1,b[1]+0.8+q*s+0.15,w-2,s-0.3)}}
    for(const b of net.tg){const w=b[2]-b[0]+1,h=b[3]-b[1]+1;if(b[2]<X0||b[0]>X1)continue;let sp=0;const i=(((b[1]+b[3])>>1)<<WB)+((b[0]+b[2])>>1);sp=Math.min(1,(type[i]===TURB?life[i]:0)/160);b[4]+=sp*0.22*(safeMode?0.4:1);
      g.fillStyle='#2b3138';g.fillRect(b[0]+0.4,b[1]+0.4,w-0.8,h-0.8);const st=2;for(let x=b[0]+0.6;x<b[2]+0.4;x+=st){const a=Math.sin(b[4]+x*0.9),v=130+a*70|0;g.fillStyle=`rgb(${v},${v+8},${v+16})`;const e=0.25+Math.abs(a)*0.2;g.fillRect(x,b[1]+0.7,1.35,h-1.4-0*e)}g.fillStyle='#59636d';g.fillRect(b[0]+0.4,(b[1]+b[3]+1)/2-0.45,w-0.8,0.9)}}
  for(const c of rCores){if(c.x1<X0-10||c.x0>X1+10||c.y1<Y0-10||c.y0>Y1+10||!c.rods)continue;
    // rods slide in from above
    const cols=new Map();for(const i of c.rods){const x=i&WM,y=i>>WB,a=cols.get(x);if(a){if(y<a[0])a[0]=y;if(y>a[1])a[1]=y}else cols.set(x,[y,y])}
    for(const [x,a] of cols){const h=a[1]-a[0]+1,d=h*c.r;g.fillStyle='#59636e';g.fillRect(x-0.02,a[0],1.04,h);g.fillStyle='#0b0d0f';g.fillRect(x-0.02,a[0],1.04,d);g.fillStyle='#d8dde2';g.fillRect(x-0.02,a[0]+d-0.7,1.04,0.7)}}
});
on('frame',()=>{
  const X0=VX-20,X1=VX+viewW()+20,Y0=VY-20,Y1=VY+viewH()+20;
  for(const c of rCores){if(c.x1<X0||c.x0>X1||c.y1<Y0||c.y0>Y1)continue;const p=Math.min(1,c.P),w=c.x1-c.x0+8,h=c.y1-c.y0+8,hot=Math.max(0,Math.min(1,(c.Tm-700)/900));
    if(p>0.03){fxGlow(c.x,c.y,Math.max(w,h)*0.75,hot>0.3?'#ff8a3c':'#3f9dff',0.32*p+0.2*hot);fxLight(c.x,c.y,0.2*p+1.6*hot,0.55*p+hot*0.5,1.35*p*(1-hot))}
    if(c.warn){const b=safeMode?0.6:0.5+0.5*Math.sin(frame*0.09);fxLight(c.x,c.y0-14,1.5*b,0.16*b,0.1*b);fxGlow(c.x,c.y0-14,10,'#ff3b30',0.7*b)}}
  for(const net of gNets){if(!net.run.length)continue;for(let q=0;q<net.run.length;q+=2){const j=net.run[q];if(type[j]!==SLAMP||life[j]<=0)continue;const x=j&WM,y=j>>WB;if(x<X0||x>X1||y<Y0||y>Y1||((x+y)&1))continue;fxGlow(x+0.5,y+0.5,7,'#ffd796',0.35);fxLight(x+0.5,y+2,1.15,0.92,0.58)}}
});
/* ---- wind turbine: a unit on a footing block ---- */
defUnit('windmill',{name:'Wind turbine',team:0,hp:150,h:66,tool:true,seat:false,boom:0,box:u=>[u.x-3,u.x+3,u.y-62,u.y+1],help:'Makes up to 1.2 kW, more when the wind picks up. Run a power cable to its footing.',
  make(u){u.a=rnd()*6;u.sp=0;u.w=0;const x=Math.round(u.x);let y=Math.round(u.y);if(y<H-2&&!thick(type[((y+1)<<WB)+x])){const g=groundCol(x);if(g>y&&g-y<400)y=g-1}u.x=x;u.y=y;u.px=x;u.py=y;u.ox=x;u.oy=y;for(let dy=-1;dy<=0;dy++)for(let dx=-3;dx<=3;dx++)setCell(((y+dy)<<WB)+x+dx,WINDB);u.t=0},
  step(u){u.vx=u.vy=0;const open=WX.wind*(1+wx.gust*0.4);u.sp+=(Math.min(1.3,open*1.15)-u.sp)*0.006;u.a+=u.sp*0.062*WX.dir;if(frame%30===0){u.w=1200*Math.min(1,u.sp*u.sp*1.1+u.sp*0.12);if(type[(Math.round(u.y)<<WB)+Math.round(u.x)]!==WINDB)uDie(u)}},
  draw(g,u){const x=u.x+0.5,y=u.y-1,t=y-56;g.fillStyle='#d9dee3';g.beginPath();g.moveTo(x-1.9,y);g.lineTo(x-0.8,t);g.lineTo(x+0.8,t);g.lineTo(x+1.9,y);g.fill();g.fillStyle='#aab3bc';g.beginPath();g.moveTo(x+0.4,y);g.lineTo(x+0.25,t);g.lineTo(x+0.8,t);g.lineTo(x+1.9,y);g.fill();
    g.fillStyle='#c4ccd4';g.beginPath();g.ellipse(x-WX.dir*1.2,t,3.2,1.5,0,0,7);g.fill();g.save();g.translate(x,t);g.rotate(u.a);for(let k=0;k<3;k++){g.rotate(2.0944);g.fillStyle='#f1f4f6';g.beginPath();g.moveTo(-0.5,-1);g.quadraticCurveTo(-1.9,-6,-0.5,-26);g.lineTo(0.25,-26);g.quadraticCurveTo(0.9,-8,0.7,-1);g.fill();g.fillStyle='#d2493f';g.fillRect(-0.62,-24.4,0.95,2)}g.restore();g.fillStyle='#8f99a3';g.beginPath();g.arc(x,t,1.5,0,7);g.fill()}});
TOOLS.push(['windmill','Wind turbine']);TOOLINFO.windmill='Click on open ground to raise a wind turbine. It makes up to 1200 W depending on the wind. Run a power cable to its footing.';
/* ---- ready-made: street lamp, small power station ---- */
function lampPost(x,y){const g=groundCol(x);if(g<30)return;const y0=Math.abs(y-g)<60?g:Math.min(y,g);for(let q=1;q<=19;q++)setCell(((y0-q)<<WB)+x,CABLE);for(let k=1;k<=4;k++)setCell(((y0-19)<<WB)+x+k,CABLE);for(let k=2;k<=5;k++)setCell(((y0-18)<<WB)+x+k,SLAMP);setCell((y0<<WB)+x,CABLE);scanCol(x)}
function powerPlant(cx,cy){
  const x0=Math.max(40,Math.min(W-120,cx-24)),w=46,hh=50;let y1=0;{const L=[];for(let k=0;k<=w+40;k+=4)L.push(groundCol(x0+k));L.sort((a,b)=>a-b);y1=L[L.length>>1]-1}
  if(mState[type[((y1+1)<<WB)+x0+20]]===LIQUID){say('Build it on dry land.');return false}
  if(builtNear(x0-3,y1-hh-6,x0+w+44,y1+3)){say('There is a building in the way. Try open ground.');return false}
  const box=(a,b,c,d,t,T)=>{for(let y=b;y<=d;y++)for(let x=a;x<=c;x++){const i=(y<<WB)+x;if(type[i]===WALL||type[i]===BEDROCK)continue;if(t===0){wake(i);type[i]=0;flags[i]=0;store[i]=0;life[i]=0;aux[i]=0;temp[i]=ambAt(i)}else setCell(i,t,T);stamp[i]=fs}};
  const y0=y1-hh,X=x0+w;box(x0-3,y0-6,X+44,y1,0);for(let x=x0-3;x<=X+44;x++)for(let y=y0-7;y>y0-130&&y>2;y--)if(isTree[type[(y<<WB)+x]])box(x,y,x,y,0);box(x0-3,y1+1,X+44,y1+3,BRICK);for(let k=-3;k<=w+44;k++)for(let y=y1+4;y<y1+70;y++){const i=(y<<WB)+x0+k;if(type[i]===0||mState[type[i]]===LIQUID)setCell(i,BRICK);else break}
  box(x0,y0,X,y1,RCASE);box(x0+4,y0+4,X-4,y1-4,0);box(x0+4,y0+17,X-4,y1-4,WATER,60);
  // core: four fuel rods with three control rods between them
  for(let q=0;q<4;q++)box(x0+10+q*8,y1-19,x0+11+q*8,y1-7,FUEL);for(let q=0;q<3;q++)box(x0+14+q*8,y1-19,x0+15+q*8,y1-7,CROD);
  box(x0+6,y0+4,X-6,y0+9,TURB);box(X-6,y0+6,X+1,y0+7,CABLE);box(X+1,y0+6,X+2,y1-1,CABLE);
  // battery bank and a lamp or two
  box(X+6,y1-15,X+19,y1-2,BBANK);box(X+2,y1-1,X+42,y1,CABLE);box(X+12,y1-2,X+13,y1-1,CABLE);
  for(const k of [27,39]){for(let q=1;q<=20;q++)setCell(((y1-q)<<WB)+X+k,CABLE);for(let d=0;d<=3;d++)setCell(((y1-20)<<WB)+X+k+d,CABLE);for(let d=1;d<=4;d++)setCell(((y1-19)<<WB)+X+k+d,SLAMP)}
  for(let x=x0-3;x<=X+44;x++)scanCol(x);
  say('Power station built. The control rods regulate it by themselves. Open the Power grid panel to take over.');return true}
/* ---- the panel ---- */
const fW=w=>w>=1000?(w/1000).toFixed(1)+' kW':Math.round(w)+' W',fJ=j=>j>=1e6?(j/1e6).toFixed(2)+' MJ':j>=1000?(j/1000).toFixed(1)+' kJ':Math.round(j)+' J';
let gDom='';
function gPick(){if(gSel&&gNets.has(gSel))return gSel;let b=null,s=-1;const x=VX+viewW()/2,y=VY+viewH()/2;for(const n of gNets){const d=Math.hypot(Math.max(n.x0-x,0,x-n.x1),Math.max(n.y0-y,0,y-n.y1)),v=1e6-d*100+n.n;if(v>s){s=v;b=n}}return b}
const gRow=(k,l)=>`<div class="set"><span>${l}</span><b data-g="${k}"></b></div>`;
function gridShow(){
  const body=el('panelBody');if(!body)return;const net=gPick(),L=rCores.slice(0,4),sig=(net?'n':'-')+L.map(c=>c.rods&&c.rods.length?'r':'f').join('');
  if(sig!==gDom||!body.querySelector('[data-grid]')){gDom=sig;
    body.innerHTML=`<div data-grid style="padding:12px 14px">`+(net?`<h3 style="margin:0 0 4px;font-size:12.5px;font-weight:500;color:var(--muted)">Network</h3>${gRow('made','Made')}${gRow('src','From')}${gRow('used','Used')}${gRow('bank','Stored')}<div style="height:6px;border:1px solid var(--border);border-radius:2px;margin:4px 0 8px"><i data-g="bar" style="display:block;height:100%;background:var(--text);width:0"></i></div>${gRow('state','State')}`:`<p class="hint" style="margin-top:0">No power network yet. Join a solar panel, wind turbine, generator or steam turbine to your machines with power cable.</p>`)
      +L.map((c,q)=>`<h3 style="margin:18px 0 4px;font-size:12.5px;font-weight:500;color:var(--muted)">Reactor ${q+1}</h3>${gRow('t'+q,'Core temperature')}${gRow('p'+q,'Heat output')}${gRow('w'+q,'Water around the core')}${c.rods&&c.rods.length?`<label class="set"><span>Control rods in <b data-g="r${q}"></b></span><input type="range" min="0" max="100" data-rod="${q}" aria-label="Control rods in, percent"></label><button class="set sw" role="switch" data-auto="${q}"><span>Hold it steady for me</span></button><div class="set"><span>Shut down now</span><button class="btn sm" data-scram="${q}">Drop the rods</button></div>`:'<p class="hint">This core has no control rods.</p>'}`).join('')+'</div>';
    body.querySelectorAll('[data-rod]').forEach(e=>e.addEventListener('input',()=>{const c=rCores[+e.dataset.rod];if(c){c.auto=false;c.scram=false;c.want=+e.value/100;gridShow()}}));
    body.querySelectorAll('[data-auto]').forEach(e=>e.addEventListener('click',()=>{const c=rCores[+e.dataset.auto];if(c){c.auto=!c.auto;c.scram=false;gridShow()}}));
    body.querySelectorAll('[data-scram]').forEach(e=>e.addEventListener('click',()=>{const c=rCores[+e.dataset.scram];if(c){scram(c);gridShow()}}))}
  const set=(k,v)=>{const e=body.querySelector(`[data-g="${k}"]`);if(e&&e.textContent!==v)e.textContent=v};
  if(net){const b=net.by||{},s=[['sun','sun'],['wind','wind'],['steam','steam'],['gen','generators'],['cell','batteries']].filter(a=>b[a[0]]>=1).map(a=>`${a[1]} ${fW(b[a[0]])}`);
    set('made',fW(net.made));set('src',s.join(', ')||'nothing right now');set('used',net.on<1&&net.need>0?`${fW(net.used)} of ${fW(net.need)}`:fW(net.used));set('bank',net.cap?`${fJ(net.stored)} of ${fJ(net.cap)}`:'no battery bank');
    const f=body.querySelector('[data-g="bar"]');if(f)f.style.width=(net.cap?net.stored/net.cap*100:0).toFixed(1)+'%';set('state',net.need<=0?'Nothing is connected':net.on>=1?(net.made>=net.need?'Everything runs':'Running on the bank'):net.on>0?`Short of power, loads take turns`:'No power')}
  L.forEach((c,q)=>{set('t'+q,`${Math.round(c.T)} °C, hottest ${Math.round(c.Tm)} °C`);set('p'+q,`${Math.round(c.P*100)} %`);set('w'+q,c.W>60?'Enough':c.W>0?'Low':'None');set('r'+q,Math.round(c.r*100)+' %');const e=body.querySelector(`[data-rod="${q}"]`);if(e&&document.activeElement!==e)e.value=Math.round(c.want*100);const a=body.querySelector(`[data-auto="${q}"]`);if(a){a.classList.toggle('on',c.auto);a.setAttribute('aria-checked',c.auto)}})}
defPanel('grid','Power grid',()=>{gDom='';gridShow()});
TOOLS.push(['meter','Power meter'],['plant','Power station'],['lamppost','Street lamp']);
Object.assign(TOOLINFO,{meter:'Click a cable, panel, turbine or reactor to see what its network makes, uses and stores, and to set the control rods. On a pipe it says what is inside.',
 plant:'Click on level ground to build a small working power station: a water-cooled reactor with a steam turbine, a battery bank and two street lights. It regulates itself until you take over.',
 lamppost:'Click to put up a street lamp. Join its foot to a power cable. It comes on at dusk.'});
TOOLFN.meter=(x,y,first)=>{if(!first)return;for(let r=0;r<7;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const i=((y+dy)<<WB)+x+dx,n=gOf.get(i),p=pOf.get(i);if(n){gSel=n;gDom='';if(panelOn!=='grid')openPanel('grid');else gridShow();return}
      if(p){const o={};for(let q=0;q<p.n;q++){const j=p.c[q],s=store[j];if(s>0){const a=p.k[q]===5?life[j]:1;if(a>0)o[M[s].name]=(o[M[s].name]||0)+a}}const L=Object.keys(o).map(k=>`${o[k].toLocaleString()} ${k.toLowerCase()}`);say(L.length?`In these pipes: ${L.join(', ')}. ${p.idle<18?'It is moving.':'Nothing is moving.'}`:'These pipes are empty.');return}}
  if(panelOn!=='grid')openPanel('grid')};
TOOLFN.plant=(x,y,first)=>{if(first)powerPlant(x,y)};
TOOLFN.lamppost=(x,y,first)=>{if(first)lampPost(Math.max(4,Math.min(W-10,x)),y)};
addTo('elec','Power cable','Solar panel','@windmill','Steam turbine','Battery bank','Street light','@lamppost','@meter');
addTo('nuke','@plant','Fuel rod','Control rod','Moderator','Reactor casing','Steam turbine','@meter');
addTo('tools','@meter');
SAVES.power={get:()=>({cores:rCores.map(c=>({x:c.x,y:c.y,P:c.P,r:c.r,want:c.want,auto:c.auto,scram:c.scram}))}),set:d=>{coreSave=d&&Array.isArray(d.cores)?d.cores:[];for(const c of rCores){const s=coreSave.find(s=>Math.abs(s.x-c.x)<20&&Math.abs(s.y-c.y)<20);if(s)Object.assign(c,{P:s.P,r:s.r,want:s.want,auto:s.auto,scram:s.scram})}}};
/* how things stand, for missions and tests */
const gridStats=()=>{let made=0,used=0,stored=0,cap=0;for(const n of gNets){made+=n.made;used+=n.used;stored+=n.stored;cap+=n.cap}return{nets:gNets.size,made,used,stored,cap,cores:rCores.map(c=>({T:c.T,P:c.P,r:c.r,k:c.k}))}};
G.sys={pipes:pipeStats,grid:gridStats,quake:quakeAt,erupt:eruptAt,meteors:meteorsAt,bolt:boltAt,weather:setWeather};
defItem('Wind turbine',{desc:'Set it on open ground and run a power cable to its foot. Makes up to 1200 W.',unit:'windmill',icon:'<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M12 10v12" stroke="#c4ccd4" stroke-width="2"/><path d="M12 9 12 2M12 9l6 4M12 9l-6 4" stroke="#f1f4f6" stroke-width="2.2"/></svg>'});
RECIPES.push({out:'Power cable',n:12,need:{Copper:4},at:'Workbench'},{out:'Solar panel',n:10,need:{Glass:10,Copper:6,Iron:4},at:'Workbench'},{out:'Wind turbine',n:1,need:{Steel:40,Copper:20},at:'Workbench'},{out:'Battery bank',n:10,need:{Copper:10,Tin:10,Iron:5},at:'Workbench'},
  {out:'Street light',n:4,need:{Glass:4,Copper:2},at:'Workbench'},{out:'Steam turbine',n:10,need:{Steel:15,Copper:5},at:'Workbench'},{out:'Reactor casing',n:10,need:{Steel:10,Lead:5},at:'Furnace',time:3},{out:'Fuel rod',n:6,need:{Uranium:6,Steel:2},at:'Workbench'},{out:'Control rod',n:6,need:{Boron:4,Steel:4},at:'Workbench'},{out:'Moderator',n:10,need:{Coal:20},at:'Furnace',time:3});
