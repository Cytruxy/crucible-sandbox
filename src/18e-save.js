/* ================= Saved worlds =================
   A save holds the seed, everything that moves, the state of every system (SAVES) and only the chunks that changed since
   the world was built. The rest is built again from the seed. Each array of a chunk is run-length packed, the whole is
   gzipped on another thread and kept in IndexedDB: 'meta' (name, date, picture) and 'data' (the bytes), both by id.
   Autosaves pack a few chunks per frame. A packed copy of a sleeping chunk stays valid until the chunk wakes, so the next
   save only packs what moved. On loading, the world is built from its seed first and the saved chunks go on top. */
const SV_VER=1,SV_EVERY=120000,SV_MS=4,SV_MARK='crucible.auto',SV_NEXT='crucible.next';
/* cells of these materials keep a material number in the named array (so it can be translated in a later version) */
const SAVE_IDS={Clone:'life'};
const SV={db:null,why:'',cur:null,name:'',n:0,fresh:true,wait:null,pass:false,booted:false,hold:null,job:null,busy:false,last:0,hid:-1e9,next:1e15,list:[]};
const svLS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}};
const svMark=()=>{try{return JSON.parse(svLS.get(SV_MARK)||'{}')||{}}catch(e){return{}}};

/* ---- the database ---- */
const svDb=new Promise((ok,no)=>{let r;try{r=indexedDB.open('crucible',1)}catch(e){no(e);return}
  if(!r){no(new Error('no storage'));return}
  r.onupgradeneeded=()=>{r.result.createObjectStore('meta',{keyPath:'id'});r.result.createObjectStore('data')};
  r.onsuccess=()=>{SV.db=r.result;SV.db.onversionchange=()=>{SV.db.close();SV.db=null};ok(SV.db)};
  r.onerror=()=>no(r.error||new Error('no storage'));r.onblocked=()=>no(new Error('blocked by another tab'))});
svDb.catch(()=>{SV.why='This browser does not let the game store worlds here. You can still export the world to a file and import it later.';if(panelOn==='worlds')drawPanel()});
function svTx(mode,run){return svDb.then(db=>new Promise((ok,no)=>{const t=(SV.db||db).transaction(['meta','data'],mode);let out;t.oncomplete=()=>ok(out&&out.result);t.onerror=t.onabort=()=>no(t.error||new Error('storage failed'));out=run(t.objectStore('meta'),t.objectStore('data'));if(mode==='readwrite'&&t.commit)t.commit()}))}
const svList=()=>svTx('readonly',m=>m.getAll()).then(l=>(SV.list=(l||[]).sort((a,b)=>b.time-a.time)));
const svWhy=e=>e&&e.name==='QuotaExceededError'?'There is no room left in this browser. Delete a world you no longer need.':SV.why||'The browser refused to store it.';

/* ---- packing one chunk ---- */
const svOut=new Uint8Array(CS*CS*20+256),svRun=new Uint16Array(CS*CS),svQ={1:new Uint8Array(CS*CS),2:new Uint16Array(CS*CS),4:new Uint32Array(CS*CS)},svV=new WeakMap();
/* the same memory as whole numbers, so equal means bit for bit equal */
function svBits(A){let v=svV.get(A);if(!v){const T={1:Uint8Array,2:Uint16Array,4:Uint32Array}[A.BYTES_PER_ELEMENT];v=new T(A.buffer,A.byteOffset,A.length);svV.set(A,v)}return v}
/* record: chunk number, cBusy, cVeh, state (1 awake, 2 only the temperatures), then per array 0 value | 1 count lengths values | 2 all values.
   Warmth leaks over the edge into sleeping chunks that nobody touched, so those next to a changed chunk keep their temperatures too */
function svPack(c,heat){const o=svOut,L=heat?[temp]:UARR(),b0=(((c>>CWB)<<CB)<<WB)+((c&(CW-1))<<CB);let p=0;
  o[p++]=c&255;o[p++]=c>>8;o[p++]=cBusy[c];o[p++]=cVeh[c];o[p++]=heat?2:cT[c]?1:0;
  for(let k=0;k<L.length;k++){const V=svBits(L[k]),bs=V.BYTES_PER_ELEMENT,q=svQ[bs],lim=(CS*CS*bs/(2+bs))|0;let n=0,v=V[b0],run=0;
    scan:for(let r=0;r<CS;r++){let i=b0+(r<<WB);for(const e=i+CS;i<e;i++){const w=V[i];if(w===v)run++;else{if(n>=lim)break scan;svRun[n]=run;q[n++]=v;v=w;run=1}}}
    if(n>=lim){o[p++]=2;for(let r=0;r<CS;r++){const s=b0+(r<<WB);q.set(V.subarray(s,s+CS),r<<CB)}n=CS*CS}
    else{svRun[n]=run;q[n++]=v;if(n===1)o[p++]=0;else{o[p++]=1;o[p++]=n&255;o[p++]=n>>8;o.set(new Uint8Array(svRun.buffer,0,n*2),p);p+=n*2}}
    o.set(new Uint8Array(q.buffer,0,n*bs),p);p+=n*bs}
  return o.slice(0,p)}
function svUnpack(d,p,map){const c=d[p]|d[p+1]<<8,heat=d[p+4]===2,L=heat?[temp]:UARR(),b0=(((c>>CWB)<<CB)<<WB)+((c&(CW-1))<<CB),busy=d[p+2],veh=d[p+3],awake=d[p+4];p+=5;
  for(let k=0;k<L.length;k++){const V=svBits(L[k]),bs=V.BYTES_PER_ELEMENT,q=svQ[bs],qb=new Uint8Array(q.buffer),m=d[p++];
    if(m===2){qb.set(d.subarray(p,p+CS*CS*bs));p+=CS*CS*bs}
    else{let n=1;if(m===1){n=d[p]|d[p+1]<<8;p+=2;new Uint8Array(svRun.buffer).set(d.subarray(p,p+n*2));p+=n*2}else svRun[0]=CS*CS;
      // values go to the end of the buffer first, so spreading them out from the front never overtakes the reading
      const o=CS*CS-n;qb.set(d.subarray(p,p+n*bs),o*bs);p+=n*bs;let w=0;for(let j=0;j<n;j++){const v=q[o+j],e=w+svRun[j];q.fill(v,w,e);w=e}}
    if(k===0&&map&&!heat)for(let j=0;j<CS*CS;j++)q[j]=map[q[j]]||0;
    for(let r=0;r<CS;r++)V.set(q.subarray(r<<CB,(r+1)<<CB),b0+(r<<WB))}
  if(heat)return p;
  for(let r=0;r<CS;r++){const a=b0+(r<<WB),b=a+CS;for(const A of[vx,vy,elec,ecool,PR,stamp,vV,vF,vY,vAtt])A.fill(0,a,b);
    if(map)for(let i=a;i<b;i++){const s=SAVE_IDS[M[type[i]].name];if(s){const A=s==='store'?store:life;A[i]=map[A[i]]||0}}}
  cUsed[c]=1;cDirty[c]=1;cBusy[c]=busy;cVeh[c]=veh;cT[c]=awake?TTL:0;cF[c]=awake?FLOW:0;return p}
/* ---- packed copies of sleeping chunks ---- */
const svPK=new Array(NC).fill(null),cT32=new Uint32Array(cT.buffer);let svPN=0;
function svForget(){if(svPN)svPK.fill(null);svPN=0}
on('step',()=>{if(!svPN)return;for(let k=0;k<cT32.length;k++)if(cT32[k])for(let c=k<<2;c<(k<<2)+4;c++)if(cT[c]){svDrop(c);svDrop(c+1);svDrop(c-1);svDrop(c+CW);svDrop(c-CW)}});
function svDrop(c){if(svPK[c]){svPK[c]=null;svPN--}}
on('wipe',()=>{svForget();SV.job=null});

/* ---- everything that is not cells, as plain data. {$:...} marks what JSON cannot hold ---- */
function svPlain(v,d,seen){
  if(v===null||typeof v==='string'||typeof v==='boolean')return v;
  if(typeof v==='number')return Number.isFinite(v)?v:{$:'n',v:String(v)};
  if(typeof v!=='object'||v.nodeType||d>8)return undefined;
  if(d>0){if(v.uid!==undefined&&units.includes(v))return{$:'u',v:v.uid};const k=v.skin!==undefined?npcs.indexOf(v):-1;if(k>=0)return{$:'w',v:k}}
  if(seen.has(v))return undefined;
  if(ArrayBuffer.isView(v))return v.buffer.byteLength>4e6?undefined:{$:'t',c:v.constructor.name,v:Array.from(v)};
  seen.add(v);let o;
  if(Array.isArray(v))o=v.map(x=>{const y=svPlain(x,d+1,seen);return y===undefined?null:y});
  else if(v instanceof Map)o={$:'m',v:[...v].map(e=>svPlain(e,d+1,seen))};
  else if(v instanceof Set)o={$:'s',v:[...v].map(e=>svPlain(e,d+1,seen))};
  else{const P=Object.getPrototypeOf(v);if(P&&P!==Object.prototype){seen.delete(v);return undefined}
    o={};for(const k in v){const y=svPlain(v[k],d+1,seen);if(y!==undefined)o[k]=y}}
  seen.delete(v);return o}
function svRevive(v,by){if(v===null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(x=>svRevive(x,by));
  switch(v.$){case'n':return Number(v.v);case'u':return by.get(v.v)||null;case'w':return npcs[v.v]||null;case'm':return new Map(v.v.map(e=>svRevive(e,by)));case's':return new Set(v.v.map(e=>svRevive(e,by)));
    case't':{const T={Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,Uint8ClampedArray}[v.c];return T?T.from(v.v):null}}
  const o={};for(const k in v)o[k]=svRevive(v[k],by);return o}
const svSurf=()=>{let h=7;for(let x=0;x<W;x+=16)h=(h*31+surfY[x])|0;return h};
function svState(){const saves={};
  for(const k in SAVES){try{const v=svPlain(SAVES[k].get(),0,new Set());if(v!==undefined)saves[k]=v}catch(e){console.error('save '+k,e)}}
  return{v:SV_VER,size:WORLDSIZE,seed:worldSeed,frame,blank:cUsed.indexOf(0)>=0,surf:svSurf(),cam:[VX+viewW()/2,VY+viewH()/2,PX],
    g:{day:G.day,dayOn:G.dayOn,dayLen:G.dayLen},wx:Object.assign({},WX),uidN,mats:M.map(o=>o?o.name:''),
    customs:customs.map(c=>({id:c.id,text:c.text,spec:c.spec})),mined:[...minedTally].map(([t,n])=>[M[t].name,n]),
    npcs:npcs.filter(n=>!n.war).map(n=>{const o={};for(const k in n){const y=svPlain(n[k],1,new Set());if(y!==undefined)o[k]=y}return o}),
    units:units.filter(u=>!u.dead).map(u=>{const o={};for(const k in u){if(k==='in'||k==='tgt'||k==='ctl')continue;const y=svPlain(u[k],1,new Set());if(y!==undefined)o[k]=y}return o}),saves}}
/* old material number -> number in this version, or null when nothing moved. Unknown ones become air */
function svIds(S){let same=true;const at=new Map();M.forEach((o,k)=>{if(o&&!at.has(o.name))at.set(o.name,k)});
  const map=S.mats.map((n,k)=>{if(M[k]&&M[k].name===n)return k;same=false;if(!n)return 0;let t=at.get(n);
    if(t===undefined){const c=(S.customs||[]).find(c=>c.id===k);if(c)try{const r=c.spec?registerReal(c.spec,true):registerCustom(c.text,true);t=typeof r==='number'?r:r&&r.id}catch(e){}}
    return t||0});
  return same?null:map}
function svPeople(S){
  npcs.length=0;for(const n of S.npcs)npcs.push(Object.assign({},n));
  uRelease();units.length=0;uTeamOf.clear();const by=new Map(),keep=[];
  for(const d of S.units){if(!UK[d.kind])continue;units.length=0;const u=addUnit(d.kind,d.x-0.5,d.y,{});if(!u)continue;by.set(d.uid,u);keep.push([u,d])}
  units.length=0;uTeamOf.clear();
  for(const [u,d] of keep){for(const k in d)u[k]=svRevive(d[k],by);u.in=makeIn();u.ctl=false;u.tgt=null;u.riderN=0;if(u.riding&&!by.has(u.riding))u.riding=0;u.ox=u.x;u.oy=u.y;units.push(u);uTeamOf.set(u.uid,uTeam(u))}
  for(const n of npcs)for(const k in n)if(n[k]&&typeof n[k]==='object')n[k]=svRevive(n[k],by);
  uidN=Math.max(S.uidN||1,...keep.map(k=>k[1].uid+1));
  for(const k in S.saves)if(SAVES[k]&&SAVES[k].set)try{SAVES[k].set(svRevive(S.saves[k],by))}catch(e){console.error('load '+k,e)}
}
/* put a save on top of the world that was just built from its seed */
function svApply(R,again){const S=R.S,d=R.d;
  if(!again){R.map=svIds(S);if(S.blank)wipeWorld()}
  let p=R.p;for(let k=0;k<R.n;k++)p=svUnpack(d,p,R.map);
  svForget();surfDirty=true;clearUndo();frame=S.frame;pn=0;flashes.length=0;Object.assign(G,S.g);Object.assign(WX,S.wx);
  minedTally.clear();for(const [n,k] of S.mined||[]){const t=id(n);if(t>0)minedTally.set(t,k)}
  svPeople(S);lookAt(S.cam[0],S.cam[1],S.cam[2])}

/* ---- gzip on another thread, or here in small pieces when that is not possible ---- */
let svWk=null;
/* give=true hands the memory over instead of copying it, so the parts are gone afterwards */
function svZip(parts,un,give){if(typeof CompressionStream==='undefined')return un?Promise.reject(new Error('This browser cannot open packed worlds.')):Promise.resolve(null);
  const here=()=>new Response(new Blob(parts).stream().pipeThrough(un?new DecompressionStream('gzip'):new CompressionStream('gzip'))).arrayBuffer();
  if(un)return here();
  if(svWk===null)try{svWk=new Worker(URL.createObjectURL(new Blob(["onmessage=async e=>{try{const b=await new Response(new Blob(e.data.p).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();postMessage({k:e.data.k,b},[b])}catch(x){postMessage({k:e.data.k,b:null})}}"],{type:'text/javascript'})));svWk.q=new Map();svWk.k=0;
    svWk.onmessage=e=>{const f=svWk.q.get(e.data.k);svWk.q.delete(e.data.k);if(f)f[0](e.data.b)};svWk.onerror=()=>{for(const f of svWk.q.values())f[1]();svWk=false}}catch(e){svWk=false}
  if(!svWk)return here();
  return new Promise((ok,no)=>{const k=++svWk.k;svWk.q.set(k,[ok,no]);setTimeout(()=>{if(svWk&&svWk.q.has(k)){svWk=false;no(new Error('no answer'))}},30000);svWk.postMessage({p:parts,k},give?parts.map(p=>p.buffer):[])}).catch(here)}

/* ---- making a save ---- */
const svOk=()=>!war.on&&!genJob&&!SV.wait&&SV.booted&&genShown;
function svBegin(o){const a=[],b=[],near=c=>cUsed[c]===1;
  for(let c=0;c<NC;c++)if(cUsed[c]===1)(cT[c]?b:a).push(c);else if(cUsed[c]===2){const x=c&(CW-1);if((x>0&&near(c-1))||(x<CW-1&&near(c+1))||(c>=CW&&near(c-CW))||(c<NC-CW&&near(c+CW)))b.push(c)}
  return Object.assign({order:a.concat(b),k:0,parts:[],seg:new Uint8Array(1<<20),sp:0},o)}
/* pack for ms milliseconds. True when every chunk is in */
function svWork(J,ms){const t0=performance.now();
  while(J.k<J.order.length){const c=J.order[J.k++];let b=cT[c]?null:svPK[c];if(!b){const heat=cUsed[c]===2;b=svPack(c,heat);if(!cT[c]&&!heat){svPK[c]=b;svPN++}}
    if(J.sp+b.length>J.seg.length){J.parts.push(J.seg.slice(0,J.sp));J.seg=new Uint8Array(1<<20);J.sp=0}
    J.seg.set(b,J.sp);J.sp+=b.length;if(performance.now()-t0>ms)return J.k>=J.order.length}
  return true}
function svThumb(){try{const w=208,h=78,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),cx=(VX+viewW()/2)/8,x=Math.max(1,Math.min(MMW-w-1,cx-w/2)),s=surfY[Math.max(0,Math.min(W-1,Math.round(cx*8)))]/8,cy=Math.min(s+12,(VY+viewH()/2)/8),y=Math.max(1,Math.min(MMH-h-1,cy-h/2));
    const b=BIOMES[biomeAt(cx*8)];if(b){const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,b.bg.skyTop);q.addColorStop(1,b.bg.skyLow);g.fillStyle=q}else g.fillStyle='#111';g.fillRect(0,0,w,h);
    g.drawImage(mmC,x,y,Math.min(w,MMW),h,0,0,w,h);return c.toDataURL('image/webp',0.8)}catch(e){return''}}
const svPlace=()=>{const x=Math.max(0,Math.min(W-1,Math.round(VX+viewW()/2))),b=BIOMES[biomeAt(x)];return[b?b.name:'World',Math.max(0,Math.round((VY+viewH()/2-surfY[x])*0.5))]};
/* the pieces and the description of a finished job */
function svSeal(J){const S=svState(),h=new TextEncoder().encode(JSON.stringify(S)),a=new Uint8Array(8);new DataView(a.buffer).setUint32(0,h.length,true);new DataView(a.buffer).setUint32(4,J.order.length,true);
  const [bio,dep]=svPlace(),parts=[a,h,...J.parts,J.seg.slice(0,J.sp)];
  return{parts,meta:{id:J.id,name:J.name,auto:!!J.auto,slot:SV.cur,slotName:SV.name,size:WORLDSIZE,seed:worldSeed,time:Date.now(),biome:bio,depth:dep,chunks:J.order.length,thumb:J.thumb===undefined?svThumb():J.thumb,v:SV_VER}}}
/* one whole save at once: nothing can move in between */
function svSnap(o){const J=svBegin(o);svWork(J,1e9);return svSeal(J)}
async function svStore(Q,give){const z=await svZip(Q.parts,false,give);if(!z&&!Q.parts[0].length)throw new Error('packing failed');const buf=z||await new Blob(Q.parts).arrayBuffer();Q.meta.gz=!!z;Q.meta.bytes=buf.byteLength;await svTx('readwrite',(m,d)=>{d.put(buf,Q.meta.id);return m.put(Q.meta)});return Q.meta}
function svAutoId(){return`auto-${WORLDSIZE}-${SV.n}`}
function svMarkNow(){const m=svMark();m[WORLDSIZE]={seed:worldSeed,n:SV.n};svLS.set(SV_MARK,JSON.stringify(m));SV.fresh=false}
function svAuto(){if(!SV.db||SV.busy||!svOk())return;SV.job=svBegin({id:svAutoId(),name:'Autosave',auto:true})}
function svAutoDone(){const Q=svSeal(SV.job);SV.job=null;SV.busy=true;SV.next=performance.now()+SV_EVERY;
  svStore(Q,true).then(()=>{svMarkNow();SV.last=Date.now();if(panelOn==='worlds')svRefresh()}).catch(e=>{if(e&&e.name==='QuotaExceededError')SV.why=svWhy(e);else SV.next=performance.now()+10000}).then(()=>{SV.busy=false})}
on('frame',()=>{if(SV.job){if(!svOk()){SV.job=null;return}if(SV.job.full){if(SV.job.thumb===undefined)SV.job.thumb=svThumb();else svAutoDone();return}if(svWork(SV.job,SV_MS))SV.job.full=true;return}
  if(performance.now()>SV.next){SV.next=performance.now()+SV_EVERY;svAuto()}});
/* the page is being hidden or closed: there may be no later, so no zipping and no waiting */
function svHide(){if(!SV.db||!svOk()||performance.now()-SV.hid<1000)return;SV.hid=performance.now();
  try{const Q=svSnap({id:svAutoId(),name:'Autosave',auto:true}),n=Q.parts.reduce((a,b)=>a+b.length,0),buf=new Uint8Array(n);let p=0;for(const b of Q.parts){buf.set(b,p);p+=b.length}
    Q.meta.gz=false;Q.meta.bytes=n;const t=SV.db.transaction(['meta','data'],'readwrite');t.objectStore('data').put(buf.buffer,Q.meta.id);t.objectStore('meta').put(Q.meta);if(t.commit)t.commit();svMarkNow();SV.job=null;SV.last=Date.now();SV.next=performance.now()+SV_EVERY}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')svHide()});
addEventListener('pagehide',svHide);
/* save now. asNew makes another slot, otherwise the slot this world came from is written again */
async function svSave(asNew){
  if(war.on){toast('Not saved','A Warzone battle cannot be saved.');return null}
  if(!svOk()){toast('Not saved','The world is still being built.');return null}
  try{await svDb}catch(e){toast('Not saved',SV.why);return null}
  try{const l=await svList();if(asNew||!SV.cur||!l.some(s=>s.id===SV.cur)){const b=svPlace()[0];let n=1;while(l.some(s=>s.name===b+' '+n))n++;SV.cur='w'+Date.now().toString(36)+((rnd()*1e4)|0).toString(36);SV.name=b+' '+n}
    if(!svOk())return null;
    const m=await svStore(svSnap({id:SV.cur,name:SV.name}));try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
    toast('World saved',`${m.name}, ${svSize(m.bytes)}`);svRefresh();return m}
  catch(e){toast('Not saved',svWhy(e));return null}}

/* ---- loading ---- */
function svOpen(buf){const d=new Uint8Array(buf),v=new DataView(buf),h=v.getUint32(0,true),S=JSON.parse(new TextDecoder().decode(d.subarray(8,8+h)));if(!S||S.v>SV_VER)throw new Error('This world was saved by a newer version of the game.');return{S,d,n:v.getUint32(4,true),p:8+h}}
async function svRead(sid){const [m,b]=await svDb.then(()=>Promise.all([svTx('readonly',m=>m.get(sid)),svTx('readonly',(m,d)=>d.get(sid))]));if(!m||!b)throw new Error('That world is no longer here.');const R=svOpen(m.gz?await svZip([b],true):b);R.meta=m;return R}
function svUse(R){SV.wait=R;SV.pass=true;SV.hold=null;const s=R.S.seed;if(war.on)setMode('sandbox',s);else newWorld(s)}
async function svLoad(sid){try{const m=SV.list.find(s=>s.id===sid)||await svTx('readonly',m=>m.get(sid));
    if(m&&m.size!==WORLDSIZE){svHide();SV.booted=false;svLS.set('crucible.world2',m.size);svLS.set(SV_NEXT,sid);location.reload();return}
    const R=await svRead(sid);svHide();closePanel();closeOther('');svUse(R)}
  catch(e){toast('Not loaded',e.message||svWhy(e))}}
/* every new world passes through here: the first one becomes the last autosave when there is one */
const svNew0=newWorld;
newWorld=function(seed){
  if(!SV.booted){SV.booted=true;const mk=svMark()[WORLDSIZE],nx=svLS.get(SV_NEXT);svLS.set(SV_NEXT,null);if(mk){SV.n=mk.n&1;SV.fresh=false}
    // the seed is noted in localStorage, so the right world is built from the start. Without the note the database is asked
    let sid=nx||(mk?`auto-${WORLDSIZE}-${SV.n}`:null);
    if(!seed){const w=SV.wait={boot:true,t:performance.now()};if(!nx&&mk)seed=mk.seed;
      (sid?Promise.resolve(sid):svList().then(l=>{const s=l.find(s=>s.auto&&s.size===WORLDSIZE);return s&&s.id})).then(s=>s?svRead(s):null,()=>null).then(R=>{if(SV.wait!==w)return;if(!R){SV.wait=null;return}if(R.S.size!==WORLDSIZE)throw new Error('That world has another size.');if(R.S.seed!==worldSeed){SV.wait=R;svNew0(R.S.seed)}else SV.wait=R}).catch(e=>{if(SV.wait===w){SV.wait=null;toast('A new world was built','The last one could not be opened. '+(e&&e.message||''))}})}}
  else if(!SV.pass){svHide();SV.wait=null;SV.hold=null;SV.cur=null;SV.name='';if(!SV.fresh){SV.n^=1;SV.fresh=true}}
  SV.pass=false;return svNew0(seed)};
/* the building screen stays until the saved chunks are here too */
const svGen0=genBusy;
genBusy=function(){if(svGen0())return true;const w=SV.wait;if(!w||!w.boot)return false;if(performance.now()-w.t>20000){SV.wait=null;toast('A new world was built','The last one took too long to open.');return false}return true};
function svReady1(){const L=HOOKS.ready,k=L.indexOf(svReady2);if(k>=0)L.splice(k,1);L.push(svReady2);
  const R=SV.wait;G.loaded=!!(R&&R.S);if(!G.loaded)return;
  try{if(svSurf()!==R.S.surf&&!R.S.blank)toast('Saved by an older version','Land that you never touched may look different now.');svApply(R,false)}catch(e){console.error(e);toast('Not loaded','This save is damaged.');SV.wait=null;G.loaded=false}}
/* once more after every other system had its turn: whatever they put into the fresh world gives way to what was saved */
function svReady2(){const R=SV.wait;SV.wait=null;SV.next=performance.now()+SV_EVERY;SV.last=0;if(!R||!R.S)return;
  try{svApply(R,true)}catch(e){console.error(e)}
  const m=R.meta||{};SV.cur=m.auto?m.slot||null:m.id||null;SV.name=m.auto?m.slotName||'':m.name||'';SV.last=Date.now();
  // an autosave goes on in its own place. A named world takes the older of the two, so the world you left stays
  if(m.auto){SV.n=+m.id.slice(-1)&1;SV.fresh=false}else if(!SV.fresh){SV.n^=1;SV.fresh=true}
  if(!R.quiet)toast('World loaded',m.auto?'Picked up where you left off':m.name||'')}
(HOOKS.ready||(HOOKS.ready=[])).unshift(svReady1);HOOKS.ready.push(svReady2);
/* a battle borrows the world: keep it, and put it back afterwards */
const svMode0=setMode;
setMode=function(m,seed){const plain=arguments.length<2;
  if(m==='war'){if(svOk()){try{const Q=svSnap({id:svAutoId(),name:'Autosave',auto:true});SV.hold=Q;if(SV.db)svStore({parts:Q.parts,meta:Object.assign({},Q.meta)}).then(svMarkNow).catch(()=>{})}catch(e){SV.hold=null}}return svMode0(m)}
  const Q=SV.hold;SV.hold=null;
  if(plain&&Q){const n=Q.parts.reduce((a,b)=>a+b.length,0),b=new Uint8Array(n);let p=0;for(const x of Q.parts){b.set(x,p);p+=x.length}const R=svOpen(b.buffer);R.meta=Q.meta;R.quiet=true;SV.wait=R;SV.pass=true;return svMode0(m,R.S.seed)}
  return plain?svMode0(m):svMode0(m,seed)};

/* ---- files ---- */
const SV_MAGIC='CRUCIBLE1\n';
/* inside Claude a page hands files over through this, and only in common formats: there a world leaves as .json */
let svHost=null;try{if(window.claude&&typeof claude.use==='function')claude.use('downloads').then(d=>{svHost=d}).catch(()=>{})}catch(e){}
const svFile=m=>(m.name||'world').replace(/[^\p{L}\p{N} _-]+/gu,'').trim()||'world';
function svB64(buf){const b=new Uint8Array(buf);let s='';for(let k=0;k<b.length;k+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(k,k+0x8000));return btoa(s)}
function svDownload(meta,buf){
  if(svHost){svHost.save({filename:svFile(meta)+'.json',data:new Blob([JSON.stringify({crucible:1,meta,data:svB64(buf)})],{type:'application/json'})}).then(()=>toast('World exported',meta.name||'')).catch(e=>{if(e&&e.code!=='declined')toast('Not exported',e.code==='rate_limited'?'Wait a moment, then try again.':'This view cannot save files. Open the game in a browser.')});return}
  const j=new TextEncoder().encode(JSON.stringify(meta)),n=new Uint8Array(4);new DataView(n.buffer).setUint32(0,j.length,true);
  const u=URL.createObjectURL(new Blob([SV_MAGIC,n,j,buf],{type:'application/octet-stream'})),a=document.createElement('a');a.href=u;a.download=svFile(meta)+'.crucible';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
async function svExport(sid){try{
    if(sid){const [m,b]=await Promise.all([svTx('readonly',m=>m.get(sid)),svTx('readonly',(m,d)=>d.get(sid))]);svDownload(m,b);return}
    if(!svOk()){toast('Not exported',war.on?'A Warzone battle cannot be saved.':'The world is still being built.');return}
    const Q=svSnap({id:'file',name:SV.name||svPlace()[0]}),z=await svZip(Q.parts);Q.meta.gz=!!z;const b=z||await new Blob(Q.parts).arrayBuffer();Q.meta.bytes=b.byteLength;svDownload(Q.meta,b)}
  catch(e){toast('Not exported',svWhy(e))}}
async function svImport(file){try{let b=await file.arrayBuffer();
    if(new Uint8Array(b,0,Math.min(1,b.byteLength))[0]===123){let J=null;try{J=JSON.parse(new TextDecoder().decode(b))}catch(e){}if(!J||J.crucible!==1||!J.meta||typeof J.data!=='string')throw new Error('That is not a Crucible world.');
      const raw=atob(J.data),d=new Uint8Array(raw.length);for(let k=0;k<raw.length;k++)d[k]=raw.charCodeAt(k);const h=new TextEncoder().encode(JSON.stringify(J.meta)),n=new Uint8Array(4);new DataView(n.buffer).setUint32(0,h.length,true);b=await new Blob([SV_MAGIC,n,h,d]).arrayBuffer()}
    const t=new TextDecoder().decode(new Uint8Array(b,0,Math.min(10,b.byteLength)));if(t!==SV_MAGIC)throw new Error('That is not a Crucible world.');
    const n=new DataView(b).getUint32(10,true),m=JSON.parse(new TextDecoder().decode(new Uint8Array(b,14,n))),data=b.slice(14+n);if(!WORLDS[m.size])throw new Error('That world has a size this version does not know.');
    const R=svOpen(m.gz?await svZip([data],true):data);m.id='w'+Date.now().toString(36);m.auto=false;m.name=String(m.name||'Imported world').slice(0,60);m.time=Date.now();m.bytes=data.byteLength;if(typeof m.thumb!=='string'||!/^data:image\/(webp|png|jpeg);base64,[\w+/=]*$/.test(m.thumb))m.thumb='';m.biome=String(m.biome||'').slice(0,40);m.depth=+m.depth||0;
    try{await svTx('readwrite',(s,d)=>{d.put(data,m.id);return s.put(m)});toast('World imported',m.name);svRefresh()}
    catch(e){if(R.S.size!==WORLDSIZE)throw new Error('Pick the world size '+m.size+' in Settings first, then import it again.');R.meta=m;closePanel();svUse(R)}}
  catch(e){toast('Not imported',e.message||'The file could not be read.')}}

/* ---- the Worlds panel ---- */
const svSize=b=>b>=1e6?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round((b||0)/1e3))+' KB';
const SV_SIZES={classic:'Classic',big:'Big',planet:'Planet'};
function svWhen(t){const s=(Date.now()-t)/1000;if(s<60)return'just now';if(s<3600)return Math.floor(s/60)+' min ago';const d=new Date(t),o=new Date(),hm=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});return d.toDateString()===o.toDateString()?'today '+hm:d.toLocaleDateString([],{day:'numeric',month:'short',year:d.getFullYear()===o.getFullYear()?undefined:'numeric'})+' '+hm}
let svEdit=null;
function svRefresh(){return svList().then(()=>{if(panelOn==='worlds')drawPanel()}).catch(()=>{if(panelOn==='worlds')drawPanel()})}
function svRow(s){const me=s.id===SV.cur;return`<li class="sv-row${me?' on':''}" data-id="${esc(s.id)}">${s.thumb?`<img src="${esc(s.thumb)}" alt="" width="104" height="39">`:'<i></i>'}<div class="sv-t">${svEdit===s.id?`<input class="txt" maxlength="60" value="${esc(s.name)}" aria-label="Name of this world">`:`<b>${esc(s.auto?(s.id===svAutoId()?'Autosave':'Autosave, the world before'):s.name)}</b>`}<span>${esc(s.biome)}${s.depth>12?', '+(+s.depth).toLocaleString()+' m deep':''}</span><span>${SV_SIZES[s.size]||''} · ${svSize(s.bytes)} · ${svWhen(s.time)}</span></div><div class="sv-b"><button class="btn sm" data-a="load">Load</button>${s.auto?'':'<button class="btn sm" data-a="name">'+(svEdit===s.id?'Done':'Rename')+'</button>'}<button class="btn sm" data-a="out">Export</button><button class="btn sm" data-a="del">Delete</button></div></li>`}
defPanel('worlds','Worlds',b=>{const bad=war.on?'A Warzone battle cannot be saved. Your world comes back when you leave it.':'';
  const named=SV.list.filter(s=>!s.auto),auto=SV.list.filter(s=>s.auto);
  b.innerHTML=`<div class="sv-top"><button class="btn" data-a="save"${bad?' disabled':''}>${SV.cur?'Save':'Save this world'}</button><button class="btn" data-a="as"${bad?' disabled':''}>Save as new</button><button class="btn" data-a="outnow"${bad?' disabled':''}>Export</button><button class="btn" data-a="in">Import</button><input type="file" accept=".crucible,.json" hidden></div>
    <p class="sv-note">${esc(SV.why||bad||(SV.cur?`Playing ${SV.name}. `:'')+'The world saves itself every two minutes and when you leave the page.')}</p>
    ${named.length?`<ul class="sv-list">${named.map(svRow).join('')}</ul>`:SV.why?'':'<p class="sv-none">No saved worlds yet</p>'}
    ${auto.length?`<h3 class="sv-h">Autosaves</h3><ul class="sv-list">${auto.map(svRow).join('')}</ul>`:''}`;
  const inp=b.querySelector('.sv-row input');if(inp){inp.focus();inp.select();inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')svRename(inp.value);else if(e.key==='Escape'){svEdit=null;drawPanel()}}}
  b.querySelector('input[type=file]').onchange=e=>{const f=e.target.files[0];if(f)svImport(f)};
  b.onclick=e=>{const t=e.target.closest('[data-a]');if(!t)return;const row=t.closest('.sv-row'),sid=row&&row.dataset.id,a=t.dataset.a;
    if(a==='save')svSave(false);else if(a==='as')svSave(true);else if(a==='outnow')svExport();else if(a==='in')b.querySelector('input[type=file]').click();
    else if(a==='out')svExport(sid);
    else if(a==='name'){if(svEdit===sid)svRename(row.querySelector('input').value);else{svEdit=sid;drawPanel()}}
    else if(a==='load'){if(askTwice(t,'Click again to load it','It replaces the world you are in now. That one stays in Autosaves.','Sure?'))svLoad(sid)}
    else if(a==='del'){if(askTwice(t,'Click again to delete','This world is removed from this browser and cannot come back.','Sure?'))svTx('readwrite',(m,d)=>{d.delete(sid);return m.delete(sid)}).then(()=>{if(SV.cur===sid)SV.cur=null;svRefresh()}).catch(e=>toast('Not deleted',svWhy(e)))}}});
function svRename(v){const sid=svEdit;svEdit=null;v=v.trim();const s=SV.list.find(s=>s.id===sid);if(!s||!v||v===s.name){drawPanel();return}s.name=v;if(SV.cur===sid)SV.name=v;svTx('readwrite',m=>m.put(s)).then(svRefresh,e=>{toast('Not renamed',svWhy(e));svRefresh()})}
for(const k of['wldBtn','svAll'])el(k).addEventListener('click',()=>{closeOther('');openPanel('worlds');if(panelOn==='worlds')svRefresh()});
el('svNow').addEventListener('click',()=>svSave(false));
el('svAs').addEventListener('click',()=>svSave(true));
/* for the tests */
on('ready',()=>{const c=window.__crucible;if(c&&!c.sv)c.sv={SV,save:svSave,load:svLoad,list:svList,auto:svAuto,hide:svHide,snap:svSnap,open:svOpen,exp:svExport,imp:svImport,arrays:()=>UARR(),run:setRunning,frame:()=>frame,setMode:(...a)=>setMode(...a),npcs,units,clear:clearAll}});
