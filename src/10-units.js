/* ================= Sentries, mechs and the kaiju ================= */
const units=[];let RA=1,ctrlU=null,uidN=1,uOwner=0;
const pown=new Int32Array(PMAX),phit=new Int32Array(PMAX),uTeamOf=new Map();
/* UK[kind] describes a kind of unit:
     name, team (0 yours, 1 monsters, 2 wildlife that nobody hunts), h height in cells, box(u) -> [x0,x1,y0,y1]
     hp, make(u,opts) sets it up, step(u) runs 120 times a second, draw(g,u) smooth drawing in cells (or cells(u): old cell drawing)
     seat:true a miner can get in, tool:true gets a menu tool of the same name, die(u) own way to go, boom blast size, debris material
   While a player holds it, u.ctl is true and u.in has the keys: l r u d f e fire alt and the aim point ax ay. */
const UK={},UNAME={};
const makeIn=()=>({l:false,r:false,u:false,d:false,f:false,e:false,fire:false,alt:false,ax:0,ay:0});
function defUnit(kind,o){UK[kind]=o;o.kind=kind;UNAME[kind]=o.name.toLowerCase();return o}
const uTeam=u=>u.team!==undefined?u.team:UK[u.kind].team||0;
const uFoe=(a,b)=>{const p=uTeam(a),q=uTeam(b);return p!==q&&p!==2&&q!==2};
/* far from every camera and player: such units rest */
function uFar(u){const m=160;return(u.x<VX-m||u.x>VX+viewW()+m||u.y<VY-m||u.y>VY+viewH()+m)&&!u.ctl}
const URATE=[6,10,20,60,50,6,80,2,100];
function uSpd(k){const md=PROJ[k][3];return md==='rail'?14:md==='mortar'?9:md==='rocket'?2.6:md==='auto'?13:12}
function uBox(u){const K=UK[u.kind];if(K.box)return K.box(u);if(u.kind==='kaiju'){const s=u.s;return u.dir>0?[u.x-20*s,u.x+24*s,u.y-56*s,u.y+1]:[u.x-24*s,u.x+20*s,u.y-56*s,u.y+1]}
  if(u.kind==='mech')return[u.x-7,u.x+7,u.y-29,u.y+1];return[u.x-4.5,u.x+4.5,u.y-11,u.y+1]}
function uAt(x,y,skip,last){const tm=skip?uTeamOf.get(skip):undefined;for(const u of units){if(u.dead||u.uid===skip||u.uid===last||(tm!==undefined&&uTeam(u)===tm))continue;const b=uBox(u);if(x>=b[0]&&x<=b[1]&&y>=b[2]&&y<=b[3])return u}return null}
function uNear(x,y){let best=null,bd=1e9;for(const u of units){if(u.dead)continue;const b=uBox(u);const dx=Math.max(b[0]-x,0,x-b[1]),dy=Math.max(b[2]-y,0,y-b[3]),d=dx+dy;if(d<=3&&d<bd){bd=d;best=u}}return best}
function uHurt(u,d,by){if(u.dead||d<=0||u.riding)return;const K=UK[u.kind];if(K.armor)d*=K.armor;u.hp-=d;u.hit=5;u.hitF=frame;hook('hurt',u,d,by);if(u.hp<=0)uDie(u,by)}
let uStamp=0;
function uDie(u,by){const K=UK[u.kind];u.dead=true;const k=units.indexOf(u);if(k>=0)units.splice(k,1);if(u.ctl)uRelease(u);uTeamOf.delete(u.uid);
  hook('death',u,by);if(K.die){K.die(u,by);return}
  const b=uBox(u),cx=Math.round((b[0]+b[1])/2),cy=Math.round((b[2]+b[3])/2);uDebris(u,K.debris===undefined?WRECK:K.debris);
  if(K.boom!==0)explode(cx,cy,K.boom||(u.kind==='kaiju'?8:3),false);
  if(uTeam(u)!==2)say(`The ${UNAME[u.kind]} was destroyed`)}
/* loose bits of material thrown out of a unit's box */
function uDebris(u,mat,n){if(!mat)return;const b=uBox(u),A=(b[1]-b[0])*(b[3]-b[2]);n=n||Math.min(260,A*0.3);
  for(let k=0;k<n;k++){const x=Math.round(b[0]+rnd()*(b[1]-b[0])),y=Math.round(b[2]+rnd()*(b[3]-b[2]));if(x<1||y<1||x>=W-1||y>=H-1)continue;const i=y*W+x,t=type[i];if(t!==0&&mState[t]!==GAS&&mState[t]!==FIRE)continue;setCell(i,mat);flags[i]|=LOOSE;temp[i]=mat===ASH?160:Math.min(300,temp[i]+200);vx[i]=(rnd()-0.5)*2.4;vy[i]=-rnd()*1.8;stamp[i]=fs}}
function uBlast(cx,cy,power,r){const R=r*1.3;
  for(const u of units.slice()){if(u.dead)continue;const b=uBox(u);const dx=Math.max(b[0]-cx,0,cx-b[1]),dy=Math.max(b[2]-cy,0,cy-b[3]),d=Math.hypot(dx,dy);if(d>=R)continue;
    const f=1-d/R;const kb=UK[u.kind].knock||0;if(kb){u.vx+=Math.sign(u.x-cx||1)*power*0.12*f*kb;u.vy-=power*0.12*f*kb}
    uHurt(u,power*(u.kind==='kaiju'?22:26)*f)}}
/* ---- aiming ---- */
function uMiss(ox,oy,ang,k,tx,ty){const q=PROJ[k],rl=q[3]==='rail',m=q[0],v=uSpd(k);let x=ox,y=oy,vx0=Math.cos(ang)*v,vy0=Math.sin(ang)*v;const sg=Math.sign(tx-ox)||1;
  for(let s=0;s<400;s++){if(!rl)vy0+=0.06;const sp=Math.hypot(vx0,vy0),dr=rl?1:1-0.0012*sp/Math.sqrt(m);vx0*=dr;vy0*=dr;const nx=x+vx0,ny=y+vy0;
    if((nx-tx)*sg>=0){const t=(tx-x)/(vx0||1e-6);return y+vy0*t-ty}
    if(ny>H+40||vx0*sg<=0.01)return 1e4;x=nx;y=ny}return 1e4}
function uAim(ox,oy,tx,ty,k,high){const md=PROJ[k][3],dx=tx-ox,dy=ty-oy;if(md==='rail'||md==='rocket'||Math.abs(dx)<2)return Math.atan2(dy,dx);
  const v=uSpd(k),g=0.06,X=Math.abs(dx),Y=-dy,v2=v*v,disc=v2*v2-g*(g*X*X+2*Y*v2);
  let th=disc<0?0.785:Math.atan((v2+(high?1:-1)*Math.sqrt(disc))/(g*X));
  const A=t=>dx>=0?-t:Math.PI+t;
  // correct for air drag with a few secant steps
  let t0=th,e0=uMiss(ox,oy,A(t0),k,tx,ty),t1=th+(high?-0.04:0.04),e1=uMiss(ox,oy,A(t1),k,tx,ty);
  for(let i=0;i<5&&Math.abs(e1)>0.6&&Math.abs(e1)<1e3&&Math.abs(e0)<1e3;i++){const d=e1-e0;if(Math.abs(d)<1e-6)break;const t2=Math.max(-0.3,Math.min(1.45,t1-e1*(t1-t0)/d));t0=t1;e0=e1;t1=t2;e1=uMiss(ox,oy,A(t1),k,tx,ty)}
  return A(Math.abs(e1)<1e3?t1:th)}
function uLOS(ox,oy,tx,ty){const dx=tx-ox,dy=ty-oy,n=Math.ceil(Math.hypot(dx,dy));for(let s=3;s<n-2;s++){const x=Math.round(ox+dx*s/n),y=Math.round(oy+dy*s/n);if(x<0||y<0||x>=W||y>=H)return false;const t=type[y*W+x];if(t&&(t===WALL||mState[t]===SPECIAL||((mState[t]===SOLID||mState[t]===POWDER)&&mHard[t]>=6)))return false}return true}
function uShoot(u,ox,oy,ang,k){uOwner=u.uid;const md=PROJ[k][3],sp=uSpd(k);
  if(md==='rocket'){for(let r=0;r<2;r++){const a=ang+(rnd()-0.5)*0.08;fireShot(Math.round(ox-Math.cos(ang)*r*2),Math.round(oy-Math.sin(ang)*r*2),Math.cos(a)*sp,Math.sin(a)*sp,k)}}
  else{const spr=md==='mini'?0.06:md==='auto'?0.025:0.008,a=ang+(rnd()-0.5)*spr;fireShot(Math.round(ox),Math.round(oy),Math.cos(a)*sp,Math.sin(a)*sp,k)}
  uOwner=0;u.flash=3;
  if(md!=='mini'&&md!=='auto'){for(let q=0;q<2;q++){const x=Math.round(ox),y=Math.round(oy);if(x>0&&y>0&&x<W&&y<H&&!type[y*W+x]){setCell(y*W+x,SMOKE);life[y*W+x]=50}}}}
function uTarget(u){const R=UK[u.kind].range||(u.kind==='kaiju'?340*u.s:u.kind==='mech'?280:240);let best=null,bd=1e9;const ux=u.x,uy=u.y-uH(u)*0.5;
  for(const o of units){if(o===u||o.dead)continue;if(!uFoe(u,o)||o.riding)continue;const d=Math.hypot(o.x-ux,o.y-uH(o)*0.5-uy);if(d<R&&d<bd){bd=d;best=o}}
  if(best)return{x:best.x,y:best.y-uH(best)*(best.kind==='kaiju'?0.55:0.5),vx:best.vx||0,vy:best.vy||0};
  if(uTeam(u)!==1&&u.kind!=='sentry')return null;
  for(const n of npcs){if(n.state==='dead'||n.war)continue;const d=Math.hypot(n.x-ux,n.y-n.h*0.5-uy);if(d<R&&d<bd){bd=d;best=n}}
  return best?{x:best.x,y:best.y-best.h*0.5,vx:best.vx,vy:best.vy}:null}
function uClampA(a,dir,lo,hi){let la=Math.atan2(Math.sin(a),Math.cos(a)*dir);la=Math.max(lo,Math.min(hi,la));return Math.atan2(Math.sin(la),Math.cos(la)*dir)}
function uH(u){const K=UK[u.kind];if(K.h)return typeof K.h==='function'?K.h(u):K.h;return u.kind==='kaiju'?56*u.s:u.kind==='mech'?28:10}
/* ---- ground ---- */
function uGround(u,hw){const fy=Math.round(u.y);
  const sup=()=>{const y=Math.round(u.y);for(let x=Math.round(u.x-hw);x<=Math.round(u.x+hw);x++)if(blocks(x,y+1))return true;return false};
  let s=sup();
  if(s&&u.vy>=0){u.vy=0;u.y=fy;let c=0;while(c<2){let b=false;for(let x=Math.round(u.x-hw);x<=Math.round(u.x+hw);x++)if(blocks(x,Math.round(u.y))){b=true;break}if(!b)break;u.y-=1;c++}return true}
  u.vy=Math.min(u.vy+0.2,liquidAt(Math.round(u.x),fy)?0.6:5);
  if(u.vy>0){let n=Math.ceil(u.vy);const v=u.vy;while(n-->0){if(sup()){if(v>3.5&&u.kind!=='kaiju')uHurt(u,(v-3.5)*30);u.vy=0;u.y=Math.round(u.y);return true}u.y+=v/Math.ceil(v)}}
  else{const top=Math.round(u.y+u.vy-uH(u));if(blocks(Math.round(u.x),top))u.vy=0;else u.y+=u.vy}
  if(u.y>H-2){u.y=H-2;u.vy=0}return false}
function uHeat(u){let hot=0;const b=uBox(u);for(let k=0;k<6;k++){const x=Math.round(b[0]+rnd()*(b[1]-b[0])),y=Math.round(b[2]+rnd()*(b[3]-b[2]));if(x<0||y<0||x>=W||y>=H)continue;const j=y*W+x,T=temp[j];if(T>hot)hot=T;if(mAcid[type[j]])uHurt(u,0.3)}
  if(hot>(u.kind==='kaiju'?1800:450))uHurt(u,(hot-(u.kind==='kaiju'?1800:450))*0.004)}
function smashCell(j,dir,str){const t=type[j];if(!t||t===WALL||mState[t]===SPECIAL||mState[t]===GAS||mState[t]===FIRE||mState[t]===LIQUID)return true;
  if(mHard[t]>=1e5)return false;if(mVeh[t]&&!(flags[j]&LOOSE)){damagePart(j);if(str<2)return false}
  if(mHard[t]>str*25)return false;
  wake(j);flags[j]|=LOOSE;vx[j]=Math.max(-6,Math.min(6,dir*(0.8+rnd()*1.6)*Math.min(2,str)));vy[j]=-0.4-rnd()*1.4;return true}
/* ---- sentry ---- */
function sentryStep(u){uGround(u,3);
  const ox=u.x,oy=u.y-7,ctl=!!u.ctl;
  if(ctl){const tx=u.in.ax,ty=u.in.ay;u.want=uAim(ox,oy,tx,ty,u.k,PROJ[u.k][3]==='mortar')}
  else if((frame+u.uid)%8===0){const t=uTarget(u);u.tgt=t;
    if(t){const md=PROJ[u.k][3],hi=md==='mortar',d=Math.hypot(t.x-ox,t.y-oy),tt=d/uSpd(u.k);const tx=t.x+t.vx*tt,ty=t.y+(md==='rocket'?0:t.vy*tt*0.5);
      u.los=hi||uLOS(ox,oy,t.x,t.y);u.want=uAim(ox,oy,tx,ty,u.k,hi)}}
  let d=((u.want-u.ang+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;u.ang+=Math.max(-0.14,Math.min(0.14,d));
  if(u.cool>0)u.cool-=fireRate;
  const go=ctl?u.in.fire:(u.tgt&&u.los&&Math.abs(d)<0.08);
  if(go&&u.cool<=0){u.cool+=URATE[u.k];if(u.cool<0)u.cool=0;uShoot(u,ox+Math.cos(u.ang)*9,oy+Math.sin(u.ang)*9,u.ang,u.k)}
  uHeat(u)}
/* ---- mech ---- */
function mechStep(u){const ctl=!!u.ctl;const sup=uGround(u,4);
  let want=0,fire=false,tx=0,ty=0;const sx=u.x+u.dir*3,sy=u.y-20;
  if(ctl){want=(u.in.r?1:0)-(u.in.l?1:0);tx=u.in.ax;ty=u.in.ay;if(Math.abs(tx-u.x)>2)u.dir=tx>u.x?1:-1;fire=u.in.fire;
    if(u.in.u&&u.fuel>0){u.jet=2}
    if(u.in.f&&u.rcool<=0){u.rcool=110;u.in.f=false;const a=Math.atan2(ty-(u.y-28),tx-(u.x-u.dir*3));uShoot(u,u.x-u.dir*3+Math.cos(a)*4,u.y-28+Math.sin(a)*4,a,4)}}
  else{if((frame+u.uid)%10===0)u.tgt=uTarget(u);const t=u.tgt;
    if(t){u.dir=t.x>u.x?1:-1;const dx=Math.abs(t.x-u.x);want=dx>110?u.dir:dx<45?-u.dir:0;tx=t.x+t.vx*dx/12;ty=t.y;
      const ok=uLOS(sx,sy,tx,ty);if(ok){u.burst=(u.burst+1)%110;fire=u.burst<70}
      if(u.rcool<=0&&ok){u.rcool=170;const a=Math.atan2(ty-(u.y-28),tx-(u.x-u.dir*3));uShoot(u,u.x-u.dir*3+Math.cos(a)*4,u.y-28+Math.sin(a)*4,a,4)}}
    else{want=u.dir;tx=u.x+u.dir*40;ty=u.y-20;if(rnd()<0.002)u.dir=-u.dir;
      if(sup){const ax=Math.round(u.x+u.dir*7);let drop=0;for(let y=Math.round(u.y)+1;y<Math.round(u.y)+16;y++){if(blocks(ax,y)||liquidAt(ax,y))break;drop++}if(drop>=14)u.dir=-u.dir,want=u.dir}}}
  if(u.rcool>0)u.rcool--;
  // arm aim, clamped to the side the mech faces
  let a=uClampA(Math.atan2(ty-sy,tx-sx),u.dir,-1.35,1.1);
  u.ang=a;
  if(u.cool>0)u.cool-=fireRate;
  if(fire&&u.cool<=0){u.cool+=URATE[7];if(u.cool<0)u.cool=0;uShoot(u,sx+Math.cos(a)*14,sy+Math.sin(a)*14,a,7)}
  // jets
  if(u.jet>0){u.jet--;u.fuel-=1;u.vy=Math.max(u.vy-0.45,-2.6);for(let q=0;q<2;q++){const x=Math.round(u.x-u.dir*4+(rnd()-0.5)*3),y=Math.round(u.y-12+3+rnd()*2);if(x>0&&y>0&&x<W&&y<H&&!type[y*W+x]){setCell(y*W+x,rnd()<0.5?FIREM:SMOKE);life[y*W+x]=14}}}
  else if(sup&&u.fuel<100)u.fuel+=0.5;
  // walking
  const tv=want*0.42;u.vx+=(tv-u.vx)*(sup?0.22:0.04);if(Math.abs(u.vx)<0.01)u.vx=0;
  const nx=u.x+u.vx,mv=Math.sign(u.vx);
  if(mv){const fxc=Math.round(nx+mv*6),fy=Math.round(u.y);
    if(fxc!==Math.round(u.x+mv*6)){let top=-1,hard=false;
      for(let k=0;k<28;k++){const y=fy-k;if(blocks(fxc,y)){top=k;const t=type[y*W+fxc];if(t===WALL||mState[t]===SPECIAL||mHard[t]>=10||mVeh[t])if(k>3)hard=true}}
      if(top<0)u.x=nx;
      else if(top<=3){let ok=true;for(let k=top+1;k<28;k++)if(blocks(fxc,fy-k-1)){ok=false;break}if(ok){u.x=nx;u.y-=top+1}else u.vx=0}
      else if(!hard){for(let k=0;k<28;k++){const y=fy-k;if(y>=0&&y<H&&blocks(fxc,y))smashCell(y*W+fxc,mv,1)}u.vx*=0.4}
      else{u.vx=0;if(!ctl){if(sup&&top<26&&u.fuel>40)u.jet=26;else if(!u.jet){u.dir=-u.dir}}}}
    else u.x=nx}
  if(u.x<8){u.x=8;u.vx=0;if(!ctl)u.dir=1}if(u.x>W-9){u.x=W-9;u.vx=0;if(!ctl)u.dir=-1}
  u.anim+=Math.abs(u.vx)*0.32;
  uHeat(u)}
/* ---- kaiju ---- */
function kaijuStep(u){const s=u.s,ctl=!!u.ctl,h=56*s;const sup=uGround(u,9*s);
  let want=0,bt=null;
  if(ctl){want=(u.in.r?1:0)-(u.in.l?1:0);if(want)u.dir=want;else if(u.in.fire&&Math.abs(u.in.ax-u.x)>4)u.dir=u.in.ax>u.x?1:-1;if(u.in.fire)bt={x:u.in.ax,y:u.in.ay}}
  else{if((frame+u.uid)%20===0)u.tgt=uTarget(u);const t=u.tgt;
    if(t){const dx=t.x-u.x;if(Math.abs(dx)>6*s)u.dir=dx>0?1:-1;want=Math.abs(dx)>34*s?u.dir:0;
      if(Math.abs(dx)<90*s&&u.bcool<=0){u.breath=80;u.bcool=300}if(u.breath>0)bt=t}
    else{want=u.dir;if(rnd()<0.0015)u.dir=-u.dir}
    if(u.x<26*s)u.dir=1;if(u.x>W-26*s)u.dir=-1}
  if(u.bcool>0)u.bcool--;
  if(ctl&&u.in.fire)u.breath=2;
  // breath
  if(u.breath>0){u.breath--;const mx=u.x+u.dir*25*s,my=u.y-42*s;let a=bt?Math.atan2(bt.y-my,bt.x-mx):(u.dir>0?0.25:Math.PI-0.25);
    a=uClampA(a,u.dir,-0.9,1.1);
    u.ba=a;const L=70*s;
    for(let q=0;q<10;q++){const r=3+rnd()*L,an=a+(rnd()-0.5)*0.26*(0.4+r/L);const x=Math.round(mx+Math.cos(an)*r),y=Math.round(my+Math.sin(an)*r);if(x<1||y<1||x>=W-1||y>=H-1)continue;const j=y*W+x,t=type[j];
      if(t===0||mState[t]===GAS){setCell(j,FIREM,1400);life[j]=(10+rnd()*20)|0;stamp[j]=fs}else if(t!==WALL){wake(j);temp[j]=Math.min(3000,temp[j]+90);if(mFlam[t]>0)flags[j]|=BURN;if(mVeh[t]&&rnd()<0.05)damagePart(j)}
      if(mState[t]===LIQUID||mState[t]===SOLID||mState[t]===POWDER){if(t===WALL||mHard[t]>8)break}}
    for(const o of units){if(o===u||o.dead)continue;const ox=o.x-mx,oy=o.y-uH(o)*0.5-my,d=Math.hypot(ox,oy);if(d>L)continue;let df=Math.abs(Math.atan2(oy,ox)-a);if(df>Math.PI)df=2*Math.PI-df;if(df<0.22+6/(d+1))uHurt(o,2.2)}
    for(const n of npcs){if(n.state==='dead')continue;const ox=n.x-mx,oy=n.y-n.h*0.5-my,d=Math.hypot(ox,oy);if(d>L)continue;let df=Math.abs(Math.atan2(oy,ox)-a);if(df>Math.PI)df=2*Math.PI-df;if(df<0.25+4/(d+1)){n.burn=120;n.hp-=1.2}}}
  // walking: everything in front gets smashed aside, only walls stop it
  const tv=want*0.17*Math.sqrt(s);u.vx+=(tv-u.vx)*0.1;
  const fx0=Math.round(u.x+u.dir*22*s),nx=u.x+u.vx,fx1=Math.round(nx+u.dir*22*s);let blocked=false;
  if(Math.abs(u.vx)>0.005&&fx1!==fx0&&Math.sign(u.vx)===u.dir){const fy=Math.round(u.y);
    for(let y=fy-Math.round(h);y<=fy;y++){if(fx1<1||fx1>=W-1||y<0||y>=H)continue;const j=y*W+fx1,t=type[j];if(t===WALL&&y<fy-6*s){blocked=true;break}if(t&&t!==WALL)smashCell(j,u.dir,3)}}
  if(blocked||fx1<2||fx1>W-3){u.vx=0;if(!ctl)u.dir=-u.dir}else u.x=nx;
  // climb over rubble
  {let c=0;while(c<2){let b=0;for(let x=Math.round(u.x-8*s);x<=Math.round(u.x+8*s);x+=2)if(blocks(x,Math.round(u.y)))b++;if(b<3)break;u.y-=1;c++}}
  const prev=Math.sin(u.anim);u.anim+=Math.abs(u.vx)*0.09/Math.sqrt(s);
  if(sup&&Math.abs(u.vx)>0.03&&((prev>0&&Math.sin(u.anim)<=0)||(prev<0&&Math.sin(u.anim)>=0))){// stomp
    const near=Math.sin(u.anim+0.01)<0,fxs=Math.round(u.x+u.dir*(near?6:-5)*s),fy=Math.round(u.y),r=Math.round(4*s);
    for(let dy=0;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r)continue;const x=fxs+dx,y=fy+1+dy;if(x<1||y<1||x>=W-1||y>=H-1)continue;const j=y*W+x,t=type[j];if(t&&t!==WALL&&rnd()<0.5&&mState[t]===SOLID&&mHard[t]<30){wake(j);flags[j]|=LOOSE}}
    for(const n of npcs){const d=Math.abs(n.x-fxs);if(d<40*s&&Math.abs(n.y-u.y)<10){n.vy-=0.9*(1-d/(40*s));n.vx+=(rnd()-0.5)*0.4;if(d<5*s){n.hp-=60}}}
    for(const o of units){if(o!==u&&uTeam(o)!==1&&Math.abs(o.x-fxs)<30*s&&Math.abs(o.y-u.y)<10)o.vy-=0.6}}
  // walkers run away; anything under its body gets trampled
  const b=uBox(u);
  if((frame&7)===0)for(const n of npcs){if(n.war||n.state==='dead')continue;const d=Math.abs(n.x-u.x);if(d<110*s&&(n.state==='walk'||n.state==='idle'||n.state==='flee')){n.state='flee';n.dir=n.x>u.x?1:-1;n.fleeT=80}}
  for(const n of npcs){if(n.x>b[0]&&n.x<b[1]&&n.y>u.y-14*s&&n.y<=u.y+1&&n.state!=='dead'){n.hp-=2;n.vx+=u.dir*0.4;n.vy-=0.3}}
  for(const o of units){if(o===u||o.dead||uTeam(o)===1)continue;const ob=uBox(o);if(ob[1]>b[0]&&ob[0]<b[1]&&ob[3]>b[2]&&ob[2]<b[3]){uHurt(o,1.6);if(o.kind==='mech'){o.vx+=u.dir*0.3;o.vy-=0.15}}}
  uHeat(u)}
function updUnits(){if(!units.length)return;for(const u of units.slice()){if(u.dead)continue;u.ox=u.x;u.oy=u.y;if(u.hit>0)u.hit--;if(u.flash>0)u.flash--;
  if(u.riding)continue;UK[u.kind].step(u);
  if(!u.dead&&u.y>=H-2&&u.x<2)uDie(u)}}
/* ---- placing and control ---- */
function addUnit(kind,cx,cy,opts){const K=UK[kind];if(!K||units.length>=(K.team===2?170:200))return null;
  const u={kind,uid:uidN++,x:cx+0.5,y:cy,vx:0,vy:0,dir:repDir===2||repDir===3?-1:1,hit:0,flash:0,anim:0,cool:0,tgt:null};
  u.in=makeIn();u.ctl=false;u.ox=u.x;u.oy=u.y;if(K.make){u.hp=u.max=K.hp||100;K.make(u,opts||{})}
  else if(kind==='sentry'){u.k=projKind;u.ang=u.dir>0?0:Math.PI;u.want=u.ang;u.hp=u.max=260}
  else if(kind==='mech'){u.hp=u.max=700;u.ang=u.dir>0?0:Math.PI;u.jet=0;u.fuel=100;u.rcool=60;u.burst=0}
  else{u.s=Math.max(1.2,Math.min(3,1.6+(brush-4)/10));u.hp=u.max=5000*u.s*u.s;u.breath=0;u.bcool=120;u.ba=0}
  units.push(u);uTeamOf.set(u.uid,uTeam(u));return u}
/* ---- drawing (pixel art in cells, through put) ---- */
function uPx(u,dx,dy,c,g){const x=Math.round(u.x+dx*u.dir),y=Math.round(u.y-dy);uPxW(u,x,y,c,g)}
function uPxW(u,x,y,c,g){
  if(uStamp){if(x<1||y<1||x>=W-1||y>=H-1)return;const i=y*W+x,t=type[i];if(t===0||mState[t]===GAS||mState[t]===FIRE){setCell(i,uStamp);flags[i]|=LOOSE;temp[i]=uStamp===ASH?160:300;vx[i]=(rnd()-0.5)*2;vy[i]=-rnd()*1.5;stamp[i]=fs}return}
  if(u.hit>2)c=mix(c,0xffffffff,0.3);put(x,y,c,g)}
function uEll(u,cx,cy,rx,ry,c,band){const R=Math.ceil(rx),Q=Math.ceil(ry);if(rx<=0||ry<=0)return;
  for(let dy=-Q;dy<=Q;dy++)for(let dx=-R;dx<=R;dx++){const e=(dx*dx)/(rx*rx)+(dy*dy)/(ry*ry);if(e>1)continue;let f=0.78+0.36*((dy+Q)/(2*Q||1));if(e>0.72)f*=0.84;
    if(band&&((Math.round(cy+dy)%band)+band)%band===0)f*=0.72;uPx(u,cx+dx,cy+dy,scaleC(c,f))}}
function uRect(u,x0,y0,x1,y1,c,g){for(let y=y0;y<=y1;y++){const f=0.82+0.3*(y-y0)/Math.max(1,y1-y0);for(let x=x0;x<=x1;x++)uPx(u,x,y,(y===y1||x===x0||x===x1)?scaleC(c,f*0.86):scaleC(c,f),g)}}
function uLine(u,x0,y0,x1,y1,r,c){const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*1.5));const R=Math.ceil(r);for(let s=0;s<=n;s++){const x=x0+(x1-x0)*s/n,y=y0+(y1-y0)*s/n;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(dx*dx+dy*dy<=r*r+0.5)uPx(u,x+dx,y+dy,dy>0?scaleC(c,1.12):c)}}
const KC={hide:pkHex('#7a3b2e'),dark:pkHex('#4f241c'),belly:pkHex('#d39a62'),shell:pkHex('#2f2843'),shellHi:pkHex('#6a5a92'),horn:pkHex('#e8dcc0'),eye:pkHex('#ffe14a'),mouth:pkHex('#ff7a2a'),claw:pkHex('#f2e8d4')};
const MC={body:pkHex('#6d7c8c'),dark:pkHex('#3b4550'),acc:pkHex('#ff8a1f'),glass:pkHex('#7fe0ff'),gun:pkHex('#2a2f35')};
function kLeg(u,hx,ph,col){const s=u.s,lift=Math.max(0,Math.sin(ph))*3.5*s,st=Math.cos(ph)*5*s,X=hx*s;
  uEll(u,X,15*s,7*s,9*s,col);uLine(u,X,9*s,X+st*0.6,3*s+lift,3.2*s,col);
  const fx=X+st*0.6+2*s;uEll(u,fx,1.6*s+lift,6.5*s,2*s,col);for(let c=0;c<3;c++)uPx(u,fx+(4+c*1.3)*s,0.2+lift,KC.claw)}
function drawKaiju(u){const s=u.s,ph=u.anim;
  for(let k=0;k<=16;k++){const t=k/16,tx=(-8-t*28)*s,ty=(12-t*9)*s+Math.sin(frame*0.04+t*3)*2*t*s;uEll(u,tx,ty,(7-5.2*t)*s,(6-4.6*t)*s,k&1?KC.hide:scaleC(KC.hide,0.94))}
  kLeg(u,-4,ph+Math.PI,KC.dark);
  uEll(u,-1*s,27*s,13*s,16*s,KC.hide);
  uEll(u,5*s,23*s,8.5*s,12*s,KC.belly,Math.max(2,Math.round(3*s)));
  uEll(u,-6*s,32*s,11*s,13*s,KC.shell,Math.max(3,Math.round(4*s)));
  for(let k=0;k<6;k++){const a=0.4+k*0.42,x=-6*s+Math.cos(a+1.2)*11*s,y=32*s+Math.sin(a+1.2)*13*s;uEll(u,x,y,1.4*s,1.8*s,KC.shellHi)}
  kLeg(u,4,ph,KC.hide);
  uLine(u,8*s,31*s,14*s,25*s,2*s,KC.hide);for(let c=0;c<3;c++)uPx(u,(15+c*0.8)*s,(24-c)*s,KC.claw);
  uEll(u,11*s,39*s,6.5*s,7.5*s,KC.hide);
  const open=u.breath>0?3*s:0.6*s;
  uEll(u,19*s,41*s-open*0.4,6.5*s,2.6*s,KC.dark);
  uEll(u,16*s,46*s,8.5*s,5.6*s,KC.hide);
  if(u.breath>0)uEll(u,21*s,42.8*s,5*s,1.2*s+0.5,KC.mouth);
  uPx(u,19*s,47.5*s,KC.eye,true);if(s>1.4)uPx(u,19*s+1,47.5*s,KC.eye,true);
  uLine(u,12*s,50*s,7*s,55*s,1.2*s,KC.horn);uLine(u,7*s,55*s,2*s,56*s,0.8*s,KC.horn);
  uLine(u,15*s,51*s,13*s,56*s,0.9*s,KC.horn);uLine(u,23*s,48*s,25*s,51*s,0.8*s,KC.horn)}
function drawMech(u){const ph=u.anim;
  for(const [p,c] of [[ph+Math.PI,MC.dark],[ph,MC.body]]){const sw=Math.sin(p),lift=Math.max(0,Math.cos(p))*2,kx=2+sw*2,fx=sw*4;
    uLine(u,0,13,kx,7,1.6,c);uLine(u,kx,7,fx,1.5+lift,1.4,c);uRect(u,Math.round(fx)-2,Math.round(lift),Math.round(fx)+3,Math.round(lift)+1,MC.dark)}
  uRect(u,-4,12,4,14,MC.dark);uRect(u,-6,15,6,24,MC.body);
  for(let x=-6;x<=6;x++)uPx(u,x,17,MC.acc);uRect(u,2,19,5,22,MC.glass,true);
  uRect(u,-2,25,3,27,MC.body);for(let x=0;x<=3;x++)uPx(u,x,26,MC.acc,true);
  uRect(u,-7,24,-1,28,MC.dark);for(let x=-6;x<=-2;x+=2)uPx(u,x,28,0xff101010);
  if(u.jet>0)for(let q=0;q<5;q++)uPx(u,-4+((rnd()*3)|0),11-q,FLPK[(rnd()*3)|0],true);
  // gun arm along the aim (world angle)
  const sx=u.x+u.dir*3,sy=u.y-20,ca=Math.cos(u.ang),sa=Math.sin(u.ang);
  for(let k=0;k<=13;k++){const x=Math.round(sx+ca*k),y=Math.round(sy+sa*k);uPxW(u,x,y,k<5?MC.body:MC.gun);if(k<10){uPxW(u,Math.round(sx+ca*k-sa),Math.round(sy+sa*k+ca),k<5?scaleC(MC.body,0.8):MC.gun)}}
  if(u.flash>0)uPxW(u,Math.round(sx+ca*15),Math.round(sy+sa*15),WHITE,true)}
const SC1=pkHex('#5a6672'),SC2=pkHex('#2e353d'),SC3=pkHex('#ff4a3a');
function drawSentry(u){const c=SC1,d=SC2;
  uLine(u,0,4,-4,0,0.6,d);uLine(u,0,4,4,0,0.6,d);uLine(u,0,4,0,0,0.6,d);
  uRect(u,-2,3,2,5,d);uEll(u,0,7,2.6,2.6,c);uPx(u,1,8,SC3,true);
  const ox=u.x,oy=u.y-7,ca=Math.cos(u.ang),sa=Math.sin(u.ang),th=PROJ[u.k][0]>=8?1:0,L=PROJ[u.k][3]==='rail'?10:PROJ[u.k][3]==='mortar'?6:8;
  for(let k=2;k<=L;k++){uPxW(u,Math.round(ox+ca*k),Math.round(oy+sa*k),MC.gun);if(th)uPxW(u,Math.round(ox+ca*k-sa),Math.round(oy+sa*k+ca),MC.gun)}
  if(u.flash>0)uPxW(u,Math.round(ox+ca*(L+1)),Math.round(oy+sa*(L+1)),WHITE,true)}
function drawUnits(){for(const u of units){const K=UK[u.kind];if(!K.draw&&!u.riding){if(u.kind==='kaiju')drawKaiju(u);else if(u.kind==='mech')drawMech(u);else if(u.kind==='sentry')drawSentry(u)}}}
defUnit('sentry',{name:'Sentry',team:0,seat:false,boom:3,step:sentryStep});
defUnit('mech',{name:'Mech',team:0,seat:true,boom:5,knock:1,step:mechStep});
defUnit('kaiju',{name:'Kaiju',team:1,boom:8,debris:ASH,step:kaijuStep});
function drawUnitsHud(ctx){if(!units.length)return;ctx.save();
  for(const u of units){const b=uBox(u),show=(u.ctl&&!UK[u.kind].noBar)||(u.hp<u.max&&frame-(u.hitF||-999)<360);if(!show||u.riding||UK[u.kind].noBar)continue;const w=(b[1]-b[0])*SCX,x=b[0]*SCX,y=(b[2]-3)*SCY;
    ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(x,y,w,Math.max(2,SCY*0.9));ctx.fillStyle=uTeam(u)===1?'#ff5a3a':'#ededed';ctx.fillRect(x,y,w*Math.max(0,u.hp/u.max),Math.max(2,SCY*0.9))}
  for(const u of units){if(!u.ctl)continue;const b=uBox(u);ctx.font=`600 ${Math.max(10,SCX*3.4)}px -apple-system,system-ui,sans-serif`;ctx.textAlign='center';const lx=u.x*SCX,ly=(b[2]-5)*SCY;
    ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillText('YOU',lx+1,ly+1);ctx.fillStyle='#fff';ctx.fillText('YOU',lx,ly);
    if(u.kind==='sentry'){const k=u.k,rl=PROJ[k][3]==='rail',m=PROJ[k][0],sp=uSpd(k);let x=u.x+Math.cos(u.ang)*9,y=u.y-7+Math.sin(u.ang)*9,vx0=Math.cos(u.ang)*sp,vy0=Math.sin(u.ang)*sp;
      ctx.strokeStyle='rgba(255,226,160,.75)';ctx.lineWidth=Math.max(1,SCX*0.5);ctx.setLineDash([SCX*2,SCX*2]);ctx.beginPath();ctx.moveTo(x*SCX,y*SCY);
      for(let s=0;s<60;s++){if(!rl)vy0+=0.06;const v=Math.hypot(vx0,vy0),dr=rl?1:1-0.0012*v/Math.sqrt(m);vx0*=dr;vy0*=dr;x+=vx0;y+=vy0;ctx.lineTo(x*SCX,y*SCY);if(x<0||x>W||y>H)break;const xi=x|0,yi=y|0;if(yi>0&&yi<H&&xi>0&&xi<W){const t=type[yi*W+xi];if(t&&mState[t]!==GAS&&mState[t]!==FIRE)break}}
      ctx.stroke()}}
  ctx.restore()}
