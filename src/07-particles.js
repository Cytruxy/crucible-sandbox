/* ================= Radiation particles ================= */
const PMAX=5000,px=new Float32Array(PMAX),py=new Float32Array(PMAX),pvx=new Float32Array(PMAX),pvy=new Float32Array(PMAX),pk=new Uint8Array(PMAX),pl=new Int16Array(PMAX);let pn=0;
function emit(x,y,kind,speed){
  if(pn>=PMAX)return false;const a=rnd()*6.2832;
  px[pn]=x+0.5;py[pn]=y+0.5;pvx[pn]=Math.cos(a)*speed;pvy[pn]=Math.sin(a)*speed;pk[pn]=kind;pl[pn]=kind?160:90;pn++;return true;
}
function fission(c){
  wake(c);temp[c]+=280;const x=c%W,y=(c/W)|0;const n=rnd()<0.5?2:3;
  for(let k=0;k<n;k++)emit(x,y,1,1.7);emit(x,y,0,3);
  if(rnd()<0.025){const ba=E('Ba'),kr=E('Kr');if(rnd()<0.5){changeType(c,ba.s);flags[c]|=LOOSE}else changeType(c,kr.g)}
}
/* ================= Particle accelerators, protons and antimatter (accel.js) =================
   Replaces updParticles() and killP() in p2. Particle kinds: 0 gamma, 1 neutron, 2 proton.
   plc[p] = last cell index a proton was in (so one accelerator cell boosts it only once). */
const plc=new Int32Array(PMAX).fill(-1);
const pm=new Float32Array(PMAX),pcnt=new Int16Array(PMAX),pexp=new Float32Array(PMAX),prk=new Int16Array(PMAX),pkind=new Uint8Array(PMAX);
const PROJ=[[1,'Light pellet',0,''],[4,'Medium round',0,''],[12,'Heavy slug',0,''],[8,'Mortar shell',5,'mortar'],[6,'Rocket',6,'rocket'],[3,'20 mm autocannon round',1.2,'auto'],[12,'Tank shell',4,''],[2,'Minigun round',0,'mini'],[30,'Railgun slug',0,'rail']];let projKind=1,autoT=0,autoAcc=0,fireRate=1;try{const v=+localStorage.getItem('crucible.rof');if(v>=0.25&&v<=4)fireRate=v}catch(e){}
const P_LIFE=260,P_MAX=14,P_BEND=12;
function emitDir(x,y,kind,vx0,vy0,lf){
  if(pn>=PMAX)return -1;
  px[pn]=x;py[pn]=y;pvx[pn]=vx0;pvy[pn]=vy0;pk[pn]=kind;pl[pn]=lf||(kind===2?P_LIFE:kind?160:90);plc[pn]=-1;return pn++;
}
function accFire(j){
  const x=j%W,y=(j/W)|0,d=aux[j]&3;
  const p=emitDir(x+0.5,y+0.5,2,DIRX[d]*1.6,DIRY[d]*1.6,P_LIFE);
  if(p>=0)plc[p]=j; // the firing cell does not boost its own proton
}
const npcHit=(n,x,y)=>x>n.x-1.5&&x<n.x+1.5&&y>n.y-(n.state==="walk"||n.state==="idle"||n.state==="flee"?n.h:2.5)&&y<n.y+1;
function protonHit(p,c,t,E){
  wake(c);
  const x=c%W,y=(c/W)|0;
  if(t===WALL){temp[c]+=E*6;return}
  if(E<5){temp[c]+=20*E;return}
  if(E<9){
    temp[c]+=20*E;
    if(mFiss[t]>0&&rnd()<0.5){fission(c);return}
    const o=M[t],e=o.el;
    if(e&&e.z<118&&rnd()<0.6){
      const nx=ELS[e.z],nt=nx.ids[o.phase]??nx.main;
      const T=temp[c],l=flags[c]&LOOSE;changeType(c,nt);temp[c]=T;flags[c]|=l;
    }
    emit(x,y,0,3);return;
  }
  // smash
  temp[c]=Math.min(9000,temp[c]+600);
  if(mFiss[t]>0)fission(c);
  explode(x,y,2.5,false);
  for(let k=0;k<6;k++)emit(x,y,0,3);
  for(let k=0;k<3;k++)emit(x,y,1,1.7);
  if(rnd()<0.12){
    for(let k=0;k<12;k++){const ax=x+((rnd()*5)|0)-2,ay=y+((rnd()*5)|0)-2;if(ax<1||ay<1||ax>=W-1||ay>=H-1)continue;const j=ay*W+ax;if(type[j]===0){setCell(j,ANTI);stamp[j]=fs;break}}
  }
}
// returns true when the proton is gone
function protonStep(p){
  let x=px[p],y=py[p],vx0=pvx[p],vy0=pvy[p];
  let sp=Math.sqrt(vx0*vx0+vy0*vy0);
  const n=Math.max(1,Math.ceil(sp));
  let sx=vx0/n,sy=vy0/n;
  for(let s=0;s<n;s++){
    x+=sx;y+=sy;
    if(x<0||y<0||x>=W||y>=H)return true;
    const c=(y|0)*W+(x|0),t=type[c];
    if(c!==plc[p]){
      plc[p]=c;
      if(t===ACC){
        sp=Math.min(P_MAX,sp+0.35);pl[p]=P_LIFE;
        const d=aux[c]&3,dx=DIRX[d],dy=DIRY[d];
        const head=Math.abs(vx0)>=Math.abs(vy0)?(vx0>0?0:2):(vy0>0?1:3);
        if(sp<P_BEND||d===head){
          vx0=dx*sp;vy0=dy*sp;
          if(dx!==0)y=((c/W)|0)+0.5;else x=(c%W)+0.5;
        }else{const k=sp/Math.sqrt(vx0*vx0+vy0*vy0);vx0*=k;vy0*=k}
        // remaining substeps carry on at the new heading (same per-step length cap of 1 cell)
        const m=Math.max(1,Math.ceil(sp));sx=vx0/m;sy=vy0/m;
        continue;
      }
      if(t!==0){
        const st=mState[t];
        const ch=t===WALL?1:st===GAS?0.03:st===FIRE?0.02:0.7;
        if(rnd()<ch){protonHit(p,c,t,sp);return true}
      }
    }
    if(npcs.length){for(const nn of npcs){if(npcHit(nn,x,y)){nn.hp-=4+sp;nn.rad=8;return true}}}
  }
  px[p]=x;py[p]=y;pvx[p]=vx0;pvy[p]=vy0;
  return false;
}
/* ---- ballistics: projectiles with gravity, drag, penetration and ricochet (particle kind 3) ---- */
function projDone(p,how){const ro=document.getElementById('readout');if(!ro)return;const pk2=PROJ[pkind[p]];ro.textContent=`${pk2?pk2[1]:'Shot'}: went through ${pcnt[p]} cell${pcnt[p]===1?'':'s'} and ${how}`}
function projStep(p){
  let x=px[p],y=py[p],vx0=pvx[p],vy0=pvy[p];const m=pm[p]||1;
  if(prk[p]>0){prk[p]--;const s0=Math.hypot(vx0,vy0)||1;vx0+=vx0/s0*0.35;vy0+=vy0/s0*0.35-0.05;const s1=Math.hypot(vx0,vy0);if(s1>14){vx0*=14/s1;vy0*=14/s1}
    const bx=(x-vx0/s1*2)|0,by=(y-vy0/s1*2)|0;if(bx>=0&&by>=0&&bx<W&&by<H&&rnd()<0.7){const j=by*W+bx;if(type[j]===0){setCell(j,SMOKE);life[j]=60}}}
  const rail=PROJ[pkind[p]]&&PROJ[pkind[p]][3]==='rail';if(!rail)vy0+=0.06;let sp=Math.hypot(vx0,vy0);const dr=rail?1:1-0.0012*sp/Math.sqrt(m);vx0*=dr;vy0*=dr;sp*=dr;
  if(sp<0.08){projDone(p,'came to rest');return true}
  const n=Math.max(1,Math.ceil(sp));let sx=vx0/n,sy=vy0/n;
  for(let s=0;s<n;s++){
    x+=sx;y+=sy;
    if(x<0||y<0||x>=W||y>=H){projDone(p,'flew out of the box');return true}
    const c=(y|0)*W+(x|0);if(c===plc[p])continue;plc[p]=c;
    if(npcs.length){for(const nn of npcs){if(npcHit(nn,x,y)){if(pexp[p]>0){explode(x|0,y|0,pexp[p],false);projDone(p,'exploded on a walker');return true}const E=0.5*m*sp*sp;nn.hp-=Math.min(120,E*0.25);const k=Math.min(3,m*sp*0.05)/sp;nn.vx+=vx0*k;nn.vy+=vy0*k-0.3;vx0*=0.6;vy0*=0.6;sx*=0.6;sy*=0.6;sp*=0.6;pcnt[p]++}}}
    if(units.length){const uu=uAt(x,y,pown[p],phit[p]);if(uu){if(pexp[p]>0){explode(x|0,y|0,pexp[p],false);uHurt(uu,pexp[p]*10);projDone(p,'exploded on the '+UNAME[uu.kind]);return true}
      const E0=0.5*m*sp*sp;uHurt(uu,Math.min(600,E0*0.15));if(PROJ[pkind[p]][3]==='rail'){phit[p]=uu.uid;continue}projDone(p,'hit the '+UNAME[uu.kind]);return true}}
    const t=type[c];if(t===0)continue;
    if(pexp[p]>0&&mState[t]!==GAS&&mState[t]!==FIRE){if(mVeh[t])damagePart(c);explode(x|0,y|0,pexp[p],false);projDone(p,'exploded on '+M[t].name.toLowerCase());return true}
    const st=mState[t];let E=0.5*m*sp*sp;
    if(mBoom[t]>0)temp[c]=Math.max(temp[c],mBoomT[t]+20);
    if(st===GAS||st===FIRE){E-=E*0.0008;}
    else if(st===LIQUID||st===POWDER||(st===SOLID&&(flags[c]&LOOSE))){
      wake(c);const loss=st===LIQUID?E*0.08+0.3*mDen[t]:E*0.15+mDen[t];E-=loss;pcnt[p]++;temp[c]+=Math.min(60,loss*0.05);
      vx[c]=Math.max(-6,Math.min(6,vx[c]+vx0*0.25));vy[c]=Math.max(-6,Math.min(6,vy[c]+vy0*0.25));
      if(E<=0.05){projDone(p,'stopped in '+M[t].name.toLowerCase());return true}}
    else{
      const R0=(t===WALL||st===SPECIAL||mHard[t]>=1e5)?1e9:3*(Math.min(mHard[t],60)*2+mDen[t]*4);
      // surface normal from the open cells around the hit, for impact angle, sloped armour and ricochets
      let nx=0,ny=0;for(let d=0;d<8;d++){const ax=(x|0)+DX8[d],ay=(y|0)+DY8[d];if(ax<0||ay<0||ax>=W||ay>=H)continue;const tt=type[ay*W+ax];if(tt===0||mState[tt]===GAS||mState[tt]===FIRE){nx+=DX8[d];ny+=DY8[d]}}
      const nl=Math.hypot(nx,ny),cosI=nl>0?Math.abs(vx0*nx+vy0*ny)/(sp*nl):1;
      const R=R0>=1e9?R0:R0*Math.pow(4/m,0.25)/Math.max(0.35,cosI);
      if(nl>0&&cosI<0.4&&mHard[t]>=5&&sp>2&&E<R*3){const ux=nx/nl,uy=ny/nl,dt=vx0*ux+vy0*uy;vx0=(vx0-2*dt*ux)*0.7;vy0=(vy0-2*dt*uy)*0.7;temp[c]+=Math.min(200,E*0.02);
        x-=sx;y-=sy;px[p]=x;py[p]=y;pvx[p]=vx0;pvy[p]=vy0;plc[p]=-1;return false}
      temp[c]+=Math.min(400,Math.min(R,E)*0.3);
      if(E>R){E-=R;pcnt[p]++;const T=temp[c];if(mVeh[t])vHole(c);wake(c);type[c]=0;flags[c]=0;life[c]=0;aux[c]=0;store[c]=0;temp[c]=T;
        if(rnd()<0.35){const j=spawnNear(c,x|0,y|0,t,T);if(j>=0){flags[j]|=LOOSE;vx[j]=vx0*0.3+(rnd()-0.5);vy[j]=vy0*0.3-0.5}}
        if(mHard[t]>=8&&E>R*1.5&&rnd()<0.4){for(let k=0;k<2;k++){const q=emitDir(x,y,3,vx0*0.6+(rnd()-0.5)*2.5,vy0*0.6+(rnd()-0.5)*2.5,200);if(q>=0){pown[q]=0;phit[q]=0;pm[q]=0.5;pcnt[q]=0;pexp[q]=0;prk[q]=0;pkind[q]=0}}}}
      else{
        if(sp>3&&mHard[t]>=8&&rnd()<0.2){x-=sx;y-=sy;if(Math.abs(vx0)>Math.abs(vy0)){vx0=-vx0*0.45;vy0*=0.6}else{vy0=-vy0*0.45;vx0*=0.6}
          px[p]=x;py[p]=y;pvx[p]=vx0;pvy[p]=vy0;plc[p]=-1;return false}
        if(mVeh[t]&&E>R*0.25)damagePart(c);
        projDone(p,(t===WALL?'stopped at the wall':'stopped in '+M[t].name.toLowerCase())+(pcnt[p]?'':' (it could not get in)'));return true}}
    const k=E>0?Math.sqrt(2*E/m)/sp:0;vx0*=k;vy0*=k;sx*=k;sy*=k;sp*=k;
  }
  px[p]=x;py[p]=y;pvx[p]=vx0;pvy[p]=vy0;return false;
}
function fireShot(x0,y0,vx0,vy0,k){const q=PROJ[k];const p=emitDir(x0+0.5,y0+0.5,3,vx0,vy0,900);if(p>=0){pm[p]=q[0];pcnt[p]=0;pexp[p]=q[2];prk[p]=q[3]==='rocket'?45:0;pkind[p]=k;pown[p]=uOwner;phit[p]=0}return p}
function fireAim(){const a=mouse.aim;mouse.aim=null;if(!a)return;if(war.on)warPreFire(a);const q=PROJ[projKind];if(q[3]==='auto'||q[3]==='mini')return;
  let dx=mouse.x-a.x0,dy=mouse.y-a.y0,len=Math.hypot(dx,dy);if(len<1){dx=repDir===2?-1:1;dy=0;len=1}
  if(q[3]==='rocket'){const ang=Math.atan2(dy,dx);for(let r=0;r<6;r++){const an=ang+(rnd()-0.5)*0.12,s=2.5+rnd()*0.6;fireShot(a.x0-Math.cos(ang)*r*2,a.y0-Math.sin(ang)*r*2,Math.cos(an)*s,Math.sin(an)*s,projKind)}return}
  const sp=q[3]==='rail'?14:Math.min(q[3]==='mortar'?10:14,2+len*0.12);fireShot(a.x0,a.y0,dx/len*sp,dy/len*sp,projKind)}
function autoFire(){const a=mouse.aim;if(!a){autoAcc=0;return}const md=PROJ[projKind][3];if(md!=='auto'&&md!=='mini')return;const dx=mouse.x-a.x0,dy=mouse.y-a.y0;if(Math.hypot(dx,dy)<1)return;
  autoAcc+=fireRate*(md==='mini'?2:0.25);let n=Math.min(12,Math.floor(autoAcc));autoAcc-=n;for(let k=0;k<n;k++){const an=Math.atan2(dy,dx)+(rnd()-0.5)*(md==='mini'?0.08:0.03);fireShot(a.x0,a.y0,Math.cos(an)*(md==='mini'?12:13),Math.sin(an)*(md==='mini'?12:13),projKind)}}
function aimPath(){const a=mouse.aim;let dx=mouse.x-a.x0,dy=mouse.y-a.y0,len=Math.hypot(dx,dy);if(len<1)return[];const q=PROJ[projKind],rl=q[3]==='rail',sp0=q[3]==='auto'?13:q[3]==='mini'?12:rl?14:Math.min(q[3]==='mortar'?10:14,2+len*0.12),m=q[0];
  let x=a.x0+0.5,y=a.y0+0.5,vx0=dx/len*sp0,vy0=dy/len*sp0;const pts=[[x,y]];
  for(let s=0;s<200;s++){if(!rl)vy0+=0.06;const sp=Math.hypot(vx0,vy0),dr=rl?1:1-0.0012*sp/Math.sqrt(m);vx0*=dr;vy0*=dr;x+=vx0;y+=vy0;pts.push([x,y]);
    if(x<0||y<0||x>=W||y>=H)break;const t=type[(y|0)*W+(x|0)];if(t&&mState[t]!==GAS&&mState[t]!==FIRE)break}
  return pts}
function updParticles(){
  for(let p=0;p<pn;p++){
    if(--pl[p]<=0){killP(p--);continue}
    const kind=pk[p];
    if(kind===2){if(protonStep(p))killP(p--);continue}
    if(kind===3){if(projStep(p))killP(p--);continue}
    let x=px[p],y=py[p];const sx=pvx[p]/3,sy=pvy[p]/3;let dead=false;
    for(let s=0;s<3&&!dead;s++){
      x+=sx;y+=sy;
      if(x<0||y<0||x>=W||y>=H){dead=true;break}
      const c=(y|0)*W+(x|0),t=type[c];
      if(t!==0){
        if(kind===1){
          const sp=pvx[p]*pvx[p]+pvy[p]*pvy[p];
          if(mMod[t]&&sp>1.2&&rnd()<0.25){pvx[p]*=0.55;pvy[p]*=0.55}
          const ab=mNabs[t]||Math.min(0.5,mDen[t]*0.02);
          if(rnd()<ab){temp[c]+=5;if(mFiss[t]>0&&rnd()<mFiss[t]*(sp<1.2?3:1))fission(c);dead=true}
        }else{
          if(rnd()<Math.min(0.85,mDen[t]*0.035+0.01)){temp[c]+=4;dead=true}
        }
      }
      if(!dead&&npcs.length){for(const n of npcs){if(npcHit(n,x,y)){n.hp-=kind?3:2;n.rad=8;dead=true;break}}}
    }
    if(dead){killP(p--);continue}
    px[p]=x;py[p]=y;
  }
}
function killP(p){pn--;px[p]=px[pn];py[p]=py[pn];pvx[p]=pvx[pn];pvy[p]=pvy[pn];pk[p]=pk[pn];pl[p]=pl[pn];plc[p]=plc[pn];pm[p]=pm[pn];pcnt[p]=pcnt[pn];pexp[p]=pexp[pn];prk[p]=prk[pn];pkind[p]=pkind[pn];pown[p]=pown[pn];phit[p]=phit[pn]}
// blast that spares nearby antimatter, so a cloud eats into matter cell by cell instead of being blown apart
const AB=new Int32Array(256);
function antiBlast(x,y){
  let k=0;for(let dy=-6;dy<=6;dy++){const yy=y+dy;if(yy<0||yy>=H)continue;for(let dx=-6;dx<=6;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const j=yy*W+xx;if(type[j]===ANTI&&k<256)AB[k++]=j}}
  explode(x,y,2.2,false);
  for(let q=0;q<k;q++){const j=AB[q];if(type[j]!==ANTI){type[j]=ANTI;flags[j]=0;life[j]=0;aux[j]=0;vx[j]=0;vy[j]=0;temp[j]=Math.min(temp[j],400)}}
}
function antiStep(i,x,y){
  for(let d=0;d<8;d++){
    const nx=x+DX8[d],ny=y+DY8[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;
    const j=ny*W+nx,tb=type[j];
    if(tb===0||tb===WALL||tb===ANTI||mState[tb]===FIRE)continue;
    wake(j);type[j]=0;flags[j]=0;life[j]=0;aux[j]=0;vx[j]=0;vy[j]=0;temp[j]=3000;
    setCell(i,FIREM,6000);life[i]=30;stamp[i]=fs;
    antiBlast(x,y);
    for(let k=0;k<8;k++)emit(x,y,0,3);
    return true;
  }
  if(npcs.length){for(const n of npcs){if(Math.abs(n.x-x)<=2&&y>=n.y-n.h-2&&y<=n.y+2){n.hp-=80;setCell(i,FIREM,6000);life[i]=30;antiBlast(x,y);for(let k=0;k<8;k++)emit(x,y,0,3);return true}}}
  return false;
}
