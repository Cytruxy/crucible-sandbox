/* ================= Disasters =================
   quakeAt(x,y,power), eruptAt(x,y), meteorsAt(x,y,seconds). All of them end by themselves, spare buildings where they can,
   and stay calm in seizure safe mode (shake() does nothing there). In play mode one may come by itself, rarely, with a warning. */
const dis={quake:null,erupt:null,rain:null,bombs:[],mets:[],next:HZ*60*4,warn:null,on:true};
try{dis.on=localStorage.getItem('crucible.disasters')!=='0'}catch(e){}
const isBuilt=new Uint8Array(MAXM);for(const t of [PLANK,THATCH,BRICK,LANTERN,GLASS,WALL,BEDROCK,WOOD])isBuilt[t]=1;
const viewFar=(x,y)=>Math.hypot(x-VX-viewW()/2,y-VY-viewH()/2);
/* open the cell: natural ground turns to air or falls as rubble */
function crack(x,y){
  if(x<2||y<2||x>=W-2||y>=H-10)return;const i=(y<<WB)+x,t=type[i];if(!t||isBuilt[t]||mVeh[t]||mBeh[t]||mHard[t]>60)return;const s=mState[t];if(s!==SOLID&&s!==POWDER)return;
  wake(i);if(s===SOLID&&rnd()<0.16){flags[i]|=LOOSE;return}
  type[i]=0;flags[i]=0;life[i]=0;aux[i]=0;store[i]=0;vx[i]=vy[i]=0}
/* ---- earthquake ---- */
function quakeAt(x,y,p){
  if(war.on)return;p=p||1;const tips=[],sy=scanCol(x),y0=y<sy+20?sy:y;
  const n=2+(p*1.6|0);for(let k=0;k<n;k++){const a=1.57+(rnd()-0.5)*1.1,X=Math.round(x+(k?(rnd()-0.5)*200*p:0)),Y=y0===sy?scanCol(Math.max(3,Math.min(W-4,X))):y0+(rnd()-0.5)*40;tips.push({x:X,y:Y,a,h:a,len:(90+rnd()*150)*p,w:1.7+rnd()*0.9})}
  if(y0!==sy)for(let k=0;k<2;k++)tips.push({x,y:y0,a:-1.57+(rnd()-0.5),h:-1.57,len:(60+rnd()*60)*p,w:1.6});
  dis.quake={x,y:y0,p,t:0,a:HZ*2.4,b:HZ*(6+p*2),c:HZ*3,tips};sfx('quake',x,y0,1)}
function quakeStep(q){
  q.t++;const m=q.t<q.a?q.t/q.a*0.6:q.t<q.b?1:Math.max(0,1-(q.t-q.b)/q.c);if(q.t>q.b+q.c){dis.quake=null;return}
  const far=Math.max(0,1-viewFar(q.x,q.y)/(1500*q.p)),f=m*q.p*far;if(f>0.02)shake(f*1.7);
  if(q.t>q.a&&q.t<q.b&&frame&1)for(let k=q.tips.length-1;k>=0;k--){const c=q.tips[k];c.a+=(rnd()-0.5)*0.75+(c.h-c.a)*0.09;c.x+=Math.cos(c.a);c.y+=Math.sin(c.a);const w=c.w*Math.min(1,c.len/40);
      for(let d=-Math.ceil(w);d<=Math.ceil(w);d++)if(Math.abs(d)<=w)crack(Math.round(c.x+d*Math.abs(Math.sin(c.a))),Math.round(c.y+d*Math.abs(Math.cos(c.a))));
      if(rnd()<0.2)fxDust(c.x,c.y,1,'#8d7f70',0.3);
      if(c.len>50&&rnd()<0.012&&q.tips.length<14)q.tips.push({x:c.x,y:c.y,a:c.a+(rnd()<0.5?-0.9:0.9),h:c.h+(rnd()-0.5)*1.6,len:c.len*0.5,w:c.w*0.7});
      if(--c.len<=0||c.y>H-20||c.x<4||c.x>W-5)q.tips.splice(k,1)}
  if(f<0.05)return;
  // ceilings near the view shed rock, pools slosh, loose things hop
  const R=300*q.p;for(let k=0;k<30;k++){const x=Math.max(2,Math.min(W-3,Math.round(q.x+(rnd()-0.5)*2*R))),y=Math.max(2,Math.min(H-12,Math.round(q.y+(rnd()-0.5)*1.6*R)));if(x<VX-80||x>VX+viewW()+80||y<VY-60||y>VY+viewH()+60)continue;
    const i=(y<<WB)+x,t=type[i];if(!isRock[t]||flags[i]&LOOSE||type[i+W]!==0||rnd()>f*0.5)continue;for(let d=0;d<1+rnd()*3;d++){const j=i-d*W;if(isRock[type[j]]){wake(j);flags[j]|=LOOSE}}if(rnd()<0.4)fxDust(x,y+1,2,'#9a8d7e',0.2)}
  for(let k=0;k<8;k++){const x=viewX(),g=colY[x],i=(g<<WB)+x;if(g<VY||g>VY+viewH()||mState[type[i]]!==LIQUID)continue;wake(i);vx[i]=(Math.sin(q.t*0.07)+(rnd()-0.5))*2.2*f;vy[i]=-(0.5+rnd()*1.7)*f}
  if(frame%8===0)for(const n of npcs)if(rnd()<0.35*f&&Math.abs(n.x-q.x)<R*1.5){n.vx+=(rnd()-0.5)*0.9*f;n.vy-=rnd()*0.9*f}
}
/* ---- eruption: from the crater when the click is anywhere near the volcano, otherwise a new vent opens ---- */
function volcano(){for(const b of BIOMES)if(b.id==='volcano')return b;return null}
function eruptAt(x,y){
  if(war.on)return;const v=volcano();let c=v&&x>v.x0-60&&x<v.x1+60,X=c?v.home[0]:Math.max(12,Math.min(W-13,x)),Y=c?Math.max(2,v.home[1]-20):scanCol(X);
  if(c)while(Y<H-20&&!thick(type[(Y<<WB)+X]))Y++;
  dis.erupt={x:X,y:Y,t:0,a:HZ*3.5,b:HZ*(c?52:26),c:HZ*7,big:c?1:0.6,n:0,nb:HZ,cap:c?900:420,open:c?0:26};sfx('quake',X,Y,0.8)}
function eruptStep(e){
  e.t++;const m=e.t<e.a?0:e.t<e.b?Math.min(1,(e.t-e.a)/HZ)*(0.72+0.28*Math.sin(e.t*0.011)*Math.sin(e.t*0.029)):Math.max(0,1-(e.t-e.b)/e.c);
  const d=viewFar(e.x,e.y),near=Math.max(0,1-d/1800);e.m=m;e.near=near;wx.ash=e.t<e.b+e.c?Math.min(1,e.t/(HZ*6))*Math.min(1,near*2.2)*e.big:0;
  if(e.t>e.b+e.c){wx.ash=0;dis.erupt=null;return}
  shake((e.t<e.a?e.t/e.a:0.35+m*0.35)*near*1.2*e.big);
  if(e.open>0&&e.t>HZ&&frame%4===0){const y=e.y+26-e.open;e.open--;for(let q=-3;q<=3;q++)if(Math.abs(q)<=3-(26-e.open)*0.06)crack(e.x+q,y)}
  if(m<=0)return;
  // follow the lake's surface
  if(frame%20===0){let y=Math.max(4,e.y-14);const s=q=>thick(type[(q<<WB)+e.x]);while(y<e.y+30&&!(s(y)&&s(y+2)&&s(y+4)&&s(y+7)))y++;e.y=y}
  // liquid rock thrown out of the vent
  if(e.n<e.cap&&rnd()<0.3*m){const X=e.x+Math.round((rnd()-0.5)*7),j=((e.y-1-((rnd()*3)|0))<<WB)+X,t=type[j];if(t===0||mState[t]===GAS||mState[t]===FIRE){setCell(j,LAVA);vx[j]=(rnd()-0.5)*4.2*e.big;vy[j]=-(3+rnd()*4.4)*(0.6+m*0.5);e.n++}}
  if(--e.nb<=0){e.nb=(24+rnd()*60)/e.big;if(dis.bombs.length<36)dis.bombs.push({x:e.x+(rnd()-0.5)*8,y:e.y-4,vx:(rnd()-0.5)*4*e.big,vy:-(3.4+rnd()*2.6)*e.big,r:0.9+rnd()*1.7,t:0});sfx('boom',e.x,e.y,0.25+0.2*rnd())}
  if(near>0){
    for(let k=0;k<4*m;k++){const a=(rnd()-0.5)*0.75,v=(2.3+rnd()*2.6)*(0.55+m*0.45)*e.big;fxP(e.x+(rnd()-0.5)*9,e.y-1,Math.sin(a)*v,-Math.cos(a)*v,90+rnd()*110,0.5+rnd()*0.9,k&1?'#ff7420':'#ffc04d',{g:0.034,add:true,streak:2.4,drag:0.004,hit:true})}
    if(frame%3===0)fxP(e.x+(rnd()-0.5)*14,e.y-14-rnd()*20,WX.dir*WX.wind*0.5+(rnd()-0.5)*0.16,-0.55-rnd()*0.5,500+rnd()*380,7+rnd()*9,rnd()<0.5?'#3b3433':'#574c49',{a:0.3,grow:0.035,drag:0.0016})}
}
function bombStep(b){
  b.t++;b.vy+=0.045;b.x+=b.vx;b.y+=b.vy;if(b.x<3||b.x>W-4||b.y>H-12)return true;if(b.y<2)return false;
  if(b.t&1)fxP(b.x,b.y,(rnd()-0.5)*0.15,(rnd()-0.5)*0.15,50+rnd()*60,b.r*0.9,'#4a4240',{a:0.32,grow:0.02});
  if(rnd()<0.7)fxP(b.x,b.y,(rnd()-0.5)*0.3,(rnd()-0.5)*0.3,18+rnd()*18,b.r*0.7,'#ff8a2e',{add:true});
  const x=b.x|0,y=b.y|0,t=type[(y<<WB)+x];if(b.t<8||!thick(t))return false;
  if(mState[t]===LIQUID&&t!==LAVA){for(let k=0;k<8;k++)fxP(b.x,b.y,(rnd()-0.5)*0.6,-0.4-rnd()*0.7,60,1.4,'#e3e9f0',{a:0.35,grow:0.03,g:0.006})}
  if(!isBuilt[t])explode(x,y,1.4+b.r*0.7,false);
  const r=Math.ceil(b.r);for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>b.r*b.r)continue;const j=((y-1+dy)<<WB)+x+dx,q=type[j];if(q===0||mState[q]===GAS||mState[q]===FIRE)setCell(j,LAVA)}
  return true}
/* ---- meteor shower ---- */
function meteorsAt(x,y,sec,wide){if(war.on)return;dis.rain={x,y,t:HZ*(sec||9),n:0,wide:wide||110,s:rnd()<0.5?-1:1}}
function meteor(tx,ty,s,r){const v=4.2+rnd()*1.6,vx0=s*(1+rnd()*1.3),h=Math.min(ty-3,Math.max(240,ty-VY+60)),n=h/v;dis.mets.push({x:tx-vx0*n,y:ty-h,vx:vx0,vy:v,r:r||1.2+rnd()*2.3})}
function metStep(m){
  for(let k=0;k<2;k++){m.x+=m.vx/2;m.y+=m.vy/2;if(m.x<3||m.x>W-4||m.y>H-12)return true;if(m.y<2)continue;
    fxP(m.x-m.vx*0.5,m.y-m.vy*0.5,m.vx*0.12+(rnd()-0.5)*0.16,m.vy*0.12+(rnd()-0.5)*0.16,26+rnd()*34,m.r*(0.7+rnd()*0.6),rnd()<0.4?'#ffe2a0':'#ff8f3a',{add:true,a:0.8,drag:0.01});
    if(k)fxP(m.x,m.y,(rnd()-0.5)*0.1,(rnd()-0.5)*0.1,150+rnd()*160,m.r*1.1,'#5a5150',{a:0.24,grow:0.018});
    const x=m.x|0,y=m.y|0,t=type[(y<<WB)+x];if(!thick(t))continue;
    explode(x,y,isBuilt[t]?1.5:2.5+m.r*1.9,false);
    const r=Math.max(1,Math.round(m.r*0.7)),fe=E('Fe').s;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+0.5)continue;const j=((y+dy)<<WB)+x+dx;if(j<W||j>=N-W||type[j]===WALL||type[j]===BEDROCK)continue;setCell(j,rnd()<0.55?fe:rnd()<0.7?BASALT:OBSID,900);flags[j]|=LOOSE}
    return true}
  return false}
/* ---- by themselves, in play mode ---- */
const disWait=()=>HZ*60*(7+rnd()*11);
function natural(){
  const vx0=VX+viewW()/2,kinds=['quake','meteor'];const v=volcano();if(v&&Math.abs(v.home[0]-vx0)<1500)kinds.push('erupt','erupt');
  const k=kinds[(rnd()*kinds.length)|0];let x=0;
  if(k==='erupt')x=v.home[0];else for(let q=0;q<30;q++){x=Math.max(60,Math.min(W-61,Math.round(vx0+(rnd()<0.5?-1:1)*(120+rnd()*320))));let ok=true;for(let d=-50;d<=50&&ok;d+=5)if(isBuilt[type[(scanCol(x+d)<<WB)+x+d]])ok=false;if(ok)break}
  dis.warn={k,x,y:colY[x],t:HZ*8};
  toast(k==='quake'?'The ground is trembling':k==='erupt'?'The volcano is waking up':'Lights in the sky',k==='quake'?'An earthquake is a few seconds away. Get out of the tunnels.':k==='erupt'?'Lava and ash are coming. Keep your distance.':'A meteor shower is about to hit. Find cover.',7000);sfx('alarm',x,colY[x],0.5)}
on('wipe',()=>{dis.quake=dis.erupt=dis.rain=dis.warn=null;dis.bombs.length=0;dis.mets.length=0;dis.next=disWait();wx.ash=0});
on('step',()=>{
  if(war.on){if(dis.quake||dis.erupt||dis.rain){dis.quake=dis.erupt=dis.rain=null;wx.ash=0}dis.bombs.length=0;dis.mets.length=0;return}
  if(dis.quake)quakeStep(dis.quake);if(dis.erupt)eruptStep(dis.erupt);
  for(let k=dis.bombs.length-1;k>=0;k--)if(bombStep(dis.bombs[k]))dis.bombs.splice(k,1);
  const r=dis.rain;if(r){r.t--;if(r.t<=0)dis.rain=null;else if(rnd()<0.024){const x=Math.max(8,Math.min(W-9,Math.round(r.x+(rnd()-0.5)*2*r.wide)));if(!(r.nat&&isBuilt[type[(scanCol(x)<<WB)+x]]))meteor(x,r.y<colY[x]-20?colY[x]:Math.min(r.y,colY[x]),r.s);r.n++}}
  for(let k=dis.mets.length-1;k>=0;k--)if(metStep(dis.mets[k]))dis.mets.splice(k,1);
  if(G.mode==='play'&&dis.on){
    if(dis.warn){if(--dis.warn.t<=0){const w=dis.warn;dis.warn=null;if(w.k==='quake')quakeAt(w.x,w.y,0.8);else if(w.k==='erupt')eruptAt(w.x,w.y);else{meteorsAt(w.x,w.y,8,150);dis.rain.nat=true}}}
    else if(!dis.quake&&!dis.erupt&&!dis.rain&&--dis.next<=0){dis.next=disWait();natural()}}
});
on('frame',()=>{
  const e=dis.erupt;if(e&&e.m>0&&e.near>0){const f=e.m*(safeMode?0.8:0.85+0.15*Math.sin(frame*0.31));fxGlow(e.x,e.y-12,60*e.big,'#ff6a24',0.5*f);fxGlow(e.x,e.y-4,22*e.big,'#ffd27a',0.55*f);for(let k=0;k<4;k++)fxLight(e.x+(k%2?16:-16),e.y-8-k*18,2*f,0.9*f,0.32*f)}
  for(const b of dis.bombs){fxGlow(b.x,b.y,b.r*4.5,'#ff7a2a',0.6);fxGlow(b.x,b.y,b.r*1.5,'#ffe0a0',0.9);if(b.r>1.6)fxLight(b.x,b.y,1.1,0.5,0.16)}
  for(const m of dis.mets){fxGlow(m.x,m.y,m.r*6,'#ff8a3a',0.6);fxGlow(m.x,m.y,m.r*2.2,'#fff2cf',1);fxLight(m.x,m.y,1.9,1.15,0.6)}
});
SAVES.disasters={get:()=>({next:dis.next|0}),set:d=>{if(d&&+d.next>0)dis.next=+d.next}};
if(el('tDis')){el('tDis').addEventListener('click',()=>{dis.on=!dis.on;setSw('tDis',dis.on);try{localStorage.setItem('crucible.disasters',dis.on?'1':'0')}catch(e){}});on('ready',()=>setSw('tDis',dis.on))}
TOOLS.push(['quake','Earthquake'],['erupt','Eruption'],['meteor','Meteor shower']);
Object.assign(TOOLINFO,{quake:'Click to start an earthquake there. It builds up for a few seconds, then cracks run through the ground, tunnel ceilings shed rock and pools slosh. Buildings are left alone.',
 erupt:'Click near the volcano to make it erupt: a fountain of lava, glowing bombs, a column of smoke and falling ash for about a minute. Click anywhere else and a small new vent opens there.',
 meteor:'Click to call a meteor shower onto that spot for nine seconds. The craters hold iron.'});
TOOLFN.quake=(x,y,first)=>{if(first){quakeAt(x,y,1);say('The ground starts to shake')}};
TOOLFN.erupt=(x,y,first)=>{if(first){eruptAt(x,y);say('Something is rising from below')}};
TOOLFN.meteor=(x,y,first)=>{if(first){meteorsAt(x,y,9);say('Meteors on the way')}};
addTo('tools','@quake','@erupt','@meteor');
