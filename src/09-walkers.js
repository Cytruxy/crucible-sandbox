/* ================= NPCs (walkers) ================= */
const npcs=[];
const SHIRTS=['#d9433a','#2f7fd0','#e8c23a','#8c52b8','#1aa58f','#e57a22','#e8ecef','#3fae5a','#2b3a55','#b8344f','#5d6d7e','#c9a27a'],
 SKINS=['#f1c27d','#e0ac69','#c68642','#8d5524','#ffdbac','#a86b3c','#f5d0b0'],
 HAIRS=['#2b1d14','#4a2f1b','#7a4a26','#c9a15a','#141414','#8c3a1c','#d8d0c0','#5b4636'],
 PANTS=['#2e3b55','#3d3d42','#5a4632','#1f2a3a','#6b6f78','#46523a','#40618a'],
 SHOES=['#1c1c1e','#3b2a1e','#e6e6e6','#5a3a24'];
const pkHex=h=>pack(...hexRGB(h)),pickOne=a=>a[(rnd()*a.length)|0];
const NPC_GRAY=pack(72,72,76),NPC_CHAR=pack(32,28,26),NPC_BLACK=pack(10,10,12),NPC_BUBBLE=pack(200,230,255),NPC_GREEN=pack(140,255,120);
function addNPC(x,y){
  if(npcs.length>=80)return;
  npcs.push({x:x+0.5,y,vx:0,vy:0,dir:rnd()<0.5?1:-1,hp:100,burn:0,breath:300,rad:0,shock:0,air:true,heal:0,
    h:8+((rnd()*3)|0),spd:0.2+rnd()*0.14,state:'walk',ang:0,spin:0,downT:0,idleT:0,fleeT:0,deadT:0,anim:rnd()*8,
    lvx:0,lvy:0,cold:0,cough:0,char:0,hot:22,dangerN:0,wet:0,grounded:false,longHair:rnd()<0.35,
    skin:pkHex(pickOne(SKINS)),hair:pkHex(pickOne(HAIRS)),shirt:pkHex(pickOne(SHIRTS)),pants:pkHex(pickOne(PANTS)),shoe:pkHex(pickOne(SHOES))});
}
function blocks(x,y){if(x<0||x>=W||y>=H)return true;if(y<0)return false;const t=type[y*W+x];if(t===0)return false;const s=mState[t];return s===SOLID||s===SPECIAL||s===POWDER}
function liquidAt(x,y){if(x<0||x>=W||y<0||y>=H)return false;return mState[type[y*W+x]]===LIQUID}
function npcClear(x,feet,h){for(let yy=feet;yy>feet-h;yy--)if(blocks(x,yy))return false;return true}
function npcDrop(x,fy){let d=0;for(let yy=fy+1;yy<=fy+14;yy++){if(yy>=H||blocks(x,yy)||liquidAt(x,yy))return d;d++}return d}
// looks around for danger; sets n.dangerN and returns the side it is on (+ right, - left)
function npcSense(n,cx,fy){
  let s=0,c=0;const top=fy-n.h-1;
  for(let dx=-10;dx<=10;dx+=2){const xx=cx+dx;if(xx<0||xx>=W)continue;
    for(let yy=top;yy<=fy+2;yy+=2){if(yy<0||yy>=H)continue;const j=yy*W+xx,t=type[j],T=temp[j];
      if(t===0){if(T>150){s+=(dx>=0?1:-1)/(1+Math.abs(dx)*0.3);c++}continue}
      if(t===FIREM||(flags[j]&BURN)||T>120||T<-60||mAcid[t]||mToxic[t]>0.2){s+=(dx>=0?1:-1)/(1+Math.abs(dx)*0.3);c++}
    }}
  n.dangerN=c;return s;
}
function npcImpact(n,v,upright){
  if(n.state==='dead')return;
  if(upright){if(v>4.2)n.hp-=(v-4.2)*14;if(v>3.6){n.state='down';n.downT=30+((rnd()*30)|0);n.ang=(n.dir||1)*0.3}}
  else{if(v>3.8)n.hp-=(v-3.8)*12;n.state='down';n.downT=50+((rnd()*70)|0)}
}
function updNPCs(){
  for(let k=npcs.length-1;k>=0;k--){
    const n=npcs[k],h=n.h;
    let cx=n.x|0,fy=Math.round(n.y);
    if(fy>=H-1){n.y=fy=H-2}
    const alive=n.state!=='dead';
    // surroundings
    const chestY=fy-((h*0.5)|0),headY=fy-h+2;
    const lc=(cx>=0&&cx<W&&chestY>=0&&chestY<H)?type[chestY*W+cx]:0;
    const chestWet=mState[lc]===LIQUID,headWet=liquidAt(cx,headY),feetWet=liquidAt(cx,fy);
    const dLiq=chestWet?mDen[lc]:0;
    const grounded=!chestWet&&(blocks(cx,fy+1)||blocks(cx-1,fy+1)||blocks(cx+1,fy+1));
    n.grounded=grounded;n.wet=chestWet?2:feetWet?1:0;
    // a hard shove (blast, wind) turns them into a tumbling ragdoll
    const kx=n.vx-(n.lvx||0),ky=n.vy-(n.lvy||0),kick=kx*kx+ky*ky;
    if((kick>0.8||Math.abs(n.vx)>1.1)&&n.state!=='air'&&n.state!=='dead'){n.state='air';n.spin=(n.vx>=0?1:-1)*(0.12+rnd()*0.2)}
    if(n.state==='dead'&&kick>0.8)n.spin=(n.vx>=0?1:-1)*0.15;
    n.air=false;
    // vertical forces
    if(chestWet){const buoy=(dLiq-1)*0.25;n.vy=n.vy*0.86+0.05-buoy-(alive&&n.state!=='air'&&(headWet||n.breath<300)?0.075:0);n.vx*=0.92}
    else if(!grounded)n.vy+=0.22;
    if(n.vy>6)n.vy=6;if(n.vy<-6)n.vy=-6;
    // being pushed along by moving powder or liquid
    if(chestY>=0&&chestY<H&&cx>=0&&cx<W){const j=chestY*W+cx;if(vx[j]||vy[j]){n.vx+=vx[j]*0.04;n.vy+=vy[j]*0.04}}
    // behaviour
    const upright=n.state==='walk'||n.state==='idle'||n.state==='flee';
    if(upright){
      if(((frame+k)&3)===0){const d=npcSense(n,cx,fy);if(n.dangerN>0){if(n.state!=='flee')n.dir=d>0?-1:1;n.state='flee';n.fleeT=90}}
      if(n.burn>0){n.state='flee';n.fleeT=Math.max(n.fleeT,30);if(rnd()<0.02)n.dir=-n.dir;
        if(grounded&&rnd()<0.004){n.state='down';n.downT=40;n.burn=Math.max(0,n.burn-50)}}
      if(n.state==='flee'&&--n.fleeT<=0)n.state='walk';
      if(n.state==='walk'&&!chestWet&&grounded&&rnd()<0.004){n.state='idle';n.idleT=40+((rnd()*140)|0)}
      if(n.state==='idle'){if(--n.idleT<=0)n.state='walk';if(rnd()<0.012)n.dir=-n.dir}
      let mult=n.state==='flee'?2.1:n.state==='idle'?0:1;
      if(n.war){mult=warMove(n);n.state='walk';n.fleeT=0}
      if(n.hp<35)mult*=0.6;if(n.cold>0)mult*=0.55;if(n.cough>0)mult*=0.5;if(feetWet&&!chestWet)mult*=0.6;if(chestWet)mult*=0.7;
      if(n.state==='walk'&&n.cough>0&&rnd()<0.05)mult=0;
      const target=n.dir*n.spd*mult;
      if(grounded)n.vx+=(target-n.vx)*0.14;else if(chestWet)n.vx+=(target-n.vx)*0.06;
      if(n.state==='walk'&&rnd()<0.0015)n.dir=-n.dir;
      // look before stepping off a ledge; jump small gaps
      if(grounded&&mult>0){const ax=cx+n.dir*2;if(ax>0&&ax<W-1){const d=npcDrop(ax,fy);
        if(d>=(n.state==='flee'?12:6)){let land=0;for(const s of [4,5,6]){const lx=cx+n.dir*s;if(lx>0&&lx<W-1&&npcDrop(lx,fy)<=1&&npcClear(lx,fy,h)){land=s;break}}
          if(land&&npcClear(cx,fy-3,h)){n.vy=-1.5;n.vx=n.dir*0.6}else{n.dir=-n.dir;n.vx*=0.3}}}}
      n.anim+=Math.abs(n.vx)*1.25+(chestWet?0.12:0);
      // swimmers lean into the stroke
      const ta=chestWet?n.dir*0.9:0;n.ang+=(ta-n.ang)*0.15;
    }else if(n.state==='air'){
      n.ang+=n.spin;if(grounded&&Math.abs(n.vy)<0.3&&Math.abs(n.vx)<0.5){n.state='down';n.downT=50+((rnd()*70)|0)}
      if(chestWet&&Math.abs(n.vx)<0.4&&Math.abs(n.vy)<0.5){n.state='walk';}
    }else if(n.state==='dead'&&!grounded&&!chestWet){n.ang+=n.spin
    }else if(n.state==='down'||n.state==='dead'){
      if(grounded)n.vx*=0.8;
      const a=((n.ang%6.2832)+6.2832)%6.2832;const tgt=a<3.1416?1.5708:4.7124;n.ang=a+(tgt-a)*0.2;
      if(n.state==='down'&&--n.downT<=0)n.state='getup';
      if(chestWet&&n.state==='down'){n.state='getup'}
    }else if(n.state==='getup'){
      const a=((n.ang+3.1416)%6.2832+6.2832)%6.2832-3.1416;n.ang=a*0.8;n.vx*=0.7;
      if(Math.abs(n.ang)<0.08){n.ang=0;n.state='walk';if(n.burn>0)n.state='flee'}
    }
    // horizontal movement
    const nx=n.x+n.vx,ncx=nx|0;
    if(ncx!==cx){
      if(upright){
        let ob=0;for(let yy=fy;yy>fy-h;yy--){if(blocks(ncx,yy))ob=fy-yy+1}
        if(ob===0)n.x=nx;
        else if(ob<=2&&(grounded||chestWet)&&npcClear(ncx,fy-ob,h)&&npcClear(cx,fy-ob,h)){n.x=nx;n.y-=ob}
        else if(ob<=4&&(grounded||chestWet)&&npcClear(cx,fy-ob,h)){n.vy=chestWet?-1.1:-1.55-ob*0.08}
        else if(n.state==='flee')n.vx=0;
        else{n.dir=-n.dir;n.vx*=-0.25}
      }else{if(blocks(ncx,fy)||blocks(ncx,fy-1))n.vx*=-0.35;else n.x=nx}
    }else n.x=nx;
    if(n.x<1){n.x=1;n.dir=1;n.vx=Math.abs(n.vx)*0.3}if(n.x>W-2){n.x=W-2;n.dir=-1;n.vx=-Math.abs(n.vx)*0.3}
    // vertical movement
    cx=n.x|0;
    const tall=(n.state==='walk'||n.state==='idle'||n.state==='flee')?h:2;
    if(n.vy>0){const ty=n.y+n.vy;let yy=Math.round(n.y);const tgt=Math.round(ty);let landed=false;
      while(yy<tgt){if(blocks(cx,yy+1)){landed=true;break}yy++}
      if(landed){const v=Math.hypot(n.vy,n.vx*0.5);npcImpact(n,v,tall>2&&n.state!=='air');n.y=yy;n.vy=0}else n.y=ty;
    }else if(n.vy<0){const ty=n.y+n.vy;if(blocks(cx,Math.round(ty)-tall+1)){n.vy=0}else n.y=ty}
    fy=Math.round(n.y);if(fy>=H-1){n.y=H-2;fy=H-2}
    if(n.vy>=0&&blocks(cx,fy+1))n.y=fy;
    // buried under powder: climb out if there is room, otherwise get crushed
    if(tall>2){if(blocks(cx,fy-1)||blocks(cx,fy-((h*0.5)|0))){if(!blocks(cx,fy-h))n.y-=1;else if(alive)n.hp-=0.5}}
    else if(blocks(cx,fy)){if(!blocks(cx,fy-1))n.y-=1;else if(alive)n.hp-=0.4}
    // environment
    let maxT=-300,minT=300,acid=0,tox=0,el=0,fire=0,heal=0;
    const top=fy-(tall>2?h-1:1);
    for(let yy=top;yy<=fy;yy+=2)for(let xx=cx-1;xx<=cx+1;xx++){if(xx<0||xx>=W||yy<0||yy>=H)continue;const j=yy*W+xx,t=type[j],T=temp[j];
      if(T>maxT)maxT=T;if(T<minT)minT=T;if(mAcid[t])acid++;if(mToxic[t])tox+=mToxic[t];if(elec[j])el++;if(t===FIREM||(flags[j]&BURN))fire++;if(mHeal[t])heal=1}
    n.hot=maxT;
    if(alive){
      if(maxT>55)n.hp-=(maxT-55)*0.012;
      if(minT<5)n.cold=30;if(minT<-15)n.hp-=(-15-minT)*0.01;
      if(acid)n.hp-=acid*1.2;if(tox){n.hp-=tox*0.25;if(tox>0.05)n.cough=20}
      if(el){n.hp-=el*4;n.shock=6;if(el>2&&upright){n.state='down';n.downT=30}}
      if(heal&&n.hp<100)n.hp+=1.5;
      if(headWet){if(--n.breath<0){n.hp-=0.3;n.breath=0}}else n.breath=Math.min(300,n.breath+3);
    }
    if(maxT>260&&rnd()<0.2)n.burn=120;
    if(fire&&rnd()<0.3)n.burn=Math.max(n.burn,90);
    if(n.burn>0){
      n.burn--;n.char=Math.min(1,n.char+0.004);if(alive)n.hp-=0.32;
      if(chestWet||(feetWet&&rnd()<0.3))n.burn=0;
      if(rnd()<0.5){const j=(fy-(tall>2?h:2))*W+cx+((rnd()*3)|0)-1;if(j>=0&&j<N&&type[j]===0){setCell(j,FIREM);life[j]=12}}
      const j2=(fy-(tall>2?(h>>1):1))*W+cx;if(j2>=0&&j2<N)temp[j2]=Math.max(temp[j2],320);
    }
    n.lvx=n.vx;n.lvy=n.vy;
    if(n.shock>0)n.shock--;if(n.rad>0)n.rad--;if(n.cold>0)n.cold--;if(n.cough>0)n.cough--;
    // death: the body goes limp and lies there, then crumbles to ash or dust
    if(alive&&n.hp<=0){n.state='dead';n.deadT=0;n.hp=0;n.vx*=0.5;if(!n.spin)n.spin=n.dir*0.1;if(Math.abs(n.ang)<0.05)n.ang=(rnd()<0.5?-1:1)*0.2}
    if(n.state==='dead'){
      n.deadT++;const burnt=n.char>0.3||n.burn>0||maxT>200;
      if(n.deadT>(burnt?150:300)){
        npcs.splice(k,1);const half=h>>1;
        for(let xx=cx-half;xx<=cx+half;xx++)for(let yy=fy-1;yy<=fy;yy++){if(xx<0||xx>=W||yy<0||yy>=H)continue;const j=yy*W+xx;
          if(type[j]===0&&rnd()<0.75){setCell(j,burnt?ASH:DUST);temp[j]=Math.min(Math.max(maxT,AMB),400)}}
      }
    }
  }
}
