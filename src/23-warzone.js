/* ================= Warzone mode =================
   The battle is fought in a walled arena inside the empty world: AR is its rectangle. */
const AR={x:64,y:64,w:Math.min(1280,W-128),h:Math.min(704,H-128)};
const war={unit:'soldier',on:false,turn:0,idx:[0,0],t:30,phase:'aim',waitT:0,cpu:true,over:'',kinds:[1,3,4,6,2,8],kind:[6,6],think:0,keys:{l:false,r:false}};
const WTEAM=[{name:'Red',col:'#ff5a4e',shirt:'#c8372d',pants:'#4a2a26'},{name:'Blue',col:'#4ea3ff',shirt:'#2a6fc4',pants:'#22324a'}];
function warSoldiers(t){return npcs.filter(n=>n.war&&n.team===t)}
function warAlive(n){return n&&n.state!=='dead'&&n.hp>0&&npcs.includes(n)}
function warActive(){const L=warSoldiers(war.turn).filter(warAlive);if(!L.length)return null;return L[war.idx[war.turn]%L.length]}
function warSurface(x){for(let y=AR.y+2;y<AR.y+AR.h-2;y++){const t=type[y*W+x];if(t&&(mState[t]===SOLID||mState[t]===POWDER||mState[t]===LIQUID))return y}return AR.y+AR.h-3}
function startWarzone(){
  {const p=BIOMES.find(b=>b.id==='plains');AR.x=p?Math.max(64,Math.min(W-64-AR.w,((p.x0+p.x1-AR.w)>>1)&~CM)):64}
  genJob=null;clearAll();pilot.id=0;war.unit='soldier';war.on=true;war.turn=rnd()<0.5?0:1;war.idx=[0,0];war.t=30;war.phase='aim';war.over='';war.waitT=0;war.think=0;
  const base=AR.y+AR.h*0.6,p1=rnd()*6.28,p2=rnd()*6.28,p3=rnd()*6.28,f1=1+rnd()*1.5,f2=3+rnd()*3,f3=8+rnd()*6,mid=rnd()<0.5?1:-1;
  const hgt=x=>{const u=(x-AR.x)/AR.w;let h=base+Math.sin(u*6.283*f1+p1)*AR.h*0.07+Math.sin(u*6.283*f2+p2)*AR.h*0.03+Math.sin(u*6.283*f3+p3)*AR.h*0.008;
    h+=mid*Math.exp(-((u-0.5)*(u-0.5))/0.012)*AR.h*0.16;
    const pad=(c)=>Math.exp(-((u-c)*(u-c))/0.004);const fl=Math.max(pad(0.13),pad(0.87));h=h*(1-fl)+base*fl;return Math.round(h)};
  {const {x,y,w,h}=AR;for(let k=0;k<w;k++){setCell(y*W+x+k,WALL);setCell((y+h-1)*W+x+k,WALL)}for(let k=0;k<h;k++){setCell((y+k)*W+x,WALL);setCell((y+k)*W+x+w-1,WALL)}}
  const tops=new Int32Array(W),wl=Math.round(AR.y+AR.h*0.86);
  for(let x=AR.x+1;x<AR.x+AR.w-1;x++){const top=Math.max(Math.round(AR.y+AR.h*0.25),Math.min(AR.y+AR.h-4,hgt(x)));tops[x]=surfY[x]=top;const dd=3+((rnd()*2)|0);
    for(let y=top;y<AR.y+AR.h-1;y++){const i=y*W+x;setCell(i,y<top+2?TURF:y<top+dd?DIRT:STONE)}}
  for(let y=wl;y<AR.y+AR.h-1;y++)for(let x=AR.x+1;x<AR.x+AR.w-1;x++){const i=y*W+x;if(!type[i])setCell(i,WATER)}
  // bunkers
  const S=Math.max(1,Math.round(AR.w/420));
  for(let t=0;t<2;t++){const cx=Math.round(AR.x+AR.w*(t?0.87:0.13)),gy=tops[cx],bw=14*S,bh=9*S,th=2*S,face=t?-1:1;
    for(let y=gy-bh;y<gy;y++)for(let x=cx-bw;x<=cx+bw;x++){const edge=y<gy-bh+th||x<cx-bw+th||x>cx+bw-th;const slit=(face>0?x>cx+bw-th:x<cx-bw+th)&&y>gy-bh+th+S&&y<gy-bh+th+4*S;const door=(face>0?x<cx-bw+th:x>cx+bw-th)&&y>=gy-5*S;
      const i=y*W+x;if(edge&&!slit&&!door)setCell(i,STONE);else setCell(i,0)}
    for(let k=0;k<3;k++){const sx=cx+face*(bw+8*S+k*7*S),sy=warSurface(sx);for(let y=sy-3*S;y<sy;y++)for(let x=sx;x<sx+3*S;x++)setCell(y*W+x,SAND)}}
  // crates, fuel drums and trees
  for(let k=0;k<6;k++){const x=Math.round(AR.x+AR.w*(0.25+rnd()*0.5)),y=warSurface(x),s=3*S;if(y>=wl-1)continue;
    const kind=k%3;for(let yy=y-s;yy<y;yy++)for(let xx=x;xx<x+s;xx++)setCell(yy*W+xx,kind===0?WOOD:kind===1?GUNP:WOOD)}
  for(let k=0;k<5;k++){const x=Math.round(AR.x+AR.w*(0.2+rnd()*0.6)),y=warSurface(x);if(y<wl-2)setCell((y-1)*W+x,TSEED)}
  // tanks, one per side, parked until you drive them
  {const ob=brush,od=repDir;brush=4;for(let t=0;t<2;t++){const x=Math.round(AR.x+AR.w*(t?0.76:0.24));repDir=t?2:0;placeTank(x,warSurface(x)-2,false,t+1)}brush=ob;repDir=od}
  // soldiers
  for(let t=0;t<2;t++)for(let k=0;k<4;k++){const u=t?0.92-k*0.055:0.08+k*0.055,x=Math.round(AR.x+AR.w*u),y=warSurface(x)-1;
    const before=npcs.length;addNPC(x,y);const n=npcs[before];if(!n)continue;
    n.war=true;n.team=t;n.num=k+1;n.shirt=pkHex(WTEAM[t].shirt);n.pants=pkHex(WTEAM[t].pants);n.dir=t?-1:1;n.hp=100}
  Object.assign(VB,{x0:AR.x,y0:AR.y,x1:AR.x+AR.w,y1:AR.y+AR.h});PX=0;clampView();clearUndo();surfDirty=true;cDirty.fill(1);
  warHud(true);warUpd()}
function warEndTurn(){if(!war.on||war.over)return;mouse.aim=null;war.keys.l=war.keys.r=false;
  war.idx[war.turn]++;war.turn^=1;war.unit='soldier';pilot.id=0;war.t=30;war.phase='aim';war.think=0;warCheck();if(warHuman()&&!war.over)setProj(war.kind[war.turn]);warUpd()}
function warCheck(){const a=warSoldiers(0).filter(warAlive).length,b=warSoldiers(1).filter(warAlive).length;
  if(!a||!b){war.over=!a&&!b?'Draw':(a?'Red':'Blue')+' wins';war.phase='over';mouse.aim=null}return war.over}
function warHuman(){return!(war.cpu&&war.turn===1)}
function warCanAim(){return war.on&&war.unit!=='tank'&&!war.over&&war.phase==='aim'&&warHuman()&&warActive()}
function warPreFire(a){const s=warActive();if(!s)return;let dx=mouse.x-a.x0,dy=mouse.y-a.y0,l=Math.hypot(dx,dy)||1;a.x0=Math.round(a.x0+dx/l*4);a.y0=Math.round(a.y0+dy/l*4)}
function warFired(){if(!war.on||war.over)return;war.phase='fired';war.waitT=3.2;warUpd()}
function warSim(x,y,vx0,vy0,k,tx,ty,me){const q=PROJ[k],rl=q[3]==='rail',m=q[0];let best=1e9;
  for(let s=0;s<500;s++){if(!rl)vy0+=0.06;const sp=Math.hypot(vx0,vy0),dr=rl?1:1-0.0012*sp/Math.sqrt(m);vx0*=dr;vy0*=dr;
    const n=Math.max(1,Math.ceil(sp/2));for(let j=0;j<n;j++){x+=vx0/n;y+=vy0/n;const xi=x|0,yi=y|0;if(xi<1||xi>=W-1||yi>=H-1||yi<2)return 1e6;
      const d=Math.hypot(x-tx,y-ty);if(d<best)best=d;
      for(const o of me)if(Math.abs(o.x-x)<2&&y>o.y-o.h&&y<o.y+1)return best+60;
      const t=type[yi*W+xi];if(t&&mState[t]!==GAS&&mState[t]!==FIRE&&!(mState[t]===LIQUID))return d+(d<4?0:d*0.2)}}
  return best}
function warCpu(){const s=warActive();if(!s){warEndTurn();return}
  const foes=warSoldiers(0).filter(warAlive);if(!foes.length){warCheck();warUpd();return}
  let tg=foes[0],bd=1e9;for(const f of foes){const d=Math.abs(f.x-s.x);if(d<bd){bd=d;tg=f}}
  const x0=s.x,y0=s.y-s.h*0.6,tx=tg.x,ty=tg.y-2,me=warSoldiers(1).filter(warAlive);let best={c:1e9};
  for(const k of [6,3]){const mx=PROJ[k][3]==='mortar'?10:14;
    for(let a=-177;a<=-3;a+=3){const an=a*Math.PI/180,cx=Math.cos(an),cy=Math.sin(an);
      for(let sp=3;sp<=mx;sp+=0.75){const c=warSim(x0+cx*4,y0+cy*4,cx*sp,cy*sp,k,tx,ty,me);if(c<best.c)best={c,k,an,sp}}}}
  if(best.c>=1e9)best={c:1e9,k:6,an:tg.x<s.x?-2.6:-0.5,sp:9};
  else{const b0=best,mx=PROJ[b0.k][3]==='mortar'?10:14;for(let da=-0.03;da<=0.03;da+=0.005)for(let ds=-0.4;ds<=0.4;ds+=0.08){const an=b0.an+da,sp=Math.min(mx,b0.sp+ds),cx=Math.cos(an),cy=Math.sin(an);const c=warSim(x0+cx*4,y0+cy*4,cx*sp,cy*sp,b0.k,tx,ty,me);if(c<best.c)best={c,k:b0.k,an,sp}}}
  const err=(rnd()-0.5)*0.03,an=best.an+err,sp=best.sp*(1+(rnd()-0.5)*0.02);
  s.dir=Math.cos(an)<0?-1:1;fireShot(Math.round(x0+Math.cos(an)*4),Math.round(y0+Math.sin(an)*4),Math.cos(an)*sp,Math.sin(an)*sp,best.k);
  war.kind[1]=best.k;warFired()}
function warTick(dt){if(!war.on)return;const sec=running?Math.min(0.1,dt/1000)*Math.max(1,speed):0;
  if(war.over){warUpd();return}
  if(war.phase==='aim'){
    if(warCheck()){warUpd();return}
    if(!warActive()){warEndTurn();return}
    if(!warHuman()){war.think+=sec;if(war.think>1.2){warCpu()}}
    else{war.t-=sec;if(war.t<=0)warEndTurn()}}
  else if(war.phase==='fired'){war.waitT-=sec;if(war.waitT<=0){if(!warCheck())warEndTurn()}}
  if((statT&7)===0)warUpd()}
function warMove(n){if(!war.on||war.unit==='tank'||war.over||war.phase!=='aim'||!warHuman()||n!==warActive())return 0;
  if(war.keys.l&&!war.keys.r){n.dir=-1;return 1}if(war.keys.r&&!war.keys.l){n.dir=1;return 1}return 0}
function drawWar(ctx){const act=war.phase==='aim'&&!war.over?warActive():null;
  for(const n of npcs){if(!n.war||!warAlive(n))continue;const x=(n.x)*SCX,y=(n.y-n.h-3)*SCY,w=8*SCX;
    ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(x-w/2,y,w,1.4*SCY);ctx.fillStyle=WTEAM[n.team].col;ctx.fillRect(x-w/2,y,w*Math.max(0,Math.min(1,n.hp/100)),1.4*SCY);
    if(n===act){const b=Math.sin(performance.now()/180)*1.2,ty=y-(4+b)*SCY;ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(x-2*SCX,ty);ctx.lineTo(x+2*SCX,ty);ctx.lineTo(x,ty+2.6*SCY);ctx.closePath();ctx.fill()}}}
let warEl=null;
function warHud(show){
  if(!warEl){const st=document.createElement('style');st.textContent=`
#warHud{position:fixed;left:50%;transform:translateX(-50%);z-index:5;display:none;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--border);border-radius:var(--r);background:var(--surface);color:var(--text);font-size:13px;line-height:1.3;width:min(800px,calc(100vw - 16px))}
#warHud.show{display:flex}
#warHud .wr{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}
#warHud .tm{display:flex;align-items:center;gap:8px;min-width:120px}#warHud .tm.b{justify-content:flex-end}
#warHud .tm b{font-weight:600}#warHud .tm>span:not([class]){font:400 12px var(--f-mono);color:var(--muted)}
#warHud .dot{width:8px;height:8px;border-radius:var(--r-sm)}
#warHud .hp{width:72px;height:4px;background:var(--border);overflow:hidden}#warHud .hp i{display:block;height:100%}
#warHud .mid{text-align:center;font-weight:600}#warHud .mid small{display:block;font-weight:400;color:var(--muted);font-size:12px}
#warHud .ws{display:flex;gap:4px;flex-wrap:wrap}
#warHud button{height:28px;padding:0 9px;background:var(--raised);color:var(--text);border:1px solid var(--border);border-radius:var(--r);font:500 12.5px/1 var(--f-sans);transition:background-color var(--d-fast) var(--ease),transform var(--d-fast) var(--ease)}
#warHud button:hover{background:var(--hover)}#warHud button:active{transform:scale(var(--press))}#warHud button.on{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}#warHud button:disabled{opacity:.4}
#warHud .win{font-size:16px;font-weight:600;text-align:center}
#warHud .hint{margin:0;max-width:none;color:var(--muted);font-size:12px;text-align:center}`;document.head.appendChild(st);
    warEl=document.createElement('div');warEl.id='warHud';warEl.setAttribute('role','region');warEl.setAttribute('aria-label','Warzone');document.body.appendChild(warEl);
    warEl.innerHTML=`<div class="wr"><div class="tm"><span class="dot" style="background:${WTEAM[0].col}"></span><b>Red</b><span class="hp"><i id="wb0" style="background:${WTEAM[0].col}"></i></span><span id="wn0"></span></div>
<div class="mid" id="wmid"></div>
<div class="tm b"><span id="wn1"></span><span class="hp"><i id="wb1" style="background:${WTEAM[1].col}"></i></span><b>Blue</b><span class="dot" style="background:${WTEAM[1].col}"></span></div></div>
<div class="win" id="wwin" hidden></div>
<div class="wr"><div class="ws" id="wws"></div><div class="ws"><button id="wtank">Drive tank</button><button id="wend">End turn</button><button id="wcpu"></button><button id="wnew">New battle</button></div></div>
<div class="hint" id="whint">A / D walk · W jump · hold the mouse to aim at the cursor (farther is stronger), release to fire · Enter ends the turn · Alt+drag builds</div>`;
    const ws=warEl.querySelector('#wws');for(const k of war.kinds){const b=document.createElement('button');b.dataset.k=k;b.textContent=PROJ[k][1].replace(' round','').replace(' shell','').replace(' slug','');b.addEventListener('click',()=>{war.kind[war.turn]=k;setProj(k);warUpd()});ws.appendChild(b)}
    warEl.querySelector('#wend').addEventListener('click',warEndTurn);warEl.querySelector('#wtank').addEventListener('click',()=>{if(war.over||war.phase!=='aim'||!warHuman())return;if(war.unit==='tank'){war.unit='soldier';pilot.id=0}else{const inf=pilot.info[war.turn+1];if(inf&&inf.alive&&frame-inf.f<5){war.unit='tank';pilot.id=war.turn+1;pilot.elev=8}}warUpd()});warEl.querySelector('#wnew').addEventListener('click',startWarzone);
    warEl.querySelector('#wcpu').addEventListener('click',()=>{war.cpu=!war.cpu;war.think=0;warUpd()})}
  warEl.classList.toggle('show',!!show);if(show){const hb=document.querySelector('header');warEl.style.top=((hb?hb.getBoundingClientRect().bottom:60)+10)+'px'}}
function warUpd(){if(!warEl||!war.on)return;
  for(let t=0;t<2;t++){const L=warSoldiers(t),al=L.filter(warAlive);let hp=0;for(const n of al)hp+=Math.max(0,n.hp);
    warEl.querySelector('#wb'+t).style.width=Math.round(100*hp/400)+'%';warEl.querySelector('#wn'+t).textContent=al.length}
  const s=warActive(),T=WTEAM[war.turn];
  warEl.querySelector('#wmid').innerHTML=war.over?'Battle over':`<span style="color:${T.col}">${T.name}</span> · ${war.unit==='tank'?'Tank':'Soldier '+(s?s.num:'-')}<small>${!warHuman()?'Computer is aiming…':war.phase==='aim'?Math.max(0,Math.ceil(war.t))+'s left':'Shot away…'}</small>`;
  const wn=warEl.querySelector('#wwin');wn.hidden=!war.over;if(war.over)wn.textContent=war.over;
  warEl.querySelector('#wcpu').textContent=war.cpu?'Blue: computer':'Blue: player 2';
  warEl.querySelectorAll('#wws button').forEach(b=>b.classList.toggle('on',+b.dataset.k===war.kind[war.turn]));
  warEl.querySelector('#wend').disabled=!!war.over;const tb=warEl.querySelector('#wtank');tb.classList.toggle('on',war.unit==='tank');tb.textContent=war.unit==='tank'?'Back to soldier':'Drive tank';
  warEl.querySelector('#whint').textContent=war.unit==='tank'?'← → drive · ↑ ↓ raise or lower the gun · F fires (ends the turn) · Enter ends the turn':'A / D walk · W jump · hold the mouse to aim at the cursor (farther is stronger), release to fire · Enter ends the turn · Alt+drag builds'}
/* seed: only when a new world is wanted on the way back */
function setMode(m,seed){askOff();document.body.classList.toggle('war',m==='war');pilot.id=0;document.querySelectorAll('#modeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.mode===m));
  if(m==='war'){startWarzone();selectTool('launch');setProj(war.kind[war.turn])}else{war.on=false;warHud(false);Object.assign(VB,{x0:0,y0:0,x1:W,y1:H});newWorld(seed||(arguments.length>1?undefined:worldSeed))}}
document.querySelectorAll('#modeSeg button').forEach(b=>b.addEventListener('click',()=>{const m=b.dataset.mode;if((m==='war')===war.on)return;
  if(askTwice(b,'Click again to switch',m==='war'?'The battlefield replaces your world. The same world is built again when you come back, without your changes.':'The battle ends and your world is built again, without your changes.'))setMode(m)}));
document.addEventListener('keydown',e=>{if(!war.on||pilotOn()||(e.target.matches&&e.target.matches('input,textarea,select'))||e.ctrlKey||e.metaKey)return;const k=e.key;
  if(k==='a'||k==='A'||k==='ArrowLeft'){war.keys.l=true;e.preventDefault();e.stopImmediatePropagation()}
  else if(k==='d'||k==='D'||k==='ArrowRight'){war.keys.r=true;e.preventDefault();e.stopImmediatePropagation()}
  else if(k==='w'||k==='W'||k==='ArrowUp'){e.preventDefault();e.stopImmediatePropagation();const s=warCanAim()?warActive():null;if(s&&s.grounded&&!e.repeat){s.vy=-2.3;s.vx=s.dir*0.9}}
  else if(k==='Enter'&&warHuman()&&!war.over){warEndTurn()}},true);
document.addEventListener('keyup',e=>{const k=e.key;if(k==='a'||k==='A'||k==='ArrowLeft')war.keys.l=false;if(k==='d'||k==='D'||k==='ArrowRight')war.keys.r=false},true);
window.addEventListener('resize',()=>{if(war.on)warHud(true)});
