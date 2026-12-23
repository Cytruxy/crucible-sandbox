/* ================= Digging =================
   Soft ground goes at once, hard rock and metal take longer, Wall and Bedrock never give.
   A few pieces fly off as loose rubble. minedTally counts what was dug out, by material name. */
const minedTally=new Map(),digP=new Float32Array(MAXM);let digMsgT=0;
function digChance(t){let p=digP[t];if(p)return p;const h=mHard[t];p=h>=1e5||mState[t]===SPECIAL?-1:h<=3?1:Math.min(1,6*Math.pow(h,-1.45));digP[t]=p;return p}
/* digAt(x,y) is the create-mode tool with the brush size. A miner passes o:
     r radius, pw power (1 = the plain tool), max hardest cell the tool can bite, by the unit that digs, chip share that flies off loose
   Every kind of cell that was dug is reported with hook('mined',name,count,x,y,by). digAt.hard is the type that was too hard, or 0. */
const digGot=new Map();
function digAt(cx,cy,o){
  const r=o?o.r:brush-1,r2=(r+0.5)*(r+0.5),R=Math.ceil(r),pw=o&&o.pw||1,max=o&&o.max||Infinity,by=o&&o.by,chip=o&&o.chip!==undefined?o.chip:0.05;let n=0;digGot.clear();digAt.hard=0;
  for(let dy=-R;dy<=R;dy++){const y=cy+dy;if(y<1||y>=H-1)continue;
    for(let dx=-R;dx<=R;dx++){const x=cx+dx;if(x<1||x>=W-1||dx*dx+dy*dy>r2)continue;
      const i=y*W+x,t=type[i];if(t===0)continue;const st=mState[t];
      if(st===LIQUID||st===GAS||st===FIRE)continue;
      const loose=st===POWDER||(flags[i]&LOOSE);if(!loose&&mHard[t]>max){digAt.hard=t;continue}
      const p=digChance(t)*pw;if(p<0||(!loose&&p<1&&rnd()>p))continue;
      if(mVeh[t])vHole(i);
      wake(i);
      if(!loose&&chip>0&&rnd()<chip){flags[i]|=LOOSE;vx[i]=(rnd()-0.5)*3.2;vy[i]=-0.8-rnd()*1.8;continue} // a chip flies off
      type[i]=0;flags[i]=0;life[i]=0;aux[i]=0;store[i]=0;vx[i]=0;vy[i]=0;elec[i]=0;pil[i]=0;vAtt[i]=0;
      minedTally.set(t,(minedTally.get(t)||0)+1);digGot.set(t,(digGot.get(t)||0)+1);n++;
    }}
  if(n){for(const [t,k] of digGot)hook('mined',M[t].name,k,cx,cy,by);if(!by)say(digText())}
  return n;
}
/* the two commonest things first, then metals and gems */
function digText(){
  if(!minedTally.size)return'Nothing mined yet';
  const L=[...minedTally].sort((a,b)=>b[1]-a[1]),rare=t=>M[t].el||t===DIAMOND||t===RUBY||t===EMERALD||t===COAL||t===CRYB||t===CRYV||t===CRYG;
  const pick=[...L.filter(e=>!rare(e[0])).slice(0,2),...L.filter(e=>rare(e[0])).slice(0,5)];
  return'Mined: '+pick.map(([t,k])=>`${k.toLocaleString()} ${M[t].name.toLowerCase()}`).join(' · ');
}
