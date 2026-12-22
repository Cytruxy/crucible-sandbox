/* ================= Custom materials ================= */
const CKEY='crucible.custom.v1';
let customs=[];
const COLORS={red:'#e53935',crimson:'#c0172f',maroon:'#7b1d1d',scarlet:'#ff2a1a',orange:'#ff8a1f',yellow:'#ffd93b',gold:'#f2c230',golden:'#f2c230',lime:'#a6ff3a',green:'#3cc24a',emerald:'#1fbf72',olive:'#7d8a2a',teal:'#1fa59a',cyan:'#33e6f0',aqua:'#33e6f0',turquoise:'#3fe0c8',blue:'#2f6fe8',navy:'#1d2f7a',indigo:'#4b3cc7',purple:'#8e44ad',violet:'#a66cff',lavender:'#c3a6ff',magenta:'#ff3ccf',pink:'#ff8fc8',brown:'#7a4a25',tan:'#c9a77a',beige:'#e8dcc0',black:'#1b1b1e',white:'#f4f4f4',gray:'#8a8f98',grey:'#8a8f98',silver:'#c7ccd3',copper:'#c8763a',bronze:'#b0793a',rust:'#8d3e1c',cream:'#f3ead0',peach:'#ffbf94',coral:'#ff7a5c',mint:'#9ff2c8',sky:'#8ccaff',ruby:'#d01848',sapphire:'#2140c0',amethyst:'#9a5cd6',obsidian:'#1e1626',charcoal:'#333338'};
function targetsOf(phrase,self){
  let p=phrase.toLowerCase().replace(/[.!?]+$/,'').replace(/\b(the|a|an|any|all|other|nearby|some|it|on contact|when touching|that touches it|it touches)\b/g,' ').replace(/\s+/g,' ').trim();
  if(!p)return[];
  if(/^(people|walkers?|npcs?|humans?|persons?|men|folks?|creatures?|stick ?men)$/.test(p))return['NPC'];
  if(/^(metals?|metal things)$/.test(p))return metalIds.map(m=>m[0]);
  if(/^(water|waters)$/.test(p))return[WATER,SALTW];
  if(/^(everything|anything|stuff|matter|materials?|things?)$/.test(p))return M.map(o=>o.id).filter(i=>i>1&&i!==self&&mState[i]!==SPECIAL);
  if(/^(liquids?|fluids?)$/.test(p))return M.map(o=>o.id).filter(i=>mState[i]===LIQUID&&i!==self);
  if(/^(powders?|grains?)$/.test(p))return M.map(o=>o.id).filter(i=>mState[i]===POWDER&&i!==self);
  if(/^(gas|gases|gasses|vapou?rs?)$/.test(p))return M.map(o=>o.id).filter(i=>mState[i]===GAS&&i!==self);
  if(/^(solids?|blocks?)$/.test(p))return M.map(o=>o.id).filter(i=>mState[i]===SOLID&&i!==self);
  if(/^(plants?|vegetation|life)$/.test(p))return[PLANT,SEED];
  if(/^(fire|flames?)$/.test(p))return[FIREM];
  const tryName=s=>{const v=byName.get(s);if(v!==undefined)return v;const e=ELS.find(e=>e.name.toLowerCase()===s||e.sym.toLowerCase()===s);return e?e.main:-1};
  for(const cand of [p,p.replace(/es$/,''),p.replace(/s$/,'')]){const v=tryName(cand);if(v>=0)return[v]}
  let best=-1,bl=0;for(const o of M){const n=o.name.toLowerCase();if(n.length>2&&(p.includes(n)||n.includes(p))&&n.length>bl&&o.id>0){best=o.id;bl=n.length}}
  return best>=0?[best]:[];
}
function splitList(s){return s.split(/,|\band\b|\bor\b|&/).map(x=>x.trim()).filter(Boolean)}
function parseMat(text){
  const raw=text.trim(),s=raw.toLowerCase(),chips=[],bad=[];
  if(!raw)return{error:'Type a description first.'};
  let name=null;
  let m=raw.match(/(?:called|named|name is|name:)\s*["“']?([A-Za-z0-9][A-Za-z0-9 \-]{0,22}?)["”']?(?=$|[,.;:!(]|\s+(?:that|which|with|and|is|it|who|made|at|of|in|from|for|to|when|density|weighs|weighing|-?\d)\b)/i);
  if(m)name=m[1].trim();else{m=raw.match(/["“]([^"”]{1,24})["”]/);if(m)name=m[1].trim()}
  if(!name)name='Custom '+(customs.length+1);
  name=name.replace(/\b\w/g,c=>c.toUpperCase());
  let base=name,k=2;while(byName.has(name.toLowerCase()))name=base+' '+k++;
  const has=r=>r.test(s);
  let state='powder';const first=[['gas',/\b(gas|gaseous|vapou?r|fumes?|mist|cloud|smoke|fog|steam)\b/],['liquid',/\b(liquid|fluid|goo|sludge|slime|juice|syrup|ooze|oil|potion|water|lava)\b/],['powder',/\b(powder|sand|dust|grains?|granular|crystals|salt|ash|flakes?|pellets?|snow)\b/],['solid',/\b(solid|block|wall|metal|stone|rock|brick|crystal|bar|ingot|plate)\b/]];
  let bestPos=1e9;for(const [st,r] of first){const mm=s.match(r);if(mm&&mm.index<bestPos){bestPos=mm.index;state=st}}
  for(const [st,r] of [['gas',/\bgas\b/],['liquid',/\bliquid\b/],['powder',/\bpowder\b/],['solid',/\bsolid\b/]]){if(r.test(s)){state=st;break}}
  chips.push(state);
  // colour
  let color=null;const hx=raw.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if(hx)color='#'+hx[1];else{let cp=1e9;for(const c in COLORS){const mm=s.match(new RegExp('\\b'+c+'\\b'));if(mm&&mm.index<cp){cp=mm.index;color=COLORS[c]}}
    if(color){let rgb=hexRGB(color);if(/\b(dark|deep)\b/.test(s))rgb=rgb.map(v=>v*0.55);if(/\b(light|pale|pastel)\b/.test(s))rgb=rgb.map(v=>v+(255-v)*0.45);if(/\b(neon|bright|vivid)\b/.test(s))rgb=rgb.map(v=>v>128?Math.min(255,v*1.15):v*0.8);color='#'+rgb.map(v=>cl(v).toString(16).padStart(2,'0')).join('')}}
  if(!color){color='#'+[0,0,0].map(()=>((60+rnd()*180)|0).toString(16).padStart(2,'0')).join('')}
  const num=r=>{const mm=s.match(r);return mm?parseFloat(mm[1]):null};
  const o={name,state,color,custom:true};
  let den=num(/density\s*(?:of|is|=|:|around|about)?\s*(-?\d+(?:\.\d+)?)/);
  if(den===null){if(state==='gas')den=has(/heavier than air|heavy gas|sinks|heavy/)?0.004:has(/light|floats?|rises/)?0.0002:0.0009;
    else den=has(/very heavy|super heavy|extremely heavy/)?12:has(/\bheavy\b/)?5:has(/\b(light|lightweight|floats?)\b/)?0.5:state==='liquid'?1.1:1.6}
  else if(state==='gas')den=den/1000;
  o.den=den;chips.push(state==='gas'?(den<0.0012?'lighter than air':'heavier than air'):`density ${den}`);
  const mp=num(/(?:melts?|melting point|liquefies|liquifies)\s*(?:at|of|is|above|over|around|:)?\s*(-?\d+(?:\.\d+)?)/);
  const bp=num(/(?:boils?|boiling point|evaporates?|vapou?ri[sz]es?)\s*(?:at|of|is|above|over|around|:)?\s*(-?\d+(?:\.\d+)?)/);
  const fp=num(/(?:freezes?|freezing point|solidifies|hardens|sets)\s*(?:at|of|is|below|under|around|:)?\s*(-?\d+(?:\.\d+)?)/);
  let T=num(/(?:temperature|temp)\s*(?:of|is|=|:|at|around)?\s*(-?\d+(?:\.\d+)?)/);
  if(T===null){const mm=s.match(/(?:^|[^a-z])(?:at|is|of)\s+(-?\d+(?:\.\d+)?)\s*(?:°\s*c|degrees|deg|c\b)/);if(mm&&!/(melt|boil|freez|ignit|explod)\w*\s*(?:at|is|of)\s*-?\d/.test(s.slice(Math.max(0,mm.index-14),mm.index+8)))T=parseFloat(mm[1])}
  if(T===null){if(has(/\b(white[- ]hot|molten|blazing|scorching)\b/))T=1000;else if(has(/\b(very hot|burning hot|red[- ]hot)\b/))T=600;else if(has(/\b(hot|warm|scalding)\b/)&&!has(/\bnot hot\b/))T=has(/\bwarm\b/)?45:150;
    else if(has(/\b(cryogenic|super ?cold|very cold|frozen|absolute zero)\b/))T=-180;else if(has(/\b(cold|icy|freezing|chilly|frosty)\b/))T=-30}
  if(T!==null){o.spawnT=T;chips.push(`starts at ${T} °C`);if(has(/\b(always|stays|keeps|constant|never cools|holds)\b/)){o.beh=B_FIX;o.fixT=T;chips.push('holds its temperature')}}
  const nonflam=has(/\b(non-?flammable|fireproof|does(?:n't| not) burn|won'?t burn|can'?t burn|inflammable)\b/);
  if(!nonflam&&has(/\b(flammable|burns|burnable|combustible|catches fire|ignites|fuel)\b/)){o.flam=has(/\b(fast|quickly|highly|very)\b/)?0.05:0.012;o.ign=num(/ignites?\s*(?:at|above)?\s*(-?\d+)/)??(state==='gas'?400:250);o.burnT=has(/\b(blue|hot)\b/)?1200:800;o.burnTo=state==='gas'?'Carbon dioxide':state==='liquid'?'Smoke':'Ash';chips.push(`burns at ${o.ign} °C`)}
  if(has(/\b(explosive|explodes|detonates|volatile|blows up|bomb|blast)\b/)&&!has(/\b(not explosive|doesn'?t explode|won'?t explode)\b/)){
    o.boom=has(/\b(huge|massive|nuclear|enormous|giant|devastating|mega)\b/)?16:has(/\b(small|tiny|little|mild|weak)\b/)?3:has(/\b(big|large|strong|powerful|violent)\b/)?10:6;
    o.boomT=num(/explodes?\s*(?:at|above|over)\s*(-?\d+)/)??o.ign??300;
    if(has(/\b(touch|touched|impact|shock|drop|dropped|unstable|sensitive|lands?)\b/)){o.shock=2;chips.push('shock sensitive')}
    if(has(/\b(spark|sparks|electric|electricity|current)\b/))o.sparkBoom=1;
    chips.push(`explosive, power ${o.boom}`)}
  if(has(/\b(conduct(?:s|ive|or)?|electric(?:al)?|carries current)\b/)&&!has(/\b(insulat\w*|doesn'?t conduct|non-?conductive)\b/)){o.elec=1;chips.push('conducts electricity')}
  if(has(/\b(radioactive|radiation|irradiated|nuclear|uranium-like)\b/)){o.rad=has(/\b(very|highly|extremely|intensely)\b/)?0.06:0.02;o.radHeat=3;chips.push('radioactive')}
  if(has(/\b(fissile|chain reaction|fission)\b/)){o.fiss=0.5;o.rad=o.rad||0.01;o.neut=0.2;chips.push('fissile')}
  if(has(/\b(acid|acidic|corrosive|corrodes everything|dissolves everything)\b/)){o.acid=1;chips.push('corrosive')}
  if(has(/\b(glow|glows|glowing|luminous|radiant|fluorescent|shiny|sparkly|neon)\b/)){o.glow=0.6;chips.push('glows')}
  if(has(/\b(viscous|thick|sticky|syrupy|gooey|slow)\b/)){o.visc=0.85;o.disp=2;chips.push('thick')}else if(has(/\b(runny|thin|watery|fast)\b/)&&state==='liquid'){o.disp=8;chips.push('runny')}
  if(has(/\b(toxic|poison|poisonous|deadly|lethal|harmful)\b/)){o.toxic=0.6;chips.push('toxic to walkers')}
  if(has(/\bheal(?:s|ing)?\b/)){o.heal=1;chips.push('heals walkers')}
  if(has(/\b(indestructible|unbreakable|invincible|blast-?proof)\b/)){o.hard=1e6;chips.push('indestructible')}
  else if(has(/\b(hard|strong|tough|sturdy)\b/))o.hard=25;else if(has(/\b(soft|brittle|fragile|weak)\b/))o.hard=1;
  if(has(/\b(slows? neutrons|moderator)\b/))o.mod=1;if(has(/\b(absorbs? neutrons|control rod)\b/))o.nabs=0.9;
  if(o.acid)o.elec=o.elec||1;
  if(state==='gas'&&o.alpha===undefined)o.alpha=0.45;
  // phase companions
  const comps=[];
  if(mp!==null&&(state==='solid'||state==='powder')){o.up=[mp,'Molten '+name];comps.push({name:'Molten '+name,state:'liquid',color,den:den*0.9,dn:[mp-0.5,name],spawnT:mp+40,custom:true,hidden:true});chips.push(`melts at ${mp} °C`)}
  const fp2=fp;
  if(fp2!==null&&state==='liquid'){const fp=fp2;o.dn=[fp,'Frozen '+name];comps.push({name:'Frozen '+name,state:'solid',color,den:den*1.05,up:[fp+0.5,name],spawnT:fp-10,custom:true,hidden:true});chips.push(`freezes at ${fp} °C`)}
  if(bp!==null&&(state==='liquid'||mp!==null)){const liq=state==='liquid'?name:'Molten '+name;const tgt=state==='liquid'?o:comps[0];tgt.up=[bp,name+' vapor'];comps.push({name:name+' vapor',state:'gas',color,den:0.002,dn:[bp-0.5,liq],spawnT:bp+30,alpha:0.4,custom:true,hidden:true});chips.push(`boils at ${bp} °C`)}
  if(bp!==null&&state==='powder'&&mp===null){o.up=[bp,name+' vapor'];comps.push({name:name+' vapor',state:'gas',color,den:0.002,dn:[bp-0.5,name],spawnT:bp+30,alpha:0.4,custom:true,hidden:true})}
  // phase change into a named material: "turns into X above N"
  const ti=s.match(/(?:turns|changes|becomes|melts|decays|transforms)\s+into\s+([a-z0-9 \-]+?)\s+(above|over|when heated above|below|under|when cooled below)\s+(-?\d+)/);
  if(ti){const tg=targetsOf(ti[1],-1);if(tg.length&&tg[0]!=='NPC'){const n2=M[tg[0]].name;if(/above|over/.test(ti[2]))o.up=[+ti[3],n2];else o.dn=[+ti[3],n2];chips.push(`turns into ${n2} ${/above|over/.test(ti[2])?'above':'below'} ${ti[3]} °C`)}else bad.push(ti[1])}
  const dec=s.match(/decays?\s+into\s+([a-z0-9 \-]+?)(?=$|[,.;]|\s+(?:and|when|over)\b)/);
  // interactions
  const rules=[];
  const VERBS='turns|converts|reacts|explodes|eats|dissolves|destroys|infects|spreads|freezes|melts|heats|ignites|burns|kills|heals|makes|grows|consumes|corrodes|hurts|poisons|is|has|glows|boils|sinks|floats|stays|conducts|decays';
  const clauses=s.split(new RegExp('[.;]|\\bthat\\b|\\bwhich\\b|,\\s*(?=(?:and\\s+)?(?:it\\s+)?(?:'+VERBS+'|heavier|lighter|density|radioactive|toxic|flammable|explosive|thick|runny|hot|cold|very)\\b)|\\s+and\\s+(?=(?:it\\s+)?(?:'+VERBS+')\\b)'));
  const PROP=/\b(than|density|glow|hot|cold|heavy|light|radioactive|toxic|flammable|explosive|thick|runny|degrees?|conduct\w*|melts?|boils?|freezes?|stays?|always|colou?r|colou?red)\b|\d/;
  const add=(kind,phrase,extra)=>{const tg=[];for(const part of splitList(phrase)){if(PROP.test(part)||COLORS[part.replace(/^(dark|light|deep|pale|bright|neon)\s+/,'')])continue;const t=targetsOf(part,-1);if(!t.length){bad.push(part.trim());continue}for(const v of t)if(!tg.includes(v))tg.push(v)}if(tg.length)rules.push({kind,tg,extra,phrase})};
  for(let c of clauses){c=c.trim();let mm;
    if((mm=c.match(/(?:turns|converts|transforms|changes)\s+(.+?)\s+(?:into|to)\s+(.+)$/))){const pr=targetsOf(mm[2],-1);if(pr.length&&pr[0]!=='NPC')add('convert',mm[1],pr[0]);else bad.push(mm[2])}
    else if((mm=c.match(/(?:reacts|mixes|combines)\s+with\s+(.+?)\s+(?:to (?:make|form|create|produce|give)|into|making|forming|producing|creating|giving)\s+(.+)$/))){const pr=targetsOf(mm[2],-1);if(pr.length&&pr[0]!=='NPC')add('react',mm[1],pr[0]);else bad.push(mm[2])}
    else if((mm=c.match(/(?:explodes?|detonates?|blows up|goes off)\s+(?:with|on contact with|when (?:it )?(?:touches|touching|meets|hits)|near|in|touching|around|next to)\s+(.+)$/)))add('boom',mm[1]);
    else if((mm=c.match(/(?:dissolves|melts|disappears|vanishes|fizzes away)\s+(?:in|into)\s+(.+)$/)))add('dissolveIn',mm[1]);
    else if((mm=c.match(/(?:eats|consumes|dissolves|destroys|corrodes|eats through|disintegrates|deletes|erases|vaporizes|vaporises)\s+(.+)$/)))add('eat',mm[1]);
    else if((mm=c.match(/(?:infects|spreads (?:into|through|to|over)|takes over|grows (?:on|into|through|over)|converts)\s+(.+)$/)))add('infect',mm[1]);
    else if((mm=c.match(/\bfreezes\s+(?!(?:at|above|below|around|over|under|in|when|if)\b)([a-z][a-z \-]*)$/)))add('freeze',mm[1]);
    else if((mm=c.match(/(?:ignites|sets fire to|lights|burns up|heats up|heats|melts|boils)\s+(?!(?:at|above|below|around|over|under|in|when|if)\b)([a-z][a-z \-]*)$/)))add('heat',mm[1]);
    else if((mm=c.match(/(?:kills|hurts|poisons|harms)\s+(.+)$/)))add('hurt',mm[1]);
  }
  o.summary='';
  return{o,comps,rules,chips,bad,dec,name};
}
function registerCustom(text,save){
  const P=parseMat(text);if(P.error)return P;
  const {o,comps,rules,chips,bad}=P;
  if(M.length+comps.length+1>=MAXM)return{error:'The material list is full.'};
  const nid=def(o);const cids=comps.map(c=>def(c));
  for(const x of [o,...comps]){
    if(x.up){mUpT[x.id]=x.up[0];mUp[x.id]=id(x.up[1])}
    if(x.dn){mDnT[x.id]=x.dn[0];mDn[x.id]=id(x.dn[1])}
    mBurnTo[x.id]=x.burnTo?id(x.burnTo):0;
    for(const k of ['flam','ign','burnT','boom','boomT','rad','glow','toxic','heal','acid','elec','radHeat'])x[k]!==undefined&&(x[k]=x[k]);
  }
  for(const c of comps){const cid=c.id;mFlam[cid]=mFlam[nid];mIgn[cid]=mIgn[nid];mBurnT[cid]=mBurnT[nid];mBurnTo[cid]=mBurnTo[nid];mRad[cid]=mRad[nid];mGlow[cid]=mGlow[nid];mToxic[cid]=mToxic[nid];mElec[cid]=mState[cid]===GAS?0:mElec[nid];mAcid[cid]=mAcid[nid];mBoom[cid]=mBoom[nid];mBoomT[cid]=mBoomT[nid];mHeal[cid]=mHeal[nid]}
  if(P.dec){const tg=targetsOf(P.dec[1],-1);if(tg.length&&tg[0]!=='NPC'){mDecayTo[nid]=tg[0];mDecay[nid]=Math.max(0.0005,mRad[nid]*0.05);if(!mRad[nid])mRad[nid]=0.01;chips.push(`decays into ${M[tg[0]].name}`)}}
  const forms=[nid,...cids];
  if(mAcid[nid]){for(const [m,e] of metalIds)if(!nobleMet.has(e.sym))for(const f of forms)rule(f,m,{a:KEEP,b:0,p:.03,heat:20,spawn:E('H').g},true);
    for(const t of [WOOD,PLANT,SEED,STONE,DIRT,ASH,RUST])for(const f of forms)rule(f,t,{a:KEEP,b:0,p:.02},true)}
  for(const r of rules){
    if(r.tg[0]==='NPC'){if(r.kind==='hurt'||r.kind==='eat'){for(const f of forms)mToxic[f]=Math.max(mToxic[f],0.8);chips.push('hurts walkers')}continue}
    const names=r.tg.length>3?r.phrase.trim():r.tg.map(t=>M[t].name).join(', ');
    for(const t of r.tg){if(t===nid)continue;for(const f of forms){
      if(r.kind==='convert')rule(f,t,{a:KEEP,b:r.extra,p:.08},true);
      else if(r.kind==='react')rule(f,t,{a:r.extra,b:r.extra,p:.1,heat:20},true);
      else if(r.kind==='boom')rule(f,t,{a:FIREM,b:KEEP,p:.5,boom:mBoom[nid]||6},true);
      else if(r.kind==='eat')rule(f,t,{a:KEEP,b:0,p:.06},true);
      else if(r.kind==='infect')rule(f,t,{a:KEEP,b:nid,p:.04},true);
      else if(r.kind==='freeze')rule(f,t,{a:KEEP,b:KEEP,p:.5,cool:60},true);
      else if(r.kind==='heat')rule(f,t,{a:KEEP,b:KEEP,p:.5,heat:60,burnB:mFlam[t]>0?1:0},true);
      else if(r.kind==='hurt')rule(f,t,{a:KEEP,b:0,p:.05},true);
      else if(r.kind==='dissolveIn')rule(f,t,{a:0,b:KEEP,p:.05},true);
    }}
    const verb={convert:`turns ${names} into ${r.extra!==undefined&&M[r.extra]?M[r.extra].name:''}`,react:`reacts with ${names} to make ${r.extra!==undefined&&M[r.extra]?M[r.extra].name:''}`,boom:`explodes with ${names}`,eat:`eats ${names}`,infect:`spreads into ${names}`,freeze:`freezes ${names}`,heat:`heats ${names}`,hurt:`destroys ${names}`,dissolveIn:`dissolves in ${names}`}[r.kind];
    chips.push(verb);
  }
  o.summary=chips.join(' · ')+(bad.length?` · could not find: ${bad.join(', ')}`:'');
  o.chips=chips;o.bad=bad;
  if(save){customs.push({text,id:nid,name:o.name});persist()}else customs.push({text,id:nid,name:o.name});
  return{id:nid,chips,bad};
}
function persist(){try{localStorage.setItem(CKEY,JSON.stringify(customs.map(c=>c.spec?{spec:c.spec}:c.text)))}catch(e){}}
/* ---- real substances looked up by Claude ---- */
const cleanNum=v=>typeof v==='number'&&isFinite(v)?v:null;
function findExisting(q){const s=q.trim().toLowerCase();if(!s)return -1;const v=byName.get(s);if(v!==undefined&&v>1)return v;const e=ELS.find(e=>e.name.toLowerCase()===s||e.sym.toLowerCase()===s||(s==='aluminum'&&e.sym==='Al')||(s==='cesium'&&e.sym==='Cs')||(s==='sulphur'&&e.sym==='S'));return e?e.main:-1}
function uniqName(n){let b=n,k=2;while(byName.has(n.toLowerCase()))n=b+' '+k++;return n}
function registerReal(p,save){
  if(!p||!p.found)return{error:'not found'};
  const name=uniqName(String(p.name||'Material').replace(/[^\w \-'()]/g,'').slice(0,24).trim()||'Material');
  const st=['solid','powder','liquid','gas'].includes(p.state)?p.state:'solid';
  const color=/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:'#8a8f98';
  let mp=cleanNum(p.meltC),bp=cleanNum(p.boilC);
  const kk=cleanNum(p.thermalConductivity),hc=cleanNum(p.heatCapacity),den=Math.max(0.00005,Math.min(25,cleanNum(p.density)??1));
  const flam=!!p.flammable,ign=cleanNum(p.ignitionC)??250,flame=cleanNum(p.flameC)??900;
  const burnTo=['Smoke','Ash','Carbon dioxide','Steam','Oxide dust'].includes(p.burnsTo)?p.burnsTo:'Smoke';
  const boom=Math.max(0,Math.min(12,+p.explosive||0)),acid=p.corrosive==='strong'?2:p.corrosive==='acid'?1:0,rad=Math.max(0,Math.min(1,+p.radioactive||0))*0.06;
  const visc=p.viscosity==='thick'?[0.85,2]:p.viscosity==='medium'?[0.35,3]:[0.05,6],mohs=cleanNum(p.hardnessMohs);
  const desc=String(p.description||'').slice(0,300);
  const mkO=(nm,s,extra)=>{const o=Object.assign({name:nm,state:s,color,custom:true,cap:Math.max(0.2,Math.min(5,hc??1)),toxic:Math.max(0,Math.min(1,+p.toxic||0)),
      elec:p.conductsElectricity&&s!=='gas'?1:0,glow:p.glows?0.6:0,cond:s==='gas'?0.06:kk===null?0.3:Math.max(0.08,Math.min(0.95,0.25+0.25*Math.log10(kk+0.1)))},extra);
    if(flam){o.flam=s==='gas'?0.4:s==='liquid'?0.008:s==='powder'?0.03:0.004;o.ign=ign;o.burnT=flame}
    if(boom){o.boom=boom;o.boomT=Math.max(120,ign);if(p.shockSensitive)o.shock=2.2;o.sparkBoom=1}
    if(acid&&(s==='liquid'||s==='gas'))o.acid=acid;
    if(rad){o.rad=rad;o.radHeat=3}
    if(s==='liquid'){o.visc=visc[0];o.disp=visc[1]}
    if(s==='solid'||s==='powder')o.hard=s==='powder'?1.5:1+(mohs??3)*1.5;
    if(p.transparent)o.alpha=s==='gas'?0.25:s==='liquid'?0.8:0.75;else if(s==='gas')o.alpha=0.35;
    o.summary=desc;return o};
  const hasS=st==='solid'||st==='powder'||mp!==null;
  const hasL=st==='liquid'||(mp!==null&&(bp===null||bp>mp));
  const hasG=st==='gas'||bp!==null;
  if(M.length+3>=MAXM)return{error:'The material list is full.'};
  const ids={};
  if(hasS)ids.s=def(mkO(st==='solid'||st==='powder'?name:uniqName((st==='gas'?'Solid ':'Frozen ')+name),st==='powder'?'powder':'solid',
    {den:st==='solid'||st==='powder'?den:st==='liquid'?den*1.08:1.1,spawnT:st==='solid'||st==='powder'?AMB:(mp??-50)-15}));
  if(hasL)ids.l=def(mkO(st==='liquid'?name:uniqName((st==='gas'?'Liquid ':'Molten ')+name),'liquid',
    {den:st==='liquid'?den:st==='gas'?1:den*0.92,spawnT:st==='liquid'?AMB:st==='gas'?(bp??-50)-5:(mp??500)+30}));
  if(hasG)ids.g=def(mkO(st==='gas'?name:uniqName(name+' vapor'),'gas',{den:st==='gas'?den:0.003,spawnT:st==='gas'?AMB:(bp??mp??500)+30}));
  const fl=[ids.s,ids.l,ids.g].filter(v=>v!==undefined&&v>=0);
  for(const f of fl){mUpT[f]=1e9;mDnT[f]=-1e9;mBurnTo[f]=flam?id(burnTo):0}
  if(ids.s!==undefined){if(ids.l!==undefined&&mp!==null){mUpT[ids.s]=mp;mUp[ids.s]=ids.l}else if(ids.g!==undefined&&(bp??mp)!==null){mUpT[ids.s]=bp??mp;mUp[ids.s]=ids.g}}
  if(ids.l!==undefined){if(ids.s!==undefined&&mp!==null){mDnT[ids.l]=mp-0.5;mDn[ids.l]=ids.s}if(ids.g!==undefined&&bp!==null){mUpT[ids.l]=bp;mUp[ids.l]=ids.g}}
  if(ids.g!==undefined&&bp!==null){const d=ids.l!==undefined?ids.l:ids.s;if(d!==undefined){mDnT[ids.g]=bp-0.5;mDn[ids.g]=d}}
  const wr=p.waterReaction,H2=E('H').g;
  for(const f of fl){if(mState[f]===GAS)continue;
    for(const w of [WATER,SALTW]){
      if(wr==='dissolves')rule(f,w,{a:0,b:KEEP,p:.02},true);
      else if(wr==='fizzes')rule(f,w,{a:0,b:KEEP,p:.03,heat:40,spawn:H2},true);
      else if(wr==='violent')rule(f,w,{a:0,b:STEAM,p:.25,heat:450,fire:1,boom:2,spawn:H2},true)}
    if(mAcid[f]){for(const [m,e] of metalIds)if(!nobleMet.has(e.sym))rule(f,m,{a:KEEP,b:0,p:.03,heat:20,spawn:H2},true);
      for(const t of [WOOD,PLANT,SEED,STONE,DIRT,ASH,RUST])rule(f,t,{a:KEEP,b:0,p:.02},true);if(mAcid[f]===2)for(const t of [GLASS,SAND])rule(f,t,{a:KEEP,b:0,p:.03},true)}}
  const room=st==='liquid'?ids.l:st==='gas'?ids.g:ids.s;
  const chips=[st];
  if(st!=='gas')chips.push(`${+den.toPrecision(3)} g/cm³`);
  if(mp!==null)chips.push(`melts at ${Math.round(mp)} °C`);if(bp!==null)chips.push(`boils at ${Math.round(bp)} °C`);
  if(flam)chips.push(`burns from ${Math.round(ign)} °C`);if(boom)chips.push('explosive');if(acid)chips.push('corrosive');if(rad)chips.push('radioactive');if(p.conductsElectricity)chips.push('conducts');if((+p.toxic||0)>0.2)chips.push('toxic');
  if(wr&&wr!=='none')chips.push(wr==='dissolves'?'dissolves in water':wr==='fizzes'?'fizzes in water':'violent with water');
  M[room].chips=chips;
  const entry={spec:p,id:room,name:M[room].name};customs.push(entry);if(save)persist();
  return{id:room,chips,bad:[]};
}
function lookupPrompt(q){return `You supply physical and chemical properties of a real substance or material for a falling-sand physics game.\nSubstance asked for: ${JSON.stringify(q.slice(0,80))}\nIf it is a real substance, material, mixture or everyday product, give realistic values; if not, set found to false.\nReturn only JSON with exactly these keys:\n{"found":boolean,"name":"common name in Title Case, at most 24 characters","state":"solid|powder|liquid|gas, its state at 22 °C (powder for loose granular or crystalline things such as sugar, flour or salt)","color":"#rrggbb, its realistic colour","density":number in g/cm³ at 22 °C (gases too, e.g. air is 0.0012),"meltC":number or null,"boilC":number or null (null if it decomposes; equal to meltC if it sublimes),"flammable":boolean,"ignitionC":number or null,"flameC":number or null (flame temperature),"burnsTo":"Smoke|Ash|Carbon dioxide|Steam|Oxide dust" or null,"explosive":number 0 to 12 (0 none, 3 gunpowder, 8 nitroglycerin, 11 C-4),"shockSensitive":boolean,"conductsElectricity":boolean,"thermalConductivity":number W/(m·K),"heatCapacity":number J/(g·K),"viscosity":"thin|medium|thick","hardnessMohs":number or null,"toxic":number 0 to 1,"corrosive":"none|acid|strong" (strong only if it dissolves glass),"radioactive":number 0 to 1,"waterReaction":"none|dissolves|fizzes|violent","glows":boolean,"transparent":boolean,"description":"one or two plain sentences on what it is and how it behaves"}`}
async function lookupReal(q){const s=window.claude&&window.claude.use?await window.claude.use('sample'):null;if(!s)return{unavailable:true};
  try{const v=await s.json(lookupPrompt(q),{modelTier:'default'});return{value:v}}catch(err){return{error:err&&err.code||'failed'}}}
function loadCustoms(){let list=[];try{list=JSON.parse(localStorage.getItem(CKEY)||'[]')}catch(e){}if(!Array.isArray(list))return;for(const t of list){if(typeof t==='string')registerCustom(t,false);else if(t&&t.spec)registerReal(t.spec,false)}}
const EXAMPLES=['Ethanol','Gasoline','Honey','Sugar','Hydrogen peroxide','Propane','Candle wax','Baking soda','Napalm','Liquid helium'];
function customHTML(){
  const list=customs.map(c=>`<button class="mat" data-id="${c.id}"><i style="background:${rgbCss(c.id)}"></i>${esc(c.name)}<span class="x" data-del="${c.id}" role="button" aria-label="Delete ${esc(c.name)}">✕</span></button>`).join('');
  return `<div class="custom"><div class="card"><p class="lbl">Type the name of a real substance, such as ethanol, honey or candle wax. Claude looks it up and adds it with realistic properties: colour, density, melting and boiling points, how it burns and what water does to it. For a made-up material, describe it in your own words and press Add as described.</p>
  <textarea id="ctext" placeholder="Ethanol"></textarea>
  <div class="row" style="margin-top:8px"><button class="btn on" id="cadd">Look up and add</button><button class="btn" id="cprev">Add as described</button></div>
  <div class="chips" id="cchips"></div>
  <p class="lbl" style="margin-top:6px">Try one</p><div class="chips">${EXAMPLES.map((x,k)=>`<span class="chip ex" data-ex="${k}" role="button" tabindex="0">${esc(x)}</span>`).join('')}</div></div>
  <div class="card"><p class="lbl">Your materials, saved in this browser</p>${list?`<div class="mats">${list}</div>`:'<p class="hint" style="margin:0">Nothing yet. Added materials show up here and come back on your next visit.</p>'}
  <p class="hint">For made-up materials, words it understands: solid, powder, liquid, gas · any colour or #hex · density N · heavy, light · melts at N, boils at N, freezes at N · hot, cold, at N degrees, always · flammable, explosive (small, big, huge), shock sensitive · conducts electricity · radioactive, fissile · acid, toxic, heals people · glows · thick, runny · hard, indestructible · explodes with X · eats X · turns X into Y · reacts with X to make Y · spreads into X · freezes X · heats X · turns into X above N.</p></div></div>`;
}
function bindCustom(){
  const ta=$('ctext'),chipsEl=$('cchips');
  const preview=()=>{const P=parseMat(ta.value);if(P.error){chipsEl.innerHTML=`<span class="chip bad">${esc(P.error)}</span>`;return}
    const extra=P.rules.map(r=>({convert:'turns',react:'reacts with',boom:'explodes with',eat:'eats',infect:'spreads into',freeze:'freezes',heat:'heats',hurt:'destroys',dissolveIn:'dissolves in'}[r.kind]+' '+(r.tg[0]==='NPC'?'walkers':r.tg.length>3?r.phrase.trim():r.tg.map(t=>M[t].name).join(', '))));
    chipsEl.innerHTML=[`<span class="chip" style="border-color:${esc(P.o.color)}">${esc(P.o.name)}</span>`,...P.chips.map(c=>`<span class="chip">${esc(c)}</span>`),...extra.map(c=>`<span class="chip">${esc(c)}</span>`),...P.bad.map(b=>`<span class="chip bad">could not find “${esc(b)}”</span>`)].join('')};
  const addDesc=()=>{const r=registerCustom(ta.value,true);if(r.error){chipsEl.innerHTML=`<span class="chip bad">${esc(r.error)}</span>`;return}ta.value='';selectMat(r.id);renderPane();const c2=$('cchips');if(c2)c2.innerHTML=`<span class="chip" style="color:var(--ok)">Added ${esc(M[r.id].name)} from your description.</span>`+r.chips.map(c=>`<span class="chip">${esc(c)}</span>`).join('')+(r.bad.length?r.bad.map(b=>`<span class="chip bad">could not find “${esc(b)}”</span>`).join(''):'')};
  $('cprev').addEventListener('click',addDesc);
  $('cadd').addEventListener('click',async e=>{const q=ta.value.trim();if(!q){chipsEl.innerHTML='<span class="chip bad">Type a name first.</span>';return}
    const ex=findExisting(q);if(ex>=0){selectMat(ex);chipsEl.innerHTML=`<span class="chip" style="color:var(--ok)">${esc(M[ex].name)} is already in the game, so I picked it for you.</span>`;return}
    const btn=e.currentTarget;btn.disabled=true;const old=btn.textContent;btn.textContent='Looking up…';chipsEl.innerHTML=`<span class="chip">Looking up ${esc(q)}…</span>`;
    const res=await lookupReal(q);btn.disabled=false;btn.textContent=old;
    if(res.unavailable){chipsEl.innerHTML='<span class="chip bad">Lookup isn’t available in this view. Press Add as described to build it from your words instead.</span>';return}
    if(res.error){chipsEl.innerHTML=`<span class="chip bad">${res.error==='not_granted'?'Lookup needs your permission to ask Claude.':res.error==='rate_limited'?'Too many lookups just now. Try again in a minute.':'The lookup didn’t work. Try again.'}</span>`;return}
    const p=res.value;if(!p||typeof p!=='object'||!p.found){chipsEl.innerHTML=`<span class="chip bad">I couldn’t find a real material called “${esc(q)}”. Describe it and press Add as described.</span>`;return}
    const r=registerReal(p,true);if(r.error){chipsEl.innerHTML=`<span class="chip bad">${esc(r.error)}</span>`;return}
    ta.value='';selectMat(r.id);renderPane();const c3=$('cchips');if(c3)c3.innerHTML=`<span class="chip" style="color:var(--ok)">Added ${esc(M[r.id].name)}. Draw with it in the box.</span>`+r.chips.map(c=>`<span class="chip">${esc(c)}</span>`).join('')});
  const unusedOld=(()=>{const r=registerCustom(ta.value,true);if(r.error){chipsEl.innerHTML=`<span class="chip bad">${esc(r.error)}</span>`;return}ta.value='';selectMat(r.id);renderPane();const c2=$('cchips');if(c2)c2.innerHTML=`<span class="chip" style="color:var(--ok)">Added ${esc(M[r.id].name)}. Draw with it in the box.</span>`+(r.bad.length?r.bad.map(b=>`<span class="chip bad">could not find “${esc(b)}”</span>`).join(''):'')});
  pane.querySelectorAll('[data-ex]').forEach(c=>{const go=()=>{ta.value=EXAMPLES[+c.dataset.ex];ta.focus()};c.addEventListener('click',go);c.addEventListener('keydown',e=>{if(e.key==='Enter')go()})});
  pane.querySelectorAll('[data-del]').forEach(x=>x.addEventListener('click',e=>{e.stopPropagation();const idd=+x.dataset.del;customs=customs.filter(c=>c.id!==idd);persist();for(let i=type.indexOf(idd);i>=0;i=type.indexOf(idd,i+1)){wake(i);type[i]=0}if(sel.kind==='mat'&&sel.id===idd)selectMat(SAND);renderPane()}));
}

/* ---- material search box: finds anything in the game, or looks up a real substance ---- */
{
  const inp=$('msearch'),sf=$('srchFly'),res=$('srchRes'),more=$('srchMore');let first=null;
  const close=()=>sf.classList.remove('open');
  const show=()=>{closeOther('srch');placeUnder(sf,inp);sf.classList.add('open')};
  function search(){
    const q=inp.value.trim().toLowerCase();if(!q){close();return}
    const hits=[];
    for(const o of M){if(o.id<2||o.hidden)continue;const n=o.name.toLowerCase();const e=o.el;
      let sc=-1;if(n===q||(e&&e.sym.toLowerCase()===q&&e.main===o.id))sc=0;else if(n.startsWith(q))sc=1;else if(n.includes(q))sc=2;else if(e&&e.name.toLowerCase().includes(q)&&e.main===o.id)sc=2;
      if(sc>=0)hits.push([sc,n.length,'m',o.id])}
    for(const [k,n] of TOOLS){const l=n.toLowerCase();if(l.includes(q))hits.push([l.startsWith(q)?1:2,l.length,'t',k])}
    WNAMES.forEach((n,k)=>{if(n&&n.toLowerCase().includes(q))hits.push([n.toLowerCase().startsWith(q)?1:2,n.length,'w',k])});
    hits.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const top=hits.slice(0,24);first=top[0]||null;
    res.innerHTML=top.map(h=>h[2]==='m'?matBtn(h[3]):h[2]==='w'?matBtn('@w:'+h[3]):matBtn('@'+h[3])).join('');
    more.innerHTML=`<p class="note">${top.length?'':'Nothing in the game matches. '}Not what you want? <button class="btn sm" id="srchLook">Look up “${esc(inp.value.trim().slice(0,40))}” as a real substance</button></p>`;
    $('srchLook').addEventListener('click',lookup);
    refreshSel();show();
  }
  async function lookup(){
    const q=inp.value.trim();if(!q)return;
    const ex=findExisting(q);if(ex>=0){selectMat(ex);close();inp.value='';return}
    more.innerHTML=`<p class="note">Looking up ${esc(q)}…</p>`;
    const r=await lookupReal(q);
    if(r.unavailable){more.innerHTML='<p class="note">Looking things up only works inside Claude. Use the Custom tab to describe a made-up material instead.</p>';return}
    if(r.error){more.innerHTML=`<p class="note">${r.error==='not_granted'?'Lookup needs your permission to ask Claude.':r.error==='rate_limited'?'Too many lookups just now. Try again in a minute.':'The lookup didn’t work. Try again.'}</p>`;return}
    const p=r.value;if(!p||typeof p!=='object'||!p.found){more.innerHTML=`<p class="note">I couldn’t find a real substance called “${esc(q)}”.</p>`;return}
    const a=registerReal(p,true);if(a.error){more.innerHTML=`<p class="note">${esc(a.error)}</p>`;return}
    selectMat(a.id);inp.value='';close();const ro=$('readout');if(ro)ro.textContent=`Added ${M[a.id].name}: ${a.chips.join(' · ')}`;
  }
  inp.addEventListener('input',search);inp.addEventListener('focus',()=>{if(inp.value.trim())search()});
  inp.addEventListener('keydown',e=>{
    if(e.key==='Escape'){inp.value='';close();inp.blur();return}
    if(e.key==='Enter'){e.preventDefault();if(!first){lookup();return}
      if(first[2]==='m')selectMat(first[3]);else if(first[2]==='w'){projKind=first[3];selectTool('launch');setProj(first[3])}else selectTool(first[3]);
      inp.value='';close();inp.blur()}});
  res.addEventListener('click',e=>{const b=e.target.closest('.mat');if(!b)return;
    if(b.dataset.id)selectMat(+b.dataset.id);else if(b.dataset.tool){if(b.dataset.proj!==undefined)projKind=+b.dataset.proj;selectTool(b.dataset.tool);if(b.dataset.proj!==undefined)setProj(+b.dataset.proj)}
    inp.value='';close()});
  sf.addEventListener('mouseenter',()=>clearTimeout(sf._t));
  document.addEventListener('pointerdown',e=>{if(!sf.contains(e.target)&&e.target!==inp)close()},true);
  document.addEventListener('keydown',e=>{if(e.key==='/'&&!(e.target.matches&&e.target.matches('input,textarea'))){e.preventDefault();inp.focus();inp.select()}});
}
