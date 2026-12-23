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
  if(u.jet>0){u.jet--;u.fuel-=1;u.vy=Math.max(u.vy-0.45,-2.6);for(let q=0;q<2;q++){const x=Math.round(u.x-u.dir*4+(rnd()-0.5)*3),y=Math.round(u.y-12+3+rnd()*2);if(x>0&&y>0&&x<W&&y<H&&!type[y*W+x]){setCell(y*W+x,SMOKE);life[y*W+x]=14}}}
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
  else{u.s=Math.max(1.2,Math.min(3,1.6+(brush-4)/10));u.hp=u.max=12500*u.s*u.s;u.breath=0;u.bcool=120;u.ba=0}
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
/* ---- mech and sentry, drawn smoothly (helpers vGrad, vRR, vPoly ... are in 18h-vehicles.js) ---- */
/* one leg: hip and foot are given, the knee follows. The knee points forwards */
function mechLeg(g,hx,hy,fx,fy,toe,k){const A=7.7,B=8.3,dx=fx-hx,dy=fy-hy,d=Math.min(A+B-0.05,Math.max(2,Math.hypot(dx,dy))),a=Math.atan2(dy,dx),q=Math.acos(Math.max(-1,Math.min(1,(A*A+d*d-B*B)/(2*A*d)))),nx=hx+Math.cos(a-q)*A,ny=hy+Math.sin(a-q)*A,ax=hx+Math.cos(a)*d,ay=hy+Math.sin(a)*d;
  const dk=k?0:1,ln='#12171c',limb=(x0,y0,x1,y1,w0,w1,key,c0,c1)=>{const l=Math.hypot(x1-x0,y1-y0);g.save();g.translate(x0,y0);g.rotate(Math.atan2(y1-y0,x1-x0));g.beginPath();g.moveTo(-0.6,-w0);g.lineTo(l*0.3,-w0*1.12);g.lineTo(l+0.4,-w1);g.lineTo(l+0.4,w1);g.lineTo(l*0.3,w0*1.12);g.lineTo(-0.6,w0);g.closePath();vInk(g,vGrad(g,key+dk,0,-w0,0,w0,0,c0,1,c1),ln,0.35);g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=0.3;vPoly(g,0.4,w0*0.55,l*0.8,w1*0.5);g.stroke();g.restore()};
  // piston behind the thigh
  g.strokeStyle='#aab4bd';g.lineWidth=0.5;vPoly(g,hx-1.5,hy+1,(nx+ax)/2-0.7,(ny+ay)/2);g.stroke();
  limb(hx,hy,nx,ny,1.75,1.35,'xTh',dk?'#46525e':'#8c9dad',dk?'#222a32':'#46535f');limb(nx,ny,ax,ay-0.8,1.45,1.05,'xSh',dk?'#3a4550':'#788999',dk?'#1c232a':'#3b4753');
  vCi(g,nx,ny,1.35);vInk(g,dk?'#2a323a':'#4c5966',ln,0.35);vCi(g,nx,ny,0.5);vInk(g,dk?'#a65c18':'#ff8a1f');vCi(g,hx,hy,1.7);vInk(g,dk?'#2a323a':'#566472',ln,0.35);
  g.save();g.translate(ax,ay);g.rotate(toe);g.beginPath();g.moveTo(-2.9,0);g.lineTo(-2.5,-1.3);g.lineTo(-0.9,-2.1);g.lineTo(1.6,-2);g.lineTo(3.9,-0.9);g.lineTo(4.2,0);g.closePath();vInk(g,vGrad(g,'xFt'+dk,0,-2,0,0,0,dk?'#4a5661':'#93a4b3',1,dk?'#1d242b':'#38434e'),ln,0.35);g.fillStyle=dk?'#8a4d14':'#ff8a1f';g.fillRect(2.1,-1.25,0.7,0.95);g.restore()}
function mechArt(g,u){const Y=u.y+1,sp=Math.abs(u.vx),air=u.jet>0||u.vy>0.6||u.vy<-0.2;u.fl=u.fl===undefined?u.dir:u.fl+(u.dir-u.fl)*0.3;u.wk=(u.wk||0)+(Math.min(1,sp/0.22)-(u.wk||0))*0.15;u.ar=(u.ar||0)+((air?1:0)-(u.ar||0))*0.14;u.rc=u.flash>0?1:(u.rc||0)*0.8;if(u.flash>0)u.sp=1;else u.sp=(u.sp||0)*0.96;u.sa=(u.sa||0)+u.sp*0.9;
  const ph=u.anim,w=u.wk*(1-u.ar),bob=-Math.abs(Math.sin(ph))*0.75*w+u.ar*0.3+Math.sin(frame*0.02+u.uid)*0.12,lean=Math.max(-0.1,Math.min(0.12,u.vx*u.dir*0.16))+u.ar*0.06,f=Math.abs(u.fl)<0.12?(u.fl<0?-0.12:0.12):u.fl,ln='#12171c';
  g.save();g.translate(u.x,Y);g.scale(f,1);
  const leg=k=>{const p=ph+(k?0:Math.PI),fx=Math.sin(p)*4.6*w*(u.vx*u.dir<0?-1:1)+(1-w)*(k?2.1:-2.6)*(1-u.ar)-u.ar*(k?0.4:2.6),lf=Math.max(0,Math.cos(p))*3.6*w+u.ar*(k?1.6:0.4);mechLeg(g,k?0.9:-1.3,-14+bob,fx,-lf,u.ar*0.35+(lf>0.2?-Math.sin(p)*0.18*w:0),k)};
  leg(0);g.save();g.translate(0,-14+bob);g.rotate(lean);
  // jets on the back
  g.save();g.translate(-5.8,-4.5);vRR(g,-2.3,-5.5,4.6,9,1.2);vInk(g,vGrad(g,'xJet',-2.3,0,2.3,0,0,'#39444f',0.4,'#6d7d8c',1,'#262e36'),ln,0.35);g.fillStyle='#ff8a1f';g.fillRect(-2.1,-3.6,4.2,0.7);vPoly(g,-1.6,3.4,1.6,3.4,2.1,5.6,-2.1,5.6);vInk(g,vGrad(g,'xNoz',-2,0,2,0,0,'#1d2329',0.5,'#7d8892',1,'#1d2329'),ln,0.3);g.restore();
  // hips
  vRR(g,-4.2,-2.6,8.4,4,1.3);vInk(g,vGrad(g,'xHip',0,-2.6,0,1.4,0,'#4d5a67',1,'#212930'),ln,0.35);
  // chest
  g.beginPath();g.moveTo(-5.2,-1.6);g.lineTo(-6.7,-7.4);g.quadraticCurveTo(-6.6,-10.8,-3.6,-11.2);g.lineTo(3.8,-11.4);g.quadraticCurveTo(7.4,-10.6,7.7,-7.2);g.lineTo(6,-1.9);g.closePath();vInk(g,vGrad(g,'xBody',0,-11.4,0,-1.6,0,'#b2c1cf',0.3,'#8496a7',0.7,'#566575',1,'#2f3a45'),ln,0.42);
  g.save();g.clip();g.fillStyle='#ff8a1f';vPoly(g,-8,-4.6,8.5,-5,8.5,-3.9,-8,-3.5);g.fill();g.fillStyle='rgba(255,255,255,.28)';vPoly(g,-6,-10.4,3.8,-10.8,3.8,-10.2,-6,-9.8);g.fill();g.restore();g.strokeStyle='rgba(12,18,24,.5)';g.lineWidth=0.3;vPoly(g,-2.2,-11,-2.6,-1.8);g.stroke();vPoly(g,-6.4,-7.4,-2.4,-7.6);g.stroke();g.fillStyle='#1b2229';for(let k=0;k<3;k++)g.fillRect(-5.7+k*0.95,-10-k*0.05,0.55,1.7);g.fillStyle='rgba(12,18,24,.6)';for(const [x,y] of [[-5.6,-6.6],[-3.2,-6.7],[-4.9,-2.6],[4.9,-2.8]]){vCi(g,x,y,0.24);g.fill()}
  // glass head with the pilot, lamp and mast
  g.beginPath();g.moveTo(-0.2,-10.9);g.lineTo(0.3,-14.4);g.quadraticCurveTo(2.2,-16.2,4.6,-15.6);g.quadraticCurveTo(7.4,-14.6,7.7,-10.9);g.closePath();const on=u.ctl;vInk(g,vGrad(g,on?'xG1':'xG0',0,-16,7,-11,0,on?'#e2fdff':'#a8dcea',0.45,on?'#7fe0ff':'#4a93ab',1,on?'#1f7f9e':'#1b4354'),ln,0.42);if(on){g.save();g.clip();vCrew(g,3.7,-13,1);g.restore()}g.strokeStyle='#39444f';g.lineWidth=0.5;g.beginPath();g.moveTo(1.5,-15.6);g.quadraticCurveTo(2.2,-13,1.8,-11);g.stroke();g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=0.4;g.beginPath();g.moveTo(4.4,-15);g.quadraticCurveTo(6.4,-14.2,6.8,-12);g.stroke();
  vRR(g,-0.8,-11.5,9,1.5,0.6);vInk(g,vGrad(g,'xCol',0,-11.5,0,-10,0,'#6d7c8c',1,'#2f3943'),ln,0.32);g.strokeStyle='#39444f';g.lineWidth=0.45;vPoly(g,-6.6,-15,-7.2,-19);g.stroke();vRR(g,6.6,-10.4,2.3,1.7,0.5);vInk(g,'#39444f',ln,0.3);g.fillStyle='#fff2c8';g.fillRect(8.5,-10.1,0.6,1.1);
  // rocket pod
  g.save();g.translate(-3.6,-13.8);g.rotate(Math.max(-0.5,Math.min(0.35,Math.atan2(Math.sin(u.ang),Math.cos(u.ang)*u.dir)*0.6)));const pr=u.rcool>96?(u.rcool-96)/14:0;g.translate(-pr*1.1,0);vRR(g,-4.2,-2.7,8.2,5,0.9);vInk(g,vGrad(g,'xPod',0,-2.7,0,2.3,0,'#77889a',0.45,'#495765',1,'#232b33'),ln,0.38);g.fillStyle='#ff8a1f';g.fillRect(-2.9,-2.5,0.8,4.6);g.fillStyle='#0c0f12';for(const y of [-1.5,0,1.5]){vCi(g,3.7,y-0.2,0.62);g.fill()}g.fillStyle=u.rcool>0?'#6b2a22':'#ff5a45';for(const y of [-1.5,0,1.5]){vCi(g,3.75,y-0.2,0.3);g.fill()}g.restore();g.restore();
  leg(1);g.restore();
  // gun arm, in world space
  const sx=u.x+u.dir*3,sy=u.y-20+bob,ca=Math.cos(u.ang),sa=Math.sin(u.ang),rc=u.rc*1.3;g.save();g.translate(sx,sy);g.rotate(u.ang);if(ca<0)g.scale(1,-1);g.translate(-rc,0);
  for(let k=0;k<4;k++){const o=Math.sin(u.sa+k*1.5708)*0.85,z=Math.cos(u.sa+k*1.5708);g.strokeStyle=z>0?'#5c6771':'#22282e';g.lineWidth=0.55;vPoly(g,5,o,13.6,o);g.stroke()}
  for(const x of [7.4,12.4]){vRR(g,x,-1.35,0.9,2.7,0.3);vInk(g,'#39434c',ln,0.25)}
  g.beginPath();g.moveTo(-2,-2);g.lineTo(4.6,-2.1);g.lineTo(6,-1.4);g.lineTo(6,1.4);g.lineTo(4,2.4);g.lineTo(-2,2);g.closePath();vInk(g,vGrad(g,'xArm',0,-2.1,0,2.4,0,'#a3b3c2',0.45,'#6d7c8c',1,'#2f3943'),ln,0.4);g.fillStyle='#ff8a1f';g.fillRect(3.1,-1.9,0.9,3.9);vRR(g,0.4,1.7,3.2,2.3,0.6);vInk(g,'#3b4550',ln,0.3);g.restore();
  vCi(g,sx,sy,2.4);vInk(g,vGrad(g,'xSho',0,0,1,1,0,'#66757f',1,'#66757f'),ln,0.4);vCi(g,sx-0.4,sy-0.5,1.5);vInk(g,'#8c9dab');vCi(g,sx,sy,0.7);vInk(g,'#2a323a');
  if(u.flash>0)mzFlash(g,sx+ca*15,sy+sa*15,u.ang,4.6);
  if(u.flash===3&&(frame&1))fxP(sx+ca*3,sy+sa*3,-u.dir*(0.2+rnd()*0.3),-0.35-rnd()*0.2,60,0.55,'#e2b04a',{g:0.02,hit:true,streak:1.2});
  const lx=u.x-u.dir*6.2,ly=Y-14+bob+1.2;if(u.jet>0){const L=5+rnd()*4;g.save();g.translate(lx,ly);for(const [w0,l,c] of [[1.9,L,'rgba(255,120,30,.75)'],[1.25,L*0.7,'rgba(255,206,96,.9)'],[0.65,L*0.42,'#ffffff']]){g.beginPath();g.moveTo(-w0,0);g.quadraticCurveTo(-w0*0.8,l*0.6,0,l);g.quadraticCurveTo(w0*0.8,l*0.6,w0,0);g.closePath();g.fillStyle=c;g.fill()}g.restore();fxGlow(lx,ly+2.5,6.5,'#ff9a3a',0.75);fxGlow(lx,ly+1,2.6,'#ffffff',0.6);fxLight(lx,ly+5,1.1,0.6,0.2);fxP(lx+(rnd()-0.5)*2,ly+4,(rnd()-0.5)*0.2+u.vx*0.3,0.5+rnd()*0.5,24,1.2,'#ffb04a',{add:true,a:0.6,grow:-0.03})}
  else if(u.fuel<100)fxGlow(lx,ly,2,'#ff6a1a',0.25*(1-u.fuel/100));
  const hx=u.x+u.dir*8.8,hy=Y-23.5+bob;dk=vDark(u.x,u.y-20);fxGlow(hx,hy,2.2,'#fff0c0',0.12+0.45*dk);if(on)vLamp(hx,hy,u.ang,110,'#fff0c8',0.9*dk)}
/* muzzle flash: a small star, a glow and light on the surroundings */
function mzFlash(g,x,y,a,r){if(safeMode){fxGlow(x,y,r*0.8,'#ffcf7a',0.3);return}const k=0.75+rnd()*0.5;g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#ffd98a';g.beginPath();g.moveTo(-0.8,0);g.lineTo(r*0.25,-r*0.3*k);g.lineTo(r*0.45,-r*0.1);g.lineTo(r*1.25*k,0);g.lineTo(r*0.45,r*0.1);g.lineTo(r*0.25,r*0.3*k);g.closePath();g.fill();g.fillStyle='#fffbe8';g.beginPath();g.ellipse(r*0.3,0,r*0.42*k,r*0.11,0,0,6.2832);g.fill();g.restore();fxGlow(x+Math.cos(a)*r*0.3,y+Math.sin(a)*r*0.3,r*1.1,'#ffb84a',0.85);fxGlow(x,y,r*0.45,'#ffffff',0.8);fxLight(x,y,1.1,0.8,0.35)}
function sentryArt(g,u){const X=u.x,py=u.y-7,md=PROJ[u.k][3],big=PROJ[u.k][0]>=8&&md!=='rail'&&md!=='mortar',ln='#12171c';u.rc=u.flash>0?1:(u.rc||0)*0.82;if(u.flash>0)u.sp=1;else u.sp=(u.sp||0)*0.96;u.sa=(u.sa||0)+u.sp*0.9;
  // legs stand on whatever is there
  if(!u.ft||(frame+u.uid)%20===0){u.ft=[-5,0.4,5].map(d=>{const x=Math.floor(X+d);let y=Math.floor(u.y)-2;while(y<u.y+4&&!blocks(x,y))y++;return y-u.y})}
  g.save();g.translate(X,u.y);for(const [k,x,c] of [[1,0.4,'#2a323a'],[0,-5,'#4a5763'],[2,5,'#4a5763']]){const y=u.ft[k];g.strokeStyle=ln;g.lineWidth=1.7;vPoly(g,x*0.16,-4.2,x*0.7,-2.6+y*0.4,x,y-0.3);g.stroke();g.strokeStyle=c;g.lineWidth=1;g.stroke();vRR(g,x-1.3,y-0.7,2.6,0.8,0.35);vInk(g,'#65737f',ln,0.25)}
  vPoly(g,-2.6,-2.6,2.6,-2.6,1.8,-5.4,-1.8,-5.4);vInk(g,vGrad(g,'tBase',-2.6,0,2.6,0,0,'#39444f',0.4,'#7b8a97',1,'#262e36'),ln,0.35);g.fillStyle='#ff8a1f';g.fillRect(-2.2,-3.5,4.4,0.55);g.restore();
  g.save();g.translate(X,py);g.rotate(u.ang);if(Math.cos(u.ang)<0)g.scale(1,-1);const rc=u.rc*(big||md==='rail'?1.6:0.8);
  // barrels
  g.save();g.translate(-rc,0);const tube=(y,w,l,x0)=>{vRR(g,x0||1,y-w,l-(x0||1),w*2,w*0.4);vInk(g,vGrad(g,'tTube'+w,0,-w,0,w,0,'#6c7883',0.4,'#3a434c',1,'#14181c'),ln,0.28)};
  if(md==='mini'){for(let k=0;k<4;k++){const o=Math.sin(u.sa+k*1.5708)*0.8,z=Math.cos(u.sa+k*1.5708);g.strokeStyle=z>0?'#66727d':'#22282e';g.lineWidth=0.5;vPoly(g,2,o,9,o);g.stroke()}vRR(g,4.4,-1.2,0.7,2.4,0.3);vInk(g,'#39434c',ln,0.2);vRR(g,8,-1.2,0.7,2.4,0.3);vInk(g,'#39434c',ln,0.2)}
  else if(md==='rail'){for(const y of [-1.05,1.05]){vRR(g,1,y-0.5,9.6,1,0.3);vInk(g,vGrad(g,'tRl',0,-1.5,0,1.5,0,'#8f9ca8',1,'#38424c'),ln,0.25)}const ch=1-Math.max(0,Math.min(1,u.cool/URATE[8]));g.fillStyle=`rgba(110,215,255,${0.25+0.75*ch})`;for(let k=0;k<5;k++)g.fillRect(2.6+k*1.6,-0.45,0.8,0.9);fxGlow(X+Math.cos(u.ang)*6,py+Math.sin(u.ang)*6,4,'#5fd0ff',0.4*ch)}
  else if(md==='mortar'){tube(0,1.5,6.6);vRR(g,5.6,-1.8,1.1,3.6,0.4);vInk(g,'#4c5862',ln,0.25)}
  else if(md==='rocket'){vRR(g,-1.5,-2.6,8.6,4.4,0.7);vInk(g,vGrad(g,'tRk',0,-2.6,0,1.8,0,'#8393a1',0.5,'#4d5a66',1,'#242c33'),ln,0.3);for(const y of [-1.5,0.6]){vCi(g,6.9,y,0.8);vInk(g,'#0c0f12');vCi(g,7,y,0.42);vInk(g,'#e2543f')}}
  else if(md==='auto'){tube(0,0.55,9);vRR(g,7.8,-0.85,1.5,1.7,0.3);vInk(g,'#4c5862',ln,0.25);vRR(g,1.8,-1,2.8,2,0.4);vInk(g,'#4c5862',ln,0.25)}
  else{tube(0,big?1:0.65,9);if(big){vRR(g,7.7,-1.35,1.5,2.7,0.4);vInk(g,'#4c5862',ln,0.25)}else{vRR(g,2,0.4,3,0.7,0.3);vInk(g,'#4c5862')}}
  g.restore();
  // housing
  g.beginPath();g.moveTo(-3.8,-1.8);g.quadraticCurveTo(-3.6,-3,-2,-3.1);g.lineTo(1.7,-3);g.quadraticCurveTo(3.3,-2.6,3.4,-1.2);g.lineTo(3.2,1.5);g.quadraticCurveTo(2.4,2.5,0.8,2.6);g.lineTo(-2.4,2.5);g.quadraticCurveTo(-3.8,2,-3.8,0.8);g.closePath();vInk(g,vGrad(g,'tHead',0,-3.1,0,2.6,0,'#b0bfcb',0.3,'#7b8b99',0.7,'#4a5763',1,'#242c33'),ln,0.4);g.fillStyle='#ff8a1f';g.fillRect(-2.9,-2.95,0.7,5.4);g.strokeStyle='rgba(12,18,24,.5)';g.lineWidth=0.25;vPoly(g,-1.2,-3,-1.2,2.5);g.stroke();vRR(g,-3.4,2.1,3,2,0.5);vInk(g,'#39444f',ln,0.28);
  vRR(g,0.1,-2.3,2.7,1.6,0.8);vInk(g,'#14191e',ln,0.25);const al=u.ctl||(u.tgt&&u.los);g.fillStyle=u.ctl?'#7fe0ff':al?'#ff4a3a':'#a8402f';vCi(g,1.9,-1.5,0.58);g.fill();vCi(g,0,0.6,0.9);vInk(g,'#39444f',ln,0.25);g.restore();
  const s=Math.cos(u.ang)<0?-1:1,ex=X+Math.cos(u.ang)*1.9+Math.sin(u.ang)*1.5*s,ey=py+Math.sin(u.ang)*1.9-Math.cos(u.ang)*1.5*s;fxGlow(ex,ey,al?2.6:1.6,u.ctl?'#7fe0ff':'#ff4a3a',al?0.8:0.45);
  if(u.tgt&&u.los&&!u.ctl)fxBeam(ex,ey,ex+(u.tgt.x-ex)*0.96,ey+(u.tgt.y-ey)*0.96,0.35,'#ff3a2a',0.16);
  if(u.flash>0)mzFlash(g,X+Math.cos(u.ang)*10,py+Math.sin(u.ang)*10,u.ang,md==='mini'?3.4:big?6:4.2)}
function drawUnits(){for(const u of units){const K=UK[u.kind];if(!K.draw&&!u.riding){if(K.cells)K.cells(u)}}}
defUnit('sentry',{name:'Sentry',team:0,seat:false,boom:3,step:sentryStep,draw:sentryArt});
defUnit('mech',{name:'Mech',team:0,seat:true,boom:5,knock:1,step:mechStep,draw:mechArt});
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
