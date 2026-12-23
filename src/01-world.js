/* ================= World =================
   The world is W x H cells, split into 64 x 64 chunks. Only awake chunks are simulated, so cost
   follows how much is happening and not how big the map is.
     cT[c]     steps left before chunk c falls asleep (0 = asleep)
     cDirty[c] chunk c looks different from what the graphics card holds
     cBusy[c]  1 = holds things that live while near the view (gas, plants, radioactive ore)
               2 = holds things that always run (fire, machines)
     cVeh[c]   may hold vehicle wheels, boulders or cut-off wreckage
     cUsed[c]  1 = has been changed, 2 = as generated (so clearing can skip the rest)
     cAmb[c]   temperature the air settles to (biome and depth)
   Every write to a cell calls wake(i) first: it wakes the chunk, wakes the neighbour when the cell
   is on the edge, and lets undo keep a copy of the chunk as it was. */
const CB=6,CS=64,CM=63;
const WORLDS={classic:[10,576],big:[12,1088],planet:[13,2176]};
let WORLDSIZE='planet';
try{if((navigator.deviceMemory&&navigator.deviceMemory<4)||(window.matchMedia&&matchMedia('(pointer:coarse)').matches))WORLDSIZE='big';const w=localStorage.getItem('crucible.world2');if(WORLDS[w])WORLDSIZE=w}catch(e){}
const WB=WORLDS[WORLDSIZE][0],W=1<<WB,WM=W-1,H=WORLDS[WORLDSIZE][1],N=W*H,AMB=22,MAXM=768;
const CWB=WB-CB,CW=W>>CB,CH=H>>CB,NC=CW*CH,TTL=24;
const EMPTY=0,SOLID=1,POWDER=2,LIQUID=3,GAS=4,FIRE=5,SPECIAL=6;
const LOOSE=1,BURN=2;
const B_CLONE=1,B_VOID=2,B_FIX=3,B_BATT=4,B_CLOCK=5,B_REP=6,B_NOT=7,B_LAMP=8,B_COIL=9,B_ACC=10;
const B_ENG=11,B_STEAM=12,B_MOTOR=13,B_GEAR=14,B_CONV=15,B_FAN=16,B_PUMP=17,B_DRILL=18,B_GEN=19,B_TANK=20,B_WTANK=21,B_CANNON=22,B_COMP=23,B_VALVE=24;
const type=new Uint16Array(N),temp=new Float32Array(N),vx=new Float32Array(N),vy=new Float32Array(N);
const life=new Int16Array(N),aux=new Uint8Array(N),flags=new Uint8Array(N),shade=new Uint8Array(N),stamp=new Uint8Array(N);
const elec=new Uint8Array(N),ecool=new Uint8Array(N),store=new Int16Array(N);
const cT=new Uint8Array(NC),cDirty=new Uint8Array(NC).fill(1),cBusy=new Uint8Array(NC),cVeh=new Uint8Array(NC),cUsed=new Uint8Array(NC),cAmb=new Float32Array(NC).fill(AMB);
/* cF[c]: steps since something fell, changed or was dug in chunk c (counts down). At 0 its liquid is level, so stray surface cells stop wandering and the chunk can sleep. */
const cF=new Uint8Array(NC),FLOW=90;
/* set by the world generator: the original ground line of every column */
const surfY=new Int16Array(W).fill(H-1);
temp.fill(AMB);
{const n=Math.min(N,1<<16);for(let i=0;i<n;i++)shade[i]=(Math.random()*256)|0;for(let i=n;i<N;i+=n)shade.copyWithin(i,(i>>16)&255,Math.min(n,N-i))}
let frame=0,fs=1;
const DX8=[1,-1,0,0,1,-1,1,-1],DY8=[0,0,1,-1,1,1,-1,-1];
const DIRX=[1,0,-1,0],DIRY=[0,1,0,-1];
const rnd=Math.random;
/* ---- chunks ---- */
const ckOf=i=>((i>>(WB+CB))<<CWB)|((i&WM)>>CB);
let uGen=0;const cGen=new Uint32Array(NC);
function wake(i){
  const x=i&WM,y=i>>WB,lx=x&CM,ly=y&CM,c=((y>>CB)<<CWB)|(x>>CB);
  if(cGen[c]!==uGen)saveChunk(c);
  cT[c]=TTL;cF[c]=FLOW;cDirty[c]=1;cUsed[c]=1;
  if(lx===0){if(x>0&&cT[c-1]<TTL)cT[c-1]=TTL}else if(lx===CM&&x<WM&&cT[c+1]<TTL)cT[c+1]=TTL;
  if(ly===0){if(y>0){const u=c-CW;if(cT[u]<TTL)cT[u]=TTL;if(lx===0){if(x>0)cT[u-1]=TTL}else if(lx===CM&&x<WM)cT[u+1]=TTL}}
  else if(ly===CM&&y<H-1&&cT[c+CW]<TTL)cT[c+CW]=TTL;
}
function wakeRect(x0,y0,x1,y1){
  const a=Math.max(0,(x0|0)>>CB),b=Math.min(CW-1,(x1|0)>>CB),t=Math.max(0,(y0|0)>>CB),d=Math.min(CH-1,(y1|0)>>CB);
  for(let cy=t;cy<=d;cy++)for(let cx=a;cx<=b;cx++){const c=cy*CW+cx;if(cGen[c]!==uGen)saveChunk(c);cT[c]=TTL;cF[c]=FLOW;cDirty[c]=1;cUsed[c]=1}
}
const ambAt=i=>cAmb[ckOf(i)];
/* ---- undo: each step keeps copies of only the chunks that changed after it ---- */
const undoStack=[],UNDO_BYTES=220e6,UNDO_MAX=12;let undoBytes=0;
const UARR=()=>[type,temp,life,aux,flags,shade,store,PW,PS,pil];
function grab(A,c){const o=new A.constructor(CS*CS),x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;for(let r=0;r<CS;r++){const s=((y0+r)<<WB)+x0;o.set(A.subarray(s,s+CS),r<<CB)}return o}
function putBack(A,c,o){const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;for(let r=0;r<CS;r++)A.set(o.subarray(r<<CB,(r+1)<<CB),((y0+r)<<WB)+x0)}
function saveChunk(c){cGen[c]=uGen;const u=undoStack[undoStack.length-1];if(!u)return;const rec=UARR().map(A=>grab(A,c));rec.push(cBusy[c],cVeh[c]);u.map.set(c,rec);undoBytes+=70000;
  while(undoBytes>UNDO_BYTES&&undoStack.length>1){undoBytes-=undoStack.shift().map.size*70000}}
function pushUndo(){undoStack.push({map:new Map(),npcs:JSON.stringify(npcs)});uGen++;if(undoStack.length>UNDO_MAX)undoBytes-=undoStack.shift().map.size*70000;updUndo()}
function clearUndo(){undoStack.length=0;undoBytes=0;uGen++;cGen.fill(uGen);updUndo()}
function undo(){
  const s=undoStack.pop();if(!s){updUndo();return false}
  const L=UARR();for(const [c,rec] of s.map){L.forEach((A,k)=>putBack(A,c,rec[k]));cBusy[c]=rec[L.length];cVeh[c]=rec[L.length+1];
    const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;for(let r=0;r<CS;r++){const a=((y0+r)<<WB)+x0,b=a+CS;vx.fill(0,a,b);vy.fill(0,a,b);elec.fill(0,a,b);ecool.fill(0,a,b);PR.fill(0,a,b)}
    cT[c]=TTL;cF[c]=FLOW;cDirty[c]=1}
  undoBytes-=s.map.size*70000;uGen++;cGen.fill(uGen);
  // chunks changed again from here belong to the step below, unless it already holds them
  const u=undoStack[undoStack.length-1];if(u){uGen++;for(const c of u.map.keys())cGen[c]=uGen}
  npcs.length=0;for(const n of JSON.parse(s.npcs))npcs.push(n);
  pn=0;flashes.length=0;mouse.down=false;updUndo();return true;
}
/* ---- empty the whole world ---- */
function wipeWorld(){
  const Z=[type,vx,vy,life,aux,flags,stamp,elec,ecool,store,PW,PS,PR,pil,vV,vF,vY,vAtt,vLab];
  for(let c=0;c<NC;c++){const u=cUsed[c];if(!u)continue;const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;
    if(u===2){for(let r=0;r<CS;r++){const a=((y0+r)<<WB)+x0,b=a+CS;type.fill(0,a,b);temp.fill(AMB,a,b);life.fill(0,a,b);aux.fill(0,a,b);flags.fill(0,a,b)}continue} // generated, never touched since
    for(let r=0;r<CS;r++){const a=((y0+r)<<WB)+x0,b=a+CS;for(const A of Z)A.fill(0,a,b);temp.fill(AMB,a,b)}}
  cUsed.fill(0);cT.fill(0);cBusy.fill(0);cVeh.fill(0);cP.fill(0);cDirty.fill(1);cAmb.fill(AMB);surfY.fill(H-1);surfDirty=true;vTN=0;vHoles.length=0;
  hook('wipe');npcs.length=0;uRelease();units.length=0;pn=0;flashes.length=0;clearUndo();
}
/* after writing cells directly (world generation): find what each chunk holds */
function indexChunks(c0,c1){
  surfDirty=true;
  for(let c=c0;c<c1;c++){const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;let b=0,v=0,u=0;
    for(let r=0;r<CS;r++){let i=((y0+r)<<WB)+x0;for(let k=0;k<CS;k++,i++){const t=type[i];if(t){u=1;b|=mBusy[t];if(t===WHEEL||t===BOULDER)v=1}}}
    cBusy[c]=b;cVeh[c]=v;if(u&&cUsed[c]!==1)cUsed[c]=2;cDirty[c]=1}
}
