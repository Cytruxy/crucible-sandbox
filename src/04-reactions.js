/* ================= Reactions ================= */
const RX=new Int16Array(MAXM*MAXM),RL=[];
function rule(a,b,r,force){
  if(a<0||b<0)return;
  const k=a*MAXM+b; if(RX[k]&&!force)return;
  RL.push(r); RX[k]=RL.length;
  const rv={a:r.b,b:r.a,p:r.p,heat:r.heat,gas:r.gas,fire:r.fire,tint:r.tint,boom:r.boom,minT:r.minT,loosen:r.loosenA,loosenA:r.loosen,cool:r.coolA,coolA:r.cool,burnB:r.burnA,burnA:r.burnB};
  if(!RX[b*MAXM+a]||force){RL.push(rv);RX[b*MAXM+a]=RL.length}
  mReact[a]=1;mReact[b]=1;
}
const KEEP=-1;
const waters=[WATER,SALTW];
const metalIds=[],nobleMet=new Set(['Cu','Ag','Au','Pt','Pd','Ir','Os','Rh','Ru','Hg','Ti','W','Ta','Nb','Zr','Hf','Mo','Re']);
for(const e of ELS)if(e.metal)for(const m of cond(e.sym))metalIds.push([m,e]);
// alkali + water
const ALKW={Li:[.03,60,0,0],Na:[.15,260,0,T_NA],K:[.4,480,0,T_K],Rb:[.7,700,2,T_RB],Cs:[.9,900,4,T_CS],Fr:[.95,950,5,T_CS]};
for(const s in ALKW){const [p,h,b,t]=ALKW[s];for(const m of cond(s))for(const w of waters)rule(m,w,{a:LYE,b:E('H').g,p,heat:h,boom:b,fire:t?1:0,tint:t})}
for(const [s,p,h] of [['Ca',.03,60],['Sr',.05,80],['Ba',.08,120]])for(const m of cond(s))for(const w of waters)rule(m,w,{a:LYE,b:E('H').g,p,heat:h});
for(const m of cond('Mg'))for(const w of [WATER,SALTW,STEAM])rule(m,w,{a:OXIDE,b:E('H').g,p:.03,heat:200,minT:300});
// halogens
const F2=E('F').g,CL2=E('Cl').g,BR=cond('Br'),HG2=E('H').g,O2=E('O').g;
for(const [m,e] of metalIds){
  if(e.sym==='Na')rule(m,CL2,{a:SALT,b:0,p:.4,heat:450,fire:1,tint:T_NA});
  else rule(m,CL2,{a:HALIDE,b:0,p:e.cat==='ak'?.4:nobleMet.has(e.sym)&&e.sym!=='Cu'?.002:.03,heat:e.cat==='ak'?400:90,fire:e.cat==='ak'?1:0,tint:e.cat==='ak'?FLAMMET[e.sym]?.[3]||0:0});
  for(const b of BR)rule(m,b,{a:HALIDE,b:0,p:e.sym==='Al'?.25:e.cat==='ak'?.3:.006,heat:e.sym==='Al'||e.cat==='ak'?380:40,fire:e.sym==='Al'?1:0});
}
for(const w of waters){rule(F2,w,{a:O2,b:HF,p:.3,heat:120});rule(CL2,w,{a:0,b:ACID,p:.004,heat:5})}
rule(CL2,HG2,{a:ACID,b:ACID,p:.02,heat:250,boom:2});
rule(CL2,PLANT,{a:KEEP,b:ASH,p:.05});
const FINERT=new Set([0,WALL,VOID,CLONE,F2,HF,HALIDE,...['He','Ne','Ar'].flatMap(s=>Object.values(E(s)))]);
// acids
for(const [m,e] of metalIds){
  if(nobleMet.has(e.sym))continue;
  const p=e.cat==='ak'?.3:e.cat==='ae'?.15:['Al','Zn','Fe','Mg','Mn'].includes(e.sym)?.05:.02;
  for(const a of [ACID,HF])rule(a,m,{a:HG2,b:0,p,heat:e.cat==='ak'?200:25});
}
for(const a of [ACID,HF]){
  rule(a,STONE,{a:CO2,b:0,p:.012,heat:5});rule(a,WOOD,{a:KEEP,b:0,p:.006});rule(a,PLANT,{a:KEEP,b:0,p:.03});
  rule(a,SEED,{a:KEEP,b:0,p:.03});rule(a,RUST,{a:SALTW,b:0,p:.03});rule(a,OXIDE,{a:SALTW,b:0,p:.02});rule(a,DIRT,{a:KEEP,b:0,p:.004});
  rule(a,LYE,{a:SALTW,b:SALTW,p:.3,heat:40});rule(a,ASH,{a:KEEP,b:0,p:.02});rule(a,C4,{a:KEEP,b:0,p:.003});rule(a,FUSE,{a:KEEP,b:0,p:.01});
}
rule(HF,GLASS,{a:KEEP,b:0,p:.03,heat:10});rule(HF,SAND,{a:0,b:0,p:.03,heat:10});
for(let m=1;m<M.length;m++){
  if(FINERT.has(m))continue;
  const o=M[m],e=o.el;
  if(e&&e.metal)rule(F2,m,{a:0,b:HALIDE,p:.35,heat:400,fire:1});
  else if(mFlam[m]>0)rule(F2,m,{a:0,b:KEEP,p:.4,heat:500,burnB:1,fire:1});
  else if(m!==O2)rule(F2,m,{a:0,b:o.state==='gas'?0:KEEP,p:.15,heat:250});
}
// classic reactions
for(const w of waters){
  rule(w,FIREM,{a:STEAM,b:0,p:.5});rule(w,LAVA,{a:STEAM,b:STONE,p:.25,heat:-200});
  rule(SALT,w,{a:0,b:SALTW,p:.02});
  for(const m of cond('Fe'))rule(m,w,{a:RUST,b:KEEP,p:w===SALTW?.002:.0003});
  rule(SO2,w,{a:0,b:ACID,p:.01});
}
rule(SALT,ICE,{a:SALTW,b:SALTW,p:.01});rule(SALT,SNOW,{a:SALTW,b:SALTW,p:.02});
rule(ICE,LAVA,{a:WATER,b:STONE,p:.2});
rule(FIREM,CO2,{a:0,b:KEEP,p:.6});
for(const m of cond('Fe'))rule(m,O2,{a:RUST,b:0,p:.0006});
for(const m of cond('Al')){rule(m,RUST,{a:OXIDE,b:MOLTENFE,p:.5,heat:2300,minT:1000,loosen:1});rule(LYE,m,{a:HG2,b:0,p:.01,heat:30});rule(E('Hg').l,m,{a:KEEP,b:OXIDE,p:.01,heat:30})}
for(const g of cond('Ga'))rule(g,E('Al').s,{a:KEEP,b:KEEP,p:.06,loosen:1});
rule(WASTE,PLANT,{a:KEEP,b:ASH,p:.01});
