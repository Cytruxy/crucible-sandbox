/* ================= Input & tools ================= */
const mouse={fire:false,alt:false,x:0,y:0,px:0,py:0,in:false,down:false,btn:0,dx:0,dy:0,started:false};
let brush=4,overwrite=false,repDir=0,repDel=1,placeMode='auto',sel={kind:'mat',id:SAND};
const TOOLS=[['dig','Dig'],['pilot','Drive vehicle'],['aircannon','Air cannon'],['boulder','Boulder'],['launch','Launcher'],['tank','Battle tank'],['tank2','Fast tank'],['trackset','Race track'],['car','Ready-made car'],['sport','Sports car'],['erase','Eraser'],['heat','Heat'],['cool','Cool'],['wind','Wind'],['spark','Spark'],['npc','Walker'],['sentry','Sentry turret'],['mech','Mech'],['kaiju','Kaiju'],['neutron','Neutrons'],['gamma','Gamma rays'],['ignite','Lighter']];
const TOOLINFO={dig:'Hold and drag to dig. Soil, sand and snow go at once, stone takes a moment, granite, basalt and metals take longer, and walls and bedrock never give. Tunnels stay open. The bottom bar counts what you mined.',sentry:'Click to set down a sentry turret. It picks out the nearest kaiju or walker on its own and fires the projectile chosen in the top bar (any of the launcher weapons), aiming for gravity and air drag. Click a sentry with this tool to take it over: it then aims at the pointer and fires while you hold the button. Esc or right-click lets go.',mech:'Click to drop a walking battle mech with a minigun arm, a shoulder rocket pod and jump jets. On its own it hunts kaijus. Click one with this tool (or Drive vehicle) to pilot it: A and D walk, W fires the jets, aim with the mouse and hold to shoot, F launches rockets.',kaiju:'Click to unleash a giant kaiju, an original monster with a horned head and an armoured back. It smashes through anything but walls, stomps, breathes fire at machines and walkers, and takes a lot of firepower to bring down. The brush size sets how big it is. Click it with this tool to control it yourself.',pilot:'Click any vehicle to drive it yourself. Left and right arrows drive, up and down raise or lower its gun, F fires, Esc lets go. A tank you place is yours to drive straight away. Zoom in and the view follows you.',aircannon:'Click where the back of the cannon should go: a hard metal barrel with a battery-powered compressor, a burst valve and a boulder inside. The compressor builds pressure until the valve bursts at about 7 atmospheres and the blast fires the boulder out of the barrel the way the arrow points. The brush size sets how big it is.',boulder:'Click to drop a round boulder, as big as the brush. It moves as one solid piece: it falls, rolls and gets shoved by pressure and blasts.',tank2:'Click to drop a fast tank: a lower turret, a longer gun and a turbocharged engine, so it is much quicker than the battle tank. Fuelled and driving the way the arrow points; its cannon fires while the engine runs.',tank:'Click to drop an armoured tank on tracks with its bottom at the pointer, fuelled and driving the way the arrow points. Its cannon fires an explosive shell forward about every second and a half while the engine runs. The brush size sets how big it is.',launch:'Ballistics: press where the shot starts and drag toward the target. A longer drag fires faster, and the dashed line shows the path. Pick the projectile in the top bar: light, medium or heavy rounds that punch through things, a mortar shell that arcs high and explodes, a salvo of six rockets that burn and leave smoke, a 20 mm autocannon or minigun that keeps firing toward the pointer while you hold the button, or a railgun slug that flies dead straight and goes through almost anything. Gravity and air drag bend its path. It slows in water and sand, punches through soft materials, chips through stone, and stops or bounces off hard metals. The bottom bar reports how far it got.',trackset:'Click to build a toy race track starting at the pointer: a start platform with a sports car on it, a steep drop, a strip of boosters, a jump ramp and a landing run. The brush size sets how big it is.',sport:'Click to drop a low red sports car with a big rear engine, already fuelled. It is much faster than the ready-made car and drives the way the arrow points. The brush size sets how big it is.',car:'Click to drop a finished, fuelled car with its bottom at the pointer. It drives the way the arrow points (left or right). The brush size sets how big it is. Build onto it with any solid blocks.',erase:'Removes material and walkers. Right drag also erases.',heat:'Warms everything under the brush.',cool:'Chills everything under the brush.',wind:'Drag to push powders, liquids, gases and walkers.',
 spark:'Sends current into conductors such as wire, metals, salt water and noble gases. Lights flammable things.',npc:'Drops little walkers that wander, swim, climb small steps and get hurt by heat, cold, acid, poison gas, radiation, current and big falls.',
 neutron:'Fires neutrons. They split uranium and plutonium, which release more neutrons. Boron, cadmium and gadolinium soak them up; water and graphite slow them down.',gamma:'Fires gamma rays. Dense materials such as lead stop them; they heat what they hit and hurt walkers.',ignite:'Sets flammable things alight.'};
function worldFromEvent(e){const r=cv.getBoundingClientRect();return[VX+(e.clientX-r.left)/PX,VY+(e.clientY-r.top)/PX]}
function cellFromEvent(e){const w=worldFromEvent(e);return[Math.floor(w[0]),Math.floor(w[1])]}
cv.addEventListener('contextmenu',e=>e.preventDefault());
const touches=new Map();let pan=null,pinch=null;
function pinchState(){const a=[...touches.values()];const r=cv.getBoundingClientRect();const mx=(a[0].x+a[1].x)/2,my=(a[0].y+a[1].y)/2;return{d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1,wx:VX+(mx-r.left)/PX,wy:VY+(my-r.top)/PX,mx,my}}
cv.addEventListener('pointerdown',e=>{
  cv.setPointerCapture(e.pointerId);e.preventDefault();
  if(e.pointerType==='touch'){touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2){mouse.down=false;pinch=pinchState();pinch.z=PX;return}if(touches.size>2)return}
  if(e.button===1){pan={x:e.clientX,y:e.clientY,vx:VX,vy:VY};cv.style.cursor='grabbing';return}
  if(ctrlU&&!e.altKey&&!e.shiftKey&&(e.button===0||e.button===2)){const [x,y]=cellFromEvent(e);mouse.x=mouse.px=x;mouse.y=mouse.py=y;mouse.in=true;mouse.down=false;
    if(e.button===2){if(UK[ctrlU.kind].alt){mouse.alt=true;return}uRelease();return}const u=uNear(x,y);
    if(u&&u!==ctrlU&&sel.kind==='tool'&&(sel.tool==='pilot'||UK[sel.tool])&&UK[u.kind].seat!==false){uClaim(u);return}mouse.fire=true;return}
  if(war.on&&e.button===0&&!e.altKey){const [x,y]=cellFromEvent(e);mouse.x=mouse.px=x;mouse.y=mouse.py=y;const s=warCanAim()?warActive():null;if(s){mouse.aim={x0:Math.round(s.x),y0:Math.round(s.y-s.h*0.6)};mouse.in=true}mouse.down=false;return}
  pushUndo();const [x,y]=cellFromEvent(e);mouse.x=mouse.px=x;mouse.y=mouse.py=y;
  if(sel.kind==='tool'&&sel.tool==='launch'&&e.button===0){mouse.aim={x0:x,y0:y};mouse.down=false;mouse.in=true;return}
  if(e.shiftKey&&(e.button===0||e.button===2)){mouse.line={x0:x,y0:y};mouse.lineBtn=e.button;mouse.down=false;mouse.in=true;return}
  mouse.down=true;mouse.btn=e.button;mouse.in=true;mouse.started=true});
cv.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'&&touches.has(e.pointerId)){touches.get(e.pointerId).x=e.clientX;touches.get(e.pointerId).y=e.clientY;
    if(pinch&&touches.size===2){const r=cv.getBoundingClientRect(),q=pinchState();PX=Math.max(pxMin(),Math.min(PXMAX,pinch.z*q.d/pinch.d));VX=pinch.wx-(q.mx-r.left)/PX;VY=pinch.wy-(q.my-r.top)/PX;clampView();return}}
  if(pan){const r=cv.getBoundingClientRect();camGo=null;VX=pan.vx-(e.clientX-pan.x)/PX;VY=pan.vy-(e.clientY-pan.y)/PX;clampView();return}
  const [x,y]=cellFromEvent(e);mouse.dx=x-mouse.x;mouse.dy=y-mouse.y;mouse.x=x;mouse.y=y;mouse.in=true;readout()});
function lineEnd(){const L=mouse.line;let dx=mouse.x-L.x0,dy=mouse.y-L.y0;const a=Math.atan2(dy,dx),s=Math.round(a/(Math.PI/4))*(Math.PI/4);if(Math.abs(a-s)<0.12){const r=Math.hypot(dx,dy);dx=Math.round(Math.cos(s)*r);dy=Math.round(Math.sin(s)*r)}return[L.x0+dx,L.y0+dy]}
function finishLine(){const L=mouse.line;if(!L)return;const [x1,y1]=lineEnd(),erase=L&&mouse.lineBtn===2;mouse.line=null;
  const dist=Math.max(Math.abs(x1-L.x0),Math.abs(y1-L.y0)),n=Math.max(1,Math.ceil(dist/Math.max(1,brush*0.5)));mouse.started=true;
  for(let s=0;s<=n;s++)stampAt(Math.round(L.x0+(x1-L.x0)*s/n),Math.round(L.y0+(y1-L.y0)*s/n),erase);mouse.started=false}
function endPtr(e){mouse.fire=false;mouse.alt=false;if(mouse.line)finishLine();if(mouse.aim){const w=war.on&&warCanAim();fireAim();if(w)warFired()}touches.delete(e.pointerId);if(touches.size<2)pinch=null;if(pan&&e.button===1){pan=null;cv.style.cursor=''}if(!pan)mouse.down=false}
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);
cv.addEventListener('pointercancel',()=>{mouse.down=false});
cv.addEventListener('pointerleave',()=>{mouse.in=false});
cv.addEventListener('wheel',e=>{e.preventDefault();if(e.shiftKey){setBrush(brush+((e.deltaY||e.deltaX)<0?1:-1));return}const w=worldFromEvent(e);const k=Math.max(-3,Math.min(3,-e.deltaY/(e.deltaMode===1?3:100)));zoomAt(Math.pow(1.18,k),w[0],w[1]);const c=cellFromEvent(e);mouse.x=c[0];mouse.y=c[1]},{passive:false});
let npcTimer=0;
function applyBrush(){
  if(!mouse.down)return;
  const erase=mouse.btn===2;
  const x0=mouse.px,y0=mouse.py,x1=mouse.x,y1=mouse.y;
  const dist=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));const stepN=Math.max(1,Math.ceil(dist/Math.max(1,brush*0.5)));
  for(let s=1;s<=stepN;s++){const x=Math.round(x0+(x1-x0)*s/stepN),y=Math.round(y0+(y1-y0)*s/stepN);stampAt(x,y,erase)}
  if(dist===0)stampAt(x1,y1,erase);
  mouse.px=x1;mouse.py=y1;mouse.started=false;
}
function stampAt(cx,cy,erase){
  const kind=erase?'tool':sel.kind,tool=erase?'erase':sel.tool;
  if(kind==='tool'&&TOOLFN[tool]){TOOLFN[tool](cx,cy,mouse.started);mouse.started=false;return}
  if(kind==='tool'&&UK[tool]&&UK[tool].tool){if(mouse.started){mouse.started=false;const u=uNear(cx,cy);if(u&&u.kind===tool){uClaim(u);return}const n=addUnit(tool,cx,cy);if(n)say(UK[tool].name+' ready.'+(UK[tool].seat?' Click it with this tool to drive it.':''))}return}
  if(kind==='tool'&&tool==='car'){if(mouse.started)placeCar(cx,cy);return}
  if(kind==='tool'&&tool==='sport'){if(mouse.started)placeSport(cx,cy);return}
  if(kind==='tool'&&tool==='trackset'){if(mouse.started)placeTrack(cx,cy);return}
  if(kind==='tool'&&tool==='tank'){if(mouse.started){const id=pilot.next++;if(pilot.next>250)pilot.next=3;placeTank(cx,cy,false,id);pilot.id=id;pilot.elev=8}return}
  if(kind==='tool'&&(tool==='sentry'||tool==='mech'||tool==='kaiju')){if(mouse.started){mouse.started=false;const u=uNear(cx,cy);if(u){uClaim(u);return}const n=addUnit(tool,cx,cy);const ro=document.getElementById('readout');if(n&&ro)ro.textContent=(tool==='kaiju'?'A kaiju is loose!':tool==='mech'?'Mech deployed.':'Sentry set down.')+' Click it with this tool to take control.'}return}
  if(kind==='tool'&&tool==='dig'){digAt(cx,cy);return}
  if(kind==='tool'&&tool==='pilot'){if(mouse.started){mouse.started=false;const u=uNear(cx,cy);if(u){uClaim(u);return}if(!pilotClaim(cx,cy))pilotRelease()}return}
  if(kind==='tool'&&tool==='aircannon'){if(mouse.started)placeAirCannon(cx,cy);return}
  if(kind==='tool'&&tool==='boulder'){if(mouse.started)placeBoulder(cx,cy);return}
  if(kind==='tool'&&tool==='tank2'){if(mouse.started){const id=pilot.next++;if(pilot.next>250)pilot.next=3;placeTank(cx,cy,true,id);pilot.id=id;pilot.elev=8}return}
  if(kind==='tool'&&tool==='npc'){if(mouse.started||npcTimer++%14===0)addNPC(cx,cy);return}
  const r=brush-1,r2=(r+0.5)*(r+0.5);
  if(kind==='tool'&&(tool==='neutron'||tool==='gamma')){const n=1+((brush*brush)/12|0);for(let k=0;k<n;k++){const a=rnd()*6.28,d=rnd()*r;emit((cx+Math.cos(a)*d)|0,(cy+Math.sin(a)*d)|0,tool==='neutron'?1:0,tool==='neutron'?1.7:3)}return}
  if(kind==='tool'&&tool==='erase'){for(let k=units.length-1;k>=0;k--){const b=uBox(units[k]);if(cx+r+1>=b[0]&&cx-r-1<=b[1]&&cy+r+1>=b[2]&&cy-r-1<=b[3]){if(ctrlU===units[k])uRelease();units.splice(k,1)}}for(let k=npcs.length-1;k>=0;k--){const n=npcs[k];if(Math.abs(n.x-cx)<=r+1.5&&n.y-n.h*0.4>=cy-r-4&&n.y-n.h*0.4<=cy+r+4)npcs.splice(k,1)}}
  if(kind==='tool'&&tool==='wind'){for(const n of npcs){if(Math.abs(n.x-cx)<=r+2&&Math.abs(n.y-n.h*0.4-cy)<=r+4){n.vx+=mouse.dx*0.25;n.vy+=mouse.dy*0.25}}}
  let fill=1;if(kind==='mat'){const st=mState[sel.id];fill=st===POWDER?0.75:st===GAS?0.5:st===FIRE?0.6:1}
  for(let dy=-r;dy<=r;dy++){const y=cy+dy;if(y<0||y>=H)continue;
    for(let dx=-r;dx<=r;dx++){const x=cx+dx;if(x<0||x>=W||dx*dx+dy*dy>r2)continue;const i=y*W+x;
      if(kind==='mat'){
        const t=type[i];if(t!==0&&(!overwrite||t===sel.id))continue;if(fill<1&&rnd()>fill)continue;
        setCell(i,sel.id);stamp[i]=fs;
        const o=M[sel.id];if(o.el&&o.phase==='s'){const g=placeMode==='grains'||(placeMode==='auto'&&!['tm','pt','ln','ac','sy'].includes(o.el.cat));if(g)flags[i]|=LOOSE}
        if(mBeh[sel.id]===B_REP||mBeh[sel.id]===B_NOT)aux[i]=repDir|((repDel-1)<<2);else if(mBeh[sel.id]===B_ACC||mDirM[sel.id])aux[i]=repDir;
        if(o.lockT!==undefined)temp[i]=o.lockT;
        continue}
      switch(tool){
        case 'erase':if(!type[i])break;if(mVeh[type[i]])vHole(i);wake(i);type[i]=0;flags[i]=0;temp[i]=ambAt(i);vx[i]=vy[i]=0;life[i]=0;aux[i]=0;elec[i]=0;break;
        case 'heat':wake(i);temp[i]=Math.min(8000,temp[i]+(temp[i]<300?6:temp[i]*0.02));break;
        case 'cool':wake(i);temp[i]=Math.max(-273,temp[i]-(temp[i]>300?temp[i]*0.02:6));break;
        case 'wind':if(type[i]&&!mStatic[type[i]]||(flags[i]&LOOSE)){wake(i);vx[i]=Math.max(-8,Math.min(8,vx[i]+mouse.dx*0.4));vy[i]=Math.max(-8,Math.min(8,vy[i]+mouse.dy*0.4))}break;
        case 'spark':{const t=type[i];if(mElec[t]||mBeh[t]===B_REP||mBeh[t]===B_NOT||mBeh[t]===B_ACC)sparkFrom(-1,i);else if(t&&rnd()<0.08)sparkFrom(-1,i);break}
        case 'ignite':{const t=type[i];if(t===0){if(rnd()<0.04){setCell(i,FIREM)}}else if(mFlam[t]>0){wake(i);flags[i]|=BURN}else if(mBoom[t])wake(i),temp[i]=Math.max(temp[i],mBoomT[t]+5);break}
      }
    }}
  mouse.dx*=0.5;mouse.dy*=0.5;
}
function placeCar(cx,cy){
  const s=Math.max(1,Math.round(brush/2)),r=2*s,left=repDir===2||repDir===3,fd=left?-1:1;
  const put=(x,y,t)=>{if(x<1||y<1||x>=W-1||y>=H-1)return-1;const i=y*W+x;if(type[i]===WALL)return-1;setCell(i,t);stamp[i]=fs;return i};
  const wy=cy-r;
  for(const wx of [cx-5*s,cx+5*s])for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(dx*dx+dy*dy<=r*r+r)put(wx+dx,wy+dy,WHEEL);
  const cy0=wy-2*s,cy1=wy;
  for(let y=cy0;y<=cy1;y++)for(let x=cx-7*s;x<=cx+7*s;x++){const i=y*W+x;if(y>wy&&type[i]===WHEEL)continue;if(x>=1&&x<W-1&&y>=1&&y<H-1&&type[i]!==WHEEL)put(x,y,CHASSIS)}
  const ty=cy0-3*s;
  for(let y=ty;y<cy0;y++){
    for(let k=2*s;k<=6*s;k++){const e=put(cx+fd*k,y,ENGINE);if(e>=0)aux[e]=left?2:0}
    for(let k=2*s;k<=6*s;k++){const f=put(cx-fd*k,y,FTANK);if(f>=0)store[f]=600}
    for(let k=-s+1;k<s;k++)put(cx+k,y,GLASS)}
}
function placeBoulder(cx,cy){const r=Math.max(2,brush);for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+r)continue;const x=cx+dx,y=cy+dy;if(x<1||y<1||x>=W-1||y>=H-1)continue;const i=y*W+x;if(type[i]===WALL)continue;setCell(i,BOULDER);stamp[i]=fs}}
function placeAirCannon(cx,cy){
  const s=Math.max(1,Math.round(brush/2)),R=2*s+1,left=repDir===2||repDir===3,fd=left?-1:1,th=Math.max(2,s),TU=E('W').s;
  const put=(x,y,t)=>{if(x<1||y<1||x>=W-1||y>=H-1)return-1;const i=y*W+x;if(type[i]===WALL)return-1;setCell(i,t);stamp[i]=fs;PR[i]=0;return i};
  const hi=R,L=44*s+4*R,ch=th+2+8*s,bk=ch+R+2;
  for(let k=0;k<=L;k++){const x=cx+fd*k;
    for(let q=1;q<=th;q++){put(x,cy-hi-q,TU);put(x,cy+hi+q,TU)}
    for(let yy=-hi;yy<=hi;yy++){const y=cy+yy;let t=0;
      if(k<th)t=Math.abs(yy)<=Math.max(1,s)?BATT:TU;
      else if(k<th+2)t=COMP;
      else if(k===ch)t=VALVE;
      else if((k-bk)*(k-bk)+yy*yy<=R*R+R)t=BOULDER;
      const j=put(x,y,t);if(j>=0&&t===COMP)aux[j]=left?2:0}}
}
function placeTank(cx,cy,fast,pid){
  const s=Math.max(1,Math.round(brush/2)),left=repDir===2||repDir===3,fd=left?-1:1,r=Math.max(1,Math.round(1.1*s));
  const put=(x,y,t)=>{if(x<1||y<1||x>=W-1||y>=H-1)return-1;const i=y*W+x;if(type[i]===WALL)return-1;setCell(i,t);stamp[i]=fs;if(pid)pil[i]=pid;return i};
  const wy=cy-r;
  for(let w=-4;w<=4;w++){const wx=cx+w*Math.round(2.3*s);for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(dx*dx+dy*dy<=r*r+r)put(wx+dx,wy+dy,WHEEL)}
  const half=11*s,hullT=wy-3*s;
  for(let y=hullT;y<=wy;y++)for(let k=-half;k<=half;k++){const x=cx+fd*k;if(x<1||x>=W-1||y<1||y>=H-1)continue;const i=y*W+x;if(type[i]===WHEEL)continue;
    const h=wy-y;if(k>half-h)continue;
    let t=h<=s?CHASSIS:ARMOR;if(k<=-half+4*s&&h>s)t=ENGINE;else if(k>-half+4*s&&k<=-half+7*s&&h>s&&h<=2*s)t=FTANK;
    const j=put(x,y,t);if(j>=0&&t===ENGINE)aux[j]=(left?2:0)|(fast?4:0);else if(j>=0&&t===FTANK)store[j]=800}
  const tT=hullT-(fast?2:3)*s;
  for(let y=tT;y<hullT;y++)for(let k=-4*s;k<=4*s;k++)put(cx+fd*k,y,ARMOR);
  const by=hullT-Math.round((fast?1:1.5)*s),bt=Math.max(1,Math.round(s/2));
  for(let q=0;q<bt;q++)for(let k=4*s+1;k<=(fast?16:13)*s;k++){const j=put(cx+fd*k,by+q,CANNON);if(j>=0){aux[j]=left?2:0;store[j]=60}}
}
function placeTrack(cx,cy){
  const u=Math.max(1,Math.round(brush/2)),th=Math.max(2,u);
  const put=(x,y,t,d)=>{if(x<1||y<1||x>=W-1||y>=H-1)return;const i=y*W+x;if(type[i]===WALL)return;setCell(i,t);stamp[i]=fs;if(t===BOOST)aux[i]=0};
  const seg=(x0,y0,x1,y1,t)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let k=0;k<=n;k++){const x=Math.round(x0+(x1-x0)*k/n),y=Math.round(y0+(y1-y0)*k/n);for(let q=0;q<th;q++)put(x,y+q,t)}};
  const X=v=>cx+Math.round(v*u),Y=v=>cy+Math.round(v*u);
  seg(X(0),Y(0),X(22),Y(0),TRACK);
  seg(X(22),Y(0),X(46),Y(24),TRACK);
  seg(X(46),Y(24),X(52),Y(24),TRACK);
  seg(X(52),Y(24),X(76),Y(24),BOOST);
  seg(X(76),Y(24),X(90),Y(24),TRACK);
  seg(X(90),Y(24),X(110),Y(16),TRACK);
  seg(X(124),Y(26),X(200),Y(26),TRACK);
  seg(X(200),Y(20),X(200),Y(26),TRACK);
  const rd=repDir;repDir=0;placeSport(X(11),Y(0)-1);repDir=rd;
}
function placeSport(cx,cy){
  const s=Math.max(1,Math.round(brush/2)),r=Math.max(2,Math.round(1.6*s)),left=repDir===2||repDir===3,fd=left?-1:1;
  const put=(x,y,t)=>{if(x<1||y<1||x>=W-1||y>=H-1)return-1;const i=y*W+x;if(type[i]===WALL||type[i]===WHEEL)return-1;setCell(i,t);stamp[i]=fs;return i};
  const wy=cy-r;
  for(const wx of [cx-6*s,cx+6*s])for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(dx*dx+dy*dy<=r*r+r){const x=wx+dx,y=wy+dy;if(x>=1&&y>=1&&x<W-1&&y<H-1){const i=y*W+x;if(type[i]!==WALL){setCell(i,WHEEL);stamp[i]=fs}}}
  for(let y=wy-s+1;y<=wy;y++)for(let k=-9*s;k<=9*s;k++)put(cx+k,y,CHASSIS);
  const top=wy-s;
  for(let h=0;h<3*s;h++){const y=top-h;
    const front=9*s-Math.round(h*2.2),back=-9*s+Math.round(h*0.9);
    for(let k=back;k<=front;k++){
      let t=BODY;
      if(k<=-3*s&&h<2*s)t=ENGINE;
      else if(k>=3*s&&k<=6*s&&h<s)t=FTANK;
      else if(h>=s&&k>-2*s&&k<3*s)t=GLASS;
      const i=put(cx+fd*k,y,t);
      if(i>=0&&t===ENGINE)aux[i]=(left?2:0)|4;else if(i>=0&&t===FTANK)store[i]=800;}}
}
function readout(){
  const el=document.getElementById('readout');const x=mouse.x,y=mouse.y;if(x<0||y<0||x>=W||y>=H)return;
  if(mouse.down&&sel.kind==='tool'&&sel.tool==='dig'){el.textContent=digText();return}
  for(const n of npcs){if(Math.abs(n.x-x)<=1.5&&y>=n.y-n.h+0.5&&y<=n.y+0.5){el.textContent=n.state==='dead'?'Body':`Walker · health ${Math.max(0,n.hp|0)}%${n.burn>0?' · on fire':''}${n.breath<100?' · out of breath':''}`;return}}
  const i=y*W+x,t=type[i];const T=temp[i];
  const st=['empty','solid','powder','liquid','gas','fire','special'][mState[t]];
  el.textContent=t===0?`Air · ${fmtT(T)}`:`${M[t].name} · ${fmtT(T)} · ${(flags[i]&LOOSE)&&mState[t]===SOLID?'grains':st}${flags[i]&BURN?' · burning':''}${elec[i]?' · live':''}`;
  if(PR[i]>0.05||PR[i]<-0.05)el.textContent+=` · pressure ${(1+PR[i]).toFixed(1)} atm`;
  if(t&&mVeh[t]&&t!==BOULDER&&(vLab[i]||(t!==BATT&&t!==LAMP)))el.textContent+=vLab[i]?' · car: '+VSTAT[vStat[i]]:' · not part of a car yet: a wheel has to touch the parts';
}
const fmtT=T=>`${Math.round(T)} °C`;
function setBrush(v){brush=Math.max(1,Math.min(60,v));document.getElementById('brush').value=brush;document.getElementById('bsv').textContent=brush}
