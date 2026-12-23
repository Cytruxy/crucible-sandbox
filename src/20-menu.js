/* ================= Menu features (ui.js) =================
   Periodic table dialog, hover help, undo, Clear all, real physics switch,
   menu hide, full screen and graphics quality. Paste after the periodic
   table code (after tableHTML) and before the custom materials section. */

/* ---- periodic table dialog ---- */
const ptOverlay=$('ptOverlay'),ptBody=$('ptBody');
function bindPT(){
  ptBody.querySelectorAll('.el[data-z]').forEach(b=>b.addEventListener('click',()=>{selectMat(ELS[+b.dataset.z-1].main);closePT()}));
  ptBody.querySelectorAll('[data-hl]').forEach(b=>b.addEventListener('click',()=>{hl=hl===b.dataset.hl?null:b.dataset.hl;drawPT()}));
}
function drawPT(){ptBody.innerHTML=tableHTML();bindPT();refreshSel()}
function openPT(){drawPT();ptOverlay.classList.add('open');hideTip();const f=ptBody.querySelector('.el.on')||ptBody.querySelector('.el');if(f&&f.focus)f.focus({preventScroll:true})}
function closePT(){if(!ptOverlay.classList.contains('open'))return;ptOverlay.classList.remove('open');hideTip();const t=tabsEl.querySelector('[data-tab="table"]');if(t&&t.focus)t.focus({preventScroll:true})}
$('ptClose').addEventListener('click',closePT);
ptOverlay.addEventListener('click',e=>{if(e.target===ptOverlay)closePT()});

el('panelX').addEventListener('click',closePanel);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panelOn&&!ctrlU)closePanel()});

/* ---- hover help ---- */
const tipEl=$('tip');
const TIPS={
  play:'Pauses or resumes the simulation. Space does the same.',
  stepb:'Pauses and moves the simulation forward by one tick, so you can watch closely.',
  clear:'Empties the whole world, ground and walkers included. This cannot be undone, so it asks twice.',
  undo:'Puts things back the way they were before your last stroke. Ctrl+Z does the same.',
  tPhys:'Solid blocks you draw in the air fall with gravity, float or sink in liquids by weight, and smash, splash or set things off where they land. P does the same.',
  tHeat:'Colours everything by temperature: blue is cold, red to white is hot. H does the same.',
  tPress:'Shows where air is under pressure. B does the same.',
  tGlow:'The glow around fire, hot metal, lamps and radiation.',
  tOver:'When on, drawing replaces what is already there instead of only filling empty space.',
  tFull:'Fills your whole screen with the game. Esc leaves full screen.',
  tDay:'When off, the hour stands still. The slider below still sets it.',
  dayT:'Sets the hour. Nights are dark, and more creatures come out.',
  dayL:'How many real minutes one day and night take.',
  wxMode:'Auto follows the land you are in: rain over forests, snow on the peaks, sandstorms in the desert.',
  tDis:'Lets earthquakes, eruptions and meteor showers happen by themselves in Explore mode, with a warning first.',
  mtoggle:'Hides or shows the menu so the world gets the whole screen. M does the same.',
  brush:'Size of the brush. Shift with the mouse wheel and the [ and ] keys change it too.',
  zIn:'Zooms in. The mouse wheel zooms toward the pointer, and + does the same.',
  zOut:'Zooms out. The mouse wheel and the - key do the same.',
  zFit:'Shows the whole world. The 0 key does the same.',
  mini:'The whole world. The frame is what you are looking at. Click or drag here to move there.',
  newWorld:'Builds a fresh world. Type a seed to get the same world again, or leave it empty for a random one.',
  wldBtn:'Your saved worlds: save, load, rename, or move them to another computer as a file.',
  svNow:'Saves this world in your browser. It also saves itself every two minutes.',
  svAs:'Saves this world under a new name and leaves the earlier save as it was.',
  svAll:'Opens the list of saved worlds.',
  sndS:'How loud the game is: digging, blasts, machines, weather and animals.',
  sndM:'How loud the music is. It is made up as you play and follows the place, the hour and the weather.',
  tMute:'Turns all sound and music off or on. N does the same.',
  ptClose:'Closes the periodic table. Esc does the same.',
  cadd:'Asks Claude for the real properties of the substance you named and adds it, saved in this browser.',
  cprev:'Builds a made-up material from the words you typed, without looking anything up.',
  ctext:'Type the name of a real substance, or describe a made-up one.'
};
const TABTIPS={basics:'Everyday materials such as sand, water, stone, wood, steam and fire.',earth:'Soil, rock, ice and the ores buried in the ground.',table:'Opens the full periodic table so you can draw with any of the 118 elements.',
  react:'Explosives, acids, reactive metals and gases that burn, fizz or blow up.',weap:'Guns, mortars, rockets, the railgun, tanks, cannons, armour and explosives.',mach:'Cars and machines: wheels, chassis, engines, steam engines, motors, tanks, gears, conveyors, fans, pumps, drills and generators.',elec:'Wires, batteries, clocks, repeaters, gates, lamps and particle accelerators for building circuits.',
  nuke:'Radioactive elements, neutrons, gamma rays, shielding and antimatter.',life:'Walkers, seeds, plants and trees, plus clone and void blocks.',custom:'Type a description and the game makes it into a new material.'};
const SPEEDTIPS={'0.5':'Half speed, for watching reactions closely.','1':'Normal speed.','2':'Runs two ticks each frame.','3':'Runs three ticks each frame. Big scenes may get choppy.'};
const DIRTIPS=['Points the gate or accelerator to the right.','Points it down.','Points it to the left.','Points it up.'];
const PLACETIPS={auto:'Metals go down as solid blocks; other solid elements go down as loose grains.',block:'Solid elements go down as solid blocks that hold their shape.',grains:'Solid elements go down as loose grains that pile up like sand.'};
const QTIPS={fast:'Draws at 720p, for slower computers.',qhd:'Draws at 2560 x 1440 and aims for 120 frames a second. It eases the resolution a little when a scene is too heavy.',high:'Draws at the resolution of your screen, with full light, shadows and glow.',uhd:'Draws at 3840 pixels wide or more, whatever your screen is. Needs a strong graphics card.'};
const fmtC=v=>`${Math.round(v)} °C`;
function autoDesc(t){
  const st=mState[t],n=[];
  n.push({1:'Solid',2:'Powder',3:'Liquid',4:'Gas',5:'Fire',6:'Device'}[st]||'Material');
  if(st===SOLID||st===POWDER||st===LIQUID)n[0]+=`, ${+mDen[t].toPrecision(3)} g/cm³`;
  n[0]+='.';
  if(mUpT[t]<1e8&&mUp[t]>=0&&M[mUp[t]])n.push(`Turns into ${M[mUp[t]].name.toLowerCase()} at ${fmtC(mUpT[t])}.`);
  if(mDnT[t]>-1e8&&mDn[t]>=0&&M[mDn[t]])n.push(`Turns into ${M[mDn[t]].name.toLowerCase()} below ${fmtC(mDnT[t])}.`);
  if(mBoom[t]>0)n.push('Explodes'+(mShock[t]>0?' when hit hard or heated.':' when heated or lit.'));
  else if(mFlam[t]>0)n.push(`Burns, catching fire around ${fmtC(mIgn[t])}.`);
  if(mElec[t])n.push('Conducts electricity.');
  if(mRad[t]>0)n.push('Radioactive.');
  if(mAcid[t])n.push('Acidic: eats metals and other materials.');
  if(mToxic[t]>0.2)n.push('Toxic to walkers.');
  return n.join(' ');
}
function matTip(t){
  const o=M[t];if(!o)return null;
  let d=o.custom?(o.summary||autoDesc(t)):o.el?(elementNotes(o.el)||autoDesc(t)):(o.desc||autoDesc(t));
  if(o.el&&o.el.main!==t)d=`${o.el.name} as ${['','a solid','a powder','a liquid','a gas'][mState[t]]||'this form'}. `+d;
  return[o.name,d];
}
function elTip(z){
  const e=ELS[z-1];if(!e)return null;
  return[`${e.z} · ${e.name} (${e.sym})`,`${CATS[e.cat][0]}. Melts ${e.mp>=e.bp?'(sublimes) ':''}at ${fmtC(e.mp)}, boils at ${fmtC(e.bp)}${e.z>=104?' (predicted)':''}. ${elementNotes(e)}`.trim()];
}
function tipFor(el){
  if(askEl===el)return askTip;
  if(el.matches('.mat[data-id],[data-phase]'))return matTip(+(el.dataset.id||el.dataset.phase));
  if(el.matches('.el[data-z]'))return elTip(+el.dataset.z);
  if(el.matches('[data-tool]')){const t=TOOLS.find(x=>x[0]===el.dataset.tool);return t?[t[1],TOOLINFO[t[0]]]:null}
  if(el.matches('[data-tab]'))return el.dataset.tab==='table'?[el.textContent,TABTIPS.table]:null;
  if(el.matches('[data-hl]')){const k=el.dataset.hl;const h=HLS.find(x=>x[0]===k);return[h?h[1]:CATS[k]?CATS[k][0]:k,'Highlights these elements in the table. Click again to show them all.']}
  if(el.matches('[data-ex]'))return['Example','Click to put this example in the box and see what it makes.'];
  if(el.matches('[data-del]'))return['Delete','Removes this custom material from the list and the box.'];
  const p=el.parentElement&&el.parentElement.id;
  if(p==='speed')return['Speed '+el.textContent,SPEEDTIPS[el.dataset.v]];
  if(p==='dirSeg')return['Direction',DIRTIPS[+el.dataset.d]];
  if(p==='delSeg')return['Repeater delay '+el.textContent,'How long a repeater waits before passing the pulse on. Bigger numbers wait longer.'];
  if(p==='placeSeg')return[el.textContent,PLACETIPS[el.dataset.k]];
  if(p==='qualSeg')return[el.textContent+' graphics',QTIPS[el.dataset.q]];
  if(p==='worldSeg')return[el.textContent+' world',WORLDTIPS[el.dataset.w]+' Each size keeps its own world.'];
  if(el.id==='tSafe')return['Seizure safe','Turns off explosion flashes, flickering sparks and blinking pulses, keeps burning and glowing colours steady, and dims the glow and light from fire. It stays on until you switch it off.'];
  if(el.id&&TIPS[el.id])return[{svAll:'Saved worlds',sndS:'Sound',sndM:'Music',tFull:'Full screen',clear:'Clear all',newWorld:'New world',brush:'Brush size',zIn:'Zoom in',zOut:'Zoom out',zFit:'Fit',mini:'Map',mtoggle:'Menu',ctext:'Describe a material'}[el.id]||el.textContent.trim(),TIPS[el.id]];
  return null;
}
const TIPSEL='.mat[data-id],[data-phase],.el[data-z],[data-tool],[data-tab],[data-hl],[data-ex],[data-del],#speed>button,#dirSeg>button,#delSeg>button,#placeSeg>button,#qualSeg>button,#worldSeg>button,#zIn,#zOut,#zFit,#mini,#play,#stepb,#clear,#undo,#tPhys,#tSafe,#tHeat,#tPress,#tGlow,#tOver,#tFull,#mtoggle,#newWorld,#wldBtn,#svNow,#svAs,#svAll,#sndS,#sndM,#tMute,#brush,#ptClose,#cadd,#cprev,#ctext';
let tipFor_=null,tipTimer=0;
function placeTip(el){
  const r=el.getBoundingClientRect(),tw=tipEl.offsetWidth||260,th=tipEl.offsetHeight||60,vw=innerWidth,vh=innerHeight;
  let x,y;
  if(ptOverlay.contains(el)||el.closest('.bar,.ctxbar')||el.id==='mtoggle'){x=r.left+r.width/2-tw/2;y=r.bottom+8;if(y+th>vh-8)y=r.top-th-8}
  else if(el.closest('.fly')){const f=el.closest('.fly').getBoundingClientRect();x=f.right+10;y=r.top+r.height/2-th/2;if(x+tw>vw-8)x=f.left-tw-10}
  else{x=r.left-tw-12;y=r.top+r.height/2-th/2;if(x<8)x=Math.min(vw-tw-8,r.right+12)}
  x=Math.max(8,Math.min(vw-tw-8,x));y=Math.max(8,Math.min(vh-th-8,y));
  tipEl.style.left=x+'px';tipEl.style.top=y+'px';
}
function showTip(el){
  const c=tipFor(el);if(!c||!c[1]){hideTip();return}
  tipEl.innerHTML=`<b>${esc(c[0])}</b>${esc(c[1])}`;placeTip(el);tipEl.classList.add('show');
}
function hideTip(){clearTimeout(tipTimer);tipFor_=null;tipEl.classList.remove('show')}
function tipOver(e){
  const el=e.target.closest&&e.target.closest(TIPSEL);
  if(!el){if(tipFor_&&!tipFor_.contains(e.target))hideTip();return}
  if(el===tipFor_)return;
  tipFor_=el;clearTimeout(tipTimer);
  const wasShown=tipEl.classList.contains('show');
  tipTimer=setTimeout(()=>{if(tipFor_===el&&el.isConnected)showTip(el)},wasShown?40:260);
}
function tipOut(e){if(!tipFor_)return;const to=e.relatedTarget;if(to&&tipFor_.contains(to))return;if(!e.relatedTarget||!(to.closest&&to.closest(TIPSEL)))hideTip()}
for(const host of [$('menu'),ptOverlay,$('mtoggle'),$('zoombox'),$('mini'),$('fly'),$('selFly'),$('setFly'),$('ctxbar')]){
  host.addEventListener('mouseover',tipOver);host.addEventListener('mouseout',tipOut);
  host.addEventListener('focusin',tipOver);host.addEventListener('focusout',tipOut);
  host.addEventListener('scroll',hideTip,true);
}
document.addEventListener('pointerdown',hideTip,true);
window.addEventListener('blur',hideTip);
cv.addEventListener('pointerenter',hideTip);

/* ---- undo (the copies are kept in 01-world.js) ---- */
function updUndo(){const b=$('undo');if(!b)return;b.disabled=!undoStack.length;b.style.opacity=undoStack.length?'':'0.45'}
function doUndo(){if(undo()){const ro=$('readout');if(ro)ro.textContent='Undid the last change'}}
$('undo').addEventListener('click',doUndo);
updUndo();

/* ---- things that throw the world away ask twice ---- */
let askEl=null,askT=0,askTip=null;
function askOff(){clearTimeout(askT);if(askEl){askEl.classList.remove('ask');if(askEl._txt)askEl.textContent=askEl._txt;askEl=null}}
function askTwice(btn,head,text,word){
  if(askEl===btn){askOff();hideTip();return true}
  askOff();askEl=btn;askTip=[head,text];btn._txt='';if(word){btn._txt=btn.textContent;btn.style.minWidth=btn.offsetWidth+'px';btn.textContent=word}
  btn.classList.add('ask');showTipText(btn,head,text);askT=setTimeout(()=>{askOff();hideTip()},5000);return false}
/* ---- clear all ---- */
function clearAll(){wipeWorld();buildWalls()}
$('clear').addEventListener('click',e=>{if(askTwice(e.currentTarget,'Click again to clear','This empties the whole world and cannot be undone.','Sure?'))clearAll()});
/* ---- new world ---- */
function seedOf(v){v=v.trim();if(!v)return undefined;if(/^\d+$/.test(v))return (+v%1e9)||1;let h=7;for(const c of v)h=(h*31+c.codePointAt(0))%999999937;return h||1}
$('newWorld').addEventListener('click',e=>{if(!askTwice(e.currentTarget,'Click again to build it','A new world replaces the one you have now. That one stays in Worlds, under Autosaves.','Sure?'))return;
  const sd=seedOf($('seedIn').value);$('seedIn').value='';closeOther('');if(war.on)setMode('sandbox',sd);else newWorld(sd)});
$('seedIn').addEventListener('keydown',e=>{if(e.key==='Enter')$('newWorld').click()});

/* ---- real physics ---- */
function setPhys(v){realPhysics=v;setSw('tPhys',v)}
$('tPhys').addEventListener('click',()=>setPhys(!realPhysics));
setPhys(realPhysics);
/* ---- seizure safe mode ---- */
function setSafe(v){safeMode=v;try{localStorage.setItem('crucible.safe',v?'1':'0')}catch(e){}setSw('tSafe',v);if(v)flashes.length=0}
$('tSafe').addEventListener('click',()=>setSafe(!safeMode));
setSafe(safeMode);

/* ---- menu hide ---- */
function setMenu(hidden){document.body.classList.toggle('hidemenu',hidden);const b=$('mtoggle');b.textContent=hidden?'Menu':'Hide';b.setAttribute('aria-label',hidden?'Show menu':'Hide menu');hideTip();if(hidden)closeOther('');if(typeof fit==='function')fit()}
$('mtoggle').addEventListener('click',()=>setMenu(!document.body.classList.contains('hidemenu')));

/* ---- full screen ---- */
function toggleFull(){
  const d=document,el=d.documentElement;
  try{
    if(d.fullscreenElement){const p=d.exitFullscreen&&d.exitFullscreen();if(p&&p.catch)p.catch(()=>{})}
    else if(el.requestFullscreen){const p=el.requestFullscreen();if(p&&p.catch)p.catch(()=>{})}
  }catch(e){}
}
$('tFull').addEventListener('click',toggleFull);
document.addEventListener('fullscreenchange',()=>$('tFull').classList.toggle('on',!!document.fullscreenElement));
if(!document.documentElement.requestFullscreen)$('tFull').hidden=true;

/* ---- graphics quality ---- */
const QKEY='crucible.quality.v3',QUAL=[['fast','Fast'],['qhd','1440p'],['high','Native'],['uhd','UHD 4K']];
function setQuality(q){
  quality=q;[...$('qualSeg').children].forEach(c=>c.classList.toggle('on',c.dataset.q===q));
  try{localStorage.setItem(QKEY,q)}catch(e){}
  if(typeof onQuality==='function')onQuality();
}
$('qualSeg').innerHTML=QUAL.map(([k,l])=>`<button data-q="${k}">${l}</button>`).join('');
$('qualSeg').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b)setQuality(b.dataset.q)});
/* ---- rate of fire (handheld autocannon and minigun, and every weapon mount) ---- */
function setRof(v){fireRate=v;const lbl=(v%1?v.toFixed(2).replace(/0$/,''):String(v))+'×';document.querySelectorAll('.rof').forEach(r=>r.value=Math.round(v*4));document.querySelectorAll('.rofv').forEach(b=>b.textContent=lbl);try{localStorage.setItem('crucible.rof',String(v))}catch(e){}}
document.querySelectorAll('.rof').forEach(r=>r.addEventListener('input',e=>setRof(+e.target.value/4)));
setRof(fireRate);
/* ---- car speed ---- */
$('carSpd').value=carSpeed;$('csv').textContent=carSpeed;
$('carSpd').addEventListener('input',e=>{carSpeed=+e.target.value;$('csv').textContent=carSpeed;try{localStorage.setItem('crucible.carspeed',String(carSpeed))}catch(err){}});
/* ---- world size (loads the page again) ---- */
const WORLDTIPS={classic:'A small world with a few biomes, about 0.6 million cells. For slower computers.',big:'Every biome in a tighter space, about 4.5 million cells.',planet:'The full world, about 17.8 million cells, 20 times the old map.'};
$('worldSeg').innerHTML=[['classic','Classic'],['big','Big'],['planet','Planet 20×']].map(([k,l])=>`<button data-w="${k}"${k===WORLDSIZE?' class="on"':''}>${l}</button>`).join('');
$('worldSeg').addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(!b||b.dataset.w===WORLDSIZE)return;
  if(!askTwice(b,'Click again to switch','The game loads again with a world of this size. The one you have now stays in Worlds, under Autosaves.'))return;
  try{localStorage.setItem('crucible.world2',b.dataset.w)}catch(err){}location.reload()});
function showTipText(el,h,t){tipEl.innerHTML=`<b>${esc(h)}</b>${esc(t)}`;placeTip(el);tipEl.classList.add('show')}
/* ---- the building screen: p runs from 0 to 1 ---- */
function genUi(p){const g=$('gen');if(p>=1){if(!g.hidden&&!g.classList.contains('out')){g.classList.add('out');setTimeout(()=>{if(g.classList.contains('out'))g.hidden=true},260)}return}
  g.hidden=false;g.classList.remove('out');$('genBar').style.transform=`scaleX(${Math.max(0,p).toFixed(3)})`;$('genPct').textContent=Math.round(Math.max(0,p)*100)+'%'}
/* ---- zoom controls ---- */
function updZoomUI(){const l=document.getElementById('zLvl');/* also called while the page is still loading */if(l)l.textContent=(PX<1?PX.toFixed(2):PX.toFixed(1))+'×'}
function zoomCenter(f){zoomAt(f,VX+viewW()/2,VY+viewH()/2)}
$('zIn').addEventListener('click',()=>zoomCenter(1.5));$('zOut').addEventListener('click',()=>zoomCenter(1/1.5));$('zFit').addEventListener('click',()=>{PX=0;clampView()});
$('mini').addEventListener('pointerdown',e=>{const r=e.currentTarget.getBoundingClientRect();const go=ev=>{camGo=null;VX=(ev.clientX-r.left)/r.width*W-viewW()/2;VY=(ev.clientY-r.top)/r.height*H-viewH()/2;clampView()};go(e);
  const mv=ev=>go(ev),up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
document.addEventListener('keydown',e=>{
  if(e.target.matches&&e.target.matches('input,textarea,select'))return;if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='+'||e.key==='=')zoomCenter(1.5);else if(e.key==='-'||e.key==='_')zoomCenter(1/1.5);else if(e.key==='0'){PX=0;clampView()}
});
updZoomUI();
{let q='qhd';try{const s=localStorage.getItem(QKEY);if(QUAL.some(x=>x[0]===s))q=s}catch(e){}setQuality(q)}

/* ---- keys ---- */
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&ptOverlay.classList.contains('open')){e.preventDefault();closePT();return}
  if(e.target.matches&&e.target.matches('input,textarea'))return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&(e.key==='z'||e.key==='Z')){e.preventDefault();doUndo();return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='m'||e.key==='M')setMenu(!document.body.classList.contains('hidemenu'));
  else if(e.key==='p'||e.key==='P')setPhys(!realPhysics);
});
