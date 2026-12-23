/* ================= Goals =================
   goal(id,n) adds n (1 when left out) to a goal. Unknown names are ignored, so any system may call it.
   Each goal: id, chapter, name, how to do it, target n, reward {key:count}, need() false hides it where the world has no such thing,
   see() is asked twice a second while the goal is open and answers the progress so far.
   The one on screen is the first open goal, or the one picked in the panel. Shown in Explore mode, or when switched on (key J). */
const GCH=['First steps','Under the ground','The wide world','Machines','Giants'];
const GOALS=[],gById={},GS={p:{},done:{},bio:{},track:null,min:false,show:false,t:0,out:0,night:0};
const gDef=(ch,id,name,how,n,rew,o)=>{const g=Object.assign({ch,id,name,how,n,rew},o);GOALS.push(g);gById[id]=g};
/* who is out there: the miner, or what it rides, or any unit you steer */
const gMe=()=>ctrlU&&!ctrlU.dead?ctrlU:G.mode==='play'&&G.p1&&!G.p1.dead?G.p1:null;
const gDepth=u=>(u.y-surfY[Math.max(0,Math.min(W-1,Math.round(u.x)))])*0.5;
const gSea=()=>BIOMES.some(b=>b.id==='ocean');
/* true when one of these materials is within reach of u */
function gNear(u,L,rx,ry,test){const x0=Math.max(1,Math.round(u.x-rx)),x1=Math.min(W-2,Math.round(u.x+rx)),y0=Math.max(1,Math.round(u.y-ry-6)),y1=Math.min(H-2,Math.round(u.y+ry));
  for(let y=y0;y<=y1;y++)for(let x=x0+(y&1),i=y*W+x;x<=x1;x+=2,i+=2)if(L.includes(type[i])&&(!test||test(i)))return true;return false}
const gIds=(...n)=>n.map(k=>id(k)).filter(t=>t>0);
let gLight=null,gCry=null;
/* metres covered since the last look */
function gWay(u,kinds,ok){if(!u||!kinds.includes(u.kind)){return 0}const k='w'+u.uid,l=GS[k];GS[k]=[u.x,u.y];if(!l||!ok(u))return 0;const d=Math.hypot(u.x-l[0],u.y-l[1])*0.5;return d<60?d:0}
const gWet=u=>{const t=type[Math.max(0,Math.min(H-1,Math.round(u.y-4)))*W+Math.max(0,Math.min(W-1,Math.round(u.x)))];return mState[t]===LIQUID};
function gUnder(u){let y=Math.round(u.y-4),n=0;const x=Math.max(1,Math.min(W-2,Math.round(u.x)));while(y>1&&n<700&&mState[type[y*W+x]]===LIQUID){y--;n++}return n*0.5}

gDef(0,'dig','Break ground','Hold the mouse button on the ground to dig.',200,{Torch:12});
gDef(0,'bench','Set up shop','Open the inventory with I and craft a workbench.',1,{Planks:20});
gDef(0,'steel','Hard as steel','Smelt iron and coal into steel at a furnace.',1,{Ladder:30});
gDef(0,'sentry','On guard','Place a sentry. It shoots at anything that comes for you.',1,{Medkit:2},{see:()=>units.some(u=>u.kind==='sentry')?1:0});
gDef(1,'light','Light in the dark','Go more than 20 m down and place a torch or a lamp.',1,{Torch:20},{see:()=>{const u=gMe();if(!u||gDepth(u)<20)return 0;gLight=gLight||gIds('Torch','Lamp','Street light');return gNear(u,gLight,26,20)?1:0}});
gDef(1,'crystal','The glowing room','Find a cave where crystals grow.',1,{Diamond:6},{see:()=>{const u=gMe();if(!u||gDepth(u)<15)return 0;gCry=gCry||gIds('Blue crystal','Violet crystal','Green crystal');return gNear(u,gCry,34,26)?1:0}});
gDef(1,'deep','Going down','Reach 200 m below the ground.',200,{Medkit:3,Dynamite:5},{unit:'m',see:()=>{const u=gMe();return u?Math.max(0,gDepth(u)):0}});
gDef(1,'gem','Something that sparkles','Dig out a diamond.',1,{Steel:20});
gDef(1,'core','The bottom of the world','Reach the hot rock right above the bedrock.',1,{Diamond:20},{see:()=>{const u=gMe();return u&&u.y>H-170&&gDepth(u)>60?1:0}});
gDef(2,'biomes','Grand tour','Set foot in every land.',9,{Glass:40,Copper:40},{see:()=>{const u=gMe();if(u){const b=BIOMES[biomeAt(u.x)];if(b&&gDepth(u)<40)GS.bio[b.id]=1}let n=0;for(const b of BIOMES)if(GS.bio[b.id])n++;return n}});
gDef(2,'storm','Weather the storm','Stay outside in a thunderstorm for 30 seconds.',30,{Lamp:10,Wire:40},{unit:'s',add:()=>{const u=gMe();return u&&gDepth(u)<4&&WX.storm>0.5?0.5:0}});
gDef(2,'night','Until the sun comes up','Get through a whole night.',1,{Torch:20,Medkit:1},{add:()=>{if(!gMe()){GS.night=0;return 0}if(isNight()){GS.night+=0.5;return 0}const n=GS.night;GS.night=0;return n>=40||n>=G.dayLen*0.25?1:0}});
gDef(2,'sky','Above the clouds','Stand on something 60 m above the ground.',1,{Glass:30},{see:()=>{const u=gMe();return u&&gDepth(u)<-60&&blocks(Math.round(u.x),Math.round(u.y)+1)?1:0}});
gDef(2,'trade','Good neighbours','Trade with a village.',1,{Gold:20},{need:()=>Object.keys(SAVES).some(k=>/villag|town|trade/i.test(k))});
gDef(3,'lamp','Let there be light','Run a lamp or a machine from a power grid.',1,{'Power cable':20},{need:()=>typeof gridStats==='function',see:()=>gridStats().used>0?1:0});
gDef(3,'rail','All aboard','Ride a mine cart for 100 m.',100,{Rail:60},{unit:'m',need:()=>!!UK.cart,add:()=>gWay(gMe(),['cart'],()=>true)});
gDef(3,'fly','Off the ground','Fly 500 m in a helicopter or a plane.',500,{Iron:60},{unit:'m',need:()=>!!(UK.heli||UK.plane),add:()=>gWay(gMe(),['heli','plane'],u=>gDepth(u)<-5)});
gDef(3,'dive','Silent running','Take a submarine 40 m under water.',40,{Titanium:20},{unit:'m',need:()=>!!UK.sub&&gSea(),see:()=>{const u=gMe();return u&&u.kind==='sub'&&gWet(u)?gUnder(u):0}});
gDef(3,'bore','Through the mountain','Drill 100 m with the mole machine.',100,{Diamond:8},{unit:'m',need:()=>!!UK.mole,add:()=>gWay(gMe(),['mole'],u=>gDepth(u)>6)});
gDef(3,'reactor','Critical mass','Keep a reactor running for 20 seconds.',20,{'Fuel rod':12,'Control rod':12},{unit:'s',need:()=>typeof gridStats==='function',add:()=>gridStats().cores.some(c=>c.P>50)?0.5:0});
gDef(4,'kaiju-fire','Put out the fire','Defeat Ormagar, the Furnace Back.',1,{Diamond:15},{need:()=>!!UK.kaiju});
gDef(4,'kaiju-ice','Thaw','Defeat Boreath, the Walking Glacier. Heat breaks its plates.',1,{Diamond:15},{need:()=>!!UK.glacier});
gDef(4,'kaiju-storm','Clear skies','Defeat Skarvane, the Stormwing. Aim for the core in its chest.',1,{Diamond:15},{need:()=>!!UK.stormwing});
gDef(4,'kaiju-worm','Solid ground','Defeat Thrumgrave, the Undermaw. Its throat glows where it is soft.',1,{Diamond:15},{need:()=>!!UK.undermaw});
gDef(4,'kaiju-sea','Calm water','Defeat Maelith, the Drowned Crown. Hit the eye.',1,{Diamond:15},{need:()=>!!UK.drowner&&gSea()});

/* ---- progress ---- */
const gOpen=g=>!GS.done[g.id]&&(!g.need||g.need());
const gList=()=>GOALS.filter(g=>GS.done[g.id]||!g.need||g.need());
const gGoal=g=>g.id==='biomes'?Math.max(1,BIOMES.length||9):g.id==='deep'?Math.min(200,Math.max(40,Math.round((H-surfY[W>>1])*0.3))):g.n;
const gNow=()=>{const t=GS.track&&gById[GS.track];return t&&gOpen(t)?t:GOALS.find(gOpen)||null};
const gKey=k=>ITEMS[k]&&ITEMS[k].name||k,gRew=g=>Object.keys(g.rew).map(k=>`${gKey(k)} × ${g.rew[k]}`).join(', ');
function goalSet(gid,v){const g=gById[gid];if(!g||GS.done[gid]||war.on||!(v>(GS.p[gid]||0)))return;GS.p[gid]=v;GS.dirty=true;if(v<gGoal(g)-1e-6)return;
  GS.done[gid]=1;GS.p[gid]=gGoal(g);if(GS.track===gid)GS.track=null;for(const k in g.rew)if(ITEMS[k]||id(k)>0)invAdd(k,g.rew[k]);
  const L=gList(),n=L.filter(q=>GS.done[q.id]).length;toast(g.name,`Goal ${n} of ${L.length} done. Reward: ${gRew(g)}`,6500);sfx('done');if(n===L.length)toast('Every goal is done','The world is yours now.',9000);
  if(panelOn==='goals')drawPanel()}
function goal(gid,n){const g=gById[gid];if(g)goalSet(gid,(GS.p[gid]||0)+(n===undefined?1:+n||0))}
on('mined',(name,n)=>{goal('dig',n);if(name==='Diamond')goal('gem')});
on('crafted',out=>{if(out==='Workbench')goal('bench');else if(out==='Steel')goal('steel')});
on('step',()=>{if(frame%60||war.on||genProgress()<1)return;
  for(const g of GOALS){if(!g.see&&!g.add)continue;if(!gOpen(g))continue;if(g.add){const a=g.add();if(a>0)goal(g.id,a)}else goalSet(g.id,Math.floor(g.see()))}});
function gReset(){GS.p={};GS.done={};GS.bio={};GS.track=null;GS.night=0;for(const k in GS)if(/^w\d/.test(k))delete GS[k];GS.dirty=true}
on('wipe',gReset);on('ready',()=>{GS.dirty=true});
SAVES.missions={get:()=>({p:GS.p,done:GS.done,bio:GS.bio,track:GS.track,min:GS.min,show:GS.show}),set:d=>{gReset();if(!d)return;for(const k in d.p||{})if(gById[k])GS.p[k]=+d.p[k]||0;for(const k in d.done||{})if(gById[k])GS.done[k]=1;Object.assign(GS.bio,d.bio);GS.track=d.track||null;GS.min=!!d.min;GS.show=!!d.show}};

/* ---- the small card at the top left ---- */
const gCard=document.createElement('div');gCard.className='gl';gCard.hidden=true;
gCard.innerHTML='<div class="gl-h"><button class="gl-t" data-a="all"><b></b></button><button class="gl-m" data-a="min"></button></div><p></p><div class="gl-b"><i><u></u></i><span></span></div>';
el('hudL').append(gCard);
gCard.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;if(b.dataset.a==='min'){GS.min=!GS.min;gDraw()}else openPanel('goals');b.blur()});
const gFmt=(g,v)=>{const n=gGoal(g),u=g.unit?' '+g.unit:'';return`${Math.min(n,Math.floor(v)).toLocaleString()} of ${n.toLocaleString()}${u}`};
function gDraw(){GS.dirty=false;const g=gNow(),on=!!g&&!war.on&&(G.mode==='play'||GS.show)&&genProgress()>=1;if(gCard.hidden===on)gCard.hidden=!on;if(!on)return;
  const q=s=>gCard.querySelector(s),n=gGoal(g),v=GS.p[g.id]||0;q('.gl-t b').textContent=g.name;q('.gl-t').setAttribute('aria-label',g.name+'. Show all goals');q('p').textContent=g.how;q('p').hidden=GS.min;q('.gl-b').hidden=GS.min&&n<=1||n<=1;
  q('.gl-b u').style.transform=`scaleX(${Math.min(1,v/n).toFixed(3)})`;q('.gl-b span').textContent=gFmt(g,v);const m=q('.gl-m');m.textContent=GS.min?'+':'−';m.setAttribute('aria-label',GS.min?'Show the text':'Hide the text')}
on('frame',dt=>{GS.t+=dt;if(GS.t<250)return;GS.t=0;const m=G.mode+war.on+(genProgress()>=1);if(GS.dirty||GS.m!==m){GS.m=m;gDraw();if(panelOn==='goals')gBars()}});

/* ---- the panel with all of them ---- */
defPanel('goals','Goals',b=>{const L=gList(),n=L.filter(g=>GS.done[g.id]).length,now=gNow();
  b.innerHTML=`<div class="gl-sum"><span>${n} of ${L.length} done</span><button class="set sw${GS.show?' on':''}" role="switch" aria-checked="${GS.show}" data-a="show"><span>Always show on screen</span></button></div>`+GCH.map((c,k)=>{const Q=L.filter(g=>g.ch===k);if(!Q.length)return'';
    return`<h3 class="sv-h">${c}</h3><ul class="gl-l">${Q.map(g=>{const d=GS.done[g.id],t=gGoal(g);return`<li data-g="${g.id}" class="${d?'done':g===now?'now':''}"><span class="gl-c" aria-hidden="true"></span><div><b>${esc(g.name)}</b><span>${esc(g.id==='deep'?g.how.replace('200',t):g.how)}</span>${!d&&t>1?`<div class="gl-b"><i><u></u></i><span></span></div>`:''}<small>${d?'Done':'Reward: '+esc(gRew(g))}</small></div>${d||g===now?'':`<button class="btn sm" data-a="track">Follow</button>`}</li>`}).join('')}</ul>`}).join('');gBars();
  b.onclick=e=>{const t=e.target.closest('[data-a]');if(!t)return;if(t.dataset.a==='show')GS.show=!GS.show;else{GS.track=t.closest('li').dataset.g;if(G.mode!=='play')GS.show=true}const y=b.scrollTop;gDraw();drawPanel();b.scrollTop=y}});
function gBars(){for(const li of document.querySelectorAll('#panelBody .gl-l li')){const g=gById[li.dataset.g],u=li.querySelector('.gl-b u');if(!u)continue;const v=GS.p[g.id]||0;u.style.transform=`scaleX(${Math.min(1,v/gGoal(g)).toFixed(3)})`;li.querySelector('.gl-b span').textContent=gFmt(g,v)}}
document.addEventListener('keydown',e=>{if((e.key!=='j'&&e.key!=='J')||e.repeat||e.ctrlKey||e.metaKey||e.altKey||(e.target.matches&&e.target.matches('input:not([type=range]),textarea,select')))return;openPanel('goals')});
/* for the tests */
on('ready',()=>{const c=window.__crucible;if(c&&!c.goals)c.goals={GS,GOALS,goal,goalSet,gNow,gList,gMe}});
