/* ================= The miner and Explore mode =================
   G.mode is 'create' or 'play'. PL[0] and PL[1] are the two players; G.p1 and G.p2 are their miners (G.p2 is null while one plays).
   A player is {n,u,v,hot,slot,...}: u the miner, v the vehicle it rides. A miner has riding=vehicle uid while it is inside one.
   Speeds are in cells a step (120 steps a second), positions like every unit: feet at u.y. */
const MHW=2.2,MH=11,REACH=26;
/* passT: what a miner walks through. 1 = freely (leaves, torches), 2 = also stands on its top edge (logs, ladders, platforms) */
const passT=new Uint8Array(MAXM);
for(let t=1;t<M.length;t++)if(mPlant[t]&&mPlant[t]!==PL_SOIL)passT[t]=1;
for(const t of [LV_OAK,LV_PINE,LV_AUT,LV_JUN,LV_BLOS,LV_PALM,CACTUS,GLOWCAP,CORALR,CORALY,WEED,THATCH,LANTERN])passT[t]=1;
for(const t of [WOOD,MSTEM,MCAPR,MCAPV])passT[t]=2;
let LADDER=-1;
const leafT=new Uint8Array(MAXM);for(const t of [LV_OAK,LV_PINE,LV_AUT,LV_JUN,LV_BLOS,LV_PALM])leafT[t]=1;
/* picks: r radius, pw power, max the hardest cell it bites, cd steps between two hits */
const TIERS=[{name:'Wood pick',col:'#a8773f',r:2,pw:1,max:9.5,cd:10},{name:'Copper pick',col:'#d98245',r:2,pw:1.6,max:26,cd:9},{name:'Iron pick',col:'#b9c0c8',r:2.5,pw:2.5,max:42,cd:8},{name:'Steel pick',col:'#7f95ad',r:3,pw:4,max:95,cd:7},{name:'Diamond pick',col:'#a9ecff',r:3,pw:8,max:1e4,cd:5}];
const pickTier=()=>{for(let k=TIERS.length-1;k>0;k--)if(invCount(TIERS[k].name)>0)return k;return 0};
const SUIT=[{suit:'#dd8427',dark:'#94500f',helm:'#f3b551',hi:'#ffd993',trim:'#3b2a1c'},{suit:'#3b7fce',dark:'#1f4c86',helm:'#7cb6ee',hi:'#c3e2ff',trim:'#1b2737'}];
const mkPl=n=>({n,u:null,v:null,k:makeIn(),hot:new Array(9).fill(null),slot:0,wait:0,pad:null,pb:[],padAim:0,ax:0,ay:0,used:false,gain:[],msg:'',msgT:0});
const PL=[mkPl(0),mkPl(1)];
let playHome=0,playZ=1,camSX=0,camSY=0,camSP=0,playT=0;

/* ---- moving through the cells ---- */
const mSolid=i=>{const t=type[i];if(t===0||passT[t])return false;const s=mState[t];return s===SOLID||s===POWDER||s===SPECIAL};
/* room for the body at x,y? Cells it already covers do not count, so falling sand never traps it */
function mFree(u,x,y){
  const c0=Math.floor(x-MHW),c1=Math.floor(x+MHW),r0=Math.floor(y)-MH+1,r1=Math.ceil(y);if(c0<0||c1>=W||r1>=H-1)return false;
  const a0=Math.floor(u.x-MHW),a1=Math.floor(u.x+MHW),b0=Math.floor(u.y)-MH+1,b1=Math.ceil(u.y);
  for(let r=Math.max(0,r0);r<=r1;r++){const inR=r>=b0&&r<=b1;for(let c=c0;c<=c1;c++){if(inR&&c>=a0&&c<=a1)continue;if(mSolid(r*W+c))return false}}
  return true}
function mFloor(u,r,drop){if(r>=H-1)return true;if(r<4)return false;const c1=Math.floor(u.x+MHW);
  for(let c=Math.max(0,Math.floor(u.x-MHW));c<=c1&&c<W;c++){const i=r*W+c;if(mSolid(i))return true;
    if(!drop&&passT[type[i]]===2&&passT[type[i-W]]!==2&&passT[type[i-2*W]]!==2&&passT[type[i-3*W]]!==2&&passT[type[i-4*W]]!==2)return true}
  return false}
const mLiq=(x,y)=>x>=0&&x<W&&y>=0&&y<H&&mState[type[y*W+x]]===LIQUID;
/* an open spot to stand near x,y: looks outward, then lets the body drop to the floor. null if there is none */
function mSpot(x,y,rad){const t={x:-999,y:-999};x=Math.round(x);y=Math.round(y);
  for(let r=0;r<=(rad||0);r+=4)for(let a=0,n=r?Math.ceil(r*0.8)+4:1;a<n;a++){const px=Math.round(x+Math.cos(a/n*6.283)*r)+0.5,py=Math.round(y+Math.sin(a/n*6.283)*r);
    if(px<6||px>W-7||py<MH+2||py>H-4||!mFree(t,px,py))continue;t.x=px;let q=py;while(q<H-3&&q<py+400&&!mFloor(t,q+1,true))q++;t.x=-999;if(mLiq(Math.floor(px),q-6)&&!mLiq(Math.floor(px),py-6))q=py;return{x:px,y:q}}
  return null}
function mSurface(x){x=Math.max(8,Math.min(W-9,Math.round(x)));const t={x:-999,y:-999};let y=Math.min(H-4,surfY[x]+6);
  for(let k=0;k<500&&y>MH+2;k++,y--)if(mFree(t,x+0.5,y)&&!mLiq(x,y-5))return{x:x+0.5,y};return{x:x+0.5,y:MH+4}}

function minerStep(u){
  const p=PL[u.pl||0],on=inPlay()&&p.u===u,k=u.in;if(!on){if(uFar(u))return;k.l=k.r=k.u=k.d=k.fire=k.alt=false}
  const xi=Math.floor(u.x),yi=Math.ceil(u.y),feet=mLiq(xi,yi-1),wet=mLiq(xi,yi-5),under=mLiq(xi,yi-9),wasG=u.ground;
  if(wet&&!u.wet&&u.vy>0.5){sfx('splash',u.x,u.y,Math.min(1,u.vy*0.5));fxDust(u.x,u.y-5,10,'#cfe6ff',0.5)}
  u.wet=wet;u.lift*=0.86;if(Math.abs(u.lift)<0.02)u.lift=0;
  let lad=false,leaf=false;for(let r=0;r<=8;r+=2)for(let c=-2;c<=2;c++){const j=(yi-r)*W+xi+c;if(j<0||j>=N)continue;const t=type[j];if(t===LADDER)lad=true;else if(leafT[t])leaf=true}
  /* sideways: walking builds up to a run */
  const want=(k.r?1:0)-(k.l?1:0);
  if(want&&Math.sign(u.vx)===want&&Math.abs(u.vx)>0.2)u.run=Math.min(1,u.run+0.009);else u.run=Math.max(0,u.run-0.05);
  const top=(0.36+0.3*u.run)*(wet?0.55:1)*(u.climb?0.55:1),acc=wasG?0.03:wet?0.012:0.017;
  if(want){const d=want*top-u.vx;u.vx+=Math.max(-acc,Math.min(acc,d))}else{const f=wasG?0.035:wet?0.012:0.006;u.vx=Math.abs(u.vx)<=f?0:u.vx-Math.sign(u.vx)*f}
  /* jump, swim, climb, jet */
  if(k.u&&!u.pu)u.jb=14;u.pu=k.u;if(u.jb>0)u.jb--;u.jet=false;
  if(lad&&(k.u||k.d)&&!(wasG&&k.d&&!mLiq(xi,yi)&&mSolid((yi+1)*W+xi)))u.climb=true;if(!lad||(wasG&&!k.u))u.climb=false;
  if(u.climb){u.vy=k.u?-0.34:k.d?0.4:0;u.air=0;u.anim+=Math.abs(u.vy)*0.8;if(u.jb>10&&want){u.climb=false;u.vy=-0.75;u.jb=0;u.air=99}}
  else if(wet){u.vy+=k.u?-0.024:k.d?0.014:0.004;u.vy*=0.95;u.vx*=0.985;if(!under&&k.u)u.vy=Math.max(u.vy,-0.3);u.air=20}
  else{
    if(feet&&k.u&&!wasG&&u.vy>-0.35){u.vy=-0.68;u.air=99;sfx('splash',u.x,u.y,0.3)}
    if(u.jb>0&&u.air<=10){u.vy=-0.93;u.jb=0;u.air=99;u.jumping=true;u.ground=false;sfx('jump',u.x,u.y,0.4)}
    else if(k.u&&u.air>10&&u.vy>-0.3&&u.fuel>0){u.vy=Math.max(u.vy-0.05,-0.72);u.fuel-=0.32/(invCount('Jet tank')>0?2:1);u.jet=true;u.jumping=false}
    if(u.jumping&&!k.u&&u.vy<-0.4)u.vy*=0.9;if(u.vy>=0)u.jumping=false;
    u.vy=Math.min(u.vy+0.02,leaf?1:2.7)}
  if(wasG&&u.fuel<100)u.fuel=Math.min(100,u.fuel+0.7);
  /* move sideways, over steps of up to 3 cells */
  if(u.vx){const nx=u.x+u.vx;if(mFree(u,nx,u.y))u.x=nx;else{const mx=wasG||feet||u.air<16?3:1;let s=1;for(;s<=mx;s++)if(mFree(u,nx,u.y-s))break;
    if(s<=mx){u.y-=s;u.oy-=s;u.lift+=s;u.x=nx;u.vx*=1-0.035*s}else{u.vx=0;u.run=0}}}
  /* pushed up when something fills in around the feet */
  if((frame&1)===0){const r=Math.ceil(u.y);let b=0;for(let c=Math.floor(u.x-MHW);c<=Math.floor(u.x+MHW);c++)if(c>=0&&c<W&&mSolid(r*W+c))b++;if(b&&mFree(u,u.x,u.y-1)){u.y-=1;u.oy-=1;u.lift+=1}}
  /* up or down */
  if(u.vy<0){const ny=u.y+u.vy;if(mFree(u,u.x,ny))u.y=ny;else{let ok=false;for(const d of [-1,1,-2,2])if(mFree(u,u.x+d,ny)){u.x+=d*0.4;ok=true;break}if(!ok){u.vy=0;u.jumping=false}}u.ground=false;u.air++}
  else{let F=Math.ceil(u.y),ny=u.y+u.vy,land=false;const drop=k.d||u.climb;while(ny>F){if(mFloor(u,F+1,drop)){ny=F;land=true;break}F++}
    if(!land&&wasG&&!u.climb&&!drop){const f=Math.ceil(u.y);for(let s=1;s<=3;s++)if(mFloor(u,f+1+s,false)){ny=f+s;u.oy+=s;u.lift-=s;land=true;break}}
    u.y=ny;
    if(land){const v=u.vy;u.vy=0;u.ground=true;u.air=0;if(!wasG&&v>0.4){fxDust(u.x,u.y+1,Math.min(14,v*7),'#b9a78c',0.3);sfx('land',u.x,u.y,Math.min(1,v*0.3))}
      if(v>1.6&&!wet){uHurt(u,(v-1.6)*95);if(u.dead)return}}
    else{u.ground=false;u.air++}}
  if(u.y>H-3){u.y=H-3;u.vy=0;u.ground=true}
  const pa=u.anim;if(u.ground)u.anim+=Math.abs(u.vx)*0.62;else if(wet)u.anim+=0.05+Math.abs(u.vx)*0.3;
  if(u.ground&&Math.floor(pa/Math.PI)!==Math.floor(u.anim/Math.PI)&&Math.abs(u.vx)>0.1){sfx('step',u.x,u.y,0.15);if(u.run>0.5)fxDust(u.x-u.dir,u.y+1,2,'#b9a78c',0.12)}
  if(u.jet){for(let q=0;q<2;q++)fxP(u.x-u.dir*2.8+(rnd()-0.5)*0.7,u.y-2.6,u.vx*0.4+(rnd()-0.5)*0.1,0.35+rnd()*0.3,14+rnd()*16,0.7+rnd()*0.6,q?'#ffb24a':'#9fd8ff',{add:true,drag:0.03,streak:2,grow:-0.02});
    if(frame%6===0){sfx('jet',u.x,u.y,0.25);fxP(u.x-u.dir*2.8,u.y,(rnd()-0.5)*0.1,0.2,70,1.2,'#8d8a86',{a:0.2,drag:0.03,grow:0.02})}}
  /* air, heat, poison, healing */
  const airMax=invCount('Air tank')>0?2:1;let buried=mSolid(Math.max(0,yi-9)*W+xi);
  if(under||buried)u.breath-=100/(HZ*14*airMax);else u.breath=Math.min(100,u.breath+0.8);
  if(u.breath<=0){u.breath=0;if(frame%30===0)uHurt(u,3)}else if(under&&frame%40===0)fxP(u.x+u.dir,u.y-10,0,-0.12,90,0.5,'#d8f0ff',{a:0.5});
  if((frame+u.uid)%4===0){let d=0;for(let q=0;q<6;q++){const x=xi-2+((rnd()*5)|0),y=yi-((rnd()*MH)|0);if(x<0||y<0||x>=W||y>=H)continue;const j=y*W+x,t=type[j],T=temp[j];
      if(T>70)d+=Math.min(1,(T-70)/420)*0.55;else if(T<-40)d+=0.05;if(mAcid[t])d+=0.25;if(mToxic[t])d+=0.06;if(elec[j]&&mElec[t])d+=0.2}
    if(d>0.02){uHurt(u,d);if(u.dead)return}}
  if(u.safe>0)u.safe--;if(u.calm>0)u.calm--;else if(u.hp<u.max)u.hp=Math.min(u.max,u.hp+0.045);
  /* facing and tools */
  const sx=u.x,sy=u.y-6,a=Math.atan2(k.ay-sy,k.ax-sx);if(on){let d=a-u.arm;d=Math.atan2(Math.sin(d),Math.cos(d));u.arm+=d*0.25;if(Math.abs(k.ax-u.x)>1)u.dir=k.ax>u.x?1:-1;else if(want)u.dir=want}
  u.digging=false;if(u.dcd>0)u.dcd--;if(u.pcd>0)u.pcd--;if(u.holdT>0)u.holdT--;
  if(on&&k.fire)minerDig(u,sx,sy,a);else u.sw=0;
  if(on&&k.alt){if(typeof useSlot==='function')useSlot(p,u,!u.pa);u.holdT=40}u.pa=k.alt;
}
/* first cell the tool meets on the way to the pointer. Things a miner walks past (logs, leaves) only count right at the pointer */
function digHit(sx,sy,a,dist){const c=Math.cos(a),s=Math.sin(a),L=Math.min(dist,REACH);
  for(let d=1;d<=L+1;d+=0.7){const x=Math.floor(sx+c*d),y=Math.floor(sy+s*d);if(x<1||y<1||x>=W-1||y>=H-1)return null;const i=y*W+x,t=type[i];if(!t)continue;const st=mState[t];if(st===LIQUID||st===GAS||st===FIRE)continue;
    if(passT[t]&&d<L-1)continue;return{x,y,t,d}}
  if(dist<=REACH+1){const x0=Math.floor(sx+c*L),y0=Math.floor(sy+s*L);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const i=(y0+dy)*W+x0+dx,t=type[i];if(t&&mState[t]!==LIQUID&&mState[t]!==GAS&&mState[t]!==FIRE)return{x:x0+dx,y:y0+dy,t,d:L}}}
  return null}
const hexT=t=>{const c=M[t].rgb;return'#'+((1<<24)|(c[0]<<16)|(c[1]<<8)|c[2]).toString(16).slice(1)};
/* Walking into the rock (or aiming at your own feet) clears a passage the body fits through; standing still digs exactly where you point */
function minerDig(u,sx,sy,a){const T=TIERS[pickTier()],D=Math.hypot(u.in.ax-sx,u.in.ay-sy),ca=Math.cos(a),sa=Math.sin(a);let h=digHit(sx,sy,a,D);u.digging=true;u.sw+=1/(T.cd*2);
  if(u.dcd<=0){const i=u.in,dx=Math.abs(ca)>0.4?Math.sign(ca):0,dy=Math.abs(sa)>0.4?Math.sign(sa):0;
    if((dx&&(dx>0?i.r:i.l))||(dy>0&&(i.d||Math.abs(i.ax-u.x)<3.5))||(dy<0&&i.u&&!dx)){const q=autoAim(u,dx,dy),x=Math.floor(q[0]),y=Math.floor(q[1]),t=type[y*W+x],d=Math.hypot(q[0]-sx,q[1]-sy);if(t&&d<15)h={x,y,t,d}}}
  u.hit0=h;if(!h||u.dcd>0)return;u.dcd=T.cd;const col=hexT(h.t),c=Math.cos(a),s=Math.sin(a);
  const n=digAt(Math.round(h.x+c*0.8),Math.round(h.y+s*0.8),{r:T.r,pw:T.pw,max:T.max,by:u,chip:0.02});
  if(n){for(let q=0;q<4;q++)fxP(h.x+0.5,h.y+0.5,-c*(0.1+rnd()*0.3)+(rnd()-0.5)*0.4,-s*(0.1+rnd()*0.3)-rnd()*0.35,30+rnd()*40,0.35+rnd()*0.5,col,{g:0.016,hit:true});fxDust(h.x+0.5,h.y+0.5,2,col,0.15)}
  else{fxSparks(h.x+0.5-c,h.y+0.5-s,3,'#ffd9a0',0.5);sfx('clink',h.x,h.y,0.3);
    if(digAt.hard&&playT-(u.hardT||-9e3)>2500){u.hardT=playT;const next=TIERS.find(q=>q.max>=mHard[digAt.hard]);playMsg(PL[u.pl],M[digAt.hard].name+(next&&mHard[digAt.hard]<1e5?` is too hard for the ${T.name.toLowerCase()}. You need the ${next.name.toLowerCase()}.`:' never breaks.'))}}}

/* ---- drawing: about 11 cells tall, feet on 0,0, facing right ---- */
function mLeg(g,hx,hy,fx,fy,c,boot,w){const L=2.35,dx=fx-hx,dy=fy-hy,d=Math.min(L*2-0.01,Math.hypot(dx,dy))||0.01,q=Math.sqrt(L*L-d*d/4),mx=hx+dx/2+(-dy/d)*-q,my=hy+dy/2+(dx/d)*-q;
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(hx,hy);g.lineTo(mx,my);g.lineTo(fx,fy-0.5);g.stroke();
  g.fillStyle=boot;g.beginPath();g.roundRect(fx-0.85,fy-1.05,2.25,1.05,[0.45,0.7,0.2,0.2]);g.fill()}
function drawPick(g,x,y,a,col,sc){g.save();g.translate(x,y);g.rotate(a);g.scale(sc,sc);
  g.strokeStyle='#5d3f22';g.lineWidth=0.72;g.beginPath();g.moveTo(-1.4,0);g.lineTo(4.6,0);g.stroke();g.strokeStyle='#8a6236';g.lineWidth=0.26;g.beginPath();g.moveTo(-1.3,-0.16);g.lineTo(4.4,-0.16);g.stroke();
  g.fillStyle=col;g.beginPath();g.moveTo(3.1,-3.1);g.quadraticCurveTo(5.5,-1.5,5.55,0);g.quadraticCurveTo(5.5,1.5,3.1,3.1);g.quadraticCurveTo(4.2,1.4,4.15,0);g.quadraticCurveTo(4.2,-1.4,3.1,-3.1);g.fill();
  g.fillStyle='rgba(255,255,255,.4)';g.beginPath();g.moveTo(3.3,-2.95);g.quadraticCurveTo(5.5,-1.4,5.5,0);g.quadraticCurveTo(5.1,-1.4,3.3,-2.95);g.fill();
  g.fillStyle='#2f3238';g.beginPath();g.roundRect(3.75,-0.75,1.5,1.5,0.3);g.fill();g.restore()}
function minerDraw(g,u){
  const c=SUIT[u.pl||0],dir=u.dir,T=performance.now()/1000,sp=Math.min(1,Math.abs(u.vx)/0.42),ph=u.anim,sg_=Math.sign(u.vx*dir)||1,swim=u.wet&&!u.ground,air=!u.ground&&!swim&&!u.climb;
  const la=Math.atan2(Math.sin(u.arm),Math.cos(u.arm)*dir),bob=u.ground?Math.abs(Math.sin(ph))*0.4*sp:Math.sin(T*2.2)*0.05;
  g.save();g.translate(u.x,u.y+1+u.lift);g.scale(dir,1);
  let lean=swim?Math.min(1.1,sp*1.2)*sg_:air?Math.max(-0.25,Math.min(0.3,u.vx*dir*0.35)):u.vx*dir*0.22;g.translate(0,-4.4);g.rotate(lean);g.translate(0,4.4);
  /* legs */
  const hy=-4.5-bob;let f0,f1;
  if(u.climb){const q=Math.sin(ph*1.6);f0=[0.7,-0.6-q*0.7];f1=[-0.4,-0.6+q*0.7]}
  else if(swim){const q=Math.sin(T*9);f0=[-0.4+q*0.9,-0.1];f1=[-0.4-q*0.9,-0.1]}
  else if(air){const q=Math.max(-1,Math.min(1,u.vy*1.2));f0=[1.15,-1.35+q*0.5];f1=[-1.35,-0.55-q*0.4]}
  else{const A=ph*sg_,w=0.15+sp;f0=[Math.cos(A)*2.5*sp+(1-sp)*0.95,-Math.max(0,Math.sin(A))*1.6*sp];f1=[-Math.cos(A)*2.5*sp-(1-sp)*0.95,-Math.max(0,-Math.sin(A))*1.6*sp]}
  mLeg(g,-0.35,hy,f1[0],f1[1],c.dark,'#1d1a19',1.35);
  /* jetpack */
  g.fillStyle='#3a4048';g.beginPath();g.roundRect(-3.7,-8.4-bob,2.4,4.3,0.7);g.fill();g.fillStyle='#59626d';g.beginPath();g.roundRect(-3.5,-8.2-bob,0.8,3.8,0.4);g.fill();
  g.fillStyle='#15181c';g.fillRect(-2.35,-7.5-bob,0.5,2.5);g.fillStyle='#e9eef2';const fu=Math.max(0,u.fuel)/100*2.5;g.fillRect(-2.35,-5-bob-fu,0.5,fu);
  g.fillStyle='#23272d';g.beginPath();g.moveTo(-3.3,-4.15-bob);g.lineTo(-1.8,-4.15-bob);g.lineTo(-1.5,-3.3-bob);g.lineTo(-3.6,-3.3-bob);g.fill();
  /* far arm reaches for the tool */
  const swing=u.digging?Math.cos(u.sw*6.283)*0.6-0.1:0,ta=la+swing,shx=0.1,shy=-7.3-bob,ha=la+swing*0.6,hx=shx+Math.cos(ha)*2.7,hy2=shy+0.35+Math.sin(ha)*2.7;
  const build=u.holdT>0&&!u.digging;
  g.strokeStyle=c.dark;g.lineWidth=1.05;g.beginPath();g.moveTo(shx+0.5,shy+0.2);g.lineTo(hx-Math.cos(ta)*0.9,hy2-Math.sin(ta)*0.9);g.stroke();
  /* body */
  let gr=g.createLinearGradient(-1.9,0,1.9,0);gr.addColorStop(0,c.dark);gr.addColorStop(0.45,c.suit);gr.addColorStop(1,c.suit);
  mLeg(g,0.35,hy,f0[0],f0[1],c.suit,'#2b2624',1.5);
  g.fillStyle=gr;g.beginPath();g.moveTo(-1.75,-7.7-bob);g.quadraticCurveTo(-1.6,-8.5-bob,-0.5,-8.5-bob);g.lineTo(0.8,-8.5-bob);g.quadraticCurveTo(1.85,-8.4-bob,1.8,-7.3-bob);g.lineTo(1.45,-4.2-bob);g.quadraticCurveTo(0,-3.7-bob,-1.45,-4.2-bob);g.closePath();g.fill();
  if(u.vest>0){g.fillStyle='#8c98a5';g.beginPath();g.roundRect(-1.35,-8.1-bob,3,2.9,0.6);g.fill();g.fillStyle='#b7c2cd';g.beginPath();g.roundRect(-1.1,-7.9-bob,2.5,0.7,0.3);g.fill()}
  else{g.strokeStyle=c.trim;g.lineWidth=0.45;g.beginPath();g.moveTo(-0.9,-8.4-bob);g.lineTo(0.7,-4.7-bob);g.stroke()}
  g.fillStyle=c.trim;g.beginPath();g.roundRect(-1.6,-5.05-bob,3.2,0.75,0.2);g.fill();g.fillStyle='#e8d9a8';g.fillRect(0.3,-4.95-bob,0.6,0.55);
  /* head */
  g.save();g.translate(0.2,-9.45-bob);g.rotate(Math.max(-0.55,Math.min(0.55,la*0.45)));
  g.fillStyle='#26221f';g.beginPath();g.roundRect(-0.9,0.8,1.8,1,0.3);g.fill();
  gr=g.createRadialGradient(-0.5,-0.9,0.2,0,0,2.1);gr.addColorStop(0,c.hi);gr.addColorStop(0.5,c.helm);gr.addColorStop(1,c.suit);g.fillStyle=gr;g.beginPath();g.arc(0,0,1.95,0,6.2832);g.fill();
  gr=g.createLinearGradient(0,-0.9,0,1);gr.addColorStop(0,'#d9f3fb');gr.addColorStop(0.35,'#6fa9bd');gr.addColorStop(1,'#1c3a48');g.fillStyle=gr;g.beginPath();g.moveTo(0.05,-0.75);g.quadraticCurveTo(1.6,-0.95,1.95,-0.1);g.quadraticCurveTo(1.9,0.85,1,1.05);g.quadraticCurveTo(0.1,1.05,0.05,-0.75);g.fill();
  g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=0.2;g.beginPath();g.moveTo(0.6,-0.5);g.lineTo(1.35,-0.45);g.stroke();
  g.fillStyle=c.dark;g.beginPath();g.arc(-0.75,0.25,0.55,0,6.2832);g.fill();
  g.fillStyle='#33383f';g.beginPath();g.roundRect(0.35,-2.35,1.35,0.95,0.3);g.fill();g.fillStyle='#fff7dc';g.beginPath();g.roundRect(1.4,-2.25,0.5,0.75,0.2);g.fill();
  g.restore();
  /* tool and near arm */
  if(!build)drawPick(g,hx,hy2,ta,TIERS[pickTier()].col,0.9);
  else{const key=PL[u.pl].hot[PL[u.pl].slot],t=key?id(key):-1;g.fillStyle=t>0?rgbCss(t):'#d8d8d8';g.save();g.translate(hx+Math.cos(la)*1.2,hy2+Math.sin(la)*1.2);g.rotate(la);g.beginPath();g.roundRect(-0.95,-0.95,1.9,1.9,0.35);g.fill();g.fillStyle='rgba(255,255,255,.25)';g.fillRect(-0.7,-0.8,1.4,0.35);g.restore()}
  g.strokeStyle=c.suit;g.lineWidth=1.25;g.beginPath();g.moveTo(shx-0.3,shy+0.15);g.lineTo((shx+hx)/2-Math.sin(ha)*-0.35-0.1,(shy+hy2)/2+0.5);g.lineTo(hx,hy2);g.stroke();
  g.fillStyle='#2b2624';g.beginPath();g.arc(hx,hy2,0.72,0,6.2832);g.fill();
  g.restore();
  /* the lamp: a row of small lights along the beam, brighter where it is dark */
  const xi=Math.max(0,Math.min(W-1,Math.floor(u.x))),want=u.y>surfY[xi]+14?1:isNight()?0.85:0.1;u.lamp+=(want-u.lamp)*0.06;
  const ca=Math.cos(u.arm),sa=Math.sin(u.arm),lx=u.x+dir*1.6,ly=u.y-10+u.lift,q=u.lamp;fxGlow(lx,ly,1.5,'#fff2cc',0.35+0.5*q);
  if(q>0.05){let end=66;for(let d=2;d<66;d+=2){const x=Math.floor(lx+ca*d),y=Math.floor(ly+sa*d);if(x<0||y<0||x>=W||y>=H||mSolid(y*W+x)){end=d;break}}
    for(const d of [1,8,16,26,38,52]){if(d>end)break;const f=(1.3-d*0.012)*q;fxLight(lx+ca*d,ly+sa*d,f,f*0.93,f*0.78)}fxLight(lx+ca*end,ly+sa*end,q*0.8,q*0.74,q*0.6);
    for(const o of [-0.13,-0.05,0.04,0.12]){const e=Math.min(end,46);fxBeam(lx+ca,ly+sa,lx+Math.cos(u.arm+o)*e,ly+Math.sin(u.arm+o)*e,2.4,'#fff0c8',0.045*q)}}
  if(u.jet)fxLight(u.x-dir*2.8,u.y-1,1.4,0.95,0.5);
}
function minerDie(u){const c=SUIT[u.pl||0],p=PL[u.pl||0];for(let k=0;k<26;k++){const a=rnd()*6.283,v=0.1+rnd()*0.5;fxP(u.x,u.y-5,Math.cos(a)*v,Math.sin(a)*v-0.3,70+rnd()*60,0.7+rnd(),k&1?c.suit:c.helm,{g:0.014,hit:true})}
  fxDust(u.x,u.y-5,12,'#d8d0c4',0.3);sfx('die',u.x,u.y,0.7);if(p.u===u&&inPlay()){p.wait=HZ*2;playMsg(p,'You blacked out. Back at the surface in a moment.')}}
defUnit('miner',{name:'Miner',team:0,noBar:true,seat:false,alt:true,h:MH,hp:100,boom:0,debris:0,knock:0.35,range:200,
  box:u=>u.riding?[-99,-98,-99,-98]:[u.x-2.6,u.x+2.6,u.y-MH+0.5,u.y+1],
  make(u,o){u.pl=o.pl||0;u.fuel=100;u.breath=100;u.vest=0;u.lift=0;u.run=0;u.arm=u.dir>0?0:Math.PI;u.air=0;u.jb=0;u.dcd=u.pcd=0;u.sw=0;u.lamp=0;u.safe=60;u.calm=0;u.holdT=0;u.ground=false},
  step:minerStep,draw:minerDraw,die:minerDie});
on('hurt',(u,d)=>{if(u.kind!=='miner')return;if(u.safe>0){u.hp+=d;return}u.calm=HZ*6;if(u.vest>0){const a=Math.min(u.vest,d*0.55);u.hp+=a;u.vest-=a}if(d>1)sfx('hurt',u.x,u.y,0.4)});

/* ---- entering and leaving the mode ---- */
function newMiner(p,s){const old=p.u;if(old){const k=units.indexOf(old);if(k>=0)units.splice(k,1)}
  const u=addUnit('miner',0,0,{pl:p.n});if(!u)return null;u.x=u.ox=s.x;u.y=u.oy=s.y;p.u=u;p.v=null;p.wait=0;if(p.n)G.p2=u;else{G.p1=u;if(inPlay())ctrlU=u}return u}
function playStart(){
  if(inPlay())return true;if(war.on){toast('Explore','Leave the Warzone first.');return false}if(genBusy())return false;
  if(ctrlU){const c=ctrlU;c.ctl=false;c.in=makeIn();ctrlU=null}pilotRelease();
  G.mode='play';mouse.down=mouse.fire=mouse.alt=false;ptr.b=0;camGo=null;camKeys.l=camKeys.r=camKeys.u=camKeys.d=false;
  const p=PL[0],cx=VX+viewW()/2,cy=VY+viewH()/2;let u=p.u&&units.includes(p.u)?p.u:null;
  if(u&&Math.hypot(u.x-cx,(u.y-cy)*0.6)>700)u=null;
  if(!u){const under=cy>surfY[Math.max(0,Math.min(W-1,Math.round(cx)))]+60&&PX>1.5?mSpot(cx,cy,90):null;u=newMiner(p,under||mSurface(cx));if(!u){G.mode='create';toast('Explore','There are too many things in the world. Remove a few first.');return false}if(!playHome)playHome=Math.round(u.x)}
  ctrlU=u;u.ctl=false;u.in=makeIn();u.safe=Math.max(u.safe,60);if(typeof starterKit==='function')starterKit();
  camSX=cx;camSP=PX;camSY=cy-44/PX;playZ=1;document.body.classList.add('play');setRunning(true);playUi();
  playMsg(p,'A and D walk, W or Space jumps, hold it in the air to fly. Hold the mouse to dig.',7000);return true}
function playStop(){
  if(!inPlay())return;for(const p of PL){if(p.v)playExit(p,false);p.k=makeIn();if(p.u)p.u.in=makeIn()}
  playLeave2();G.mode='create';ctrlU=null;mouse.fire=mouse.alt=mouse.down=false;ptr.b=0;document.body.classList.remove('play');playUi()}
const playToggle=()=>inPlay()?playStop():playStart();
function playJoin2(){if(!inPlay()&&!playStart())return;if(G.p2)return;const p=PL[1],a=PL[0].v||PL[0].u;if(!a)return;const s=mSpot(a.x-8,a.y,60)||{x:a.x,y:a.y};p.k=makeIn();if(!newMiner(p,s))return;fxSparks(s.x,s.y-5,20,'#9fd0ff',0.6);
  toast('Player 2 joined','Arrows move, . digs, / places, , gets in and out. A gamepad works too.');playUi()}
function playLeave2(){const p=PL[1];if(!p.u&&!G.p2)return;if(p.v)playExit(p,false);if(p.u){const k=units.indexOf(p.u);if(k>=0)units.splice(k,1)}p.u=null;p.wait=0;G.p2=null;playUi()}

/* ---- vehicles: any unit with seat:true ---- */
function playSeat(p){const u=p.u;let best=null,bd=22;for(const v of units){if(v===u||v.dead||v.riderN||v.ctl||UK[v.kind].seat!==true||uTeam(v)===1)continue;const b=uBox(v),d=Math.hypot(Math.max(b[0]-u.x,0,u.x-b[1]),Math.max(b[2]-(u.y-5),0,u.y-5-b[3]));if(d<bd){bd=d;best=v}}return best}
function playEnter(p,v){const u=p.u;if(!u||u.dead||p.v||!v||v.dead||v.riderN||v.ctl||UK[v.kind].seat!==true)return false;
  p.v=v;u.riding=v.uid;v.riderN=p.n+1;v.ctl=true;v.in=makeIn();u.in=makeIn();if(!p.n)ctrlU=v;sfx('enter',v.x,v.y,0.5);
  playMsg(p,(UK[v.kind].help||UHELP[v.kind]||UK[v.kind].name).replace(/ Esc (or right-click )?lets go\.?$/,'')+(p.n?' Press , to get out.':' Press E to get out.'),6000);hook('claim',v);return true}
/* thrown: the vehicle blew up around the miner */
function playExit(p,thrown){const v=p.v,u=p.u;if(!v)return;p.v=null;v.riderN=0;v.ctl=false;v.in=makeIn();if(!u)return;u.riding=0;u.in=makeIn();if(!p.n&&inPlay())ctrlU=u;
  const b=thrown?[v.x-4,v.x+4,v.y-20,v.y]:uBox(v),t={x:-999,y:-999},y0=Math.round(v.y);let s=null;
  for(const x of [b[0]-4,b[1]+4,b[0]-8,b[1]+8,v.x]){for(let k=0;k<16&&!s;k++)for(const y of [y0-k,y0+k])if(!s&&x>4&&x<W-5&&y>MH&&y<H-4&&mFree(t,Math.floor(x)+0.5,y))s={x:Math.floor(x)+0.5,y};if(s)break}
  if(!s)s=mSpot(v.x,v.y-uH(v)/2,80)||{x:v.x,y:v.y-uH(v)};
  u.x=u.ox=s.x;u.y=u.oy=s.y;u.vx=(v.vx||0)*0.6;u.vy=0;u.lift=0;u.ground=false;
  if(thrown){u.safe=0;uHurt(u,32,v);u.vy=-1;u.vx+=(rnd()-0.5)*0.9;u.safe=70;playMsg(p,'The '+UNAME[v.kind]+' is gone. You were thrown clear.')}
  sfx('exit',u.x,u.y,0.4);hook('release',v)}

/* ---- keys. playKey answers true when it used the key ---- */
const PK1={a:'l',d:'r',w:'u',s:'d',f:'f',' ':'u'},PK2={ArrowLeft:'l',ArrowRight:'r',ArrowUp:'u',ArrowDown:'d',Period:'fire',Slash:'alt'};
function playKey(e){
  const k=e.key.length===1?e.key.toLowerCase():e.key,pt=el('ptOverlay');if(pt&&pt.classList.contains('open'))return false;
  if(k==='x'){if(!e.repeat){if(!war.on||inPlay())playToggle();else return false}return true}
  if(k==='i'&&!war.on){if(!e.repeat)openPanel('inv');return true}
  if(!inPlay())return false;
  const a=document.activeElement;if(a&&a!==document.body&&a.blur&&!a.matches('input,textarea,select')&&k!=='Tab'&&k!=='Enter')a.blur();
  const p=PL[0],q=PL[1],two=!!G.p2;
  if(e.shiftKey&&e.code==='Digit2'){if(!e.repeat){if(two)playLeave2();else playJoin2()}return true}
  if(k==='Escape'){if(panelOn)closePanel();else playStop();return true}
  if(two){const c=PK2[e.key]||PK2[e.code];if(c){q.k[c]=true;return true}
    if(e.code==='Comma'||k==='Enter'){if(!e.repeat)playRide(q);return true}
    if(e.code==='Semicolon'||e.code==='Quote'){playSlot(q,e.code==='Quote'?1:-1);return true}}
  else if(PK2[e.key]){p.k[PK2[e.key]]=true;return true}
  if(PK1[k]){p.k[PK1[k]]=true;return true}
  if(k==='e'){if(!e.repeat)playRide(p);return true}
  if(/^Digit[1-9]$/.test(e.code)&&!e.shiftKey){playSlot(p,0,+e.code[5]-1);return true}
  if(k==='+'||k==='='){playZ=Math.min(3,playZ*1.25);return true}if(k==='-'||k==='_'){playZ=Math.max(0.35,playZ/1.25);return true}if(k==='0'){playZ=1;return true}
  return k==='p'||k==='g'||k==='['||k===']'||k==='r'||k==='Shift'}
function playKeyUp(e){const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(PK1[k])PL[0].k[PK1[k]]=false;const c=PK2[e.key]||PK2[e.code];if(c){PL[1].k[c]=false;if(!G.p2)PL[0].k[c]=false}}
window.addEventListener('blur',()=>{for(const p of PL)p.k=makeIn();ptr.b=0});
function playRide(p){if(!p.u||p.u.dead)return;if(p.v)playExit(p,false);else{const v=playSeat(p);if(v)playEnter(p,v);else playMsg(p,'Nothing to get into nearby.')}}
function playSlot(p,d,to){p.slot=to!==undefined?to:(p.slot+d+9)%9;const k=p.hot[p.slot];if(k)playMsg(p,typeof itemName==='function'?itemName(k):k,1200);sfx('tick',0,0,0.15);playUi();if(panelOn==='inv')drawPanel()}
const stage=el('stageEl');
stage.addEventListener('pointerdown',e=>{if(!inPlay())return;e.stopPropagation();e.preventDefault();const a=document.activeElement;if(a&&a.blur)a.blur();closeOther('');try{cv.setPointerCapture(e.pointerId)}catch(err){}},true);
stage.addEventListener('pointermove',e=>{if(inPlay()){e.stopPropagation();PL[0].padAim=0}},true);
stage.addEventListener('wheel',e=>{if(!inPlay())return;e.preventDefault();e.stopPropagation();const d=e.deltaY||e.deltaX;if(e.ctrlKey){playZ=Math.max(0.35,Math.min(3,playZ*Math.exp(-Math.max(-60,Math.min(60,d))*0.004)));return}
  wheelA+=e.deltaMode===1?d*34:d;if(Math.abs(wheelA)>=60){playSlot(PL[0],wheelA>0?1:-1);wheelA=0}},{capture:true,passive:false});
let wheelA=0;

/* ---- gamepads: the first one is player 2, or player 1 while playing alone ---- */
function pollPads(){let L=[];try{L=[...navigator.getGamepads()].filter(g=>g&&g.connected&&g.axes.length>=2)}catch(e){}PL[0].pad=PL[1].pad=null;if(!L.length)return;if(G.p2){PL[1].pad=L[0];PL[0].pad=L[1]||null}else PL[0].pad=L[0]}
/* a direction to work in without a pointer: the nearest cell that is in the way of the body */
function autoAim(u,dx,dy){const xi=Math.floor(u.x),yi=Math.ceil(u.y),cx=u.x,cy=u.y-5;
  for(let pass=0;pass<2;pass++)for(let s=1;s<=20;s++){let bx=0,by=0,bd=1e9;const see=(x,y)=>{if(x<1||y<1||x>=W-1||y>=H-1)return;const t=type[y*W+x];if(!t||digChance(t)<0)return;const st=mState[t];if(st===LIQUID||st===GAS||st===FIRE||(passT[t]&&!(pass&&passT[t]===2)))return;const d=Math.hypot(x-cx,y-cy);if(d<bd){bd=d;bx=x;by=y}};
      if(dx){const x=xi+dx*(2+s);for(let y=yi-11;y<=yi;y++)see(x,y+dy*s)}if(dy){const y=(dy>0?yi:yi-10)+dy*s;for(let x=xi-3;x<=xi+3;x++)see(x+dx*s,y)}
      if(bd<=REACH)return[bx+0.5,by+0.5]}
  return[u.x+dx*18,u.y-5+dy*18]}
/* keys, pointer and gamepad become the input of the miner or the vehicle */
function playInput(p){const u=p.u,c=p.v||u,o=c.in,k=p.k,g=p.pad;let l=k.l,r=k.r,up=k.u,d=k.d,fire=k.fire,alt=k.alt,f=k.f,stick=0,look=k.u;
  if(g){const ax=v=>Math.abs(g.axes[v]||0)>0.32?g.axes[v]:0,b=n=>!!(g.buttons[n]&&(g.buttons[n].pressed||g.buttons[n].value>0.4)),was=p.pb,now=[];for(let n=0;n<17;n++)now[n]=b(n);const hit=n=>now[n]&&!was[n];p.pb=now;
    const x=ax(0),y=ax(1);if(x<0||now[14])l=true;if(x>0||now[15])r=true;if(y>0.5||now[13])d=true;if(y<-0.5||now[12])look=true;if(now[0])up=true;if(now[7])fire=true;if(now[6])alt=true;if(now[1])f=true;
    if(hit(2))playRide(p);if(hit(4))playSlot(p,-1);if(hit(5))playSlot(p,1);if(hit(3))openPanel('inv');
    const rx=ax(2),ry=ax(3);if(rx||ry){p.padAim=2;p.ax=rx;p.ay=ry}else if(x||y||now[0]||now[7]||now[6])if(p.padAim!==2||now[7])p.padAim=p.padAim||1;stick=p.padAim}
  const byPtr=!p.n&&!stick;if(byPtr){fire=fire||!!(ptr.b&1);alt=alt||!!(ptr.b&2)}
  if(p.v&&byPtr&&(ptr.b&2)&&!UK[p.v.kind].alt){if(!p.rb){p.rb=true;playExit(p,false);return}}else if(!(ptr.b&2))p.rb=false;
  if(p.rb&&!p.v)alt=false;
  const cy=c.y-(p.v?uH(c)*0.6:5);
  if(byPtr){const w=ptr.seen?ptrWorld():[c.x+c.dir*20,cy];o.ax=w[0];o.ay=w[1];mouse.x=Math.floor(w[0]);mouse.y=Math.floor(w[1])}
  else if(stick===2){const m=Math.hypot(p.ax,p.ay)||1,L=p.v?90:20;o.ax=c.x+p.ax/m*L;o.ay=cy+p.ay/m*L}
  else{let dx=(r?1:0)-(l?1:0),dy=(d?1:0)-(look&&fire?1:0);if(!dx&&!dy)dx=c.dir||1;if(p.v){o.ax=c.x+dx*90;o.ay=cy+dy*60}
    else if(fire){if(!p.at||frame-p.at>8||frame<p.at){p.at=frame;p.aa=autoAim(u,dx,dy)}o.ax=p.aa[0];o.ay=p.aa[1]}
    else if(alt){o.ax=u.x+dx*7;o.ay=dy>0?u.y+2:dy<0?u.y-14:mSolid((Math.ceil(u.y)+1)*W+Math.floor(u.x+dx*7))?u.y-1:u.y+1.5}
    else{o.ax=u.x+dx*16;o.ay=u.y-4+dy*10}}
  o.l=l;o.r=r;o.u=up;o.d=d;o.fire=fire;o.alt=alt;o.f=f}
let playL=0,playN=0;
function playFrame(){
  const now=performance.now(),dt=Math.min(60,now-playL||16);playL=now;playT+=dt;mouse.in=false;mouse.down=false;
  if(camGo){const g=camGo;camGo=null;const u=PL[0].u;if(u&&!u.dead){if(PL[0].v)playExit(PL[0],false);const s=g.y>surfY[Math.max(0,Math.min(W-1,Math.round(g.x)))]+60?mSpot(g.x,g.y,260):mSurface(g.x);if(s){u.x=u.ox=s.x;u.y=u.oy=s.y;u.vx=u.vy=0;u.safe=120;if(G.p2)playFetch()}else toast('Travel','No open cave down there. Dig your way in.')}}
  pollPads();for(const p of PL){if(p.u&&!p.u.dead)playInput(p);p.msgT-=dt;for(const n of p.gain)n.t-=dt;if(p.gain.length&&p.gain[0].t<=0)p.gain.shift()}
  playCam(dt);if(playN++%5===0)playUi()}
/* the camera leads a little towards the pointer; with two players it keeps both in view */
function playFetch(){const a=PL[0].v||PL[0].u,b=PL[1].u;if(!a||!b||b.dead)return;if(PL[1].v)playExit(PL[1],false);const s=mSpot(a.x-a.dir*7,a.y,60)||{x:a.x,y:a.y};fxSparks(b.x,b.y-5,16,'#9fd0ff',0.6);b.x=b.ox=s.x;b.y=b.oy=s.y;b.vx=b.vy=0;b.safe=90;fxSparks(s.x,s.y-5,20,'#9fd0ff',0.6)}
function playCam(dt){
  const T=[];for(const p of PL){const c=p.v||p.u;if(c&&(!c.dead||!T.length))T.push([c.ox+(c.x-c.ox)*RA,c.oy+(c.y-c.oy)*RA+(c.lift||0)-uH(c)*0.5,c])}if(!T.length)return;
  let base=5*playZ,tx=T[0][0],ty=T[0][1];for(const t of T)if(uH(t[2])>24)base=Math.min(base,5*playZ*Math.max(0.45,24/uH(t[2])));
  if(T.length>1){const dx=Math.abs(T[0][0]-T[1][0]),dy=Math.abs(T[0][1]-T[1][1]),fit=Math.min(CSSW/(dx+70),CSSH/(dy+60)),min=Math.max(pxMin(),1.7);
    if(fit<min&&!T[1][2].dead&&!T[0][2].dead){playFetch();toast('Player 2','You were too far apart, so player 2 is back beside player 1.')}
    base=Math.max(min,Math.min(base,fit));tx=(T[0][0]+T[1][0])/2;ty=(T[0][1]+T[1][1])/2}
  else if(!PL[0].padAim&&ptr.seen&&T[0][2].in){const i=T[0][2].in,m=Math.min(1,26/base*0.2);tx+=Math.max(-40,Math.min(40,(i.ax-tx)*0.14))*Math.min(1,m*5);ty+=Math.max(-26,Math.min(26,(i.ay-ty)*0.14))*Math.min(1,m*5)}
  const far=Math.hypot(tx-camSX,ty-camSY)*PX>CSSW*1.5,a=far?1:1-Math.exp(-dt/95),b=1-Math.exp(-dt/220);camSX+=(tx-camSX)*a;camSY+=(ty-camSY)*a;camSP*=Math.pow(base/camSP,b);lookAt(camSX,camSY+44/camSP,camSP)}
on('step',()=>{if(!inPlay())return;
  for(const p of PL){const u=p.u;if(!u)continue;
    if(p.v){const v=p.v;if((frame&15)===0&&!v.dead&&!units.includes(v)){playExit(p,false);continue}u.x=v.x;u.y=v.y;u.ox=v.ox;u.oy=v.oy;u.breath=Math.min(100,u.breath+0.5);if(u.hp<u.max)u.hp=Math.min(u.max,u.hp+0.03)}
    if(u.dead){if(p.wait>0)p.wait--;else{const a=PL[0].v||PL[0].u,s=p.n&&a&&!a.dead?mSpot(a.x-6,a.y,60):null;const n=newMiner(p,s||mSurface(playHome||u.x));if(n){n.safe=240;fxSparks(n.x,n.y-5,24,'#ffe2a8',0.6);playMsg(p,'Back on your feet.')}else p.wait=HZ}}
    else if(!units.includes(u)&&(frame&15)===0){u.dead=true;p.wait=HZ}}});
on('claim',u=>{if(u.kind==='miner'&&!inPlay()){PL[u.pl||0].u=u;u.pl=0;playStart()}});
on('wipe',()=>{for(const p of PL){p.v=null;p.u=null;p.wait=0;p.gain.length=0}G.p1=G.p2=null;playHome=0;if(inPlay()){G.mode='create';ctrlU=null;document.body.classList.remove('play');playUi()}});

/* ---- over the picture: aim, what was picked up, names ---- */
function gainShow(u,name,n){const p=PL[u.pl||0],L=p.gain,g=L.find(o=>o.name===name);if(g){g.n+=n;g.t=1600}else{L.push({name,n,t:1600});if(L.length>4)L.shift()}}
on('hud',ctx=>{if(!inPlay())return;const px=1/(PX/SCX);ctx.save();ctx.lineCap='round';
  for(const p of PL){const u=p.u;if(!u||u.dead)continue;const c=p.v||u,x=(c.ox+(c.x-c.ox)*RA)*SCX,y=(c.oy+(c.y-c.oy)*RA-uH(c)-2.5)*SCY;
    if(G.p2){ctx.fillStyle=SUIT[p.n].helm;ctx.beginPath();ctx.moveTo(x-5*px,y-8*px);ctx.lineTo(x+5*px,y-8*px);ctx.lineTo(x,y-1*px);ctx.fill()}
    if(p.gain.length){ctx.font=`500 ${12*px}px Geist,system-ui,sans-serif`;ctx.textAlign='center';let yy=y-14*px;for(let k=p.gain.length-1;k>=0;k--){const g=p.gain[k];ctx.globalAlpha=Math.min(1,g.t/400);const s='+'+Math.round(g.n).toLocaleString()+' '+g.name;ctx.fillStyle='rgba(0,0,0,.65)';ctx.fillText(s,x+px,yy+px);ctx.fillStyle='#ededed';ctx.fillText(s,x,yy);yy-=15*px}ctx.globalAlpha=1}
    if(p.v)continue;
    const i=u.in,sx=u.x,sy=u.y-6,d=Math.hypot(i.ax-sx,i.ay-sy),k=Math.min(1,REACH/(d||1)),ax=(sx+(i.ax-sx)*k)*SCX,ay=(sy+(i.ay-sy)*k)*SCY,own=!p.n&&!p.padAim;
    if(own||p.padAim===2||i.fire||i.alt){ctx.strokeStyle='rgba(0,0,0,.5)';ctx.lineWidth=3.2*px;const ring=()=>{ctx.beginPath();ctx.arc(ax,ay,5*px,0,6.2832);ctx.stroke()};ring();ctx.strokeStyle=p.n?SUIT[1].hi:'rgba(255,255,255,.92)';ctx.lineWidth=1.5*px;ring()}
    if(typeof ghost==='function')ghost(ctx,p,u,px)}
  ctx.restore()});

/* ---- the bar at the bottom ---- */
const hudEl=document.createElement('div');hudEl.className='plhud';hudEl.hidden=true;
hudEl.innerHTML=[0,1].map(n=>`<section class="ph" data-n="${n}"${n?' hidden':''}><p class="pmsg" aria-live="polite"></p><div class="pbars">${[['hp','Health'],['air','Air'],['fuel','Fuel'],['vest','Armour']].map(([k,l])=>`<div class="pb" data-b="${k}"><span>${l}</span><i><b></b></i></div>`).join('')}</div><div class="hot"><span class="hs tool" title="Your pick. Craft a better one in the inventory."></span>${Array.from({length:9},(_,k)=>`<button class="hs" data-s="${k}" aria-label="Slot ${k+1}"><span class="ic"></span><small>${k+1}</small><em></em></button>`).join('')}</div></section>`).join('');
el('hudB').append(hudEl);
hudEl.addEventListener('pointerdown',e=>{const b=e.target.closest('.hs[data-s]');if(!b)return;e.preventDefault();playSlot(PL[+b.closest('.ph').dataset.n],0,+b.dataset.s)});
const phEl=[...hudEl.children].map(s=>({s,msg:s.querySelector('.pmsg'),bars:Object.fromEntries([...s.querySelectorAll('.pb')].map(b=>[b.dataset.b,{b,i:b.querySelector('b')}])),tool:s.querySelector('.tool'),hs:[...s.querySelectorAll('.hs[data-s]')].map(b=>({b,ic:b.querySelector('.ic'),n:b.querySelector('em')})),c:{}}));
function playMsg(p,t,ms){p.msg=t;p.msgT=ms||3200;if(!inPlay())say(t)}
const fmtN=n=>n<1000?String(Math.floor(n)):n<1e4?(Math.floor(n/100)/10)+'k':n<1e6?Math.floor(n/1000)+'k':(Math.floor(n/1e5)/10)+'M';
function playUi(){const on=inPlay(),b=el('exploreBtn');if(b&&b.classList.contains('on')!==on){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.textContent=on?'Leave':'Explore'}hudEl.hidden=!on;if(!on)return;
  document.body.classList.toggle('two',!!G.p2);
  for(const p of PL){const E=phEl[p.n],c=E.c,set=(k,v,f)=>{if(c[k]!==v){c[k]=v;f(v)}};set('on',!p.n||!!G.p2,v=>E.s.hidden=!v);if(E.s.hidden)continue;const u=p.u||{hp:0,max:1,breath:100,fuel:100,vest:0};
    const bar=(k,v,show)=>{const q=E.bars[k];set(k,Math.round(v*100),z=>{q.i.style.transform=`scaleX(${Math.max(0,Math.min(1,z/100))})`;q.b.classList.toggle('low',z<30)});set(k+'s',show,z=>q.b.classList.toggle('off',!z))};
    bar('hp',u.dead?0:u.hp/u.max,true);bar('air',u.breath/100,u.breath<99);bar('fuel',u.fuel/100,true);bar('vest',u.vest/100,u.vest>0);
    set('msg',p.msgT>0?p.msg:'',v=>{E.msg.textContent=v;E.msg.classList.toggle('show',!!v)});
    set('tier',pickTier(),v=>{E.tool.innerHTML=pickSvg(TIERS[v].col);E.tool.title=TIERS[v].name});
    for(let k=0;k<9;k++){const key=p.hot[k],h=E.hs[k];set('h'+k,key,v=>{h.ic.innerHTML=v&&typeof itemIcon==='function'?itemIcon(v):'';h.b.title=v||''});const n=key?invCount(key):0;set('n'+k,key?fmtN(n):'',v=>h.n.textContent=v);set('z'+k,!!key&&n<1,v=>h.b.classList.toggle('none',v));set('o'+k,p.slot===k,v=>h.b.classList.toggle('on',v))}}}
const pickSvg=c=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20 15.5 9" stroke="#8a6236" stroke-width="2.6" stroke-linecap="round"/><path d="M8.5 4.2C14 3.6 20.400 9.800 20 15.500 18.200 12 12.300 6 8.500 4.200Z" fill="${c}"/></svg>`;
el('exploreBtn').addEventListener('click',e=>{playToggle();e.currentTarget.blur()});

/* ---- saved with the world ---- */
SAVES.player={get:()=>{const f=p=>p.u?{x:p.u.x,y:p.u.y,hp:p.u.hp,vest:p.u.vest,fuel:p.u.fuel,dir:p.u.dir,slot:p.slot}:null;return{play:inPlay(),two:!!G.p2,home:playHome,a:f(PL[0]),b:G.p2?f(PL[1]):null}},
  set:d=>{if(inPlay())playStop();for(let k=units.length-1;k>=0;k--){units[k].riderN=0;if(units[k].kind==='miner')units.splice(k,1)}for(const p of PL)p.u=p.v=null;G.p1=G.p2=null;if(!d)return;playHome=d.home||0;
    const put=(p,s)=>{if(!s)return;const u=newMiner(p,s);if(u){u.hp=s.hp||100;u.vest=s.vest||0;u.fuel=s.fuel===undefined?100:s.fuel;u.dir=s.dir||1;p.slot=s.slot||0}};put(PL[0],d.a);
    if(d.play&&d.a){lookAt(d.a.x,d.a.y-5,5);if(playStart()&&d.b){playJoin2();put(PL[1],d.b)}}}};
