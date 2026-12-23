/* ================= Shared base for the game systems =================
   Everything here is read by many modules. See docs/SYSTEMS.md for how to add one. */
const el=id=>document.getElementById(id);
/* ---- hooks: on('step',fn) ... hook('step',args) ----
   step()            after every simulation step (120 a second)
   frame(dt)         once per drawn frame, dt in milliseconds
   back(g), draw(g)  smooth drawing behind / in front of the units. g is a 2D canvas scaled so 1 unit = 1 cell
   hud(ctx)          over the finished picture, in cells x 4 (SCX, SCY)
   ready()           a new or loaded world is finished     wipe()  the world is being emptied
   mined(name,n,x,y,by)  boom(x,y,power)  death(u,by)  hurt(u,d)  claim(u)  release(u) */
const HOOKS={};
const on=(n,f)=>{(HOOKS[n]||(HOOKS[n]=[])).push(f)};
function hook(n,a,b,c,d,e){const L=HOOKS[n];if(L)for(let k=0;k<L.length;k++){try{L[k](a,b,c,d,e)}catch(err){if(!L[k].err){L[k].err=1;console.error('hook '+n,err)}}}}
/* ---- time of day: 0 and 1 are midnight, 0.5 is noon ---- */
const HZ=120,G={mode:'create',day:0.4,dayOn:true,dayLen:900,p2:null,shake:0,flash:0};
const sunH=()=>Math.sin((G.day-0.25)*Math.PI*2);
const isNight=()=>sunH()<-0.08;
/* ---- weather, each 0 to 1. Set by the weather system, read by the picture and the sound ---- */
const WX={rain:0,snow:0,sand:0,fog:0,cloud:0.35,wind:0.1,storm:0,ash:0};
/* ---- saved state: SAVES.name={get:()=>data,set:data=>{}} ---- */
const SAVES={};
/* ---- things you can carry. Materials use their own name as key ---- */
const ITEMS={},RECIPES=[];
function defItem(key,o){ITEMS[key]=Object.assign({name:key},o);return key}
/* inventory: the player module fills these in */
let invAdd=(key,n)=>{},invCount=key=>0,invTake=(key,n)=>false;
const setInv=(a,c,t)=>{invAdd=a;invCount=c;invTake=t};
/* ---- sound: sfx('boom',x,y,loudness) ---- */
let sfx=(name,x,y,vol)=>{};const setSfx=f=>{sfx=f};
/* ---- tools and menu entries added by systems ---- */
const TOOLFN={},EXTRA={};
const addTo=(group,...names)=>{(EXTRA[group]||(EXTRA[group]=[])).push(...names)};
/* extra cell behaviours: BEHX[b]=(i,x,y,t)=>true when the cell is done for this step. Use numbers from 40 up */
const BEHX={};
/* ---- a short message at the bottom left, and a bigger one at the top ---- */
function say(t){const r=el('readout');if(r)r.textContent=t}
function toast(title,text,ms){const h=el('toasts');if(!h)return;const d=document.createElement('div');d.className='toast';d.innerHTML='<b></b><span></span>';d.firstChild.textContent=title;d.lastChild.textContent=text||'';h.append(d);while(h.children.length>4)h.firstChild.remove();setTimeout(()=>{d.classList.add('out');setTimeout(()=>d.remove(),260)},ms||4200)}
/* ---- side panels: one open at a time. draw(body) fills it ---- */
const PANELS={};let panelOn=null;
function defPanel(id,title,draw){PANELS[id]={title,draw}}
function openPanel(id){const p=PANELS[id],h=el('panel');if(!p||!h)return;if(panelOn===id){closePanel();return}panelOn=id;h.hidden=false;h.dataset.id=id;h.querySelector('h2').textContent=p.title;drawPanel()}
function drawPanel(){if(panelOn)PANELS[panelOn].draw(el('panelBody'))}
function closePanel(){panelOn=null;const h=el('panel');if(h)h.hidden=true}
