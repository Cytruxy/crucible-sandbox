/* ================= UI ================= */
const $=s=>document.getElementById(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rgbCss=id=>{const c=M[id].rgb;return `rgb(${c[0]},${c[1]},${c[2]})`};
const toolsEl=$('tools');
toolsEl.innerHTML=TOOLS.map(([k,n])=>`<button class="btn" data-tool="${k}">${n}</button>`).join('');
toolsEl.addEventListener('click',e=>{const b=e.target.closest('[data-tool]');if(b)selectTool(b.dataset.tool)});
$('digBtn').addEventListener('click',()=>selectTool('dig'));
$('brush').addEventListener('input',e=>setBrush(+e.target.value));
let running=true,speed=1,acc=0;
const SPEEDS=[[0.5,'½×'],[1,'1×'],[2,'2×'],[3,'3×']];
$('speed').innerHTML=SPEEDS.map(([v,l])=>`<button data-v="${v}" class="${v===1?'on':''}">${l}</button>`).join('');
$('speed').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;speed=+b.dataset.v;[...$('speed').children].forEach(c=>c.classList.toggle('on',c===b))});
function updStats(){$('stats').innerHTML=`<span><b>${fps}</b> fps</span><span><b>${awakeN.toLocaleString()}</b> of <b>${NC.toLocaleString()}</b> chunks awake</span>`;updPlace()}
/* ---- where the camera is: biome and height (one cell is half a metre) ---- */
function biomeHere(){if(typeof BIOMES==='undefined'||typeof biomeAt!=='function')return null;const b=biomeAt(Math.max(0,Math.min(W-1,Math.round(VX+viewW()/2))));return typeof b==='number'?BIOMES[b]:typeof b==='string'?BIOMES.find(o=>o.id===b||o.name===b):b}
function updPlace(){const el=$('place');if(!el)return;const x=Math.max(0,Math.min(W-1,Math.round(VX+viewW()/2))),d=Math.round((VY+viewH()/2-surfY[x])*0.5),b=biomeHere();
  el.innerHTML=`<span>${b?esc(b.name):''}</span><span>${d>12?d.toLocaleString()+' m down':d<-60?(-d).toLocaleString()+' m up':'surface'}</span>`}
/* a settings switch */
function setSw(id,v){const b=$(id);b.classList.toggle('on',!!v);b.setAttribute('aria-checked',v?'true':'false')}
function setRunning(v){running=v;$('play').textContent=v?'Pause':'Play';$('pausedTag').style.display=v?'none':'block'}
$('play').addEventListener('click',()=>setRunning(!running));
$('stepb').addEventListener('click',()=>{setRunning(false);step()});
$('tHeat').addEventListener('click',()=>{heatView=!heatView;setSw('tHeat',heatView)});
$('tPress').addEventListener('click',()=>{pressView=!pressView;setSw('tPress',pressView)});
$('tGlow').addEventListener('click',()=>{glowOn=!glowOn;setSw('tGlow',glowOn)});
$('tOver').addEventListener('click',()=>{overwrite=!overwrite;setSw('tOver',overwrite)});
const DIRN=[['Right','→'],['Down','↓'],['Left','←'],['Up','↑']];
$('dirSeg').innerHTML=DIRN.map(([n,a],k)=>`<button data-d="${k}" aria-label="${n}" class="${k===0?'on':''}">${a}</button>`).join('');
$('dirSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setDir(+b.dataset.d)});
function setDir(d){repDir=d;[...$('dirSeg').children].forEach((c,k)=>c.classList.toggle('on',k===d))}
$('delSeg').innerHTML=[1,2,3,4].map(k=>`<button data-k="${k}" class="${k===1?'on':''}">${k}</button>`).join('');
$('delSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;repDel=+b.dataset.k;[...$('delSeg').children].forEach(c=>c.classList.toggle('on',c===b))});
$('placeSeg').innerHTML=[['auto','Auto'],['block','Blocks'],['grains','Grains']].map(([k,l])=>`<button data-k="${k}" class="${k==='auto'?'on':''}">${l}</button>`).join('');
$('placeSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;placeMode=b.dataset.k;[...$('placeSeg').children].forEach(c=>c.classList.toggle('on',c===b))});
$('projSeg').innerHTML=[['0','Light'],['1','Medium'],['2','Heavy'],['3','Mortar'],['4','Rockets'],['5','20 mm'],['7','Minigun'],['8','Railgun']].map(([k,l])=>`<button data-k="${k}" class="${k==='1'?'on':''}">${l}</button>`).join('');
$('projSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;setProj(+b.dataset.k)});
document.addEventListener('keydown',e=>{
  if(e.target.matches&&e.target.matches('input,textarea'))return;
  if(e.code==='Space'){e.preventDefault();setRunning(!running)}
  else if(e.key==='['){setBrush(brush-1)}else if(e.key===']'){setBrush(brush+1)}
  else if(e.key==='r'||e.key==='R'){setDir((repDir+1)&3)}
  else if(e.key==='h'||e.key==='H'){$('tHeat').click()}
  else if(e.key==='b'||e.key==='B'){$('tPress').click()}
  else if((e.key==='g'||e.key==='G')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){selectTool('dig')}
});

function selectMat(id){sel={kind:'mat',id};refreshSel()}
function selectTool(t){if(!TOOLS.some(x=>x[0]===t))return;sel={kind:'tool',tool:t};refreshSel()}
function stateName(id){return['empty','solid','powder','liquid','gas','fire','device'][mState[id]]}
function refreshSel(){
  if(ctrlU&&G.mode!=='play'&&!(sel.kind==='tool'&&(sel.tool==='pilot'||UK[sel.tool])))uRelease();
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',sel.kind==='tool'&&b.dataset.tool===sel.tool&&(b.dataset.proj===undefined||+b.dataset.proj===projKind)));
  document.querySelectorAll('.mat[data-id],.el[data-z]').forEach(b=>{const on=sel.kind==='mat'&&(b.dataset.id?+b.dataset.id===sel.id:M[sel.id].el&&M[sel.id].el.z===+b.dataset.z);b.classList.toggle('on',on)});
  const card=$('selCard');
  if(sel.kind==='tool'){const n=TOOLS.find(t=>t[0]===sel.tool)[1];card.innerHTML=`<div class="sw" style="background:var(--raised);color:var(--text)">${n[0]}</div><div><h2>${n}</h2><div class="meta">Tool</div></div><p class="notes">${TOOLINFO[sel.tool]}</p>`;
    $('dirCard').hidden=!/^(mech|kaiju|car|sport|tank2?|aircannon|sub|mole|heli|plane|railset)$/.test(sel.tool||'');$('placeCard').hidden=true;$('projCard').hidden=sel.tool!=='launch'&&sel.tool!=='sentry';updChip();return}
  const o=M[sel.id],e=o.el;
  const meta=[stateName(sel.id)];
  if(e){meta.unshift(`#${e.z} ${CATS[e.cat][0].toLowerCase()}`)}
  if(mState[sel.id]!==GAS&&mState[sel.id]!==FIRE&&mState[sel.id]!==SPECIAL)meta.push(`${+mDen[sel.id].toPrecision(3)} g/cm³`);
  let notes=e?elementNotes(e):(o.desc||'');
  if(o.custom)notes=o.summary||'';
  const phases=e?['s','l','g'].filter(k=>e.ids[k]!==undefined).map(k=>`<button class="btn sm ${e.ids[k]===sel.id?'on':''}" data-phase="${e.ids[k]}">${esc(M[e.ids[k]].name)}</button>`).join(''):'';
  const temps=e?`<div class="meta" style="grid-column:1/-1">Melts ${e.mp>=e.bp?'(sublimes) ':''}${e.mp} °C · boils ${e.bp} °C${e.z>=104?' · values predicted':''}</div>`:'';
  card.innerHTML=`<div class="sw" style="background:${rgbCss(sel.id)}">${e?esc(e.sym):''}</div><div><h2>${esc(o.name)}</h2><div class="meta">${esc(meta.join(' · '))}</div></div>${temps}<p class="notes">${esc(notes)}</p>${phases?`<div class="phases">${phases}</div>`:''}`;
  card.querySelectorAll('[data-phase]').forEach(b=>b.addEventListener('click',()=>selectMat(+b.dataset.phase)));
  $('dirCard').hidden=!(mBeh[sel.id]===B_REP||mBeh[sel.id]===B_NOT||mBeh[sel.id]===B_ACC||mDirM[sel.id]);
  $('placeCard').hidden=!(e&&o.phase==='s');$('projCard').hidden=true;updChip();
}
function updChip(){const c=$('selChip');if(!c)return;
  if(sel.kind==='tool'){const n=TOOLS.find(t=>t[0]===sel.tool)[1];c.innerHTML=`<i style="background:var(--panel2);color:var(--ink)">${esc(n[0])}</i><div><small>Tool</small><b>${esc(n)}</b></div>`;return}
  const o=M[sel.id];c.innerHTML=`<i style="background:${rgbCss(sel.id)}">${o.el?esc(o.el.sym):''}</i><div><small>Drawing with</small><b>${esc(o.name)}</b></div>`}
function elementNotes(e){
  const s=e.sym,n=[];
  if(e.hard)n.push('Hard metal that shrugs off most blasts.');
  if(ALKW[s])n.push(ALKW[s][2]?'Explodes on contact with water, giving off hydrogen.':'Reacts with water, giving off hydrogen and leaving lye.');
  if(['Ca','Sr','Ba'].includes(s))n.push('Fizzes in water, giving off hydrogen.');
  if(s==='Mg')n.push('Burns with a blinding white flame near 2800 °C; water makes it worse.');
  if(s==='Al')n.push('Grains burn hot. With rust and enough heat it becomes thermite. Gallium makes it crumble, mercury and lye eat it.');
  if(s==='Ga')n.push('Melts at 30 °C and makes aluminium crumble.');
  if(s==='Hg')n.push('Liquid metal at room temperature; eats aluminium; toxic vapour.');
  if(s==='P')n.push('White phosphorus: catches fire in air above 30 °C.');
  if(s==='S')n.push('Burns blue into choking sulfur dioxide.');
  if(s==='F')n.push('The most reactive element: attacks metals, water, glass and almost everything else.');
  if(s==='Cl')n.push('Heavy toxic gas. Turns metals into salts and sodium into table salt; explosive with hydrogen.');
  if(s==='Br')n.push('Fuming red liquid; aluminium bursts into flame in it.');
  if(s==='I')n.push('Sublimes into violet vapour when warmed.');
  if(s==='H')n.push('Lightest gas. Burns and explodes with oxygen.');
  if(s==='O')n.push('Feeds fires and makes them burn hotter.');
  if(s==='N')n.push('Mostly inert. Liquid nitrogen at −196 °C freezes things fast.');
  if(s==='Fe')n.push('Rusts slowly in water and oxygen, faster in salt water.');
  if(s==='C')n.push('Graphite: conducts electricity and slows neutrons.');
  if(e.cat==='ng')n.push(s==='Rn'?'Radioactive noble gas, heavy enough to sink.':'Inert noble gas.');
  if(GLOWGAS[s]&&e.room==='gas')n.push('Glows when current passes through it.');
  const r=M[e.main];
  if(r.rad)n.push(`Radioactive: gives off radiation and heat, decays into ${ELBY[r.decayToSym]?ELBY[r.decayToSym].name.toLowerCase():'lighter elements'}.`);
  if(r.fiss)n.push('Fissile: neutrons split it, releasing more neutrons and lots of heat, so a big enough lump runs away into a meltdown.');
  if(NABS[s])n.push('Soaks up neutrons, useful for control rods.');
  if(TOX[s])n.push('Toxic to walkers.');
  if(e.metal&&!ALKW[s])n.push('Conducts electricity.');
  if(e.z>=104)n.push('Synthetic superheavy element that falls apart almost at once.');
  return n.join(' ');
}

/* ---- tabs ---- */
const nm=n=>id(n);
/* ground, rock and ores of the big world (05b-earth.js); names that are not in the game are skipped */
const EARTH=['@dig','Soil','Turf','Jungle turf','Dry grass','Mycelium','Clay','Jungle mud','Peat','Permafrost','Packed snow','Limestone','Sandstone','Red rock','Mossy stone','Granite','Slate','Basalt','Deepstone','Obsidian','Bedrock',
  'Coal','Iron','Copper','Tin','Silver','Gold','Platinum','Titanium','Uranium','Diamond','Ruby','Emerald','Blue crystal','Violet crystal','Green crystal','Glowcap',
  'Planks','Thatch','Stone brick','Lantern','Oak leaves','Pine needles','Autumn leaves','Jungle leaves','Blossom','Palm leaves','Cactus','Mushroom stem','Red mushroom cap','Violet mushroom cap','Red coral','Yellow coral','Seaweed'];
const GROUPS=[
  ['basics','Basics',['@dig','Sand','Dirt','Stone','Wall','Water','Salt water','Ice','Snow','Salt','Oil','Lava','Glass','Wood','Steam','Smoke','Fire','Ash','Carbon dioxide','Dry ice']],
  ['earth','Earth',EARTH],
  ['table','Periodic table',null],
  ['react','Reactive',['Gunpowder','Nitroglycerin','C-4','Thermite','Fuse','Methane','Acid','Hydrofluoric acid','Lye','Rust','Hydrogen','Oxygen','Fluorine','Chlorine','Bromine','Sodium','Potassium','Caesium','Phosphorus','Magnesium','Liquid nitrogen','Liquid oxygen']],
  ['elec','Electronics',['Wire','Battery','Clock','Repeater','NOT gate','Particle accelerator','Lamp','Heat coil','Heater','Cooler','Neon','Argon','Mercury']],
  ['mach','Machines',['@pilot','@aircannon','@boulder','Compressor','Burst valve','Boulder','@car','@sport','@tank','@tank2','@trackset','Cannon','Armor plate','Track','Booster','Chassis','Body panel','Wheel','Engine','Steam engine','Electric motor','Fuel tank','Water tank','Gear','Conveyor belt','Fan','Pump','Drill','Generator','Battery','Wire','Lamp','Oil','Methane','Water']],
  ['weap','Weapons',['@pilot','@sentry','@mech','@kaiju','@w:0','@w:1','@w:2','@w:5','@w:7','@w:8','@w:3','@w:4','@aircannon','@boulder','@tank','@tank2','Wreckage','Cannon','Minigun mount','Autocannon mount','Rocket pod','Mortar tube','Railgun mount','Armor plate','Gunpowder','C-4','Nitroglycerin','Thermite']],
  ['nuke','Nuclear',['Uranium','Plutonium','Thorium','Radium','Polonium','Radon','Californium','Nuclear waste','Particle accelerator','Antimatter','@neutron','@gamma','Lead','Boron','Cadmium','Carbon','Water']],
  ['life','Life',['@npc','@kaiju','Seed','Tree seed','Dirt','Grass','Water','Plant','Root','Stem','Leaf','Flower','Trunk','Dead plant','Wood','Clone','Void']],
  ['tools','Tools',['@dig','@erase','@launch','@heat','@cool','@wind','@spark','@ignite','@npc','@neutron','@gamma']],
  ['custom','Custom',null],
];
for(const g of GROUPS)if(g[2]&&EXTRA[g[0]])g[2].push(...EXTRA[g[0]]);
const tabsEl=$('tabs'),pane=$('pane');let curTab='basics';
tabsEl.innerHTML=GROUPS.map(g=>`<button data-tab="${g[0]}">${g[1]}</button>`).join('');
const flyEl=$('fly');let flyFor=null,flyT=0,flyAt=0;
function openFly(b){if(b.dataset.tab==='table')return;closeOther('fly');clearTimeout(flyT);
  if(flyFor!==b||!flyEl.classList.contains('open')){curTab=b.dataset.tab;renderPane();flyEl.scrollTop=0}
  flyFor=b;[...tabsEl.children].forEach(c=>c.classList.toggle('open',c===b));
  const r=b.getBoundingClientRect(),fw=flyEl.offsetWidth||620;flyEl.style.left=Math.max(8,Math.min((innerWidth||1024)-fw-8,r.left))+'px';flyEl.classList.add('open');flyAt=performance.now()}
function closeFly(){clearTimeout(flyT);flyEl.classList.remove('open');flyFor=null;[...tabsEl.children].forEach(c=>c.classList.remove('open'))}
function laterClose(el,fn){return()=>{clearTimeout(el._t);el._t=setTimeout(()=>{if(el.contains(document.activeElement)&&document.activeElement.matches('input,textarea'))return;fn()},280)}}
const flyLater=laterClose(flyEl,closeFly);
tabsEl.addEventListener('mouseover',e=>{const b=e.target.closest('[data-tab]');if(b){clearTimeout(flyEl._t);if(b.dataset.tab==='table'){closeFly();return}openFly(b)}});
tabsEl.addEventListener('mouseleave',flyLater);
flyEl.addEventListener('mouseenter',()=>clearTimeout(flyEl._t));flyEl.addEventListener('mouseleave',flyLater);
tabsEl.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;if(b.dataset.tab==='table'){closeFly();openPT();return}
  if(flyFor===b&&flyEl.classList.contains('open')&&e.pointerType!=='mouse'&&e.detail!==0&&!window.matchMedia('(hover:hover)').matches)closeFly();else openFly(b)});
flyEl.addEventListener('click',e=>{const m=e.target.closest('.mat');if(m&&!e.target.classList.contains('x')&&curTab!=='custom')setTimeout(closeFly,120)});
/* the selection chip shows full details on hover */
const selFly=$('selFly'),selChip=$('selChip');
function placeUnder(fl,el){const r=el.getBoundingClientRect(),fw=fl.offsetWidth||380;fl.style.left=Math.max(8,Math.min((innerWidth||1024)-fw-8,r.left))+'px'}
const selLater=laterClose(selFly,()=>selFly.classList.remove('open'));
selChip.addEventListener('mouseenter',()=>{closeOther('selFly');clearTimeout(selFly._t);placeUnder(selFly,selChip);selFly.classList.add('open')});
selChip.addEventListener('click',()=>{if(selFly.classList.contains('open'))selFly.classList.remove('open');else{closeOther('selFly');placeUnder(selFly,selChip);selFly.classList.add('open')}});
selChip.addEventListener('mouseleave',selLater);selFly.addEventListener('mouseenter',()=>clearTimeout(selFly._t));selFly.addEventListener('mouseleave',selLater);
/* settings and travel drop-downs: open on hover or click, right-aligned to their button */
const setFly=$('setFly'),setBtn=$('setBtn'),travFly=$('travFly'),travBtn=$('travBtn');
function dropDown(fl,btn,keep,before){
  const later=laterClose(fl,()=>fl.classList.remove('open'));
  const open=()=>{closeOther(keep);clearTimeout(fl._t);if(before)before();const r=btn.getBoundingClientRect(),fw=fl.offsetWidth;fl.style.left=Math.max(8,Math.min((innerWidth||1024)-fw-8,r.right-fw))+'px';fl.classList.add('open')};
  btn.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')open()});btn.addEventListener('click',e=>{if(fl.classList.contains('open')&&!(e.detail&&matchMedia('(hover:hover)').matches))fl.classList.remove('open');else open()});
  btn.addEventListener('mouseleave',later);fl.addEventListener('mouseenter',()=>clearTimeout(fl._t));fl.addEventListener('mouseleave',later)}
dropDown(setFly,setBtn,'setFly',()=>{$('seedNow').textContent=worldSeed});
dropDown(travFly,travBtn,'travFly',drawTravel);
function drawTravel(){
  const L=typeof BIOMES==='undefined'?[]:BIOMES,here=biomeHere(),x=Math.max(0,Math.min(W-1,Math.round(VX+viewW()/2))),dep=y=>{const d=Math.round((y-surfY[x])*0.5);return d>12?d.toLocaleString()+' m':'0 m'},cy=VY+viewH()/2;
  const lv=[['Surface',surfY[x]],['Deep',Math.round(H*0.6)],['Core',H-140]];let at=0,bd=1e9;lv.forEach((v,k)=>{const d=Math.abs(v[1]-cy);if(d<bd){bd=d;at=k}});
  $('travList').innerHTML=(L.length?`<div class="grp"><h3>Biomes</h3>${L.map((b,k)=>`<button class="go${b===here?' on':''}" data-b="${k}"${b===here?' aria-current="true"':''}>${esc(b.name)}<small>${b.x1!==undefined?((b.x1-b.x0)*0.5/1000).toFixed(1)+' km wide':''}</small></button>`).join('')}</div>`:'')
    +`<div class="grp"><h3>Straight down from here</h3>${lv.map(([n,y],k)=>`<button class="go${k===at?' on':''}" data-y="${y}">${n}<small>${dep(y)}</small></button>`).join('')}</div>`
    +(VL.length?`<div class="grp"><h3>Villages</h3>${VL.map((v,k)=>`<button class="go" data-v="${k}">${esc(v.name)}<small>${esc((BIOMES[biomeAt(v.x0+v.x1>>1)]||BIOMES.find(b=>b.id===v.b)||{name:''}).name||'')}</small></button>`).join('')}</div>`:'')}
/* in Explore mode the miner goes along */
function travelTo(x,y,z){const u=G.mode==='play'&&G.p1;if(u){if(u.riding){toast('Travel','Get out of the vehicle first.');return}if(u.dead)return;x=Math.max(20,Math.min(W-21,Math.round(x)));let Y=Math.min(H-20,Math.round(y));while(Y>20&&type[Y*W+x])Y--;while(Y<H-20&&!type[(Y+1)*W+x])Y++;u.x=u.ox=x+0.5;u.y=u.oy=Y;u.vx=u.vy=0}flyTo(x,y,z)}
$('travList').addEventListener('click',e=>{const b=e.target.closest('.go');if(!b)return;
  if(b.dataset.b!==undefined){const h=BIOMES[+b.dataset.b].home;travelTo(h[0],h[1],4)}else if(b.dataset.v!==undefined){const v=VL[+b.dataset.v];if(v)travelTo((v.x0+v.x1)/2,v.y-14,4)}else travelTo(VX+viewW()/2,+b.dataset.y,Math.max(PX,2));
  travFly.classList.remove('open')});
function closeOther(keep){if(keep!=='fly')closeFly();if(keep!=='selFly')selFly.classList.remove('open');if(keep!=='setFly')setFly.classList.remove('open');if(keep!=='travFly')travFly.classList.remove('open');if(keep!=='srch'){const s=document.getElementById('srchFly');if(s)s.classList.remove('open')}}
cv.addEventListener('pointerdown',()=>closeOther(''),true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('ptOverlay').classList.contains('open'))closeOther('')});
/* the group row scrolls sideways with the mouse wheel when it does not fit */
tabsEl.addEventListener('wheel',e=>{if(tabsEl.scrollWidth>tabsEl.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){tabsEl.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
tabsEl.addEventListener('scroll',()=>{if(performance.now()-flyAt>300)closeOther('')});
const WNAMES=['Pellet gun','Rifle','Heavy rifle','Mortar','Rocket salvo','20 mm autocannon','','Minigun','Railgun'];
function setProj(k){projKind=k;if(ctrlU&&ctrlU.kind==='sentry')ctrlU.k=k;[...$('projSeg').children].forEach(c=>c.classList.toggle('on',+c.dataset.k===k));refreshSel()}
function matBtn(n){
  if(typeof n==='string'&&n.startsWith('@w:')){const k=+n.slice(3);return `<button class="mat" data-tool="launch" data-proj="${k}"><i class="t"></i>${esc(WNAMES[k])}</button>`}
  if(typeof n==='string'&&n[0]==='@'){const t=n.slice(1),o=TOOLS.find(x=>x[0]===t);return o?`<button class="mat" data-tool="${t}"><i class="t"></i>${esc(o[1])}</button>`:''}
  const i=typeof n==='number'?n:nm(n);if(i<0)return'';return `<button class="mat" data-id="${i}"><i style="background:${rgbCss(i)}"></i>${esc(M[i].name)}</button>`;
}
function renderPane(){
  const g=GROUPS.find(x=>x[0]===curTab);
  if(curTab==='custom')pane.innerHTML=customHTML();
  else pane.innerHTML=`<div class="mats">${g[2].map(matBtn).join('')}</div>`+(curTab==='elec'?`<p class="hint">Battery or clock next to wire powers it. A repeater only passes current one way, from its back to the arrow side, after a short delay; chain them to make timers. A NOT gate pulses until its back is powered. Lamps, heat coils, neon and C-4 react to current. A particle accelerator fires a proton out of its arrow side when powered; set its arrow with the direction buttons and line several up, or build a square ring with arrows going round, to speed the beam up.</p>`:curTab==='weap'?`<p class="hint">Pick a weapon, press where the shot starts and drag toward the target; a longer drag fires faster and the dashed line shows the path. The autocannon and minigun keep firing while you hold the button. The tanks drive and fire on their own. To arm any car, draw a cannon, minigun mount, autocannon mount, rocket pod, mortar tube or railgun mount touching it, with its arrow pointing where it should shoot: it fires whenever the car's engine runs.</p>`:curTab==='mach'?`<p class="hint">Pressure: a compressor builds pressure in a closed box, boiling water does too, and a burst valve lets it all go at once. Air cannon builds a working one that fires a boulder. Pressure view (B) shows it.</p><p class="hint">Quickest: pick Ready-made car, set the arrow left or right, and click where it should sit. Settings has a Car top speed slider from 1 to 10. It comes fuelled and drives off at once; the brush size sets how big it is, and you can build onto it with any solid blocks. To build one by hand, draw a chassis, put wheels under it, and add an engine and a fuel tank that touch the frame. Every part has to touch another part. Set the engine's arrow left or right before you draw it, keep one side of the engine open to air, then pour oil or methane onto the fuel tank. Steam engines run on steam, or on a car with a fuel tank and a water tank. An electric motor with a battery touching it makes an electric car. Engines, steam engines and motors also turn gears, conveyor belts, fans, pumps, drills and generators that touch them, and a generator turns that back into current for wires and lamps.</p>`:curTab==='life'?`<p class="hint">Drop seeds on damp dirt with open sky above. Roots reach down for water, stems grow toward light, leaves and flowers follow, and flowers drop new seeds. Plants wilt without water, light or in heat and frost. Tree seeds grow trunks and a canopy.</p>`:curTab==='nuke'?`<p class="hint">A big lump of plutonium hit with neutrons runs away into a meltdown and blast. Uranium alone stays below critical, as real natural uranium does; layering it with graphite (carbon) slows the neutrons so it heats up. Cadmium and boron soak up neutrons and lead blocks gamma rays.</p>`:'');
  bindPane();refreshSel();
}
function bindPane(){
  pane.querySelectorAll('.mat[data-id]').forEach(b=>b.addEventListener('click',e=>{if(e.target.classList.contains('x'))return;selectMat(+b.dataset.id)}));
  pane.querySelectorAll('.mat[data-tool]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.proj!==undefined)projKind=+b.dataset.proj;selectTool(b.dataset.tool);if(b.dataset.proj!==undefined)setProj(+b.dataset.proj)}));
  if(curTab==='custom')bindCustom();
}
function pos(z){
  if(z===1)return[1,1];if(z===2)return[1,18];
  if(z<=10)return[2,z<=4?z-2:z+8];if(z<=18)return[3,z<=12?z-10:z];
  if(z<=36)return[4,z-18];if(z<=54)return[5,z-36];
  if(z<=56)return[6,z-54];if(z<=71)return[9,z-54];if(z<=86)return[6,z-68];
  if(z<=88)return[7,z-86];if(z<=103)return[10,z-86];return[7,z-100];
}
let hl=null;
const HLS=[['hard','Hard metals',e=>e.hard],['rgas','Reactive gases',e=>e.rgas],['rad','Radioactive',e=>!!M[e.main].rad],['liq','Liquid at 22 °C',e=>e.room==='liquid'],['gas','Gas at 22 °C',e=>e.room==='gas']];
function tableHTML(){
  const f=hl?(HLS.find(h=>h[0]===hl)||[0,0,e=>e.cat===hl])[2]:null;
  const cells=ELS.map(e=>{const [r,c]=pos(e.z);const st=e.room==='gas'?'gas':e.room==='liquid'?'liq':'';
    return `<button class="el${e.hard?' hard':''}${e.rgas?' rgas':''}${f&&!f(e)?' dim':''}" data-z="${e.z}" style="grid-row:${r};grid-column:${c};--el:${rgbCss(e.main)}"><small>${e.z}</small><b>${e.sym}</b><em>${e.name}</em>${st?`<span class="st">${st}</span>`:''}</button>`}).join('');
  const gaps=`<div class="gapcell" style="grid-row:6">57–71</div><div class="gapcell" style="grid-row:7">89–103</div><div style="grid-row:8;height:10px"></div>`;
  const leg=Object.entries(CATS).map(([k,[n,c]])=>`<button data-hl="${k}" class="${hl===k?'on':''}">${n}</button>`).join('');
  const hls=HLS.map(([k,n])=>`<button data-hl="${k}" class="${hl===k?'on':''}">${n}</button>`).join('');
  return `<div class="ptwrap"><div class="pt">${cells}${gaps}</div></div><div class="legend">${hls}</div><div class="legend">${leg}</div><p class="hint">Click an element to draw with it. The strip under each one is its real colour. A light border marks hard metals and a dot marks reactive gases. Pick a group above to highlight it. The selection card in the bar switches between the solid, liquid and gas forms.</p>`;
}
