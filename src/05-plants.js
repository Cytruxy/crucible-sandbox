/* ================= Plant growth (plants.js) =================
   Paste into p2.js AFTER the reaction rules (right after `rule(WASTE,PLANT,...)`), before Helpers.
   Hook in updateCell, right after the radio() line:
       if(mPlant[t]&&plantStep(i,x,y,t))return;
   Per-cell data:
     PW[i]  Uint8 water held by a plant cell (0..255)          (own array, realloc'd if N changes)
     PS[i]  Uint8 stem height above the seed / root length / leaf size / flower seed count; 127 = stem tip that has flowered
     aux[i] genome on seeds and every plant part (moves with swap, so falling seeds keep it)
            bits 0-1 height class, 2-3 branching, 4 leaf density, 5-6 flower colour, 7 tree
     life[i] on Dirt = dryness 0 (moist) .. 255 (dust dry); fresh dirt is moist
     shade[i]&3 on plant parts picks the colour row: leaf/grass 0-1 green, 2 fresh growth, 3 yellowed;
            flower 0-3 = genome flower colour
*/
const PL_SOIL=1,PL_SEED=2,PL_ROOT=3,PL_STEM=4,PL_TRUNK=5,PL_LEAF=6,PL_FLOWER=7,PL_GRASS=8,PL_BUSH=9,PL_DEAD=10;
const mPlant=new Uint8Array(MAXM);const plSet=(t,k)=>{mPlant[t]=k;if(k!==PL_SOIL&&k!==PL_DEAD)mBusy[t]|=1};
let PW=new Uint8Array(N),PS=new Uint8Array(N);
function plAlloc(){PW=new Uint8Array(N);PS=new Uint8Array(N)}
function plDef(o,kind,cols){
  const t=def(o);plSet(t,kind);
  if(cols)for(let s=0;s<4;s++){const c=hexRGB(cols[s]);mCol[t*4+s]=pack(c[0],c[1],c[2])}
  if(o.up){mUpT[t]=o.up[0];mUp[t]=id(o.up[1])}
  if(o.dn){mDnT[t]=o.dn[0];mDn[t]=id(o.dn[1])}
  mBurnTo[t]=o.burnTo?id(o.burnTo):0;
  return t;
}
const DEADP=plDef({name:'Dead plant',state:'powder',color:'#8a6a3c',den:0.5,flam:0.09,ign:150,burnT:620,burnTo:'Ash',cap:1.4,cond:0.08,
  desc:'Dried, withered plant matter. Catches fire very easily and rots back into dirt when damp.'},PL_DEAD,['#6e5230','#8a6a3c','#a3824e','#7d5b34']);
const ROOT=plDef({name:'Root',state:'solid',color:'#c8b48a',den:1,flam:0.004,ign:240,burnT:600,burnTo:'Ash',hard:1,cap:3,cond:0.15,
  desc:'Grows down through dirt and sand toward water and drinks it for the plant.'},PL_ROOT,['#b9a179','#cdb78d','#ddcaa2','#a88f66']);
const STEM=plDef({name:'Stem',state:'solid',color:'#5d9a38',den:0.9,flam:0.008,ign:210,burnT:640,burnTo:'Ash',hard:1,cap:3.2,cond:0.15,
  desc:'Carries water up from the roots and bends toward the light. Older stems turn woody.'},PL_STEM,['#4c8a2e','#5d9a38','#6aa63f','#8cc85a']);
const TRUNK=plDef({name:'Trunk',state:'solid',color:'#6b4a2b',den:0.8,flam:0.003,ign:290,burnT:700,burnTo:'Ash',hard:3,cap:1.9,cond:0.12,
  desc:'Living woody stem of a tree. Thickens with age and becomes plain wood when it dies.'},PL_TRUNK,['#5a3c22','#6b4a2b','#7a5733','#644427']);
const LEAF=plDef({name:'Leaf',state:'solid',color:'#3f9a3a',den:0.7,flam:0.012,ign:200,burnT:620,burnTo:'Ash',hard:1,cap:3.4,cond:0.12,
  desc:'Grows from stems and needs light. Turns yellow in the dark and dries out without water.'},PL_LEAF,['#2f7f2c','#3e9636','#7cc957','#c9c34a']);
const FLOWER=plDef({name:'Flower',state:'solid',color:'#e8364f',den:0.5,flam:0.02,ign:190,burnT:600,burnTo:'Ash',hard:1,cap:3,cond:0.1,
  desc:'Opens at the tips of grown plants and later turns into new seeds.'},PL_FLOWER,['#e8243f','#ffd21f','#a447e6','#f6f2ff']);
const GRASS=plDef({name:'Grass',state:'solid',color:'#4fa83a',den:0.6,flam:0.025,ign:180,burnT:600,burnTo:'Ash',hard:1,cap:3,cond:0.1,
  desc:'Spreads slowly across dirt that gets light. Browns without water.'},PL_GRASS,['#3f9a30','#56b03c','#86cf55','#b8b04a']);
const TSEED=plDef({name:'Tree seed',state:'powder',color:'#7a5230',den:1.15,flam:0.02,ign:220,burnTo:'Ash',
  desc:'Grows into a tree on moist soil in the light.'},PL_SEED);
plSet(SEED,PL_SEED);plSet(PLANT,PL_BUSH);mPlant[DIRT]=PL_SOIL;
M[SEED].desc='Falls like powder. Sprouts roots and a shoot on moist dirt (slowly on wet sand) and grows toward light.';
M[PLANT].desc='Leafy bush. Drinks water next to it and grows into it and toward light. Burns.';
for(const k of [0,1,2,3]){const c=hexRGB(['#2f8a33','#3dab43','#6fca58','#b6bf45'][k]);mCol[PLANT*4+k]=pack(c[0],c[1],c[2])}
const PL_PARTS=[ROOT,STEM,TRUNK,LEAF,FLOWER,GRASS,DEADP,TSEED];
for(const a of [ACID,HF])for(const p of PL_PARTS)rule(a,p,{a:KEEP,b:p===TRUNK||p===ROOT?DEADP:0,p:p===TRUNK?.02:.08});
for(const p of PL_PARTS){if(p!==DEADP)rule(CL2,p,{a:KEEP,b:DEADP,p:.04});rule(WASTE,p,{a:KEEP,b:p===TRUNK?WOOD:DEADP,p:.01});
  rule(F2,p,{a:0,b:KEEP,p:.4,heat:500,burnB:1,fire:1})}

// genome: bits 0-1 height class, 2-3 branching, 4 leaf density, 5-6 flower colour, 7 tree
function plGene(tree){let g=(rnd()*128)|0;if(tree||rnd()<0.14)g|=128;return g||1}
function plMutate(g){if(rnd()<0.2){const b=(rnd()*8)|0;if(b<7||rnd()<0.3)g^=1<<b}return g||1}
function plMaxH(g){return g&128?30+(g&3)*9:7+(g&3)*7}
// light reaching (x,y) from above: open, gas and glass pass, water partly, leaves shade
function plLight(x,y){
  if(x<0||x>=W||y<0)return 0;let L=1;
  for(let yy=y,i=y*W+x,k0=Math.max(0,y-260);yy>k0;yy--,i-=W){const t=type[i];if(t===0)continue;const st=mState[t];
    if(st===GAS||st===FIRE)continue;
    const k=mPlant[t];
    if(k===PL_LEAF||k===PL_BUSH||k===PL_FLOWER||k===PL_GRASS)L*=0.72;
    else if(k===PL_STEM)L*=0.55;
    else if(st===LIQUID)L*=0.82;
    else if(mAlpha[t]<1)L*=0.5+mAlpha[t]*0.4;
    else return 0;
    if(L<0.04)return 0;}
  return L;
}
const plIsPart=t=>{const k=mPlant[t];return k>=PL_ROOT&&k<=PL_BUSH};
const plOpen=t=>t===0||mState[t]===GAS;
function plNew(j,t,g,w,s,sh){wake(j);type[j]=t;vx[j]=0;vy[j]=0;flags[j]=0;life[j]=0;aux[j]=g;PW[j]=w;PS[j]=s;stamp[j]=fs;
  shade[j]=(shade[j]&~3)|sh}
// move water between i and a neighbour; up!==0 sends sap to the wettest-starved cell above or beside (flows to the tips)
function plFlow(i,x,y,up){
  if(up&&y>0){let best=-1,bw=PW[i];
    for(let dx=-1;dx<=1;dx++){const a=x+dx;if(a<0||a>=W)continue;const j=i-W+dx;if(plIsPart(type[j])&&PW[j]<bw){bw=PW[j];best=j}}
    if(rnd()<0.5){for(let dx=-1;dx<=1;dx+=2){const a=x+dx;if(a<0||a>=W)continue;const j=i+dx;const k=mPlant[type[j]];if((k===PL_LEAF||k===PL_BUSH||k===PL_FLOWER)&&PW[j]<bw){bw=PW[j];best=j}}}
    if(best>=0){const m=(PW[i]-bw+1)>>1;PW[i]-=m;PW[best]+=m}
    if(rnd()<0.7)return}
  const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)return;
  const j=ny*W+nx;if(!plIsPart(type[j]))return;
  if(up&&DY8[d]>0)return; // never pull sap back down
  const a=PW[i],b=PW[j];
  if(a>b+1){const m=(a-b)>>1;PW[i]=a-m;PW[j]=b+m}else if(b>a+1&&!up){const m=(b-a)>>1;PW[i]=a+m;PW[j]=b-m}
}
function plKill(i,t){const g=aux[i];changeType(i,t===TRUNK?WOOD:DEADP);PW[i]=0;if(t!==TRUNK)aux[i]=0;return true}
// temperature: freezing stops growth and kills soft parts, heat wilts them, wet tissue boils off water before it can ignite
function plTemp(i,t,k){
  const T=temp[i];
  if(T<0){if((k===PL_LEAF||k===PL_FLOWER||k===PL_BUSH||k===PL_GRASS)&&rnd()<(T<-15?0.08:0.02)){if(k===PL_GRASS||rnd()<0.5)shade[i]|=3;else return plKill(i,t)}return 2}
  if(T>48){const w=PW[i];PW[i]=w>6?w-6:0;if(k===PL_LEAF||k===PL_BUSH||k===PL_GRASS)shade[i]|=3;
    if(T>62&&k!==PL_TRUNK&&k!==PL_ROOT&&rnd()<0.03)return plKill(i,t);
    if(T>90&&w>0){temp[i]=T-5}
    return 2}
  return T<4||T>40?2:0; // 2 = too cold/hot to grow
}
function plantStep(i,x,y,t){
  if(PW.length!==N)plAlloc();
  const k=mPlant[t];
  if(k===PL_SOIL)return plSoil(i,x,y);
  if(k===PL_DEAD){if(rnd()<0.004&&y+1<H){const b=type[i+W];if((b===DIRT&&life[i+W]<90)||b===WATER){changeType(i,DIRT);return true}
    if(plIsPart(b)&&rnd()<0.5){wake(i);type[i]=0;flags[i]=0;return true}}return false} // litter caught in a plant crumbles away
  if(flags[i]&BURN)return false;
  if(k===PL_SEED)return plSeed(i,x,y,t);
  if(aux[i]===0){aux[i]=plGene(t===TRUNK);PW[i]=150;PS[i]=k===PL_STEM?2:0} // painted by hand: give it a genome and a drink
  if(rnd()>(k===PL_LEAF||k===PL_GRASS||k===PL_BUSH?0.15:0.35))return false;
  const tc=plTemp(i,t,k);if(tc===true)return true;
  switch(k){
    case PL_ROOT:return plRoot(i,x,y,tc);
    case PL_STEM:case PL_TRUNK:return plStem(i,x,y,t,tc);
    case PL_LEAF:case PL_BUSH:return plLeaf(i,x,y,t,tc);
    case PL_FLOWER:return plFlower(i,x,y,tc);
    case PL_GRASS:return plGrass(i,x,y,tc);
  }
  return false;
}
// soil moisture: water soaks in, moisture spreads through dirt, open surfaces slowly dry out
function plSoil(i,x,y){
  if(rnd()>0.03)return false;
  const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];
  const T=temp[i];
  if(T>100){life[i]=255;return false}
  if(nx<0||ny<0||nx>=W||ny>=H)return false;
  const j=ny*W+nx,tb=type[j];
  if(tb===WATER||tb===SALTW){life[i]=0;if(rnd()<0.004){wake(j);type[j]=0;flags[j]=0}}
  else if(tb===DIRT){const a=life[i],b=life[j],m=(a+b)>>1;life[i]=m;life[j]=a+b-m}
  else if(tb===0&&ny<=y&&life[i]<255&&rnd()<(T>35?0.3:0.06))life[i]++;
  return false;
}
function plSoilAt(x,y){ // seed-bed test below a seed: 0 none, else germination odds
  if(y>=H||x<0||x>=W)return 0;const j=y*W+x,t=type[j];
  if(t===DIRT)return life[j]<170?1:0.15;
  if(t===GRASS)return y+1<H&&type[j+W]===DIRT?0.6:0;
  if(t===SAND){for(let n=0;n<3;n++){const d=(rnd()*8)|0,a=x+DX8[d]*2,b=y+DY8[d]*2;if(a>=0&&b>=0&&a<W&&b<H){const u=type[b*W+a];if(u===WATER||u===DIRT)return 0.35}}return 0.05}
  return 0;
}
function plSeed(i,x,y,t){
  if(rnd()>0.03||y<1||y+1>=H)return false;
  const T=temp[i];if(T<4||T>42)return false;
  const s=plSoilAt(x,y+1);if(s===0||rnd()>0.25*s)return false;
  if(!plOpen(type[i-W]))return false;
  for(let dx=-2;dx<=2;dx++){const a=x+dx;if(a<0||a>=W)continue;for(let dy=y<2?-1:-2;dy<=0;dy++){const u=type[(y+dy)*W+a];const kk=mPlant[u];if(kk===PL_STEM||kk===PL_TRUNK)return false}}
  let g=aux[i]||plGene(t===TSEED);if(t===TSEED)g|=128;
  const b=i+W;
  plNew(i,STEM,g,70,1,3);
  plNew(b,ROOT,g,70,1,0);
  return true;
}
function plRoot(i,x,y,tc){
  // drink from what the root touches
  const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];
  if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx,tb=type[j];
    if(tb===WATER){const w=PW[i]+70;PW[i]=w>255?255:w;if(rnd()<0.03){wake(j);type[j]=0;flags[j]=0}}
    else if(tb===SALTW){const w=PW[i]+15;PW[i]=w>255?255:w}
    else if(tb===DIRT){const dry=life[j];let a=(255-dry)>>3;if(a>20)a=20;if(a>1&&PW[i]<230){PW[i]+=a;life[j]=dry+2*a>255?255:dry+2*a}}
    else if(tb===SAND&&rnd()<0.3){const d2=(rnd()*8)|0,a=nx+DX8[d2],b=ny+DY8[d2];if(a>=0&&b>=0&&a<W&&b<H){const u=type[b*W+a];if(u===WATER&&PW[i]<230)PW[i]+=25}}
  }
  plFlow(i,x,y,1);
  if(PW[i]===0){if(rnd()<0.002)return plKill(i,ROOT);return false}
  // roots grow while the shoot draws water up (a saturated root means no leaves are working: no sugar for growth)
  if(tc||PW[i]<40||PW[i]>225||rnd()>0.12)return false;
  const g=aux[i],lim=8+(g&3)*5+(g&128?14:0);
  if(PS[i]>=lim)return false;
  let roots=0;for(let n=0;n<8;n++){const a=x+DX8[n],b=y+DY8[n];if(a>=0&&b>=0&&a<W&&b<H&&type[b*W+a]===ROOT)roots++}
  if(roots>2||(roots>1&&rnd()<0.85))return false;
  // two tries, keep the wetter one (roots follow moisture)
  let best=-1,bs=-1;
  for(let n=0;n<2;n++){const r=rnd();const dx=r<0.45?0:r<0.8?(rnd()<0.5?-1:1):(rnd()<0.5?-1:1),dy=r<0.8?1:0;
    const a=x+dx,b=y+dy;if(a<0||b<0||a>=W||b>=H)continue;const j=b*W+a,u=type[j];
    let sc=u===DIRT?300-life[j]:u===SAND?60:-1;if(sc<0)continue;
    if(b+1<H){const v=type[j+W];if(v===WATER||v===SALTW)sc+=200}
    if(sc>bs){bs=sc;best=j}}
  if(best<0)return false;
  const w=PW[i]-15;PW[i]=w>>1;plNew(best,ROOT,g,w-(w>>1),PS[i]+1,(rnd()*4)|0);
  return true;
}
function plStem(i,x,y,t,tc){
  plFlow(i,x,y,1);
  if(rnd()<0.04&&PW[i]>0)PW[i]--;
  const w=PW[i];
  if(w===0){if(rnd()<(t===TRUNK?0.0015:0.004))return plKill(i,t);return false}
  if((shade[i]&3)===3&&t===STEM&&rnd()<0.01)shade[i]=(shade[i]&~3)|((rnd()*3)|0);
  if(tc||w<20)return false;
  const g=aux[i],s=PS[i],maxH=plMaxH(g),tree=g&128;
  // is this a growing tip? (no stem or trunk in the three cells above)
  let tip=y>0;
  if(tip)for(let dx=-1;dx<=1;dx++){const a=x+dx;if(a<0||a>=W)continue;const kk=mPlant[type[i-W+dx]];if(kk===PL_STEM||kk===PL_TRUNK||kk===PL_FLOWER){tip=false;break}}
  const r=rnd();
  if(tip&&s<maxH&&t===STEM){
    if(r>0.5||w<30)return false;
    const lL=plLight(x-1,y-1)*plRoom(x-1,y-1,x),lC=plLight(x,y-1)*1.6*plRoom(x,y-1,x),lR=plLight(x+1,y-1)*plRoom(x+1,y-1,x),sum=lL+lC+lR;
    if(sum<0.05||rnd()>sum*0.6)return false;  // dark: almost no growth
    let p=rnd()*sum,dx=p<lL?-1:p<lL+lC?0:1;
    const a=x+dx;if(a<0||a>=W)return false;const j=i-W+dx;
    if(!plOpen(type[j])&&mPlant[type[j]]!==PL_LEAF)return false;
    const nw=w-18;PW[i]=nw>>1;plNew(j,STEM,g,nw-(nw>>1),s+1,3);
    return true;
  }
  if(tip&&s!==127&&s>=maxH-1&&t===STEM){ // grown: open a flower at the tip
    if(w<70||r>0.06)return false;
    const L=plLight(x,y-1);if(L<0.3)return false;
    const opts=[i-W,i-W-1,i-W+1];const j=opts[(rnd()*3)|0];const jx=j%W;if(Math.abs(jx-x)>1||!plOpen(type[j]))return false;
    PS[i]=127;PW[i]=w-30;plNew(j,FLOWER,g,25,0,(g>>5)&3);
    return true;
  }
  if(s<2)return false;
  // side shoots: leaves, branches, and the stem turning woody with age
  if(r<0.10+((g>>4)&1)*0.08){
    const sd=rnd()<0.5?-1:1,dy=rnd()<0.6?0:-1,a=x+sd;if(a<0||a>=W)return false;const j=(y+dy)*W+a;
    if(!plOpen(type[j]))return false;
    if(plLight(a,y+dy)<0.12)return false;
    PW[i]=w-10;plNew(j,LEAF,g,8,0,2);return true;
  }
  const br=(g>>2)&3;
  if(r>=0.2&&r<0.206+br*0.008&&s>=3&&s<maxH-2&&(tree?s>maxH*0.35:true)){
    const sd=rnd()<0.5?-1:1,a=x+sd,a2=x+2*sd;if(a2<0||a2>=W||y<2)return false;
    const j=i-W+sd,j2=i-2*W+2*sd;
    if(!(plOpen(type[j])||mPlant[type[j]]===PL_LEAF)||!plOpen(type[j2]))return false;
    if(mPlant[type[i+sd]]===PL_STEM||plRoom(x+2*sd,y-2,x+sd)<1)return false;
    PW[i]=w-20;plNew(j,STEM,g,15,s+1,3);return true;
  }
  if(t===STEM&&r>0.995&&(tree?s<maxH*0.6:s<3)){const T=temp[i];changeType(i,TRUNK);temp[i]=T;aux[i]=g;PW[i]=w;PS[i]=s;return true}
  if(t===TRUNK&&tree&&s<5&&r>0.993){ // thicken the base of trees
    const sd=rnd()<0.5?-1:1,a=x+sd;if(a<0||a>=W||y+1>=H)return false;const j=i+sd,below=type[j+W];
    if((plOpen(type[j])||mPlant[type[j]]===PL_LEAF)&&below!==0&&mState[below]!==LIQUID&&mState[below]!==GAS){PW[i]=w-10;plNew(j,TRUNK,g,10,s,(rnd()*4)|0);return true}
  }
  return false;
}
// crowding: a shoot avoids growing next to another stem (it would shade itself)
function plRoom(a,b,px){if(a<1||a>=W-1||b<1)return 0.2;const i=b*W+a;let n=0;
  for(const j of [i-1,i+1,i-W,i-W-1,i-W+1]){if(j===b*W+W+px)continue;const k=mPlant[type[j]];if(k===PL_STEM||k===PL_TRUNK)n++}
  return n?0.15:1}
function plLeaf(i,x,y,t,tc){
  plFlow(i,x,y,0);
  const bush=t===PLANT;
  if(bush){const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];
    if(nx>=0&&ny>=0&&nx<W&&ny<H){const j=ny*W+nx,tb=type[j];
      if(tb===WATER||tb===SALTW){const nw=PW[i]+(tb===WATER?60:15);PW[i]=nw>255?255:nw;
        if(tb===WATER&&!tc&&rnd()<0.08&&plLight(nx,ny)>0.05){plNew(j,PLANT,aux[i]||plGene(0),40,PS[i]+1,2);return true}}
      else if(tb===DIRT){const dry=life[j];let a=(255-dry)>>3;if(a>2&&PW[i]<200){PW[i]+=a;life[j]=dry+a}}}}
  const T=temp[i];
  if(rnd()<(T>30?0.4:0.18)&&PW[i]>0)PW[i]--; // transpiration
  const w=PW[i],sh=shade[i]&3;
  if(w===0){if(sh!==3)shade[i]|=3;else if(rnd()<0.012)return plKill(i,t);return false}
  if(rnd()<0.08){const L=plLight(x,y-1);
    if(L<0.08){if(sh!==3)shade[i]|=3;else if(rnd()<0.025)return plKill(i,t)}
    else if(sh===3&&w>25)shade[i]=(shade[i]&~3)|((rnd()*2)|0);
    else if(sh===2&&rnd()<0.3)shade[i]=(shade[i]&~3)|((rnd()*2)|0);
    if(tc||w<45||L<0.2)return false;
    const g=aux[i];const lim=bush?7:1+((g>>4)&1);if(PS[i]>=lim)return false;
    const d=(rnd()*8)|0;if(DY8[d]>0&&rnd()<0.7)return false;
    const nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)return false;const j=ny*W+nx;if(!plOpen(type[j]))return false;
    PW[i]=w-14;plNew(j,t,g,10,PS[i]+1,2);return true;
  }
  return false;
}
function plFlower(i,x,y,tc){
  plFlow(i,x,y,0);
  if(rnd()<0.2&&PW[i]>0)PW[i]--;
  if(PW[i]===0&&rnd()<0.01)return plKill(i,FLOWER);
  if(tc||rnd()>0.012)return false;
  const g=aux[i];
  if(PS[i]>=1){changeType(i,SEED);aux[i]=plMutate(g);return true}  // the flower head becomes a seed and drops
  for(let n=0;n<4;n++){const d=(rnd()*8)|0,nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=ny*W+nx;
    if(type[j]===0){setCell(j,SEED,temp[i]);aux[j]=plMutate(g);stamp[j]=fs;PS[i]++;return false}}
  return false;
}
function plGrass(i,x,y,tc){
  if(y+1>=H)return false;
  const b=i+W,tb=type[b];
  if(tb!==DIRT&&tb!==GRASS&&tb!==ROOT&&tb!==SAND){if(plOpen(tb)||mState[tb]===LIQUID)return plKill(i,GRASS);}
  if(tb===DIRT){const dry=life[b];let a=(255-dry)>>3;if(a>8)a=8;if(a>1&&PW[i]<200){PW[i]+=a;life[b]=dry+a}}
  else if(tb===GRASS){const a=PW[b];if(a>PW[i]+1){const m=(a-PW[i])>>1;PW[b]=a-m;PW[i]+=m}}
  if(rnd()<0.12&&PW[i]>0)PW[i]--;
  const w=PW[i],sh=shade[i]&3;
  if(w===0){if(sh!==3)shade[i]|=3;else if(rnd()<0.004)return plKill(i,GRASS);return false}
  if(sh===3&&w>30&&rnd()<0.05)shade[i]=(shade[i]&~3)|((rnd()*2)|0);
  if(tc||w<30||rnd()>0.1)return false;
  if(PS[i]===0&&y>0&&plOpen(type[i-W])&&rnd()<0.25){plNew(i-W,GRASS,aux[i],(w>>1),1,(rnd()*2)|0);PW[i]=w-(w>>1);return true}
  if(PS[i]!==0)return false;
  const dx=rnd()<0.5?-1:1,dy=((rnd()*3)|0)-1,a=x+dx,c=y+dy;if(a<0||a>=W||c<1||c+1>=H)return false;
  const j=c*W+a;if(!plOpen(type[j])||type[j+W]!==DIRT)return false;
  if(plLight(a,c)<0.3)return false;
  PW[i]=w-15;plNew(j,GRASS,aux[i],10,0,2);return true;
}
