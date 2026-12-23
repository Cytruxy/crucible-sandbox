/* ================= Pipes and pumps =================
   One pipe cell holds one cell of liquid or gas: store[i] is its material, temp[i] its temperature. A storage tank cell holds
   up to PTC of them (life[i] counts). Nothing is made or lost: every unit is taken out of the world as a cell and put back as one.
   Touching parts form a network. Outlets, and tanks with room, are the goals; a distance field leads every unit to the nearest one.
   Without a pump only what lies above the goal flows (gas: below it). A running pump pushes along its arrow, a still one shuts.
   Networks where nothing moves rest and are looked at four times a second. */
const PTC=40;
const PIPE=def({name:'Pipe',state:'solid',color:'#7b8591',den:3,hard:12,cond:0.5,vary:0.03,beh:40,busy:0,desc:'Carries liquid or gas without leaking. Its open ends draw in whatever they touch, as long as there is an outlet or a storage tank to go to. Hold Shift and drag for a straight pipe.'});
const PPUMP=def({name:'Pipe pump',state:'solid',color:'#2f8f9c',den:4,hard:15,vary:0.04,beh:41,busy:0,desc:'Part of a pipe that pushes along its arrow, uphill too. Runs on current, on the power grid, or on an engine or gears. Without power it shuts the pipe.'});
const PVALVE=def({name:'Pipe valve',state:'solid',color:'#4f8f5a',den:4,hard:15,vary:0.04,beh:42,busy:0,desc:'Part of a pipe that opens or closes each time current reaches it. Green is open, red is closed.'});
const POUT=def({name:'Pipe outlet',state:'solid',color:'#b98d45',den:4,hard:14,vary:0.04,beh:43,busy:0,desc:'Where a pipe pours out. With a pump it also works under the surface of a pool.'});
const PTANK=def({name:'Storage tank',state:'solid',color:'#59626d',den:3,hard:14,cond:0.3,vary:0.03,beh:44,busy:0,desc:'Holds forty cells of liquid or gas in each of its own. Join it to a pipe: it fills when nothing else needs the fluid and gives it back when an outlet opens.'});
for(const t of [PPUMP,PVALVE])mMech[t]=1;mDirM[PPUMP]=1;
const ppK=new Uint8Array(MAXM);ppK[PIPE]=1;ppK[PPUMP]=2;ppK[PVALVE]=3;ppK[POUT]=4;ppK[PTANK]=5;
const pOf=new Map(),pNets=new Set(),pSpill=[];let pNew=[],pTick=0,pUndoN=0,pNT=0;
const pFluid=t=>t!==0&&(mState[t]===LIQUID||mState[t]===GAS);
const pReg=i=>{if(!pOf.has(i)){pOf.set(i,null);pNew.push(i)}};
const pSeen=(i,x,y,t)=>{if(((frame+i)&7)===0&&!pOf.has(i))pReg(i);return true};
BEHX[40]=BEHX[43]=BEHX[44]=pSeen;
BEHX[41]=(i,x,y,t)=>{pSeen(i);if(life[i]>0){const L=--life[i];if((frame&3)===0)wake(i);if(L>1)for(let d=0;d<4;d++){const j=i+(d===0?1:d===1?W:d===2?-1:-W);if(type[j]===PPUMP&&life[j]<L-1)life[j]=L-1}}return true};
BEHX[42]=(i,x,y,t)=>{pSeen(i);if(life[i]>0){life[i]--;if((frame&3)===0)wake(i);if(!(aux[i]&2))valveSet(i,!(aux[i]&1),true)}else if(aux[i]&2)aux[i]&=~2;return true};
/* opens or closes every valve cell touching this one */
function valveSet(i,shut,edge){const st=[i],seen=new Set(st);while(st.length&&seen.size<900){const a=st.pop();wake(a);aux[a]=(aux[a]&~1)|(shut?1:0);if(edge){aux[a]|=2;if(life[a]<life[i])life[a]=life[i]}for(const j of [a+1,a-1,a+W,a-W])if(type[j]===PVALVE&&!seen.has(j)){seen.add(j);st.push(j)}}
  const n=pOf.get(i);if(n)n.f=0}
/* ---- building a network ---- */
const PDX=[1,W,-1,-W];
function pBuild(seed){
  const L=[seed],at=new Map([[seed,0]]);
  for(let h=0;h<L.length&&L.length<60000;h++){const i=L[h];for(let d=0;d<4;d++){const j=i+PDX[d];if(j<0||j>=N||!ppK[type[j]]||at.has(j))continue;at.set(j,L.length);L.push(j)}}
  L.sort((a,b)=>a-b);at.clear();for(let k=0;k<L.length;k++)at.set(L[k],k);
  const n=L.length,net={n,c:Int32Array.from(L),k:new Uint8Array(n),nb:new Int32Array(n*4).fill(-1),d1:new Int32Array(n),d2:new Int32Array(n),pm:new Uint8Array(n),sy:new Int16Array(n),sh:new Int16Array(n),sc:new Int16Array(n),ord:new Int32Array(n),on:0,ends:[],outs:[],tg:new Int32Array(n).fill(-1),G:[],ck:[],mv:0,idle:0,f:0,x0:W,y0:H,x1:0,y1:0,p:0};
  const cs=new Set();
  for(let k=0;k<n;k++){const i=L[k],x=i&WM,y=i>>WB,old=pOf.get(i);if(old)pNets.delete(old);pOf.set(i,net);cs.add(ckOf(i));net.k[k]=ppK[type[i]];net.sh[k]=store[i];net.sc[k]=life[i];
    if(x<net.x0)net.x0=x;if(x>net.x1)net.x1=x;if(y<net.y0)net.y0=y;if(y>net.y1)net.y1=y;
    for(let d=0;d<4;d++){const j=at.get(i+PDX[d]);if(j!==undefined)net.nb[k*4+d]=j}}
  net.ck=[...cs];
  // open ends: the pipe is longer than it is wide in that direction
  const run=(k,d,m)=>{let r=0;while(r<m){k=net.nb[k*4+d];if(k<0||net.k[k]===5)break;r++}return r};
  for(let k=0;k<n;k++){const t=net.k[k];if(t===4){net.outs.push(k);continue}
    if(t===5){if(net.tg[k]<0){const g={c:[],i:net.G.length};const st=[k];net.tg[k]=g.i;while(st.length){const a=st.pop();g.c.push(a);for(let d=0;d<4;d++){const b=net.nb[a*4+d];if(b>=0&&net.k[b]===5&&net.tg[b]<0){net.tg[b]=g.i;st.push(b)}}}g.c.sort((a,b)=>a-b);net.G.push(g)}continue}
    for(let d=0;d<4;d++){if(net.nb[k*4+d]>=0)continue;const back=run(k,(d+2)&3,40),wide=1+run(k,(d+1)&3,40)+run(k,(d+3)&3,40);if((back+1>wide&&wide<=9)||n===1)net.ends.push(k,d)}}
  pNets.add(net);pField(net);return net}
/* ---- the distance fields: d1 to an outlet that can pour, d2 to a tank with room ---- */
let pQ=new Int32Array(4096);
function pFlow(net,D,first){ // spreads D backwards from what is queued
  const {c,k,nb,pm,sy}=net;let h=0,e=first;
  while(h<e){const j=pQ[h++],i1=c[j],kj=k[j];
    for(let q=0;q<4;q++){const i=nb[j*4+q];if(i<0||D[i]>=0)continue;const i0=c[i],ki=k[i],dir=(q+2)&3;
      if((ki===3&&aux[i0]&1)||(kj===3&&aux[i1]&1))continue;
      if(ki===2&&(life[i0]<=0||(aux[i0]&3)!==dir))continue;if(kj===2&&(life[i1]<=0||(aux[i1]&3)!==dir))continue;
      if(D===net.d2&&ki===5)continue;
      D[i]=D[j]+1;if(D===net.d1||net.d1[i]<0){pm[i]=pm[j]|(ki===2||kj===2?1:0);sy[i]=sy[j]}
      pQ[e++]=i}}
  return e}
const pRoom=(net,g)=>{for(const a of g.c)if(net.sc[a]<PTC)return true;return false};
function pField(net){
  const {n,c,k,d1,d2,pm,sy,ord}=net;if(pQ.length<n*2)pQ=new Int32Array(n*2);d1.fill(-1);d2.fill(-1);pm.fill(0);net.f=12;
  let e=0;for(const o of net.outs)if(pMouth(c[o])>=0){d1[o]=0;sy[o]=c[o]>>WB;pQ[e++]=o}
  e=pFlow(net,d1,e);let m=0;for(let q=0;q<e;q++)ord[m++]=pQ[q];
  if(net.G.length){e=0;for(const g of net.G)if(pRoom(net,g))for(const a of g.c){d2[a]=0;if(d1[a]<0)sy[a]=c[a]>>WB;pQ[e++]=a}
    e=pFlow(net,d2,e);for(let q=0;q<e;q++)if(d1[pQ[q]]<0)ord[m++]=pQ[q]}
  net.on=m}
/* where an outlet can pour: a free cell beside it, or -1. Under a pool it gives -2 - (a cell of the pool) */
function pMouth(i){let pool=-1;for(const d of [1,0,2,3]){const j=i+PDX[d];if(j<W||j>=N-W)continue;const t=type[j];if(t===0||mState[t]===FIRE)return j;if(mState[t]===GAS){pool=pool<0?j:pool;continue}if(mState[t]===LIQUID&&pool<0)pool=j}
  if(pool<0)return -1;let j=pool;for(let q=0;q<260&&j>W;q++){const t=type[j];if(t===0)return j;if(!pFluid(t))break;j-=W}return -1}
function pPour(net,o){const i=net.c[o],s=store[i];if(!s)return false;const j=pMouth(i);if(j<0)return false;
  const above=(j>>WB)<(i>>WB)-1;if(above&&!net.pm[o]&&!net.push)return false;
  setCell(j,s,temp[i]);stamp[j]=fs;store[i]=0;net.sh[o]=0;return true}
/* ---- tanks ---- */
function tankPut(net,g,s,T){const gas=mState[s]===GAS,L=g.c;let free=-1;
  for(let q=0;q<L.length;q++){const a=gas?L[q]:L[L.length-1-q],i=net.c[a];if(store[i]===s&&life[i]<PTC){temp[i]=(temp[i]*life[i]+T)/(life[i]+1);life[i]++;net.sc[a]=life[i];return true}if(free<0&&life[i]===0)free=a}
  if(free<0)return false;const i=net.c[free];store[i]=s;life[i]=1;temp[i]=T;net.sh[free]=s;net.sc[free]=1;return true}
function tankTake(net,g,near){const L=g.c;let s=store[net.c[near]];if(!s||life[net.c[near]]<=0){s=0;for(let q=L.length-1;q>=0;q--)if(life[net.c[L[q]]]>0){s=store[net.c[L[q]]];break}}
  if(!s)return 0;const gas=mState[s]===GAS;for(let q=0;q<L.length;q++){const a=gas?L[L.length-1-q]:L[q],i=net.c[a];if(store[i]!==s||life[i]<=0)continue;pTT=temp[i];life[i]--;net.sc[a]=life[i];if(life[i]===0){store[i]=0;net.sh[a]=0}return s}return 0}
let pTT=0;
/* ---- one tick: everything moves one cell ---- */
function pRun(net){
  const {n,c,k,nb,d1,d2,pm,sy,sh,sc}=net;
  for(let q=0;q<n;q++){const i=c[q];if(ppK[type[i]]!==k[q]){pBreak(net);return 0}if(store[i]!==sh[q])sh[q]=store[i];if(k[q]===5&&life[i]!==sc[q])sc[q]=life[i]}
  for(const ch of net.ck){if(cGen[ch]!==uGen)saveChunk(ch);cUsed[ch]=1}
  if(--net.f<=0)pField(net);
  let mv=0;const {ord,on}=net,side=pTick&3;
  for(let q=0;q<on;q++){const a=ord[q],i=c[a],D=d1[a]>=0?d1:d2,da=D[a];
    if(k[a]===5){ // a tank feeds the pipes that lead to an outlet
      if(d1[a]<0||life[i]<=0&&!store[i]&&!net.G[net.tg[a]])continue;
      for(let e=0;e<4;e++){const b=nb[a*4+e];if(b<0||k[b]===5||d1[b]<0||d1[b]>=da||store[c[b]])continue;const g=net.G[net.tg[a]];if(!pm[a]&&!tankHead(net,g,sy[a]))continue;const s=tankTake(net,g,a);if(s){const j=c[b];store[j]=s;sh[b]=s;temp[j]=pTT;mv++}}
      continue}
    const s=store[i];if(!s)continue;
    if(k[a]===4&&d1[a]===0){if(pPour(net,a)){mv++;continue}}
    const T=temp[i],u=s;if(T>mUpT[u]&&pFluid(mUp[u])){if(rnd()<0.25){store[i]=mUp[u];sh[a]=store[i];mv++}}else if(T<mDnT[u]&&pFluid(mDn[u])&&rnd()<0.25){store[i]=mDn[u];sh[a]=store[i];mv++}
    for(let e=0;e<4;e++){const b=nb[a*4+((e+side)&3)];if(b<0||D[b]<0||D[b]>=da)continue;const j=c[b],ka=k[a],kb=k[b];
      const dir=(e+side)&3;if((ka===2&&(life[i]<=0||(aux[i]&3)!==dir))||(kb===2&&(life[j]<=0||(aux[j]&3)!==dir))||(ka===3&&aux[i]&1)||(kb===3&&aux[j]&1))continue;
      if(kb===5){if(tankPut(net,net.G[net.tg[b]],store[i],temp[i])){store[i]=0;sh[a]=0;mv++;break}continue}
      if(store[j])continue;store[j]=store[i];store[i]=0;const t=temp[j];temp[j]=temp[i];temp[i]=t;sh[b]=store[j];sh[a]=0;mv++;break}}
  // open ends draw in what touches them
  const E=net.ends;for(let q=0;q<E.length;q+=2){const a=E[q],i=c[a];if(store[i]||(d1[a]<0&&d2[a]<0))continue;const d=E[q+1],x=i&WM;if((d===0&&x>=W-2)||(d===2&&x<2))continue;const j=i+PDX[d],t=type[j];if(!pFluid(t)||flags[j]&BURN)continue;
    if(k[a]===3&&aux[i]&1)continue;if(k[a]===2&&life[i]<=0)continue;
    if(!pm[a]){let y=j>>WB;if(mState[t]===LIQUID){for(let g=j-W,m=0;m<80&&mState[type[g]]===LIQUID;m++,g-=W)y--;if(y>=sy[a])continue;net.push=true}else if(y<=sy[a])continue}
    store[i]=t;sh[a]=t;temp[i]=temp[j];eatCell(j);mv++}
  net.mv=mv;pNT+=n;return mv}
/* a tank without a pump gives liquid to an outlet below its surface, gas to one above */
function tankHead(net,g,y){for(let q=0;q<g.c.length;q++){const i=net.c[g.c[q]];if(life[i]>0)return mState[store[i]]===GAS?(net.c[g.c[g.c.length-1]]>>WB)>=y:(i>>WB)<=y}return false}
/* a part is gone: let out what it held and join up the rest again */
function pBreak(net){pNets.delete(net);for(let q=0;q<net.n;q++){const i=net.c[q];if(ppK[type[i]]===net.k[q]){if(pOf.get(i)===net){pOf.set(i,null);pNew.push(i)}continue}
    pOf.delete(i);if(net.sh[q]>0){const n=net.k[q]===5?net.sc[q]:1;if(n>0)pSpill.push({i,s:net.sh[q],n,T:temp[i],a:0})}if(ppK[type[i]])pReg(i)}}
function spill(p){for(let q=0;q<6&&p.n>0;q++){const R=1+(p.a>>2),x=p.i&WM,y=p.i>>WB;p.a++;for(let k=0;k<14;k++){const X=x+Math.round((rnd()-0.5)*2*R),Y=y+Math.round((rnd()-0.5)*2*R);if(X<1||Y<1||X>=W-1||Y>=H-1)continue;const j=(Y<<WB)+X;if(type[j]!==0)continue;setCell(j,p.s,p.T);p.n--;break}}
  if(p.a>4000)p.n=0;return p.n<=0}
function pForget(){pNets.clear();pNew=[];pSpill.length=0;for(const i of [...pOf.keys()]){pOf.delete(i);if(ppK[type[i]])pReg(i)}}
on('wipe',()=>{pNets.clear();pOf.clear();pNew=[];pSpill.length=0});
/* after loading a world: find every part in one pass. Other systems add theirs with scanFor[type]=fn(i) */
for(const t of [PIPE,PPUMP,PVALVE,POUT,PTANK])SAVE_IDS[M[t].name]='store';
const scanFor={};for(const t of [PIPE,PPUMP,PVALVE,POUT,PTANK])scanFor[t]=pReg;
on('ready',()=>{const F=[];let lo=1e9;for(const t in scanFor){F[t]=scanFor[t];lo=Math.min(lo,+t)}for(let i=0;i<N;i++){const t=type[i];if(t>=lo&&F[t])F[t](i)}});
on('step',()=>{
  if(undoStack.length<pUndoN)pForget();pUndoN=undoStack.length;
  if(pSpill.length)for(let k=pSpill.length-1;k>=0;k--)if(spill(pSpill[k]))pSpill.splice(k,1);
  if(!pOf.size)return;
  if(pNew.length&&frame%6===0){const L=pNew;pNew=[];for(const i of L)if(pOf.has(i)&&!pOf.get(i)){if(ppK[type[i]])pBuild(i);else pOf.delete(i)}}
  if(frame&1)return;pTick++;
  for(const net of pNets){if(net.idle>18&&(pTick+net.n)%15)continue;if(net.idle>18)net.f=0;if(pRun(net)>0){net.idle=0;net.p++}else net.idle++}
});
/* ---- drawing: what runs inside, and which way ---- */
const pCss=[];function pCol(s,b){const k=s*4+b;if(pCss[k])return pCss[k];const c=M[s].rgb,lum=c[0]*0.3+c[1]*0.59+c[2]*0.11,up=lum<105?Math.min(2.1,105/Math.max(20,lum)):1,f=(b===1?1.4:b===2?0.86:1.05)*up,a=b===1?28:8;return pCss[k]=`rgb(${Math.min(255,c[0]*f+a)|0},${Math.min(255,c[1]*f+a)|0},${Math.min(255,c[2]*f+a)|0})`}
on('back',g=>{
  if(!pNets.size||PX<0.9)return;const X0=VX-1,X1=VX+viewW()+1,Y0=VY-1,Y1=VY+viewH()+1,fine=PX>=2.2,m=fine?0.24:0,M2=fine?0.5:0;
  for(const net of pNets){if(net.x1<X0||net.x0>X1||net.y1<Y0||net.y0>Y1)continue;const {n,c,k,nb,d1,d2}=net,live=net.idle<8;
    let rx=0,ry=0,rw=0,rt=0,rb=0,col='';const flush=()=>{if(rw>0){g.fillStyle=col;g.fillRect(rx,ry+rt,rw,1-rt-rb+(rb?0:0.14))}rw=0};
    // first cell on screen: the list is sorted by row
    let lo=0,hi=n;const want=Math.max(0,Y0|0)*W;while(lo<hi){const q=(lo+hi)>>1;if(c[q]<want)lo=q+1;else hi=q}
    for(let q=lo;q<n;q++){const i=c[q],y=i>>WB,x=i&WM;if(y>Y1)break;if(x<X0||x>X1){continue}
      const kk=k[q],s=store[i];let cl;
      if(kk===2)continue;
      if(kk===3)cl=aux[i]&1?'#c0453c':s&&live?pCol(s,0):'#57b368';
      else if(kk===5)cl='#1b2229';
      else if(!s)cl='#262e36';
      else{const d=d1[q]>=0?d1[q]:d2[q];cl=pCol(s,live&&d>=0?((d+net.p)%10<3?1:0):2)}
      const nl=nb[q*4+2],nr=nb[q*4],nt=nb[q*4+3],nd=nb[q*4+1],l=nl<0?nr<0?m:M2:0,r=nr<0?nl<0?m:M2:0,t=nt<0?nd<0?m:M2:0,b=nd<0?nt<0?m:M2:0;
      if(rw>0&&ry===y&&Math.abs(rx+rw-x-l)<0.03&&cl===col&&rt===t&&rb===b&&!l)rw+=1-r;else{flush();col=cl;rx=x+l;ry=y;rt=t;rb=b;rw=1-l-r}
      if(r)flush()}
    flush();
    for(const G of net.G)for(const a of G.c){const i=c[a],s=store[i],v=life[i];if(!s||v<=0)continue;const y=i>>WB,x=i&WM;if(y<Y0||y>Y1||x<X0||x>X1)continue;const h=v/PTC,l=nb[a*4+2]<0?m:0,r=nb[a*4]<0?m:0,b=nb[a*4+1]<0?m:0,t=nb[a*4+3]<0?m:0;g.fillStyle=pCol(s,2+(h<0.999?-2:0));
      if(mState[s]===GAS){g.globalAlpha=0.25+0.6*h;g.fillRect(x+l,y+t,1-l-r+0.02,1-t-b+0.02);g.globalAlpha=1}else g.fillRect(x+l,y+1-Math.min(1-t,h)-0.02,1-l-r+(r?0:0.06),Math.min(1-t,h)-b+(b?0.02:0.14))}}
});
/* total of every fluid held by pipes and tanks: {name:cells} */
function pipeStats(){const o={};const add=(s,n)=>{if(s>0&&n>0)o[M[s].name]=(o[M[s].name]||0)+n};for(const net of pNets)for(let q=0;q<net.n;q++){const i=net.c[q];if(net.k[q]===5)add(store[i],life[i]);else add(store[i],1)}for(const p of pSpill)add(p.s,p.n);return o}
/* the ground of a column, under trees */
const isTree=new Uint8Array(MAXM);for(const t of [LV_OAK,LV_PINE,LV_AUT,LV_JUN,LV_BLOS,LV_PALM,CACTUS,MSTEM,MCAPR,MCAPV,GLOWCAP,WOOD,SNOW])isTree[t]=1;
function groundCol(x){let y=scanCol(x);while(y<H-20){const t=type[(y<<WB)+x];if(t!==0&&thick(t)&&!isTree[t]&&!mPlant[t])break;y++}return y}
/* is there a house in this box? */
function builtNear(x0,y0,x1,y1){for(let y=Math.max(1,y0);y<=Math.min(H-2,y1);y+=2)for(let x=Math.max(1,x0);x<=Math.min(W-2,x1);x+=2){const t=type[(y<<WB)+x];if(t===PLANK||t===THATCH||t===LANTERN||t===BRICK)return true}return false}
/* ---- ready-made oil well ---- */
function oilWell(cx,cy){
  const x0=Math.max(20,Math.min(W-21,cx)),g=groundCol(x0);let best=null,bc=1e9;
  if(mState[type[(g<<WB)+x0]]===LIQUID){say('Drill on dry land.');return false}
  for(let dx=-130;dx<=130;dx+=2){const x=x0+dx;if(x<8||x>W-9)continue;for(let y=g+20;y<H-24;y+=2){const c=y-g+Math.abs(dx)*1.1;if(c>=bc)break;if(type[(y<<WB)+x]===OIL){let d=0;while(d<40&&type[((y+d)<<WB)+x]===OIL)d++;if(d<4)continue;bc=c;best={x,y:y+Math.min(d-2,Math.max(2,d*0.7|0))};break}}}
  if(builtNear(x0-14,g-26,x0+34,g+1)){say('There is a building in the way. Try open ground.');return false}
  if(!best){say('No oil below this spot. Try somewhere else.');return false}
  const put=(x,y,t)=>{if(x<2||y<2||x>=W-2||y>=H-10)return -1;const i=(y<<WB)+x;if(type[i]===WALL||type[i]===BEDROCK)return -1;setCell(i,t);stamp[i]=fs;return i},ST=id('Steel')>0?id('Steel'):E('Fe').s;
  const bx=(a,b,c,d,t)=>{for(let y=b;y<=d;y++)for(let x=a;x<=c;x++)put(x,y,t)};
  // shaft: straight down, then across into the pocket
  for(let y=g-3;y<=best.y;y++)for(let k=0;k<2;k++)put(x0+k,y,PIPE);
  if(best.x!==x0){const s=best.x>x0?1:-1;for(let x=s>0?x0:x0+1;s>0?x<=best.x:x>=best.x;x+=s)for(let k=0;k<2;k++)put(x,best.y-k,PIPE)}
  // the pump house and the tank beside it, on a level footing
  const y0=g;bx(x0-14,y0-26,x0+34,y0-1,0);for(let x=x0-14;x<=x0+34;x++)for(let y=y0-27;y>y0-130&&y>2;y--)if(isTree[type[(y<<WB)+x]])put(x,y,0);bx(x0-14,y0,x0+34,y0+1,BRICK);for(let k=-14;k<=34;k++)for(let y=y0+2;y<y0+90;y++){if(type[(y<<WB)+x0+k]===0||mState[type[(y<<WB)+x0+k]]===LIQUID)put(x0+k,y,BRICK);else break}
  for(let y=y0-9;y<=y0+1;y++)for(let k=0;k<2;k++)put(x0+k,y,PIPE);
  for(let q=0;q<3;q++)for(let k=0;k<2;k++){const i=put(x0+k,y0-6+q,PPUMP);if(i>=0)aux[i]=3}
  bx(x0+2,y0-6,x0+3,y0-4,BATT);
  bx(x0,y0-11,x0+12,y0-10,PIPE);bx(x0+12,y0-14,x0+27,y0-3,PTANK);bx(x0+12,y0-2,x0+13,y0-1,ST);bx(x0+26,y0-2,x0+27,y0-1,ST);
  bx(x0+28,y0-5,x0+28,y0-4,PIPE);bx(x0+29,y0-5,x0+30,y0-4,PVALVE);bx(x0+31,y0-5,x0+32,y0-4,POUT);for(const y of [y0-5,y0-4])for(const x of [x0+29,x0+30])aux[(y<<WB)+x]=1;
  // derrick
  for(let q=0;q<22;q++){const w=Math.round(9-q*0.36);for(const X of [x0-w,x0+1+w])if(type[((y0-1-q)<<WB)+X]===0)put(X,y0-1-q,ST);if(q%7===6&&q<20)for(let k=-w;k<=w+1;k++){const i=((y0-1-q)<<WB)+x0+k;if(type[i]===0)put(x0+k,y0-1-q,ST)}}
  for(let x=x0-14;x<=x0+34;x++)scanCol(x);
  say(`Oil well drilled ${best.y-y0} cells deep. It fills the tank. Send a spark into the red valve to pour some out.`);return true}
TOOLS.push(['oilwell','Oil well'],['valve','Turn a valve']);
TOOLINFO.oilwell='Click on the ground to drill for oil. If there is a pocket below, a pump brings it up a pipe into a storage tank with a tap.';
TOOLINFO.valve='Click a pipe valve to open or close it by hand.';
TOOLFN.oilwell=(x,y,first)=>{if(first)oilWell(x,y)};
TOOLFN.valve=(x,y,first)=>{if(!first)return;for(let r=0;r<5;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const X=x+dx,Y=y+dy;if(X<1||Y<1||X>=W-1||Y>=H-1)continue;const i=(Y<<WB)+X;if(type[i]===PVALVE){const shut=!(aux[i]&1);valveSet(i,shut);say(shut?'Valve closed':'Valve open');sfx('click',x,y,0.5);return}}say('No valve there')};
addTo('mach','Pipe','Pipe pump','Pipe valve','Pipe outlet','Storage tank','@valve','@oilwell');
RECIPES.push({out:'Pipe',n:12,need:{Iron:6},at:'Furnace',time:2},{out:'Pipe outlet',n:6,need:{Iron:4,Copper:2},at:'Workbench'},{out:'Pipe valve',n:6,need:{Iron:4,Copper:4},at:'Workbench'},{out:'Pipe pump',n:6,need:{Iron:6,Copper:6},at:'Workbench'},{out:'Storage tank',n:20,need:{Iron:16,Glass:4},at:'Workbench'});
