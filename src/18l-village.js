/* ================= Villages =================
   Two or three small settlements per world, on the flattest ground of three different lands. People live there: they fell
   trees, quarry stone, farm, build their plan cell by cell, repair what breaks, sleep at night and trade.
   VL[] holds them: {x0,x1,name,st style,b buildings,p people,stock,shop,rep,...}. Saved as SAVES.villages.
     villNear(x,d)  is one within d cells?     vlAt(x,y)  the one here     openTrade(v)  the trade panel
   A blueprint is a list of cells [dx, dy above the floor, kind] in building order. The room behind it, the furniture and
   the lit windows are drawn, and fade when the building falls apart. */
const VL=[],vRnd=seed=>{let s=seed|0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}};
const villNear=(x,d)=>VL.some(v=>x>v.x0-d&&x<v.x1+d),vlAt=(x,y)=>VL.find(v=>x>v.x0-30&&x<v.x1+30&&Math.abs(y-v.y)<130);
/* w walls, b base and chimney, r roof, p posts; the rest is paint for the drawn rooms */
const VST={plains:{w:'Planks',b:'Stone brick',r:'Thatch',p:'Wood',wall:'#b98d5c',dark:'#6f4a2c',cloth:'#c8453b'},forest:{w:'Wood',b:'Mossy stone',r:'Planks',p:'Wood',wall:'#8f6b45',dark:'#4a3220',cloth:'#3f7f5a'},snow:{w:'Planks',b:'Stone brick',r:'Slate',p:'Wood',wall:'#a88a6a',dark:'#54412f',cloth:'#3d6fa8'},jungle:{w:'Planks',b:'Mossy stone',r:'Thatch',p:'Wood',wall:'#a57f4c',dark:'#5b4023',cloth:'#d98a2b'},mushroom:{w:'Mushroom stem',b:'Slate',r:'Violet mushroom cap',p:'Mushroom stem',wall:'#d9cdb4',dark:'#6b5a78',cloth:'#7d4fc4'},canyon:{w:'Clay',b:'Red rock',r:'Planks',p:'Wood',wall:'#c98660',dark:'#6e3a26',cloth:'#2f8f8a'},desert:{w:'Sandstone',b:'Sandstone',r:'Planks',p:'Wood',wall:'#e0bd84',dark:'#8a6233',cloth:'#2f7fa8'}};
const VNAMES=['Hollowmere','Fernwick','Oakhaven','Stonebrook','Emberly','Thistledown','Greywater','Larkmoor','Copperdell','Windle','Ashby Rise','Mossgate','Duskfield','Brindle','Saltmarsh End','Quillen','Harrowfen','Tamberlane'],
 PNAMES=['Ansel','Bree','Corin','Dara','Edda','Fenn','Greta','Hale','Isolde','Jory','Kesta','Linnet','Marek','Nessa','Orla','Perrin','Quill','Runa','Soren','Tilda','Ulric','Vesna','Wynn','Yara','Zeb'];
/* ---- blueprints ---- */
const VBP={};
function vbp(t,w,o,f){const c=[],put=(x0,x1,y0,y1,k)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)c.push([x,y,k])};put(0,w-1,-1,-1,o.base||'b');f(put,c);const at=new Map();for(const q of c)at.set(q[0]+','+q[1],q);VBP[t]=Object.assign({w,c:[...at.values()].sort((a,b)=>a[1]-b[1]||a[0]-b[0])},o)}
vbp('house',30,{h:28,name:'House'},(p,c)=>{for(const x of[0,28])p(x,x+1,12,14,'w');p(-1,30,15,15,'w');for(let r=0;r<10;r++)p(Math.round(-3+r*1.8),Math.round(32-r*1.8),16+r,16+r,'r');p(22,24,17,28,'b');p(14,15,14,14,'l')});
vbp('workshop',32,{h:29,name:'Workshop'},(p,c)=>{for(const x of[0,30])p(x,x+1,12,14,'w');p(-1,32,15,15,'w');for(let x=-2;x<=33;x++)p(x,x,16,17+Math.round(5*(1-(x+2)/35)),'r');p(4,7,18,29,'b');p(18,19,14,14,'l')});
vbp('market',36,{h:18,name:'Market'},(p,c)=>{for(const x of[1,20]){p(x,x+14,14,14,'w');p(x-1,x+15,15,16,'r');p(x+7,x+7,13,13,'l')}});
vbp('tower',14,{h:50,name:'Watchtower'},(p,c)=>{for(const x of[1,11])p(x,x+1,13,29,'p');p(3,10,20,20,'p');p(-1,14,30,30,'w');for(const x of[-1,14])p(x,x,31,33,'w');for(let r=0;r<5;r++)p(-3+r*2,16-r*2,45+r,45+r,'r');p(6,7,44,44,'l')});
vbp('well',9,{h:12,name:'Well'},(p,c)=>{p(1,7,0,2,'b')});
vbp('farm',46,{h:8,base:'s',name:'Farm'},()=>{});
const VPLAN=['farm','house','workshop','house','well','market','house','tower','house','farm','house'],VPLAN2=['tower','house','well','market','house','workshop','house','farm'],GAPV=10;
const vlPlanOf=st=>st==='plains'?VPLAN2:VPLAN,vlLen=P=>P.reduce((a,t)=>a+VBP[t].w+GAPV,0);
/* building order: the well, the market, the two nearest houses, then outward */
const vlOrder=b=>{const w=b.findIndex(q=>q.t==='well');return b.map((q,k)=>[k,(q.t==='well'?-9:q.t==='market'?-8:q.t==='house'&&Math.abs(k-w)<3?-7:q.t==='tower'?4:0)+Math.abs(k-w)]).sort((p,q)=>p[1]-q[1]||p[0]-q[0]).map(p=>p[0])};
const vlMat=(v,k)=>k==='l'?LANTERN:k==='s'?SOIL:id(VST[v.st][k]);
const VSOFT=t=>t===0||mState[t]===GAS||mState[t]===FIRE||mState[t]===LIQUID||mState[t]===POWDER||mPlant[t]>0||(mHard[t]<1&&!mVeh[t]);
/* looks at one cell of a building: is it there? */
function vlSee(v,b,k){const q=VBP[b.t].c[k],x=b.x+q[0],y=b.y-q[1];if(x<2||y<2||x>W-3||y>H-3)return 1;const t=type[y*W+x];return t===vlMat(v,q[2])||(q[1]<0&&t&&mState[t]===SOLID)||(t&&mHard[t]>=6&&!(flags[y*W+x]&LOOSE)&&q[1]>=0)?1:0}
function vlScan(v,b){const n=VBP[b.t].c.length;b.ok=new Array(n).fill(0);b.n=0;for(let k=0;k<n;k++)if(vlSee(v,b,k)){b.ok[k]=1;b.n++}b.k=0}
/* puts the next missing cell in place. false when nothing is missing or the stock is empty */
function vlPlace(v,b,free){const c=VBP[b.t].c;let k=b.nx||0,n=0;while(n<c.length&&b.ok[k]){k=(k+1)%c.length;n++}if(n>=c.length){b.done=true;b.nx=0;return null}const q=c[k],x=b.x+q[0],y=b.y-q[1],i=y*W+x,m=q[2]==='b'||q[2]==='s'?'stone':'wood';b.nx=k;
  if(!free){if(v.stock[m]<0.3)return null;v.stock[m]-=0.3}const t=type[i];if(t===WALL||t===BEDROCK||(!VSOFT(t)&&q[1]>=0&&mHard[t]>=6)){b.ok[k]=1;b.n++;return[x,y]}setCell(i,vlMat(v,q[2]));b.ok[k]=1;b.n++;return[x,y]}
/* ---- founding ---- */
const VEARTH={plains:SOIL,forest:SOIL,snow:PERMA,jungle:JMUD,mushroom:PEAT,canyon:REDROCK,desert:SANDST};
const VTREE=new Uint8Array(MAXM);for(const t of[WOOD,LV_OAK,LV_PINE,LV_AUT,LV_JUN,LV_BLOS,LV_PALM,CACTUS,MSTEM,MCAPR,MCAPV])VTREE[t]=1;
/* all the cells of the tree that holds cell i, from the top down */
function vlTreeCells(i,max){const L=[i],seen=new Set(L);for(let k=0;k<L.length&&L.length<max;k++){const j=L[k],y=j>>WB;if(y<4)continue;for(const d of[1,-1,W,-W,W+1,W-1,-W+1,-W-1]){const q=j+d;if(!seen.has(q)&&VTREE[type[q]]){seen.add(q);L.push(q)}}}return L.sort((a,b)=>a-b)}
function vlFound(){VL.length=0;const N0=W>=8192?3:W>=4096?2:1,r=vRnd(worldSeed^0x51ed27),C=[];
  for(const B of BIOMES){if(!VST[B.id])continue;let best=null;const LEN=vlLen(vlPlanOf(B.id));for(let x=B.x0+40;x+LEN<B.x1-40;x+=16){if(Math.abs(x+LEN/2-B.home[0])<LEN/2+56&&B.id==='plains')continue;let s=0,p=surfY[x],lo=p,hi=p;for(let d=16;d<LEN;d+=16){const q=surfY[x+d];if(q<lo)lo=q;if(q>hi)hi=q;s+=Math.abs(q-p)*(Math.abs(q-p)>9?2.5:1);p=q;if((d&31)===0){let y=q-1;const t=type[y*W+x+d],t2=type[q*W+x+d];if(mState[t]===LIQUID||mState[t2]===LIQUID||mState[type[(q-3)*W+x+d]]===LIQUID)s+=90;if(t2===PLANK||t2===BRICK||t===PLANK||t===BRICK)s+=120;if(!type[(q+12)*W+x+d])s+=70}}
      s+=(hi-lo)*0.8;if(!best||s<best[0])best=[s,x,B,LEN]}if(best)C.push(best)}
  C.sort((a,b)=>a[0]*(a[2].id==='plains'?0.1:1)-b[0]*(b[2].id==='plains'?0.1:1));const used=new Set();
  for(const c of C){if(VL.length>=N0||c[0]>340)break;if(VL.some(v=>Math.abs(v.x0-c[1])<c[3]*1.6))continue;let nm;do nm=VNAMES[(r()*VNAMES.length)|0];while(used.has(nm));used.add(nm);vlMake(c[1],c[2].id,nm,(r()*1e9)|0)}}
function vlMake(x0,st,name,seed){const r=vRnd(seed),GAP=GAPV,PL_=vlPlanOf(st),LEN=vlLen(PL_),v={x0,x1:x0+LEN,y:0,name,st,seed,b:[],p:[],stock:{wood:60,stone:60,food:30},rep:0,sold:{},shop:{},alarm:0,ax:0,day:-1,qn:0,qx:x0-26,left:0};
  // levels: each plot sits on its highest point, neighbours at most a short ramp apart
  let x=x0+GAP/2;const P=PL_.map(t=>{const w=VBP[t].w,q={t,x:Math.round(x),w};let m=H;for(let k=-2;k<w+2;k++)m=Math.min(m,surfY[q.x+k]);q.L=m;x+=w+GAP;return q});
  for(let k=1;k<P.length;k++)P[k].L=Math.min(P[k].L,P[k-1].L+7);for(let k=P.length-2;k>=0;k--)P[k].L=Math.min(P[k].L,P[k+1].L+7);
  const top=new Map();for(const q of P)for(let k=-2;k<q.w+2;k++)top.set(q.x+k,q.L);
  for(let k=0;k<=P.length;k++){const a=P[k-1],b=P[k];if(a&&b){const s=a.x+a.w+2,e=b.x-2;for(let X=s;X<e;X++)top.set(X,Math.min(surfY[X],Math.round(lfMix(a.L,b.L,(X-s+1)/(e-s+1)))))}else{const q=a||b,d=a?1:-1,s=a?a.x+a.w+2:b.x-3;for(let n=0;n<40;n++){const X=s+d*n,L=q.L+(n>>1);if(X<4||X>W-5||L>=surfY[X])break;top.set(X,L)}}}
  // trees out of the way, then fill up to the level and clear above it
  for(const [X,L] of top){for(let y=L-1;y>L-46&&y>4;y--){const i=y*W+X;if(VTREE[type[i]])for(const j of vlTreeCells(i,9000))setCell(j,0);else if(type[i]&&mState[type[i]]!==GAS)setCell(i,0)}
    const s=surfY[X];const ft=VEARTH[st]||SOIL;const tt=type[s*W+X],cap=tt&&mState[tt]===SOLID?tt:ft;if(L<s)for(let y=L;y<s+12&&y<H-3;y++){const i=y*W+X,t=type[i];if(y<L+3)setCell(i,cap);else if(y<s+2||!t||mState[t]!==SOLID)setCell(i,ft);else if(t===cap&&cap!==ft)setCell(i,ft)}}
  P.forEach((q,k)=>{const b={t:q.t,x:q.x,y:q.L-1,w:q.w,done:false,g:r(),n:0,ok:null,k:0,s:(r()*1e6)|0};v.b.push(b);vlScan(v,b)});v.or=vlOrder(v.b);for(const k of v.or.slice(0,4)){let n=0;while(vlPlace(v,v.b[k],true)&&n++<900);}v.y=v.b[v.or[1]].y;
  for(const j of['trader','wood','stone','build','farm','kid'])vlPerson(v,j,r);vlRestock(v,r);VL.push(v);return v}
function vlPerson(v,job,r){r=r||rnd;let n;let k=0;do n=PNAMES[(r()*PNAMES.length)|0];while(v.p.some(p=>p.n===n)&&k++<20);const p={n,s:(r()*1e6)|0,job,f:r()<0.5?1:0};v.p.push(p);return p}
/* what the market has on offer. Refilled every morning */
const VGOODS={Medkit:[2,4,42],Dynamite:[4,8,16],Torch:[12,24,2.4],'Tree seed':[6,12,7],Seed:[30,60,0.8],Planks:[60,140,0.6],'Stone brick':[40,90,0.7],Glass:[20,60,1],Meat:[2,5,9],'Air tank':[0,1,70],'Cave map':[1,2,55]};
function vlRestock(v,r){r=r||rnd;for(const k in VGOODS){if(!ITEMS[k]&&id(k)<=0&&k!=='Cave map')continue;const g=VGOODS[k],w=g[0]+Math.floor(r()*(g[1]-g[0]+1))+Math.floor(v.rep*0.15*g[0]);v.shop[k]=Math.max(v.shop[k]||0,w)}for(const k in v.sold)v.sold[k]*=0.7}
on('ready',()=>{if(war.on||G.loaded)return;try{vlFound()}catch(e){console.error('villages',e)}});
on('wipe',()=>{VL.length=0});
SAVES.villages={get:()=>VL.map(v=>Object.assign({},v,{b:v.b.map(b=>({t:b.t,x:b.x,y:b.y,w:b.w,done:b.done,g:b.g,s:b.s})),p:v.p.map(p=>({n:p.n,s:p.s,job:p.job,f:p.f})),tree:0})),
  set:d=>{VL.length=0;for(const v of d||[]){for(const b of v.b)vlScan(v,b);v.left=0;VL.push(v)}for(let k=units.length-1;k>=0;k--)if(units[k].kind==='villager')wildDrop(units[k])}};

/* ================= the people ================= */
const VSK=['#f1c9a0','#dba673','#b97a4b','#8a5530','#f6d7b8'],VHR=['#2b1d14','#5a3a20','#8a5a2c','#c9a15a','#1a1a1c','#9a4a26','#cfc6b6'],VCL=['#7a5a3a','#5f7a52','#4f6a8a','#8a4a42','#a07a3a','#6a5a7a','#4a7a78','#9a6a52'];
const VJOB={trader:'Trader',wood:'Woodcutter',stone:'Quarry worker',build:'Builder',farm:'Farmer',guard:'Guard',kid:'Child'};
defUnit('villager',{name:'Villager',team:2,prey:true,noBar:true,boom:0,debris:0,h:10,hp:60,box:u=>u.hide?[-99,-98,-99,-98]:[u.x-2.4,u.x+2.4,u.y-(u.job==='kid'?7:11),u.y+1],make(u,o){u.v=o.v||0;u.pi=o.pi||0;u.job=o.job||'build';u.s=o.s||1;u.f=o.f||0;u.nm=o.n||'';u.q=[];u.fd=u.dir;u.yo=0;u.tilt=0;u.age=o.age||0;u.hide=0;u.act='';u.at=0;u.carry='';u.stuck=0;u.scare=0;u.hp=u.max=u.job==='kid'?35:60},step:vlStep,draw:vlDraw,
  die(u,by){fxDust(u.x,u.y-5,10,'#c9b79a',0.4);const v=VL[u.v];if(!v)return;const k=v.p.findIndex(p=>p.s===u.s);if(k>=0)v.p.splice(k,1);for(const o of units)if(o.kind==='villager'&&o.v===u.v&&o.pi>k)o.pi--;if(by&&by.kind==='miner'){v.rep=Math.max(-10,v.rep-5);toast(v.name+' will remember this','They trust you less now, and prices go up.',5000)}else if(bsIn(u,0))say(u.nm+' of '+v.name+' has died')}});
/* out of sight nobody gets hurt: people only come to harm where the player can see it */
on('hurt',u=>{if(u.kind==='villager'&&!bsIn(u,12))u.hp=u.max});
const vlHomes=v=>v.b.filter(b=>b.t==='house'&&b.done);
const vlHome=(v,u)=>{const h=vlHomes(v);return h.length?h[u.pi%h.length]:null};
const vlFind=(v,t)=>v.b.find(b=>b.t===t&&b.done);
/* the job to do on the plan: broken things first, then the next plot */
function vlProject(v){for(const b of v.b)if(b.done&&b.n<b.ok.length-1){return b}for(const k of v.or){const b=v.b[k];if(b&&!b.done)return b}return null}
function vlTreeSpot(v){for(let d=8;d<420;d+=3)for(const s of(v.left^=1)?[-1,1]:[1,-1]){const x=s<0?v.x0-d:v.x1+d;if(x<6||x>W-7)continue;const g=surfY[x];for(let y=g-2;y>g-9;y-=2)if(type[y*W+x]===WOOD||type[y*W+x]===MSTEM||type[y*W+x]===CACTUS){let q=x;while(VTREE[type[y*W+q-1]]&&x-q<9)q--;return[q,y,s]}}return null}
function vlPlan(u,v){const Q=u.q,R=n=>rnd()*n,night=isNight(),go=x=>Q.push(['go',x+(rnd()-0.5)*4]),any=()=>v.x0+20+R(v.x1-v.x0-40);
  if(v.alarm>0&&u.job!=='guard'){const h=vlHome(v,u);if(v.big){go(v.ax>(v.x0+v.x1)/2?v.x0-90-R(80):v.x1+90+R(80));Q.push(['idle',120,'fear'])}else if(h){go(h.x+8+R(14));Q.push(['sleep',h])}else Q.push(['idle',90,'fear']);return}
  if(night&&u.job!=='guard'){const h=vlHome(v,u);if(h){go(h.x+4+R(6));Q.push(['sleep',h])}else{const w=vlFind(v,'well');go(w?w.x-8-R(12):any());Q.push(['idle',500,'sit'])}return}
  const mk=vlFind(v,'market'),store=mk?mk.x+16:v.b[v.or[0]].x+4,pr=vlProject(v);
  if(u.carry){go(store+R(8));Q.push(['stock']);return}
  if(rnd()<0.12){go(any());Q.push(['idle',120+R(200),rnd()<0.5?'chat':'']);return}
  switch(u.job){
    case'trader':if(mk){go(mk.x+8+(rnd()<0.5?0:19));Q.push(['idle',500+R(500),'sell'])}else Q.push(['idle',200,'']);break;
    case'wood':{const t=v.stock.wood<240?vlTreeSpot(v):null;if(t){go(t[0]-t[2]*3.4);Q.push(['chop',t[0],t[1]])}else{go(any());Q.push(['idle',200,'chat'])}break}
    case'stone':if(v.stock.stone<240){go(v.qx+R(12)-6);Q.push(['mine',0])}else{go(any());Q.push(['idle',200,'chat'])}break;
    case'build':if(pr){go(pr.x+R(pr.w));Q.push(['build',pr,34])}else{go(any());Q.push(['idle',220,'chat'])}break;
    case'farm':{const f=v.b.filter(b=>b.t==='farm'&&b.done);if(f.length){const b=f[(rnd()*f.length)|0];go(b.x+4+R(38));Q.push(['farm',b,240])}else if(pr){go(pr.x+R(pr.w));Q.push(['build',pr,20])}else Q.push(['idle',200,'']);break}
    case'guard':{const t=vlFind(v,'tower');if(t){Q.push(['go',t.x+6.5]);Q.push(['climb',t]);Q.push(['watch',t,1500+R(1500)]);Q.push(['down',t])}else{go(any());Q.push(['idle',200,''])}break}
    default:go(any());Q.push(['idle',60+R(120),rnd()<0.5?'jump':'chat'])}}
/* a thing in the hands flies to where it is built */
const vlToss=(u,x,y,c)=>{const n=26,vy0=(y-(u.y-8))/n-0.5*0.03*n;fxP(u.x+u.dir*2,u.y-8,(x-u.x-u.dir*2)/n,vy0,n,1,c,{g:0.03})};
function vlOp(u,v,o){const k=o[0];u.act='';switch(k){
  case'go':{const dx=o[1]-u.x;if(Math.abs(dx)<2.2){u.want=0;return true}u.dir=dx>0?1:-1;const fast=v.alarm>0||u.job==='kid'?1:0;lfWalk(u,u.dir,fast?0.52:0.3,1.6,5);u.anim+=Math.abs(u.vx)/(fast?7:5.6);if(u.wall&&u.sup)u.vy=-1.85;if(u.sup&&(frame&7)===0&&lfDrop(u.x+u.dir*4,u.y,24)>=20){u.vx=0;u.dir=-u.dir;return true}if(liquidAt(Math.round(u.x),Math.round(u.y-4)))u.vy=Math.max(-0.5,u.vy-0.25);
      if(Math.abs(u.vx)<0.03||u.wall){if(++u.stuck>260){u.stuck=0;if(!bsIn(u,20)||u.lost>2){u.x=lfCl(o[1],v.x0,v.x1);u.y=vlFloor(v,u.x);u.vy=0;u.lost=0}else u.lost=(u.lost||0)+1;return true}}else u.stuck=Math.max(0,u.stuck-0.2);return false}
  case'idle':u.act=o[2];lfWalk(u,0,0.3,1.6,5);if(o[2]==='jump'&&u.sup&&rnd()<0.03)u.vy=-1.1;if((frame+u.uid)%90===0&&o[2]==='chat'){for(const q of units)if(q.kind==='villager'&&q!==u&&!q.hide&&Math.abs(q.x-u.x)<16){u.dir=q.x>u.x?1:-1;break}}return--o[1]<=0;
  case'sleep':{const b=o[1];u.hide=1;u.hb=v.b.indexOf(b);if(!isNight()&&v.alarm<=0&&rnd()<0.006){u.hide=0;return true}return false}
  case'chop':{lfWalk(u,0,0.3,1.6,5);u.act='chop';u.dir=o[1]>u.x?1:-1;o[3]=(o[3]||0)+1;const i=o[2]*W+o[1];if(o[3]%46===30){fxP(o[1],o[2],-u.dir*0.3,-0.3,30,0.7,'#c79a5e',{g:0.02});for(let q=0;q<3;q++)fxP(o[1],o[2],-u.dir*rnd()*0.4,-rnd()*0.4,34,0.4,'#d9b27a',{g:0.02});sfx('chop',u.x,u.y,0.25)}
      if(o[3]<230)return false;if(!o[4])o[4]=VTREE[type[i]]?vlTreeCells(i,2600):[];const L=o[4];for(let q=0;q<9&&L.length;q++){const j=L.shift();if(VTREE[type[j]]){if(rnd()<0.1)fxP(j&WM,j>>WB,(rnd()-0.5)*0.2,0.1,70,0.6,'#6fa548',{g:0.006,drag:0.02});setCell(j,0);v.stock.wood+=0.05}}if(L.length)return false;u.carry='wood';return true}
  case'mine':{lfWalk(u,0,0.3,1.6,5);u.act='mine';if(++o[1]%50===32){for(let q=0;q<4;q++)fxP(u.x+u.dir*4,u.y,(rnd()-0.5)*0.4,-rnd()*0.5,30,0.5,'#b5b0a8',{g:0.02});sfx('pick',u.x,u.y,0.2);if(v.qn<170){const x=Math.round(u.x+u.dir*4),y=Math.round(u.y)+1;if(x>v.qx-12&&x<v.qx+12&&y<surfY[x]+13&&y>surfY[x]-6){const j=y*W+x;if(type[j]&&mState[type[j]]===SOLID&&mHard[type[j]]<20&&!mVeh[type[j]]){setCell(j,0);v.qn++}}}}if(o[1]<420)return false;u.carry='stone';return true}
  case'stock':u.act='';if(u.carry==='wood')v.stock.wood+=16;else if(u.carry==='stone')v.stock.stone+=16;else v.stock.food+=8;u.carry='';return true;
  case'build':{lfWalk(u,0,0.3,1.6,5);u.act='build';const b=o[1];if((frame+u.uid)%11)return false;const p=vlPlace(v,b,false);if(!p)return true;u.dir=p[0]>u.x?1:-1;vlToss(u,p[0],p[1],b.t==='farm'?'#6b4629':VST[v.st].wall);if(rnd()<0.2)sfx('tap',p[0],p[1],0.2);if(Math.abs(p[0]-u.x)>17){u.q.unshift(['go',p[0]+(rnd()-0.5)*6]);return false}return--o[2]<=0}
  case'farm':{lfWalk(u,0,0.3,1.6,5);u.act='farm';const b=o[1];b.g=Math.min(1,b.g+0.00025);if(--o[2]>0)return false;if(b.g>=1){b.g=0;u.carry='food';fxDust(u.x,u.y-3,8,'#d9b94a',0.3)}return true}
  case'climb':{const b=o[1],y=b.y-31;u.act='climb';u.x+=(b.x+6.5-u.x)*0.1;u.vy=0;u.y-=0.16;u.anim+=0.03;if(u.y<=y){u.y=y;return true}return!b.done}
  case'down':{const b=o[1];u.act='climb';u.vy=0;u.y+=0.2;u.anim+=0.03;if(u.y>=b.y){u.y=b.y;return true}return false}
  case'watch':{const b=o[1];uGround(u,1.6);u.act='watch';if(u.y>b.y-20){return true}if(u.cool>0)u.cool--;if((frame+u.uid)%30===0){let t=null,bd=230;for(const q of units)if(!q.dead&&uTeam(q)===1&&q.kind!=='bpart'){const d=Math.hypot(q.x-u.x,q.y-u.y);if(d<bd){bd=d;t=q}}u.foe=t;if(!t&&rnd()<0.2)u.dir=-u.dir}const t=u.foe;if(t&&!t.dead){u.dir=t.x>u.x?1:-1;u.act='aim';if(u.cool<=0){u.cool=95;const s=lfLob(u.x+u.dir*2,u.y-8,t.x+(t.vx||0)*30,lfPy(t),3.4,0.035);lfShoot('arrow',u.x+u.dir*2,u.y-8,s[0],s[1],u,{only:1});sfx('bow',u.x,u.y,0.3)}}return--o[2]<=0}}
  return true}
/* where a person can stand at x inside the village */
function vlFloor(v,x){x=lfCl(Math.round(x),4,W-5);for(const b of v.b)if(x>=b.x-2&&x<b.x+b.w+2)return b.y-(b.t==='well'&&b.done&&x>b.x&&x<b.x+8?3:0);let y=v.y-40;while(y<H-4&&!blocks(x,y+1))y++;return y}
function vlStep(u){const v=VL[u.v];if(!v){wildDrop(u);return}u.age++;if(u.hide){const o=u.q[0];if(o&&o[0]==='sleep'){if(vlOp(u,v,o))u.q.shift()}else u.hide=0;return}
  if(!bsIn(u,130)&&!u.q.length&&(frame&15))return;if((v.alarm>0)!==!!u.al){u.al=v.alarm>0;if(u.job!=='guard'){u.q.length=0;if(u.y<v.y-60)u.q.push(['go',u.x])}}
  if((frame+u.uid)%26===0&&v.alarm<=0&&!isNight()){u.greet=0;for(const p of units)if(p.kind==='miner'&&!p.dead&&!p.riding&&Math.abs(p.x-u.x)<26&&Math.abs(p.y-u.y)<16){u.greet=1;u.gx=p.x;break}}
  if(u.greet&&u.sup!==false&&u.q[0]&&(u.q[0][0]==='go'||u.q[0][0]==='idle')&&v.alarm<=0){lfWalk(u,0,0.3,1.6,5);u.dir=u.gx>u.x?1:-1;u.act='wave'}
  else{if(!u.q.length)vlPlan(u,v);const o=u.q[0];if(o&&vlOp(u,v,o)){const k=u.q.indexOf(o);if(k>=0)u.q.splice(k,1)}}
  u.fd+=(u.dir-u.fd)*0.14;lfEnv(u,75,-45)}
/* ---- drawing one ---- */
function vlDraw(g,u){if(u.hide)return;const s=u.s,kid=u.job==='kid',sk=VSK[s%5],hr=VHR[(s>>3)%7],c1=VCL[(s>>6)%8],c2=lfC(c1,0.62),v=VL[u.v],cl=v?VST[v.st].cloth:'#a0453b',t=lfT()+s*0.013,A=u.act,mv=lfCl(Math.abs(u.vx)*5,0,1),ph=u.anim,cb=A==='climb',br=Math.sin(t*1.8)*0.12,bob=-Math.abs(Math.sin(ph*lfTAU))*0.35*mv,pan=['#4a3b2c','#3b4352','#57503f'][s%3];
  lfAt(g,u,kid?0.66:1);const sit=A==='sit'?2.2:0;g.translate(0,sit);
  const leg=(q,far)=>{let fx,fy;if(cb){fx=0.7;fy=-0.5-Math.max(0,Math.sin(ph*lfTAU+q*Math.PI))*1.8}else if(sit){fx=2.6+q*0.4;fy=-2.2}else{const f=lfGait(ph+q*0.5,3.6*mv+0.001,1.2*mv);fx=(q?-0.55:0.55)*(1-mv)+f[0];fy=f[1]-0.25;if(u.sup===false&&!cb){fx=q?-1:1.1;fy=-0.8}}const col=far?lfC(pan,0.72):pan;lfLeg(g,0,-4.8+bob,fx,fy,2.35,2.35,-1,0.8,0.62,0.52,col);lfBlob(g,[fx-0.65,fy-0.5,fx+0.3,fy-0.65,fx+1.15,fy-0.05,fx+1.1,fy+0.32,fx-0.65,fy+0.32],far?'#1d1612':'#33261c')};
  leg(1,true);
  // arms: where the two hands are
  let h1x=0.4+Math.sin(ph*lfTAU)*1.6*mv,h1y=-4.4,h2x=-0.1-Math.sin(ph*lfTAU)*1.6*mv,h2y=-4.4,tool='',ta=0;const sw=q=>{const p=(frame*q+s)%1;return p<0.62?lfE(p/0.62):1-lfE((p-0.62)/0.2)};
  if(A==='chop'||A==='mine'){const q=1-Math.min(1,((frame+(A==='mine'?18:16))%(A==='mine'?50:46))/30),r=1-lfE(q);const a=lfMix(-2.4,0.35,r>0.5?(r-0.5)*2:0)-(r<=0.5?r*0.6:0);h1x=Math.cos(a)*2.8+0.4;h1y=-7+Math.sin(a)*2.8;h2x=h1x-0.7;h2y=h1y+0.6;tool=A==='chop'?'axe':'pick';ta=a+0.35}
  else if(A==='build'){const r=Math.abs(Math.sin(frame*0.14+s));h1x=2.5;h1y=-6.8-r*2.4;h2x=2.3;h2y=-6;tool='hammer';ta=-1.2+r*0.4}
  else if(A==='farm'){const r=Math.sin(frame*0.055+s);h1x=2+r*0.5;h1y=-5.4;h2x=1.1+r*0.5;h2y=-6.4;tool='hoe';ta=0.95+r*0.12}
  else if(A==='wave'){h1x=1.5+Math.sin(t*9)*0.5;h1y=-11.4;h2x=-0.2}
  else if(A==='sell'){h1x=1.9+Math.sin(t*1.4)*0.5;h1y=-6.1-Math.max(0,Math.sin(t*2.1))*0.9;h2x=-0.8;h2y=-5.4}
  else if(A==='chat'){h1x=1.7;h1y=-6.2-Math.max(0,Math.sin(t*3.1))*1.3;h2x=1.2;h2y=-5.4-Math.max(0,Math.sin(t*2.3+1))}
  else if(A==='fear'){h1x=1;h1y=-10.6;h2x=-0.7;h2y=-10.6}
  else if(cb){h1x=1.3;h1y=-9.6-Math.max(0,Math.sin(ph*lfTAU))*1.8;h2x=1.3;h2y=-9.6-Math.max(0,-Math.sin(ph*lfTAU))*1.8}
  else if(A==='aim'){h1x=2.6;h1y=-8;h2x=0.2-Math.min(1,(95-u.cool)/80)*0.9;h2y=-8;tool='bow'}
  else if(A==='watch'){h1x=1.5;h1y=-6.2;tool='spear'}
  if(u.carry&&!A){if(u.carry==='wood'){h1x=1;h1y=-8.8;h2x=-0.4;h2y=-8.7}else{h1x=2;h1y=-6;h2x=1.6;h2y=-5.6}}
  const arm=(hx,hy,far)=>{const k=lfKnee(far?0.2:-0.15,-8+bob,hx,hy+bob,1.95,1.95,1),c=far?lfC(c1,0.68):lfC(c1,0.9);const kx=k[0],ky=k[1];lfTaper(g,far?0.2:-0.15,-8+bob,0.72,kx,ky,0.56,c);lfTaper(g,kx,ky,0.54,hx,hy+bob,0.42,c);lfEll(g,hx,hy+bob,0.52,0.5,far?lfC(sk,0.8):sk)};
  arm(h2x,h2y,true);
  const rb=u.f&&!kid;lfBlob(g,rb?[-1.6,-8.4+bob,-2-br,-6.4+bob,-2.3,-2.4+bob,0,-1.9+bob,2.3,-2.4+bob,1.9+br,-6.4+bob,1.5,-8.4+bob,0,-9.1+bob]:[-1.6,-8.5+bob,-1.9-br,-6.4+bob,-1.7,-4.2+bob,0,-3.7+bob,1.7,-4.2+bob,1.9+br,-6.4+bob,1.5,-8.5+bob,0,-9+bob],c1);
  if(u.job==='build'||u.job==='trader')lfBlob(g,[0,-7.8+bob,1.7,-7.4+bob,1.8,-4.3+bob,1,-3.3+bob,-0.1,-3.6+bob],u.job==='trader'?cl:'#c9b28a');if(u.job==='guard')lfBlob(g,[-1.7,-8.4+bob,0,-8.9+bob,1.6,-8.3+bob,1.8,-5.6+bob,0,-5+bob,-1.8,-5.6+bob],'#7d8893');
  g.strokeStyle=c2;g.lineWidth=0.5;g.beginPath();g.moveTo(-1.8,-5+bob);g.quadraticCurveTo(0,-4.6+bob,1.8,-5+bob);g.stroke();lfEll(g,1.1,-4.85+bob,0.3,0.3,'#d9b25a');
  leg(0,false);
  // head
  const hy=-10.7+bob-br*0.4;lfTaper(g,0,-8.7+bob,0.62,0.15,-9.8+bob,0.6,lfC(sk,0.82));lfBlob(g,[-1.4,hy-1.3,0.2,hy-1.9,1.5,hy-1.2,1.75,hy+0.1,1.3,hy+1.2,0,hy+1.4,-1.2,hy+0.9],sk);lfEll(g,1.75,hy+0.15,0.3,0.27,lfC(sk,0.92));const bl=lfBlink(u);lfEll(g,1,hy-0.25,0.2,0.27*(1-bl*0.9),'#1a120e');g.strokeStyle=lfC(sk,0.55);g.lineWidth=0.16;g.beginPath();g.moveTo(0.85,hy+0.75);g.quadraticCurveTo(1.15,hy+(A==='fear'?0.6:0.92),1.45,hy+0.68);g.stroke();
  lfBlob(g,[-1.5,hy+(u.f?1.6:0.5),-1.9,hy-0.8,-0.6,hy-2.1,1,hy-1.9,1.5,hy-1,0.3,hy-1,-0.4,hy-0.3,-0.5,hy+(u.f?1.4:0.5)],hr);if(!u.f&&s%4===0&&!kid)lfBlob(g,[-0.3,hy+0.5,0.6,hy+0.45,1.6,hy+0.6,1.2,hy+2,0.2,hy+1.7],hr);
  if(u.job==='farm'){lfBlob(g,[-2.9,hy-0.9,-1.2,hy-1.5,1.4,hy-1.5,3,hy-0.8,0,hy-0.7],'#d9b860');lfBlob(g,[-1.3,hy-1.3,-1,hy-2.8,0.9,hy-2.8,1.3,hy-1.3],'#e6c874')}else if(u.job==='guard'){lfBlob(g,[-1.8,hy-0.3,-1.5,hy-2.3,0,hy-2.9,1.5,hy-2.2,1.8,hy-0.6,0,hy-0.9],'#8c98a5');lfHorn(g,-0.2,hy-2.6,-0.8,hy-4,-2.4,hy-4.2,0.5,cl)}else if(u.job==='build'||u.job==='stone')lfBlob(g,[-1.8,hy-0.7,-1.5,hy-2.3,0.4,hy-2.6,1.6,hy-1.6,2.3,hy-0.9,0,hy-1],cl);else if(u.job==='wood')lfBlob(g,[-1.7,hy-0.6,-1.7,hy-2.2,0,hy-3,1.5,hy-2,1.6,hy-0.9,0,hy-1],lfC(cl,0.8));if(v&&v.st==='snow')lfBlob(g,[-1.4,hy+1,0,hy+1.5,1.4,hy+1.1,1.2,hy+2.1,0,hy+2.4,-1.4,hy+2],cl);
  // what they hold
  if(u.carry==='wood'&&!A){for(let q=0;q<3;q++){lfTaper(g,-4,-10+q*0.75+bob-(q===1?0.5:0),0.62,4,-10.3+q*0.75+bob-(q===1?0.5:0),0.62,q&1?'#8a6236':'#7a5430');lfEll(g,4.1,-10.3+q*0.75+bob-(q===1?0.5:0),0.4,0.6,'#d0a46a')}}else if(u.carry==='stone'&&!A)lfFacet(g,[1,-5.2+bob,1.2,-7.2+bob,2.8,-7.8+bob,4,-6.6+bob,3.7,-5+bob],'#9a968f','#c9c5bd');else if(u.carry==='food'&&!A){lfBlob(g,[1,-6.6+bob,1.2,-4.8+bob,3.8,-4.8+bob,4,-6.6+bob],'#a5793f');lfEll(g,2,-6.8+bob,0.8,0.7,'#d9b94a');lfEll(g,3.1,-6.9+bob,0.8,0.7,'#c9603a')}
  arm(h1x,h1y,false);if(tool){g.save();g.translate(h1x,h1y+bob);if(tool==='bow'){g.strokeStyle='#7a5430';g.lineWidth=0.45;g.beginPath();g.arc(-1.4,0,2.9,-1.15,1.15);g.stroke();g.strokeStyle='#e8e0d0';g.lineWidth=0.14;g.beginPath();g.moveTo(-0.2,-2.65);g.lineTo(h2x-h1x,0);g.lineTo(-0.2,2.65);g.stroke()}else if(tool==='spear'){lfTaper(g,0,6,0.24,0,-6.4,0.2,'#7a5430');lfPoly(g,[-0.6,-6.2,0,-8.4,0.6,-6.2],'#cfd8e0')}
    else{g.rotate(ta);const L=tool==='hammer'?2.6:tool==='hoe'?4.6:4;lfTaper(g,-1.6,0,0.26,L,0,0.26,'#8a6236');if(tool==='axe')lfBlob(g,[L-1,-0.3,L-1.2,1.9,L+0.7,2,L+0.4,-0.3],'#c2ccd4');else if(tool==='pick'){lfHorn(g,L-0.2,0,L+0.2,1.6,L-0.7,2.9,0.45,'#aab4bd');lfHorn(g,L-0.2,0,L+0.2,-1.6,L-0.7,-2.9,0.45,'#aab4bd')}else if(tool==='hoe')lfBlob(g,[L-0.3,-0.3,L+0.1,1.9,L-1,2.1,L-0.8,-0.2],'#aab4bd');else lfBlob(g,[L-0.7,-1.1,L+0.6,-1.1,L+0.6,1.1,L-0.7,1.1],'#8f99a3')}g.restore()}
  g.restore()}

/* ================= running the villages ================= */
const VPLOT={house:'A home. Two people can live here.',workshop:'Tools are made and mended here.',market:'Come here to trade.',tower:'A guard keeps watch from the top.',well:'Fresh water.',farm:'Wheat, for bread.'};
function vlTick(v,near){const night=isNight(),day=Math.floor(frame/(G.dayLen*HZ)+G.day-0.27);
  if(v.day<0)v.day=day;if(day!==v.day&&!night){v.day=day;vlRestock(v);v.stock.food=Math.max(0,v.stock.food-v.p.length*0.6);const beds=vlHomes(v).length*2+2;if(v.p.length<Math.min(12,beds)&&v.stock.food>=4&&v.rep>-8){const has=j=>v.p.filter(p=>p.job===j).length;const j=vlFind(v,'tower')&&!has('guard')?'guard':has('build')<1?'build':has('wood')<1?'wood':has('stone')<1?'stone':!has('trader')?'trader':['build','wood','farm','stone','kid','guard'][(rnd()*6)|0];const p=vlPerson(v,j);if(near)toast(p.n+' has moved to '+v.name,VJOB[j]+'. '+v.p.length+' people live here now.',4200)}}
  // danger: giants, hunters and fire near the village
  let al=0,ax=0,big=false;for(const u of units){if(u.dead||uTeam(u)!==1||u.kind==='bpart')continue;const K=!!BOSS[u.kind],r=K?300:46;if(u.x>v.x0-r&&u.x<v.x1+r&&Math.abs(u.y-v.y)<(K?340:60)){if(K||!big){al=K?420:200;ax=u.x;big=big||K}}}
  if(al){if(v.alarm<=0&&near)toast(big?'A giant is close to '+v.name:v.name+' is under attack',big?'The people run for their lives.':'The people run home.',4200);v.alarm=al;v.ax=ax;v.big=big}else if(v.alarm>0){v.alarm-=30;if(v.alarm<=0)v.big=false}
  for(const b of v.b)if(b.t==='farm'&&b.done)b.g=Math.min(1,b.g+0.0012);
  if(near)return;
  // out of sight: slow, simple progress without people walking about
  if(v.alarm<=0&&!night&&(frame/30|0)%8===0){v.stock.wood=Math.min(260,v.stock.wood+1.6);v.stock.stone=Math.min(260,v.stock.stone+1.6);const b=vlProject(v);if(b)for(let k=0;k<5;k++)if(!vlPlace(v,b,false))break;v.stock.food=Math.min(90,v.stock.food+0.35)}}
on('step',()=>{if(!VL.length||war.on)return;
  // one cell of every building is looked at in turn
  for(const v of VL){if(v.x1<VX-500||v.x0>VX+viewW()+500)continue;const b=v.b[frame%v.b.length];if(b.ok&&b.ok.length){for(let q=0;q<4;q++){b.k=(b.k+1)%b.ok.length;const s=vlSee(v,b,b.k);if(s!==b.ok[b.k]){b.ok[b.k]=s;b.n+=s?1:-1}}if(!b.done&&b.n>=b.ok.length){b.done=true;if(bsIn({x:b.x,y:b.y},60))toast(v.name+' has built a '+VBP[b.t].name.toLowerCase(),VPLOT[b.t],4000)}}}
  if(frame%30)return;const L=wildSpots();for(let q=0;q<VL.length;q++){const v=VL[q];let near=false;for(const p of L)if(p[0]>v.x0-viewW()/2-260&&p[0]<v.x1+viewW()/2+260&&Math.abs(p[1]-v.y)<viewH()/2+320)near=true;vlTick(v,near);
    if(near&&!v.on){v.on=true;for(let k=units.length-1;k>=0;k--)if(units[k].kind==='villager'&&units[k].v===q)wildDrop(units[k])}
    if(near&&(frame/30|0)%2===0){const have=new Set();for(const u of units)if(u.kind==='villager'&&u.v===q&&!u.dead)have.add(u.s);v.p.forEach((p,k)=>{if(have.has(p.s))return;const h=vlHomes(v)[k%Math.max(1,vlHomes(v).length)],x=h?h.x+6+rnd()*16:v.x0+30+rnd()*(v.x1-v.x0-60);const u=addUnit('villager',Math.round(x),vlFloor(v,x),{v:q,pi:k,job:p.job,s:p.s,f:p.f,n:p.n,age:v.fresh?0:71});if(u&&isNight()&&h&&p.job!=='guard')u.q=[['sleep',h]]})}
    else if(!near&&v.on){v.on=false;for(let k=units.length-1;k>=0;k--)if(units[k].kind==='villager'&&units[k].v===q)wildDrop(units[k])}}});

/* ---- the rooms, the farm, the scaffolding ---- */
const vlLit=(b)=>{const s=sunH();return s>0.12?0:lfCl((0.12-s)*4,0,1)*(G.day>0.9+(b.s%40)*0.001||G.day<0.16+(b.s%30)*0.001?0.22:1)};
function vlWindow(g,x,y,w,h,lit,S){g.fillStyle=S.dark;g.fillRect(x-0.6,y-0.6,w+1.2,h+1.2);g.fillStyle=lit>0.02?lfC('#ffcf7a',0.55+0.45*lit):'#a9cfe4';g.fillRect(x,y,w,h);if(lit<0.3){g.fillStyle='rgba(255,255,255,.35)';lfPoly(g,[x+0.6,y+h,x+w*0.55,y,x+w*0.8,y,x+w*0.35,y+h],'rgba(255,255,255,.3)')}g.fillStyle=S.dark;g.fillRect(x+w/2-0.25,y,0.5,h);g.fillRect(x,y+h*0.45,w,0.5);g.fillStyle=S.cloth;lfPoly(g,[x-0.2,y-0.2,x+w*0.34,y-0.2,x+w*0.12,y+h*0.6,x-0.2,y+h*0.8],S.cloth);lfPoly(g,[x+w+0.2,y-0.2,x+w*0.66,y-0.2,x+w*0.88,y+h*0.6,x+w+0.2,y+h*0.8],S.cloth)}
function vlBoards(g,w,h,S,step){g.fillStyle=S.wall;g.fillRect(0,-h,w,h);g.fillStyle=lfC(S.wall,0.86);for(let x=0;x<w;x+=step*2)g.fillRect(x,-h,step,h);g.fillStyle=lfC(S.wall,0.68);for(let x=step;x<w;x+=step)g.fillRect(x-0.12,-h,0.24,h);g.fillRect(0,-h,w,1.1);g.fillStyle=S.dark;g.fillRect(0,-1.1,w,1.1);g.fillRect(0,-h+1.1,w,0.5)}
const vlDoor=(g,x,d,S)=>{g.fillStyle=S.dark;g.fillRect(x-0.6,-12,1.2,12);lfPoly(g,[x+d*0.6,-11.6,x+d*3,-10.8,x+d*3,-0.2,x+d*0.6,0],lfC(S.dark,1.25));lfPoly(g,[x+d*1.1,-10.6,x+d*2.6,-10.1,x+d*2.6,-6.6,x+d*1.1,-6.8],lfC(S.dark,0.8));lfEll(g,x+d*2.5,-5.4,0.3,0.35,'#d9b25a')};
function vlFire(x,y,X,Y,r){const f=safeMode?0.85:0.8+0.2*Math.sin(frame*0.13+X)*Math.sin(frame*0.071);fxGlow(X,Y,r*2.4,'#ff9a3a',0.4*f);fxLight(X,Y,0.95*f,0.55*f,0.22*f)}
const VROOM={
  house(g,b,S,l){vlBoards(g,30,15,S,2.5);const o=b.s%3;vlWindow(g,8.4,-10.6,5,4.6,l,S);vlWindow(g,16,-10.6,4.4,4.6,l,S);
    lfBlob(g,[3,-0.2,3,-3,4,-3.6,12.6,-3.4,13,-0.2],S.dark);lfBlob(g,[4.2,-2.6,4.4,-4.2,8,-4.4,12.6,-3.9,12.6,-2.2],['#8f3f3a','#3f6f8f','#6f8f4a'][o]);lfBlob(g,[3.6,-3.4,3.8,-5,6,-5.1,6.4,-3.6],'#efe6d6');g.fillStyle=S.dark;g.fillRect(2.6,-6,0.9,6);
    g.fillStyle=lfC(S.dark,1.2);g.fillRect(15,-4.4,5,0.7);g.fillRect(15.4,-3.8,0.6,3.8);g.fillRect(19,-3.8,0.6,3.8);lfEll(g,16.6,-5,0.8,0.6,'#c9603a');lfEll(g,18.4,-5.2,0.5,0.9,'#7f9fb4');
    g.fillStyle='#6f6a66';g.fillRect(21,-9,7,9);g.fillStyle='#8a847e';g.fillRect(20.6,-9.8,7.8,1.2);g.fillStyle='#1c1614';lfBlob(g,[22,-0.2,22,-4.6,24.5,-6.4,27,-4.6,27,-0.2],'#1c1614');lfTaper(g,22.8,-0.7,0.6,26.2,-0.9,0.6,'#5a3a22');if(l>0){const f=Math.sin(frame*0.11+b.s),q=Math.cos(frame*0.083+b.s);lfBlob(g,[22.8,-0.8,23.4,-3.4-f*0.7,24.5+q*0.3,-4.8-q*0.7,25.6,-3.2+f*0.5,26.2,-0.8],'#ff8a2e');lfBlob(g,[23.6,-0.8,24.4,-3-q*0.6,25.4,-0.8],'#ffe08a')}vlDoor(g,1.4,1,S);vlDoor(g,28.6,-1,S)},
  workshop(g,b,S,l){vlBoards(g,32,15,S,3.2);vlWindow(g,20,-11,6,4.4,l*0.8,S);g.fillStyle='#5f5a58';g.fillRect(2.6,-10,8,10);g.fillStyle='#7d7672';g.fillRect(2,-10.6,9.2,1.2);lfBlob(g,[4,-1.4,4,-5.4,6.6,-6.8,9.2,-5.4,9.2,-1.4],'#1c1412');const f=safeMode?0:Math.sin(frame*0.12+b.s);lfBlob(g,[4.6,-1.6,5.2,-3.6-f*0.5,6.6,-4.4+f*0.4,8,-3.4,8.6,-1.6],isNight()?'#a8421a':'#ff7a2a');
    lfPoly(g,[13,-3.4,18.4,-3.4,17,-2.2,16.6,-1,17.6,0,14.4,0,15.2,-1,14.6,-2.2],'#4b5158');lfPoly(g,[12.2,-3.6,18.6,-3.6,18.6,-3,13.6,-2.8],'#79828b');g.fillStyle=S.dark;g.fillRect(21,-4.4,9,0.8);g.fillRect(21.6,-3.8,0.8,3.8);g.fillRect(28.4,-3.8,0.8,3.8);lfTaper(g,23,-4.9,0.4,27,-5,0.4,'#c79a5e');for(let k=0;k<4;k++){const x=12.4+k*2;g.fillStyle='#8a6236';g.fillRect(x,-10.8,0.4,3.6);if(k%2)lfBlob(g,[x-0.9,-11.4,x+1.3,-11.4,x+1.3,-10.2,x-0.9,-10.2],'#aab4bd');else lfHorn(g,x+0.2,-10.8,x+1.4,-11.4,x+2,-10,0.4,'#aab4bd')}vlDoor(g,1.4,1,S);vlDoor(g,30.6,-1,S)},
  market(g,b,S,l){const sway=Math.sin(frame*0.02+b.s)*0.25;for(const x of[1,20]){g.fillStyle=S.dark;for(const p of[0.4,14]){g.fillRect(x+p,-14,0.8,14)}g.fillStyle=lfC(S.wall,0.9);g.fillRect(x+1,-5.2,13.4,1);g.fillStyle=lfC(S.wall,0.72);g.fillRect(x+1.6,-4.2,12.2,4.2);g.fillStyle=lfC(S.wall,0.6);for(let k=1;k<4;k++)g.fillRect(x+1.6+k*3.05,-4.2,0.25,4.2);
      const G2=x===1?[['#c9603a',0.9],['#7fae4a',0.8],['#e0b84a',0.9],['#8a4a6a',0.7]]:[['#4aa8ff',0.8],['#d98245',0.8],['#d9d9e0',0.7],['#4fe88a',0.7]];for(let k=0;k<4;k++)for(let q=0;q<3;q++)lfEll(g,x+2.6+k*3.1+q*0.9,-5.7-(q===1?0.55:0),G2[k][1]*0.75,G2[k][1]*0.7,lfC(G2[k][0],0.85+q*0.15));
      for(let k=0;k<6;k++){const a=x-0.6+k*2.7,c=k&1?'#f1e8d6':S.cloth;g.fillStyle=c;g.beginPath();g.moveTo(a,-14.2);g.lineTo(a+2.7,-14.2);g.lineTo(a+2.7+sway*0.4,-11.2);g.quadraticCurveTo(a+1.35+sway,-9.6,a+sway*0.4,-11.2);g.closePath();g.fill()}}
    lfFacet(g,[16.4,0,16.4,-3.6,19.6,-3.6,19.6,0],lfC(S.wall,0.8),lfC(S.wall,1.1));lfFacet(g,[16.9,-3.6,16.9,-6.2,19.2,-6.2,19.2,-3.6],lfC(S.wall,0.7),lfC(S.wall,1.05))},
  tower(g,b,S){g.strokeStyle=S.dark;g.lineWidth=1.5;g.beginPath();g.moveTo(1.6,0);g.lineTo(1.9,-14);g.moveTo(12.4,0);g.lineTo(12.1,-14);g.stroke();g.lineWidth=0.7;g.beginPath();for(let k=0;k<3;k++){g.moveTo(2,-2-k*9.4);g.lineTo(12,-11-k*9.4);g.moveTo(12,-2-k*9.4);g.lineTo(2,-11-k*9.4)}g.stroke();g.strokeStyle='#8a6236';g.lineWidth=0.5;g.beginPath();g.moveTo(5.4,0);g.lineTo(5.4,-31);g.moveTo(8.2,0);g.lineTo(8.2,-31);for(let y=-1.5;y>-31;y-=2.2){g.moveTo(5.4,y);g.lineTo(8.2,y)}g.stroke();g.strokeStyle=S.dark;g.lineWidth=0.9;g.beginPath();g.moveTo(-0.2,-34);g.lineTo(0.6,-45);g.moveTo(14.2,-34);g.lineTo(13.4,-45);g.stroke();const w=Math.sin(frame*0.04);lfTaper(g,7,-50,0.3,7,-58,0.2,S.dark);g.beginPath();g.moveTo(7,-58);g.quadraticCurveTo(10,-58.6+w,14,-57.2-w);g.lineTo(13,-55.4-w*0.6);g.quadraticCurveTo(10,-55.6+w,7,-54.8);g.closePath();g.fillStyle=S.cloth;g.fill()},
  well(g,b,S){g.fillStyle=S.dark;g.fillRect(1,-11,0.8,8);g.fillRect(7.2,-11,0.8,8);lfPoly(g,[-0.8,-10.4,4.5,-13.4,9.8,-10.4,9,-9.8,4.5,-12.2,0,-9.8],lfC(S.cloth,0.8));lfTaper(g,1,-8.4,0.4,8,-8.4,0.4,'#8a6236');const s=Math.sin(frame*0.02+b.s)*0.3;g.strokeStyle='#d8c9a4';g.lineWidth=0.2;g.beginPath();g.moveTo(4.5,-8.4);g.lineTo(4.5+s,-5.6);g.stroke();lfBlob(g,[3.6+s,-5.6,5.4+s,-5.6,5.2+s,-3.9,3.8+s,-3.9],'#7a5430')},
  farm(g,b,S){const n=22,gr=b.g;for(const x of[0.5,45.5]){g.fillStyle=S.dark;g.fillRect(x-0.4,-4.4,0.8,4.4)}g.strokeStyle=S.dark;g.lineWidth=0.35;g.beginPath();g.moveTo(0,-3.4);g.lineTo(2.6,-3.2);g.moveTo(46,-3.4);g.lineTo(43.4,-3.2);g.stroke();const c=gr<0.6?lfC('#6fae45',1):gr<0.85?'#a8b04a':'#dcb84e',h=1+gr*6;g.strokeStyle=c;g.lineWidth=0.42;g.beginPath();for(let k=0;k<n;k++)for(let q=0;q<2;q++){const x=2+k*2+q*0.8,w=Math.sin(frame*0.022+x*0.35)*(0.2+gr*0.7);g.moveTo(x,0);g.quadraticCurveTo(x,-h*0.6,x+w,-h*(0.86+((k*7+q*3)%5)*0.05))}g.stroke();if(gr>0.55){g.fillStyle=gr>0.85?'#f0d070':'#c3c05a';for(let k=0;k<n;k++)for(let q=0;q<2;q++){const x=2+k*2+q*0.8,w=Math.sin(frame*0.022+x*0.35)*(0.2+gr*0.7),y=-h*(0.86+((k*7+q*3)%5)*0.05);g.beginPath();g.ellipse(x+w,y-0.5,0.42,1.1,w*0.25,0,lfTAU);g.fill()}}
    if(b.s%2){const w=Math.sin(frame*0.02)*0.15;g.fillStyle='#7a5430';g.fillRect(22.7,-10,0.6,10);g.fillRect(19.4,-8,7.2,0.6);lfBlob(g,[20.6,-8.4,25.4,-8.4,25.8,-4.4,23,-3.8,20.2,-4.4],S.cloth);lfEll(g,23+w,-10.6,1.4,1.5,'#e6cf94');lfBlob(g,[20.4+w,-11.3,23+w,-14.4,25.6+w,-11.3,23+w,-11.6],'#a5793f')}}};
on('back',g=>{if(!VL.length||war.on)return;const x0=VX-20,x1=VX+viewW()+20;for(const v of VL){if(v.x1<x0||v.x0>x1||v.y<VY-80||v.y>VY+viewH()+120)continue;const S=VST[v.st];
    for(const b of v.b){if(b.x+b.w+4<x0||b.x-4>x1)continue;const n=VBP[b.t].c.length,f=b.n/n,l=vlLit(b);g.save();g.translate(b.x,b.y+1);
      const room=b.t==='well'||b.t==='farm'?(b.done?1:0):lfE((f-0.55)/0.35);if(room>0.02){g.globalAlpha=room;VROOM[b.t](g,b,S,l)}
      if(!b.done){const a=1-lfE((f-0.9)/0.1);g.globalAlpha=0.9*a;g.strokeStyle='#8a6236';g.lineWidth=0.55;const h=VBP[b.t].h*Math.min(1,0.25+f);if(b.n>b.w+6&&b.t!=='farm'){g.beginPath();for(const x of[-3,b.w/2,b.w+3]){g.moveTo(x,0);g.lineTo(x,-h-3)}for(let y=9;y<h+3;y+=9){g.moveTo(-4.4,-y);g.lineTo(b.w+4.4,-y)}g.moveTo(-3,0);g.lineTo(b.w/2,-Math.min(h,16));g.stroke()}else{g.strokeStyle='#d8c9a4';g.lineWidth=0.25;g.beginPath();for(const x of[0,b.w]){g.moveTo(x,0);g.lineTo(x,-3)}g.moveTo(0,-2.2);g.lineTo(b.w,-2.2);g.stroke()}
        lfTaper(g,b.w+5,-0.6,0.6,b.w+11,-0.6,0.6,'#8a6236');lfTaper(g,b.w+5.6,-1.7,0.6,b.w+10.6,-1.7,0.6,'#a5793f')}
      g.restore();g.globalAlpha=1;
      if(room>0.6&&l>0.02&&(b.t==='house'||b.t==='workshop')){const X=b.x+(b.t==='house'?14:23),Y=b.y-8;fxGlow(X,Y,15,'#ffc56a',0.3*l);fxLight(X,Y,0.95*l,0.7*l,0.36*l);if(b.t==='house')vlFire(0,0,b.x+24.5,b.y-2,5*l)}
      if(b.t==='workshop'&&room>0.6&&!isNight()){fxGlow(b.x+6.6,b.y-2,9,'#ff7a2a',0.35);fxLight(b.x+6.6,b.y-2,0.8,0.36,0.12)}
      if(room>0.6&&(b.t==='house'&&l>0||b.t==='workshop'&&!isNight())&&(frame+b.s)%22===0){const c=b.t==='house'?23:5.6;fxP(b.x+c,b.y-30,(WX.wind||0)*0.08*(rnd()+0.4),-0.1-rnd()*0.06,340,1.4+rnd(),'#c9c4bd',{a:0.24,grow:0.014,drag:0.004})}}}});

/* ================= trading ================= */
/* what one cell or one item is worth to them */
const VVAL={Wood:0.4,Planks:0.5,Stone:0.22,'Stone brick':0.5,Sand:0.12,Soil:0.05,Clay:0.25,Coal:1,Glass:0.8,Glowcap:1.6,Obsidian:1.2,Copper:2,Tin:2,Iron:2.4,Aluminium:2.4,Lead:1.6,Zinc:1.8,Nickel:3,Titanium:8,Silver:6,Gold:12,Platinum:18,Iridium:26,Uranium:14,Tungsten:6,Diamond:40,Ruby:28,Emerald:26,'Blue crystal':8,'Violet crystal':8,'Green crystal':8,Meat:7,Fish:5,Fibre:0.6,'Tree seed':5,Seed:0.5,Dynamite:11,Medkit:28,Torch:1.5,'Kaiju core':900,Limestone:0.25,Granite:0.4,Marble:0.6,Basalt:0.35,Slate:0.3};
let trV=null,trGive={},trGet={},trSig='';
const trBuy=(v,k)=>(VVAL[k]||0)*lfCl(1.05-(v.sold[k]||0)*(VVAL[k]||0)/260,0.35,1.05)*lfCl(1+v.rep*0.02,0.7,1.25);
const trSell=(v,k)=>VGOODS[k][2]*lfCl(1.35-(v.shop[k]||0)/VGOODS[k][1]*0.4,0.9,1.4)*lfCl(1-v.rep*0.02,0.75,1.4);
const trNum=n=>n>=100?Math.round(n).toLocaleString('en-US'):(Math.round(n*10)/10).toString();
const trSum=(v,o,f)=>{let s=0;for(const k in o)s+=o[k]*f(v,k);return s};
const trIcon=k=>typeof itemIcon==='function'&&(ITEMS[k]||id(k)>0)?itemIcon(k):'<svg viewBox="0 0 24 24" fill="none"><path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2Z" stroke="#d8c08a" stroke-width="1.6"/><path d="M8 13l3-3 2 2 3-4" stroke="#e0705a" stroke-width="1.6"/></svg>';
function openTrade(v){if(!v)return;trV=v;trGive={};trGet={};trSig='';if(panelOn==='trade')drawPanel();else openPanel('trade')}
defPanel('trade','Trade',body=>{const v=trV||VL[0];if(!v){body.innerHTML='<p class="tr-n">There is no village in this world.</p>';return}
  if(!body.querySelector('.tr')){body.innerHTML='<div class="tr"><div class="tr-h"><b></b><span></span></div><p class="tr-n"></p><h3>You give</h3><div class="tr-l" data-s="give"></div><h3>You get</h3><div class="tr-l" data-s="get"></div><div class="tr-f"><div class="tr-s"><span>You give <b class="g"></b></span><span>You get <b class="t"></b></span><em></em></div><button class="btn on" type="button">Trade</button></div></div>';
    body.querySelector('.tr').addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(b){const o=b.closest('.tr-l').dataset.s==='give'?trGive:trGet,k=b.closest('.tr-i').dataset.k,mx=o===trGive?invCount(k):trV.shop[k]||0,d=b.dataset.d==='all'?1e9:+b.dataset.d*(e.shiftKey?10:1);o[k]=lfCl((o[k]||0)+d,0,mx);if(!o[k])delete o[k];trDraw(body)}else if(e.target.closest('.tr-f .btn'))trDeal(body)})}
  trSig='';trDraw(body)});
function trDraw(body){const v=trV;if(!v||!body.querySelector('.tr'))return;const q=s=>body.querySelector(s),play=G.mode==='play';q('.tr-h b').textContent=v.name;q('.tr-h span').textContent=v.p.length+' people · '+(v.rep>=6?'They trust you':v.rep>=2?'They like you':v.rep>-2?'They do not know you yet':'They do not trust you');
  const own=Object.keys(VVAL).filter(k=>invCount(k)>0||trGive[k]).sort((a,b)=>VVAL[b]*invCount(b)-VVAL[a]*invCount(a));q('.tr-n').textContent=play?own.length?'They pay less for a thing the more of it you bring.':'You carry nothing they want. Metals, gems and food sell well.':'Press Play and walk here to trade. You pay with what you carry.';
  const row=(k,n,val,o,give)=>`<div class="tr-i${o[k]?' on':''}" data-k="${k}"><span class="ic">${trIcon(k)}</span><span class="nm">${ITEMS[k]&&ITEMS[k].name||k}<small>${n.toLocaleString('en-US')} · ${trNum(val)} each</small></span><button type="button" class="btn sm" data-d="-1" aria-label="Less ${k}">−</button><output>${(o[k]||0).toLocaleString('en-US')}</output><button type="button" class="btn sm" data-d="1" aria-label="More ${k}">+</button>${give?`<button type="button" class="btn sm" data-d="all">All</button>`:''}</div>`;
  const A=own.map(k=>row(k,invCount(k),trBuy(v,k),trGive,true)).join(''),B=Object.keys(VGOODS).filter(k=>v.shop[k]>0).map(k=>row(k,v.shop[k],trSell(v,k),trGet,false)).join('');const s=A+B;if(s!==trSig){trSig=s;const f=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.tr-i'),fk=f&&[f.parentNode.dataset.s,f.dataset.k,document.activeElement.dataset.d];q('[data-s=give]').innerHTML=A||'<p class="tr-e">Nothing to give.</p>';q('[data-s=get]').innerHTML=B||'<p class="tr-e">Sold out until tomorrow.</p>';if(fk){const e=[...body.querySelectorAll(`[data-s=${fk[0]}] .tr-i`)].find(e=>e.dataset.k===fk[1]);if(e)e.querySelector(`[data-d="${fk[2]}"]`).focus()}}
  const g=trSum(v,trGive,trBuy),t=trSum(v,trGet,trSell),ok=play&&g>0&&g>=t-0.05;q('.g').textContent=trNum(g);q('.t').textContent=trNum(t);q('.tr-s em').textContent=g>t+0.05&&t>0?'The rest is a gift. It earns trust.':t>g+0.05?trNum(t-g)+' more needed':t===0&&g>0?'A gift. It earns trust.':'';const b=q('.tr-f .btn');b.setAttribute('aria-disabled',ok?'false':'true');b.textContent=t===0&&g>0?'Give':'Trade'}
function trDeal(body){const v=trV,g=trSum(v,trGive,trBuy),t=trSum(v,trGet,trSell);if(G.mode!=='play'||g<=0||g<t-0.05)return;for(const k in trGive)if(invCount(k)<trGive[k]){trGive[k]=invCount(k);trDraw(body);return}
  for(const k in trGive){invTake(k,trGive[k]);v.sold[k]=(v.sold[k]||0)+trGive[k];if(k==='Wood'||k==='Planks')v.stock.wood=Math.min(400,v.stock.wood+trGive[k]*0.3);if(k==='Stone'||k==='Stone brick')v.stock.stone=Math.min(400,v.stock.stone+trGive[k]*0.3);if(k==='Meat'||k==='Fish')v.stock.food+=trGive[k]*3}
  for(const k in trGet){v.shop[k]-=trGet[k];if(k==='Cave map')for(let q=0;q<trGet[k];q++)vlCave(v);else invAdd(k,trGet[k])}
  v.rep=Math.min(12,v.rep+0.25+Math.min(2,Math.max(0,g-t)/60));sfx('trade',0,0,0.6);if(typeof goal==='function')goal('trade');say('Traded with '+v.name);trGive={};trGet={};trDraw(body)}
/* a cave map: finds a large dark hollow, marks it for a while */
const vlMarks=[];
function vlCave(v){let best=null;for(let k=0;k<700;k++){const x=Math.round((v.x0+v.x1)/2+(rnd()-0.5)*1500),y=Math.round(surfY[lfCl(x,20,W-21)]+90+rnd()*(H*0.42));if(x<40||x>W-41||y>H-60)continue;let n=0,ore=0;for(let q=0;q<14;q++){const X=Math.round(x+(rnd()-0.5)*90),Y=Math.round(y+(rnd()-0.5)*60),t=X>2&&X<W-2&&Y<H-2?type[Y*W+X]:1;if(!t)n++;else if(t===DIAMOND||t===RUBY||t===EMERALD||t===CRYB||t===CRYV||t===CRYG)ore+=3;else if(M[t].el)ore+=2;else if(mState[t]===LIQUID)n-=2}if(n<4||type[y*W+x])continue;const s=n+ore*1.6;if(!best||s>best[0])best=[s,x,y]}
  if(!best){toast('The map is worn out','Nobody can read it any more.',4000);return}const [,x,y]=best,m=G.p1&&G.mode==='play'?G.p1:{x:VX+viewW()/2};vlMarks.push({x,y,t:HZ*300});const d=Math.round(Math.abs(x-m.x)*0.5);toast('A cave is marked on your map',`${d} m to the ${x>m.x?'east':'west'}, ${Math.round((y-surfY[x])*0.5)} m down.`,9000);if(G.mode!=='play')flyTo(x,y,3)}
on('step',()=>{for(let k=vlMarks.length-1;k>=0;k--){const q=vlMarks[k];if(--q.t<=0){vlMarks.splice(k,1);continue}if((frame&31)===0&&G.p1&&Math.hypot(G.p1.x-q.x,G.p1.y-q.y)<34){vlMarks.splice(k,1);toast('You found the cave','',3000)}}});on('wipe',()=>{vlMarks.length=0});
/* who is close enough to talk to: a villager, or the market */
function vlTalkTo(m){for(const u of units)if(u.kind==='villager'&&!u.hide&&!u.dead&&u.job!=='kid'&&Math.abs(u.x-m.x)<15&&Math.abs(u.y-m.y)<14)return VL[u.v];for(const v of VL){const b=vlFind(v,'market');if(b&&m.x>b.x-3&&m.x<b.x+b.w+3&&Math.abs(m.y-b.y)<16)return v}return null}
window.addEventListener('keydown',e=>{if((e.key!=='e'&&e.key!=='E')||e.ctrlKey||e.metaKey||e.altKey||G.mode!=='play'||war.on||!VL.length||(e.target.matches&&e.target.matches('input,textarea,select')))return;const m=G.p1;if(!m||m.dead||m.riding)return;if(panelOn==='trade'){e.preventDefault();e.stopImmediatePropagation();closePanel();return}const v=vlTalkTo(m);if(!v)return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){if(v.rep<-6)toast(v.name+' will not trade with you','Give them time, or keep them safe.',3600);else openTrade(v)}},true);
let vlHint=0,vlHintV=null;on('step',()=>{if((frame+7)%24)return;const m=G.p1;vlHintV=G.mode==='play'&&m&&!m.dead&&!m.riding&&VL.length&&panelOn!=='trade'?vlTalkTo(m):null;if(panelOn==='trade'&&G.mode==='play'&&m&&trV&&(m.x<trV.x0-60||m.x>trV.x1+60))closePanel()});
on('hud',ctx=>{const m=G.p1;vlHint+=((vlHintV?1:0)-vlHint)*0.15;ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';const f=Math.max(1,SCX/PX);
  if(vlHint>0.03&&m){const x=m.x*SCX,y=(m.y-19)*SCY,w=62*f,h=20*f;ctx.globalAlpha=vlHint;ctx.fillStyle='#0a0a0a';ctx.fillRect(x-w/2,y-h/2,w,h);ctx.strokeStyle='#2e2e2e';ctx.lineWidth=f;ctx.strokeRect(x-w/2,y-h/2,w,h);ctx.fillStyle='#ededed';ctx.font=`600 ${11.5*f}px Inter,system-ui,sans-serif`;ctx.fillText('E  Trade',x,y+0.5*f);ctx.globalAlpha=1}
  for(const q of vlMarks){const x=lfCl(q.x,VX+18/PX,VX+viewW()-18/PX),y=lfCl(q.y,VY+70/PX,VY+viewH()-60/PX),X=x*SCX,Y=y*SCY,r=7*f;ctx.strokeStyle='#ffd27a';ctx.lineWidth=2*f;ctx.beginPath();ctx.arc(X,Y,r,0,lfTAU);ctx.stroke();ctx.fillStyle='#ffd27a';ctx.beginPath();ctx.arc(X,Y,2.4*f,0,lfTAU);ctx.fill();if(m){ctx.font=`500 ${11*f}px Inter,system-ui,sans-serif`;ctx.fillText(Math.round(Math.hypot(q.x-m.x,q.y-m.y)*0.5)+' m',X,Y+16*f)}}ctx.restore()});
TOOLS.push(['talk','Talk']);TOOLINFO.talk='Click a villager to see who they are and what the village has to trade. Villages stand on flat ground in two or three lands.';
TOOLFN.talk=(x,y,first)=>{if(!first)return;let b=null,bd=14;for(const u of units)if(u.kind==='villager'&&!u.hide){const d=Math.hypot(u.x-x,u.y-5-y);if(d<bd){bd=d;b=u}}if(b){say(`${b.nm}, ${VJOB[b.job].toLowerCase()} in ${VL[b.v].name}`);b.greet=1;b.gx=x;openTrade(VL[b.v])}else{const v=vlAt(x,y);if(v)openTrade(v);else say(VL.length?'Nobody here. The nearest village is '+VL.slice().sort((p,q)=>Math.abs(p.x0-x)-Math.abs(q.x0-x))[0].name+'.':'There is no village in this world.')}};
addTo('life','@talk');
