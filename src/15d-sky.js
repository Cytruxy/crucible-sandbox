/* ================= Sky and sunlight =================
   Turns the time of day, the weather and the colours of the biome into what the shaders need, once a frame. */
const SKY={sunP:[0,0],moonP:[0,0],sunD:[0,-1],sunC:[1,1,1],col:[1,1,1],ambO:[.4,.4,.4],disc:[1,.86,.62],land:[1,1,1],top:[0,0,0],low:[0,0,0],haze:[0,0,0],fog:[0,0,0,0],star:0,night:0,slope:0,cloud:0};
const ss1=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)},m3=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const K_NTOP=[.030,.052,.125],K_NLOW=[.125,.185,.330],K_NHAZE=[.105,.150,.270],K_DUSK=[1.0,.46,.20],K_DTOP=[.30,.20,.42],K_GREY=[.52,.56,.61];
function skyTick(b,dy){
  const S=SKY,s=sunH(),ang=(G.day-0.25)*Math.PI*2,D=ss1(-.10,.24,s),K=Math.exp(-Math.pow((s-.03)/.19,2)),cl=S.cloud=Math.max(WX.cloud,WX.storm,WX.rain*.8,WX.snow*.6),N=1-ss1(-.22,.04,s);
  S.night=N;S.star=N*(1-cl*.85);
  S.sunP=[-Math.cos(ang)*.70,-.15+Math.sin(ang)*.46+dy*.2];S.moonP=[Math.cos(ang)*.62,-.12-Math.sin(ang)*.40+dy*.2];
  const warm=ss1(.03,.50,s),sc=m3([1,.50,.22],[1,.97,.90],warm),day=D*(1-cl*.62),mn=(1-D)*(1-cl*.5);
  S.sunC=[sc[0]*day+.22*mn,sc[1]*day+.28*mn,sc[2]*day+.46*mn];
  S.col=[Math.max(.10,sc[0]*D*(1-cl*.42)+.26*mn),Math.max(.12,(sc[1]*.94+.06)*D*(1-cl*.40)+.33*mn),Math.max(.17,(sc[2]*.86+.14)*D*(1-cl*.36)+.52*mn)];
  // away from noon the light comes in at an angle
  const up=s>-.05?[Math.cos(ang),Math.max(.30,s)]:[-Math.cos(ang),Math.max(.30,-s)];const l=Math.hypot(up[0],up[1]);S.sunD=[-up[0]/l,-up[1]/l];S.slope=Math.max(-.9,Math.min(.9,S.sunD[0]/-S.sunD[1]*.55));
  const g=a=>m3(a,[K_GREY[0]*(.3+.7*D),K_GREY[1]*(.3+.7*D),K_GREY[2]*(.3+.7*D)],cl*.62);
  let top=m3(K_NTOP,b.skyTop,D),low=m3(K_NLOW,b.skyLow,D),hz=m3(K_NHAZE,b.haze,D);
  top=m3(top,K_DTOP,K*.42);low=m3(low,K_DUSK,K*.72);hz=m3(hz,[.86,.46,.32],K*.55);
  S.top=g(top);S.low=g(low);S.haze=g(hz);
  S.disc=[Math.min(1.1,sc[0]*1.05)*ss1(-.16,-.02,s)*(1-cl*.8),(sc[1]*.90)*ss1(-.16,-.02,s)*(1-cl*.8),(sc[2]*.70)*ss1(-.16,-.02,s)*(1-cl*.8)];
  const la=m3([.200,.255,.420],[1,1,1],D);S.land=[(la[0]+K*.10)*(1-cl*.25),(la[1]-K*.07)*(1-cl*.22),(la[2]-K*.12)*(1-cl*.18)];
  const f=S.flash=G.flash>0?G.flash:0;
  const am=m3([.205,.245,.385],[.40,.415,.45],D);S.ambO=[(am[0]+K*.04)*ambLight/.46+f*.7,am[1]*ambLight/.46+f*.75,am[2]*ambLight/.46+f*.9];
  if(f>0){for(const k of ['top','low','haze','land'])S[k]=S[k].map((v,q)=>v+f*(q===2?.55:.45))}
  // air you can see: fog, dust, falling snow, ash
  let fr=0,fg=0,fb=0,fa=0;const add=(c,a)=>{if(a<=0)return;fr+=c[0]*a;fg+=c[1]*a;fb+=c[2]*a;fa+=a};
  add([.78,.83,.88],WX.fog*.62);add([.86,.68,.42],WX.sand*.70);add([.88,.92,.98],WX.snow*.26);add([.56,.62,.70],WX.rain*.20);add([.30,.26,.26],WX.ash*.50);
  S.fog=fa>0?[fr/fa,fg/fa,fb/fa,Math.min(.78,fa)]:[0,0,0,0];
}
