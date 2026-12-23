/* ================= Inventory and crafting =================
   INV holds what both miners carry: one unit is one cell of a material, or one piece of an item.
   An item (defItem in 00-core.js) may have
     icon   an SVG string or a colour        desc   a sentence
     shape  {rows,key,...} a small object that is placed whole (cells: how many mined cells give one back)
     unit   a unit kind that placing it sets down        use(x,y,miner,first)  what the right button does; return false when nothing happened
     fill   the material it places when its name is not a material
   Recipes come from RECIPES, whoever pushed them: {out,n,need:{name:count},at:'Furnace',time:seconds}. */
const INV=new Map(),INVF={};let invV=0,kitGiven=false;const JOBS=[];
/* ---- new materials ---- */
const TORCHM=def({name:'Torch',state:'solid',color:'#ffb347',hard:0.8,den:0.6,cond:0.05,glow:1,vary:0.06,desc:'A small flame on a stick. Lights a cave without power.'});
const LADDERM=earthDef('Ladder','#b98a4e',1.5,0.6,'Miners climb it with W and S.',{vary:0.1,flam:0.005,ign:290,burnT:700,burnTo:'Ash',cond:0.1});
const PLATM=earthDef('Platform','#c39a5c',1.5,0.6,'Miners jump up through it and stand on it. S drops through.',{vary:0.1,flam:0.005,ign:290,burnT:700,burnTo:'Ash',cond:0.1});
const BENCHM=earthDef('Workbench','#a66c36',2.5,0.8,'A place to build tools. Stand near it and open the inventory with I.',{vary:0.09,flam:0.004,ign:300,burnT:700,burnTo:'Ash',cond:0.1});
const FURNM=earthDef('Furnace','#6a6468',6,2.5,'Smelts sand, ore and stone. Stand near it and open the inventory with I.',{vary:0.12});
const EMBERM=earthDef('Embers','#ff7b2c',2,1.2,'The glowing inside of a furnace.',{glow:0.85,vary:0.2});
const STEELM=earthDef('Steel','#8593a3',20,7.8,'Iron and coal, smelted together. Hard to break and carries current.',{vary:0.05,cond:0.8,cap:0.5,elec:1,up:[1500,'Molten iron']});
if(!(mUp[STEELM]>0)){mUpT[STEELM]=1e9;mUp[STEELM]=0}
LADDER=LADDERM;passT[TORCHM]=1;passT[EMBERM]=1;passT[LADDERM]=passT[PLATM]=passT[BENCHM]=passT[FURNM]=2;
addTo('basics','Torch','Steel');addTo('mach','Workbench','Furnace','Ladder','Platform');addTo('earth','Torch');
/* ---- what digging turns into ---- */
const DROP={'Turf':'Soil','Jungle turf':'Soil','Dry grass':'Soil','Mycelium':'Soil','Mossy stone':'Stone','Thatch':'Fibre','Seaweed':'Fibre','Oak leaves':'Fibre','Pine needles':'Fibre','Autumn leaves':'Fibre','Jungle leaves':'Fibre','Blossom':'Fibre','Palm leaves':'Fibre','Plant':'Fibre','Leaf':'Fibre','Grass':'Fibre','Stem':'Fibre','Flower':'Fibre','Dead plant':'Fibre','Root':'Wood','Trunk':'Wood','Mushroom stem':'Wood','Snow':'Packed snow','Embers':''};
const invBump=()=>{invV++};
setInv((k,n)=>{if(!k||!(n>0))return;INV.set(k,(INV.get(k)||0)+n);invBump();autoSlot(k)},k=>INV.get(k)||0,
  (k,n)=>{const h=INV.get(k)||0;if(h<n)return false;if(h-n<1e-6)INV.delete(k);else INV.set(k,h-n);invBump();return true});
/* a new thing goes into the first empty slot when it can be placed or used */
const canPlace=k=>{const o=ITEMS[k];if(o&&(o.shape||o.unit||o.use||o.fill))return true;const t=id(k);return t>0&&mState[t]!==GAS&&mState[t]!==FIRE};
function autoSlot(k){const t=ITEMS[k]?0:id(k);if(!canPlace(k)||(t>0&&(M[t].el||t===COAL||t===DIAMOND||t===RUBY||t===EMERALD)))return;for(const p of PL){if(p.n&&!G.p2)continue;if(p.hot.includes(k))continue;let e=p.hot.indexOf(null);if(e<0)e=p.hot.findIndex(q=>q&&!(INV.get(q)>0));if(e>=0)p.hot[e]=k}}
on('mined',(name,n,x,y,by)=>{if(!by||by.kind!=='miner')return;const k=DROP[name]===undefined?name:DROP[name];if(!k)return;const o=ITEMS[k];let m=n;
  if(o&&o.shape){INVF[k]=(INVF[k]||0)+n;const c=o.cells||shapeN(o.shape,k);m=Math.floor(INVF[k]/(c*0.8));if(!m)return;INVF[k]=0}
  invAdd(k,m);gainShow(by,itemName(k),m)});
function starterKit(){if(kitGiven)return;kitGiven=true;if(!INV.size){invAdd('Torch',8);invAdd('Ladder',6)}}

/* ---- names and icons ---- */
const itemName=k=>ITEMS[k]&&ITEMS[k].name||k;
const swatch=c=>`<i class="sw2" style="background:${c}"></i>`;
function itemIcon(k){const o=ITEMS[k];if(o&&o.icon)return o.icon[0]==='<'?o.icon:swatch(o.icon);const t=id(k);if(t<=0)return'<i class="sw2"></i>';const e=M[t].el;return`<i class="sw2" style="background:${rgbCss(t)}">${e?`<b>${esc(e.sym)}</b>`:''}</i>`}
const svg=b=>`<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;

/* ---- placing ---- */
const shapeN=(S,k)=>{if(S.count)return S.count;let n=0;for(const r of S.rows)for(const ch of r)if(S.key[ch]===k)n++;return S.count=n||1};
/* where a shape would go for a pointer at x,y: bottom middle on the pointer, on a grid if it has one, down to the floor if it stands */
function shapeSpot(S,x,y){const h=S.rows.length,w=S.rows[0].length;let x0=S.gx?Math.floor(x/S.gx)*S.gx:Math.floor(x)-(w>>1),y0=S.gy?Math.floor(y/S.gy)*S.gy:Math.floor(y)-h+(S.up||1);
  if(S.stand){for(let k=0;k<14;k++){let hit=false;for(let c=0;c<w;c++)if(blocks(x0+c,y0+h)){hit=true;break}if(hit)break;y0++}}
  let free=0,all=0,bad=false;for(let r=0;r<h;r++)for(let c=0;c<w;c++){if(S.rows[r][c]===' ')continue;all++;const X=x0+c,Y=y0+r;if(X<1||Y<1||X>=W-1||Y>=H-1){bad=true;continue}const t=type[Y*W+X];if(t===0||mState[t]===GAS||mState[t]===FIRE||mState[t]===LIQUID||leafT[t])free++}
  let floor=!S.stand;if(S.stand)for(let c=0;c<w;c++)if(blocks(x0+c,y0+h)){floor=true;break}
  return{x0,y0,w,h,ok:!bad&&floor&&free>=all*(S.loose?0.3:0.95)}}
function placeShape(S,q){for(let r=0;r<q.h;r++)for(let c=0;c<q.w;c++){const m=S.key[S.rows[r][c]];if(!m)continue;const i=(q.y0+r)*W+q.x0+c,t=type[i];if(t&&(mState[t]===SOLID||mState[t]===POWDER||mState[t]===SPECIAL)&&!leafT[t])continue;const n=id(m);if(n>0){setCell(i,n);stamp[i]=fs}}}
const inBody=(x,y)=>{for(const p of PL){const u=p.u;if(u&&!u.dead&&!p.v&&x>=Math.floor(u.x-MHW)&&x<=Math.floor(u.x+MHW)&&y>=Math.floor(u.y)-MH+1&&y<=Math.ceil(u.y))return true}return false};
/* the pointer, no farther than the miner can reach */
function reachPt(u){const sx=u.x,sy=u.y-6,dx=u.in.ax-sx,dy=u.in.ay-sy,d=Math.hypot(dx,dy),k=d>REACH?REACH/d:1;return[sx+dx*k,sy+dy*k]}
function useSlot(p,u,first){
  if(u.pcd>0&&!first)return;const k=p.hot[p.slot];if(!k){if(first)playMsg(p,'This slot is empty. Press I to fill it.');return}
  if(invCount(k)<1){if(first)playMsg(p,'No '+itemName(k).toLowerCase()+' left.');return}
  const o=ITEMS[k]||{},[x,y]=reachPt(u);
  if(o.use){if(!first&&!o.hold)return;u.pcd=o.cd||20;if(o.use(x,y,u,first)!==false&&!o.keep)invTake(k,1);return}
  if(o.unit){if(!first)return;const rd=repDir;repDir=u.dir<0?2:0;let fy=Math.floor(y);while(fy<H-3&&!blocks(Math.floor(x),fy+1)&&fy<y+30)fy++;const v=addUnit(o.unit,Math.floor(x),fy);repDir=rd;if(v){invTake(k,1);sfx('place',x,y,0.6);fxDust(x,fy,8,'#b9a78c',0.3)}else playMsg(p,'There is no room for more of these in the world.');return}
  if(o.shape){const q=shapeSpot(o.shape,x,y);if(!q.ok){if(first)playMsg(p,o.shape.stand?'It needs free space on a floor.':'There is something in the way.',1500);return}
    u.pcd=14;placeShape(o.shape,q);invTake(k,1);sfx('place',x,y,0.5);return}
  const t=id(o.fill||k);if(t<=0||mState[t]===GAS||mState[t]===FIRE){if(first)playMsg(p,itemName(k)+' is only used for crafting.');return}
  u.pcd=3;const hard=!passT[t]&&mState[t]!==LIQUID,cx=Math.floor(x),cy=Math.floor(y);let left=Math.floor(invCount(k)),n=0;
  for(const [dx,dy] of BRUSH2){if(n>=left)break;const X=cx+dx,Y=cy+dy;if(X<1||Y<1||X>=W-1||Y>=H-1)continue;const i=Y*W+X,c=type[i];if(c===t||(c&&mState[c]!==GAS&&mState[c]!==FIRE&&!(mState[c]===LIQUID&&hard)))continue;if(hard&&inBody(X,Y))continue;setCell(i,t);stamp[i]=fs;n++}
  if(n){invTake(k,n);if(frame-(u.plS||0)>14||frame<u.plS){u.plS=frame;sfx('place',x,y,0.35)}}}
const BRUSH2=[];for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(dx*dx+dy*dy<=5)BRUSH2.push([dx,dy]);BRUSH2.sort((a,b)=>b[1]-a[1]||Math.abs(a[0])-Math.abs(b[0]));
/* outline of what the right button would place */
function ghost(ctx,p,u,px){const k=p.hot[p.slot],o=k&&ITEMS[k];if(!o||!o.shape||u.in.fire||invCount(k)<1)return;if(p.n&&!u.in.alt)return;const [x,y]=reachPt(u),q=shapeSpot(o.shape,x,y);
  ctx.strokeStyle=q.ok?'rgba(255,255,255,.75)':'rgba(255,107,97,.8)';ctx.lineWidth=1.2*px;ctx.setLineDash([4*px,3*px]);ctx.strokeRect(q.x0*SCX,q.y0*SCY,q.w*SCX,q.h*SCY);ctx.setLineDash([])}

/* ---- things to carry ---- */
defItem('Torch',{desc:'Lights a cave for good. Hold it against any spot within reach.',icon:svg('<path d="M12 21v-9" stroke="#8a6236" stroke-width="2.6"/><path d="M12 3c2.6 2.6 3.4 4.3 3.4 6a3.4 3.4 0 0 1-6.8 0c0-1.7 1-2.7 3.4-6Z" fill="#ffb347"/><path d="M12 7.5c1 1 1.3 1.6 1.3 2.3a1.3 1.3 0 0 1-2.6 0c0-.7.4-1.2 1.3-2.3Z" fill="#fff0c4"/>'),shape:{rows:['##','##','w ','w '],key:{'#':'Torch',w:'Wood'},up:2}});
defItem('Ladder',{desc:'Climb it with W and S.',icon:svg('<path d="M7.5 3v18M16.5 3v18M7.5 7h9M7.5 12h9M7.5 17h9" stroke="#b98a4e" stroke-width="2"/>'),shape:{rows:['#####','#   #','#   #','#   #'],key:{'#':'Ladder'},gx:6,gy:4,loose:true}});
defItem('Platform',{desc:'Jump up through it and stand on it. S drops through.',icon:svg('<path d="M3 9h18v3H3zM6 12v5M18 12v5" stroke="#c39a5c" stroke-width="2"/>'),shape:{rows:['########','########'],key:{'#':'Platform'},gx:8,gy:2,loose:true}});
defItem('Workbench',{desc:'Tools and machines are built beside it.',icon:svg('<path d="M3 9h18M6 9v11M18 9v11M6 15h12" stroke="#c08648" stroke-width="2.2"/><path d="M8 6h5" stroke="#b9c0c8" stroke-width="2.2"/>'),shape:{rows:['  ###        ','#############','#############',' ##       ## ',' ##       ## ',' ########### ',' ##       ## ',' ##       ## '],key:{'#':'Workbench'},stand:true}});
defItem('Furnace',{desc:'Smelts sand into glass, stone into bricks and iron into steel.',icon:svg('<path d="M5 21V9.5a7 7 0 0 1 14 0V21Z" fill="#57525a" stroke="#8a848c" stroke-width="1.4"/><path d="M8.5 18.5v-3a3.5 3.5 0 0 1 7 0v3Z" fill="#ff7b2c"/>'),shape:{rows:['      ##    ','      ##    ','   ######   ',' ########## ','############','############','####oooo####','###oooooo###','###oooooo###','###oooooo###','############','############'],key:{'#':'Furnace',o:'Embers'},stand:true}});
defItem('Fibre',{desc:'From leaves and grass. Used for bandages and padding.',icon:svg('<path d="M12 21c0-6 0-10 5-16M12 21c0-5-1-8-5-12M12 21c.5-4 2-6 6-8" stroke="#7fb858" stroke-width="2"/>')});
for(let k=1;k<TIERS.length;k++)defItem(TIERS[k].name,{desc:['','Bites into iron and granite.','Faster, and cuts gems.','Cuts anything but bedrock, diamond too.','Goes through rock like sand.'][k],icon:pickSvg(TIERS[k].col),tool:k});
defItem('Medkit',{desc:'Heals 60 health.',icon:svg('<rect x="4" y="7" width="16" height="12" rx="2" fill="#e9e9e9"/><path d="M9 7V5h6v2" stroke="#bdbdbd" stroke-width="1.6"/><path d="M12 10v6M9 13h6" stroke="#e2473f" stroke-width="2.2"/>'),
  use(x,y,u){if(u.hp>=u.max){playMsg(PL[u.pl],'You are not hurt.',1500);return false}u.hp=Math.min(u.max,u.hp+60);sfx('heal',u.x,u.y,0.5);for(let k=0;k<12;k++)fxP(u.x+(rnd()-0.5)*6,u.y-rnd()*10,0,-0.12-rnd()*0.1,70,0.6,'#b8ffb0',{add:true,a:0.7})}});
defItem('Armour vest',{desc:'Takes about half of every hit until it is worn out.',icon:svg('<path d="M7 4 4 7v5h2.5v8h11v-8H20V7l-3-3-2 2h-6Z" fill="#8c98a5" stroke="#c1cbd5" stroke-width="1.2"/>'),
  use(x,y,u){if(u.vest>95){playMsg(PL[u.pl],'Your vest is still as new.',1500);return false}u.vest=100;sfx('equip',u.x,u.y,0.5)}});
defItem('Air tank',{desc:'Carry it to hold your breath twice as long.',icon:svg('<rect x="8" y="7" width="8" height="14" rx="4" fill="#4b7fae"/><path d="M12 7V4h4" stroke="#cfd6dc" stroke-width="1.8"/>')});
defItem('Jet tank',{desc:'Carry it to fly twice as long.',icon:svg('<rect x="7" y="5" width="10" height="12" rx="3" fill="#7d868f"/><path d="M9 20l1.5-3h3L15 20" stroke="#ffb24a" stroke-width="2"/>')});
defItem('Sentry',{name:'Sentry turret',desc:'Guards the spot where you set it down.',unit:'sentry',icon:svg('<path d="M12 13 6 21M12 13l6 8M12 13v8" stroke="#8a929a" stroke-width="2"/><circle cx="11" cy="10" r="3.6" fill="#5a6672"/><path d="M13 9.5h8" stroke="#c4ccd4" stroke-width="2.2"/>')});
defItem('Dynamite',{desc:'Right-click throws it. It goes off after two seconds.',icon:svg('<path d="M8 20l6-10" stroke="#c9483b" stroke-width="5"/><path d="M15 8c1-3 3-3 4-2" stroke="#cfc6b4" stroke-width="1.5"/><circle cx="19.5" cy="5.5" r="1.6" fill="#ffd27a"/>'),cd:30,
  use(x,y,u){const a=Math.atan2(u.in.ay-(u.y-7),u.in.ax-u.x),d=Math.min(60,Math.hypot(u.in.ax-u.x,u.in.ay-u.y+7)),v=0.35+d*0.022,b=addUnit('dynamite',Math.floor(u.x),Math.floor(u.y-7));if(!b)return false;b.vx=Math.cos(a)*v+u.vx;b.vy=Math.sin(a)*v-0.2;b.own=u.uid;sfx('throw',u.x,u.y,0.4)}});
/* a stick of dynamite in flight: bounces, rolls and goes off */
defUnit('dynamite',{name:'Dynamite',team:2,noBar:true,seat:false,h:3,hp:12,boom:0,debris:0,box:u=>[u.x-1.2,u.x+1.2,u.y-2,u.y+1],make(u){u.fuse=HZ*2;u.a=0},
  step(u){u.vy=Math.min(2.5,u.vy+0.017);const go=(x,y)=>{const i=Math.floor(y)*W+Math.floor(x);return x>1&&y>1&&x<W-2&&y<H-2&&!mSolid(i)};
    const nx=u.x+u.vx;if(go(nx,u.y))u.x=nx;else u.vx*=-0.45;const ny=u.y+u.vy;if(go(u.x,ny))u.y=ny;else{if(u.vy>0.5)sfx('tap',u.x,u.y,0.2);u.vy*=-0.35;u.vx*=0.8;if(Math.abs(u.vy)<0.1)u.vy=0}
    if(mLiq(Math.floor(u.x),Math.floor(u.y))){u.vx*=0.95;u.vy*=0.94}u.a+=u.vx*0.35;
    if(frame%4===0)fxP(u.x+Math.sin(u.a)*1.8,u.y-0.8-Math.cos(u.a)*1.8,(rnd()-0.5)*0.15,-0.1-rnd()*0.12,22,0.45,'#ffd27a',{add:true,g:0.006});
    if(--u.fuse<=0||temp[Math.floor(u.y)*W+Math.floor(u.x)]>400)uDie(u)},
  die(u){explode(Math.round(u.x),Math.round(u.y),9,false)},
  draw(g,u){g.save();g.translate(u.x,u.y-0.4);g.rotate(u.a);g.fillStyle='#b93a2f';g.beginPath();g.roundRect(-0.75,-1.6,1.5,3.2,0.35);g.fill();g.fillStyle='#e0685a';g.fillRect(-0.45,-1.5,0.35,3);g.fillStyle='#e9dcc0';g.fillRect(-0.75,-0.35,1.5,0.7);g.strokeStyle='#d8cfbd';g.lineWidth=0.25;g.beginPath();g.moveTo(0,-1.6);g.quadraticCurveTo(0.3,-2.3,0,-2.7);g.stroke();g.restore();fxGlow(u.x+Math.sin(u.a)*2.6,u.y-0.4-Math.cos(u.a)*2.6,1.3,'#ffcf7a',0.8);fxLight(u.x,u.y-2,0.8,0.6,0.35)}});

/* ---- recipes ---- */
RECIPES.push(
  {out:'Planks',n:20,need:{Wood:10}},{out:'Torch',n:4,need:{Wood:6,Coal:4}},{out:'Ladder',n:4,need:{Planks:16}},{out:'Platform',n:4,need:{Planks:16}},{out:'Workbench',n:1,need:{Wood:60}},
  {out:'Furnace',n:1,need:{Stone:120,Wood:20},at:'Workbench'},
  {out:'Coal',n:5,need:{Wood:15},at:'Furnace',time:3},{out:'Glass',n:10,need:{Sand:10},at:'Furnace',time:2},{out:'Stone brick',n:10,need:{Stone:10},at:'Furnace',time:2},{out:'Steel',n:10,need:{Iron:10,Coal:5},at:'Furnace',time:4},
  {out:'Copper pick',n:1,need:{Copper:40,Wood:20},at:'Workbench'},{out:'Iron pick',n:1,need:{Iron:60,Wood:20},at:'Workbench'},{out:'Steel pick',n:1,need:{Steel:80,Wood:20},at:'Workbench'},{out:'Diamond pick',n:1,need:{Diamond:40,Steel:40},at:'Workbench'},
  {out:'Medkit',n:1,need:{Fibre:40,Glass:5}},{out:'Armour vest',n:1,need:{Iron:60,Fibre:40},at:'Workbench'},{out:'Dynamite',n:3,need:{Coal:20,Clay:15,Fibre:10}},
  {out:'Air tank',n:1,need:{Tin:40,Glass:20},at:'Workbench'},{out:'Jet tank',n:1,need:{Steel:40,Copper:20},at:'Workbench'},
  {out:'Wire',n:10,need:{Copper:5},at:'Workbench'},{out:'Battery',n:10,need:{Copper:10,Tin:10},at:'Workbench'},{out:'Lamp',n:10,need:{Glass:10,Copper:5},at:'Workbench'},{out:'Sentry',n:1,need:{Steel:60,Copper:30,Battery:10},at:'Workbench'});
/* is a station of this material within 60 cells of a miner (or of the middle of the view)? */
const atC={};
function nearStation(name){const c=atC[name];if(c&&Math.abs(frame-c.f)<30)return c.v;const t=id(name),P=PL.filter(p=>p.u&&!p.u.dead&&(!p.n||G.p2)).map(p=>[p.u.x,p.u.y]);if(!P.length)P.push([VX+viewW()/2,VY+viewH()/2]);let v=false;
  if(t>0)for(const [x,y] of P)for(let dy=-60;dy<=60&&!v;dy+=2)for(let dx=-60;dx<=60;dx+=2){const X=Math.floor(x+dx),Y=Math.floor(y+dy);if(X<0||Y<0||X>=W||Y>=H)continue;if(type[Y*W+X]===t){v=true;break}}
  atC[name]={f:frame,v};return v}
const hasAll=r=>{for(const k in r.need)if(invCount(k)<r.need[k])return false;return true};
const canCraft=r=>hasAll(r)&&(!r.at||nearStation(r.at));
/* craft(r,n): takes what it needs n times. Smelting joins the queue of its station. Answers how many were started */
function craft(r,times){let n=0;for(let k=0;k<(times||1);k++){if(!canCraft(r))break;if(r.time&&JOBS.length>=60)break;for(const q in r.need)invTake(q,r.need[q]);n++;if(r.time)JOBS.push({r,t:0});else{invAdd(r.out,r.n||1);hook('crafted',r.out,r.n||1)}}
  if(n){sfx('craft',0,0,0.4);if(!r.time&&ITEMS[r.out]&&ITEMS[r.out].tool)toast(itemName(r.out),ITEMS[r.out].desc,3500);invDraw()}return n}
on('step',()=>{if(!JOBS.length)return;const seen={};for(let k=0;k<JOBS.length;k++){const j=JOBS[k],at=j.r.at||'';if(seen[at])continue;seen[at]=1;if(++j.t>=j.r.time*HZ){JOBS.splice(k,1);k--;invAdd(j.r.out,j.r.n||1);hook('crafted',j.r.out,j.r.n||1);sfx('done',0,0,0.3);if(inPlay()&&PL[0].u)gainShow(PL[0].u,itemName(j.r.out),j.r.n||1)}}});

/* ---- the panel ---- */
let invQ='',invFor=0,invSig='',invHold=0;
defPanel('inv','Inventory',body=>{
  if(!body.querySelector('#invStock')){body.innerHTML=`<div class="ivp"><div class="row ivtop"><div class="seg" id="invWho"><button data-w="0">Player 1</button><button data-w="1">Player 2</button></div><button class="btn sm" id="invP2"></button></div>
    <p class="ivhint" id="invHint"></p><div class="ivgrid" id="invStock"></div><div class="ivhead"><h3>Crafting</h3><input class="txt" id="invFind" type="search" placeholder="Find a recipe" aria-label="Find a recipe" autocomplete="off" spellcheck="false"></div><div class="ivrec" id="invRec"></div></div>`;
    const find=body.querySelector('#invFind');find.value=invQ;find.addEventListener('input',()=>{invQ=find.value.trim().toLowerCase();invDraw()});find.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();find.blur()}});
    body.querySelector('#invP2').addEventListener('click',()=>{if(G.p2)playLeave2();else playJoin2();invDraw()});
    body.querySelector('#invWho').addEventListener('click',e=>{const b=e.target.closest('button');if(b){invFor=+b.dataset.w;invDraw()}});
    /* acts when the button goes down: the list may be redrawn before it comes up. Keyboard clicks have detail 0 */
    const act=(e,down)=>{const it=e.target.closest('.it'),mk=e.target.closest('.mk');
      if(it){const p=PL[G.p2?invFor:0],k=it.dataset.k,w=p.hot.indexOf(k);if(!canPlace(k)){playMsg(p,itemName(k)+(ITEMS[k]&&ITEMS[k].tool?' is used by itself when it is your best pick.':' is used for crafting.'));return}if(w>=0&&w!==p.slot)p.hot[w]=p.hot[p.slot];p.hot[p.slot]=k;invDraw();playUi()}
      if(mk&&mk.getAttribute('aria-disabled')!=='true'){const r=RECIPES[+mk.dataset.r];if(e.shiftKey)craft(r,10);else{craft(r,1);if(down){clearInterval(invHold);let n=1,t0=performance.now();invHold=setInterval(()=>{if(performance.now()-t0<380)return;if(++n>10||!craft(r,1))clearInterval(invHold)},55)}}}};
    body.addEventListener('pointerdown',e=>{if(e.button===0&&e.target.closest('.it,.mk')&&panelOn==='inv')act(e,true)});body.addEventListener('click',e=>{if(e.detail===0&&panelOn==='inv')act(e,false)});}
  invSig='';invDraw()});
window.addEventListener('pointerup',()=>clearInterval(invHold));window.addEventListener('pointercancel',()=>clearInterval(invHold));
const putHtml=(e,h)=>{if(e._h!==h){e._h=h;e.innerHTML=h}};
function invDraw(){
  if(panelOn!=='inv')return;const grid=el('invStock'),rec=el('invRec');if(!grid||!rec)return;const two=!!G.p2;if(!two)invFor=0;const p=PL[invFor];
  el('invWho').hidden=!two;[...el('invWho').children].forEach((b,k)=>b.classList.toggle('on',k===invFor));el('invP2').textContent=two?'Player 2 leaves':'Player 2 joins';
  el('invHint').textContent=INV.size?`Click something to put it in slot ${p.slot+1}. The right mouse button places or uses it.`:'Nothing here yet. Press X to explore, then hold the mouse button to dig.';
  const L=[...INV].filter(e=>e[1]>=1).sort((a,b)=>(ITEMS[b[0]]?1:0)-(ITEMS[a[0]]?1:0)||b[1]-a[1]);
  putHtml(grid,L.map(([k,n])=>{const s=p.hot.indexOf(k);return`<button class="it${s===p.slot?' on':''}" data-k="${esc(k)}" title="${esc((ITEMS[k]&&ITEMS[k].desc)||itemName(k))}"><span class="ic">${itemIcon(k)}</span><em>${fmtN(n)}</em>${s>=0?`<small>${s+1}</small>`:''}<span class="nm">${esc(itemName(k))}</span></button>`}).join(''));
  const R=RECIPES.map((r,k)=>({r,k,ok:canCraft(r)})).filter(o=>!invQ||itemName(o.r.out).toLowerCase().includes(invQ)||Object.keys(o.r.need).some(n=>n.toLowerCase().includes(invQ)));R.sort((a,b)=>b.ok-a.ok||a.k-b.k);
  putHtml(rec,R.map(({r,k,ok})=>{const jobs=JOBS.filter(j=>j.r===r).length,st=r.at&&!nearStation(r.at);
    return`<div class="rc${ok?'':' no'}"><span class="ic">${itemIcon(r.out)}</span><div class="rt"><b>${esc(itemName(r.out))}${r.n>1?` <i>× ${r.n}</i>`:''}</b><span>${Object.entries(r.need).map(([q,n])=>{const h=invCount(q);return`<u class="${h<n?'lack':''}">${esc(itemName(q))} ${h<n?fmtN(h)+' / ':''}${n}</u>`}).join('')}${r.at?`<u class="${st?'lack':''}">${st?'needs a ':'at the '}${esc(r.at.toLowerCase())}</u>`:''}</span></div>${jobs?`<span class="ring" data-r="${k}"><svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11"/><circle class="fg" cx="14" cy="14" r="11" pathLength="100"/></svg><b>${jobs}</b></span>`:''}<button class="btn sm mk" data-r="${k}" aria-disabled="${!ok}" title="${esc((ITEMS[r.out]&&ITEMS[r.out].desc)||(id(r.out)>0?M[id(r.out)].desc:'')||'')}">${r.time?'Smelt':'Craft'}</button></div>`}).join('')||'<p class="ivhint">No recipe with that name.</p>')}
/* keep the open panel up to date a few times a second */
let invT=0,invLast=-1;
on('frame',dt=>{if(panelOn!=='inv')return;invT+=dt;if(invT>240){invT=0;const s=invV+':'+JOBS.length+':'+PL[0].slot+PL[1].slot+!!G.p2+(nearStation('Workbench')?1:0)+(nearStation('Furnace')?1:0);if(s!==invLast){invLast=s;invDraw()}}
  if(JOBS.length)for(const e of document.querySelectorAll('#invRec .ring')){const r=RECIPES[+e.dataset.r],j=JOBS.find(q=>q.r===r);if(j)e.querySelector('.fg').style.strokeDashoffset=100-100*j.t/(r.time*HZ)}});

/* ---- saved with the world ---- */
SAVES.inv={get:()=>({stock:[...INV],hot:PL.map(p=>p.hot.slice()),kit:kitGiven,jobs:JOBS.map(j=>[j.r.out,j.t])}),
  set:d=>{INV.clear();JOBS.length=0;for(const p of PL)p.hot.fill(null);kitGiven=!!(d&&d.kit);if(d){for(const [k,n] of d.stock||[])INV.set(k,n);(d.hot||[]).forEach((h,k)=>{if(PL[k])for(let q=0;q<9;q++)PL[k].hot[q]=h[q]||null});for(const [o,t] of d.jobs||[]){const r=RECIPES.find(q=>q.out===o&&q.time);if(r)JOBS.push({r,t})}}invBump();playUi();invDraw()}};
on('wipe',()=>{INV.clear();JOBS.length=0;for(const k in INVF)delete INVF[k];for(const p of PL){p.hot.fill(null);p.slot=0}kitGiven=false;invBump()});
