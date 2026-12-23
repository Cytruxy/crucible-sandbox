/* ================= Day, night and weather =================
   Works out WX (rain, snow, sand, fog, cloud, wind, storm, ash: each 0 to 1, WX.dir is the wind's side) for the biome under the
   camera and lets it act on the ground near the view. The picture draws the sky from WX and sunH(); the drops are drawn here.
   colY[x] is the first solid or liquid cell from the sky. Only columns on screen are kept up to date, a few per step. */
WX.dir=1;
const WXMODES=[['auto','Automatic'],['clear','Clear'],['rain','Rain'],['storm','Storm'],['snow','Snow'],['sand','Sandstorm'],['off','Off']];
const wx={mode:'auto',front:'fair',t:HZ*50,dirT:1,scan:0,wet:0,snow:0,bolt:HZ*3,ash:0,q:[],bolts:[],hot:[],gust:0};
const colY=new Int16Array(W).fill(H-1);
try{const m=localStorage.getItem('crucible.weather');if(WXMODES.some(a=>a[0]===m))wx.mode=m}catch(e){}
function setWeather(m){if(!WXMODES.some(a=>a[0]===m))return;wx.mode=m;try{localStorage.setItem('crucible.weather',m)}catch(e){}const s=el('wxMode');if(s)s.value=m}
const thick=t=>t!==0&&mState[t]!==GAS&&mState[t]!==FIRE;
function scanCol(x){let y=Math.max(1,surfY[x]-420),i=(y<<WB)+x;for(;y<H-1;y++,i+=W){const t=type[i];if(t!==0&&thick(t))break}colY[x]=y;return y}
/* true when nothing solid stands between the cell and the sky */
function skyOpen(x,y){let i=((y-1)<<WB)+x;const e=Math.max(1,surfY[x]-420);for(let q=y-1;q>=e;q--,i-=W){const t=type[i];if(t!==0&&thick(t))return false}return true}
const viewX=()=>Math.max(1,Math.min(W-2,Math.round(VX+rnd()*viewW())));
/* what each front means in each biome */
function wxWant(){
  const m=wx.mode,o={rain:0,snow:0,sand:0,fog:0,cloud:0.2,wind:0.12,storm:0,ash:0};
  if(m==='off'){o.wind=0.05;return o}
  const b=BIOMES.length?BIOMES[biomeAt(VX+viewW()/2)]:null,id=b?b.id:'plains';
  let f=m==='auto'?wx.front:m==='clear'?'fair':'wet';if(m==='storm')f='storm';
  let k=m==='rain'?'rain':m==='storm'?'rain':m==='snow'?'snow':m==='sand'?'sand':id==='snow'?'snow':id==='desert'?'sand':id==='canyon'?(wx.front==='storm'?'rain':'sand'):id==='volcano'?'ash':'rain';
  if(f==='cloudy'){o.cloud=0.62;o.wind=0.3}
  else if(f==='wet'){o.cloud=0.85;o.wind=0.35;if(k==='rain')o.rain=id==='jungle'?0.8:id==='mushroom'?0.35:0.55;else if(k==='snow')o.snow=0.6;else if(k==='sand'){o.sand=id==='canyon'?0.3:0.6;o.cloud=0.4;o.wind=0.7}else o.ash=0.35}
  else if(f==='storm'){o.cloud=1;o.wind=0.85;if(k==='rain'){o.rain=1;o.storm=1}else if(k==='snow')o.snow=1;else if(k==='sand'){o.sand=1;o.cloud=0.55;o.wind=1}else{o.ash=0.6;o.storm=0.7}}
  if(m==='auto'){if(id==='mushroom')o.fog=f==='fair'?0.35:0.7;else if(id==='jungle')o.fog=0.15;else if((id==='forest'||id==='plains')&&G.day>0.2&&G.day<0.33)o.fog=0.35;if(id==='volcano'){o.ash=Math.max(o.ash,0.12);o.cloud=Math.max(o.cloud,0.5)}}
  return o}
function wxFront(){const r=rnd();wx.front=r<0.46?'fair':r<0.66?'cloudy':r<0.89?'wet':'storm';wx.t=HZ*(wx.front==='fair'?80+rnd()*160:wx.front==='storm'?50+rnd()*50:60+rnd()*110);if(rnd()<0.3)wx.dirT*=-1}
on('wipe',()=>{wx.wet=0;wx.snow=0;wx.q.length=0;wx.bolts.length=0;wx.hot.length=0;wx.ash=0;wx.scan=0});
on('ready',()=>{for(let x=0;x<W;x++)scanCol(x);wx.scan=0});
on('step',()=>{
  if(war.on){for(const k of ['rain','snow','sand','fog','storm','ash'])WX[k]=0;return}
  if(wx.mode==='auto'&&--wx.t<=0)wxFront();
  if(frame%6===0){const o=wxWant();if(wx.ash>0)o.ash=Math.max(o.ash,wx.ash),o.cloud=Math.max(o.cloud,wx.ash);
    for(const k in o){const d=o[k]-WX[k],s=k==='ash'&&wx.ash?0.006:0.0028;WX[k]+=Math.abs(d)<s?d:Math.sign(d)*s}
    WX.dir+=Math.max(-0.02,Math.min(0.02,wx.dirT-WX.dir));wx.gust=Math.sin(frame*0.0021)*0.5+Math.sin(frame*0.0057+1)*0.35}
  // first solid cell of a few columns on screen
  const vw=viewW()|0,x0=Math.max(1,VX|0);for(let k=0;k<5;k++){wx.scan=(wx.scan+1)%Math.max(1,vw);const x=x0+((wx.scan*7)%Math.max(1,vw));if(x<W-1)scanCol(x)}
  wxDrops();if(WX.rain>0.03||WX.snow>0.03||WX.sand>0.03||wx.wet>0)wxActs();
  wxWind();
  if(WX.storm>0.35&&--wx.bolt<=0){wx.bolt=HZ*(1.6+rnd()*7)/WX.storm;boltAt()}
  for(let k=wx.q.length-1;k>=0;k--){const q=wx.q[k];if(--q.t<=0){sfx('thunder',q.x,q.y,q.v);shake(q.v*1.1);wx.q.splice(k,1)}}
  for(let k=wx.bolts.length-1;k>=0;k--)if(--wx.bolts[k].t<=0)wx.bolts.splice(k,1);
});
const WPRIP={a:0.5,streak:7,drag:0.05},WPSP={a:0.6,g:0.028,streak:1.5},WPR={streak:2.9,a:0.52,hit:true},WPS={a:0.95,hit:true},WPD={a:0.6,streak:3.4,hit:true},WPA={a:0.7,hit:true};
const times=(n)=>(n|0)+(rnd()<n%1?1:0);
function wxDrops(){
  if(PX<0.55)return;const vw=viewW(),vh=viewH(),top=VY-6,wd=WX.dir*(WX.wind*(1+wx.gust*0.5)),big=Math.max(1,2/PX);
  if(WX.rain>0.02){const n=times(Math.min(17,vw*0.017*WX.rain*(1+WX.storm*0.6))),sz=Math.max(0.3,1.5/PX);
    for(let k=0;k<n;k++){const x=viewX(),g=colY[x];if(g<VY)continue;const f=0.8+rnd()*0.4,v=3.7*f,dx=wd*1.5*f,y0=top-rnd()*v*1.5,L=(Math.min(g,VY+vh+8)-y0)/v;if(L<3)continue;fxP(x-dx*L,y0,dx,v,L*1.5,sz*(0.8+rnd()*0.4),'#c3d9f6',WPR)}
    for(let k=times(n*0.35);k>0;k--){const x=viewX(),g=colY[x];if(g<VY||g>VY+vh)continue;
      if(mState[type[(g<<WB)+x]]===LIQUID){fxP(x+0.5,g+0.1,0.07,0,24,0.18*big,'#cfe2fb',WPRIP);fxP(x+0.5,g+0.1,-0.07,0,24,0.18*big,'#cfe2fb',WPRIP)}
      else for(let q=0;q<2;q++)fxP(x+0.5,g-0.2,(rnd()-0.5)*0.34,-0.16-rnd()*0.22,12+rnd()*8,0.17*big,'#c2d8f4',WPSP)}}
  if(WX.snow>0.02){const n=times(Math.min(7,vw*0.007*WX.snow));
    for(let k=0;k<n;k++){const x=viewX(),g=colY[x];if(g<VY)continue;const v=0.45+rnd()*0.5,dx=wd*0.9+(rnd()-0.5)*0.12,L=(Math.min(g,VY+vh+8)-top)/v;if(L<4)continue;fxP(x-dx*L,top,dx,v,L*1.45,(0.45+rnd()*0.6)*big,'#ffffff',WPS)}
    // when the view opens on falling snow, some of it is already half way down
    for(let q=0;q<2;q++)if(rnd()<WX.snow*0.6){const x=viewX(),g=colY[x],y=VY+rnd()*vh;if(y<g-3){const v=0.45+rnd()*0.4;fxP(x,y,wd*0.9,v,Math.min(700,(g-y)/v*1.4),(0.45+rnd()*0.6)*big,'#ffffff',WPS)}}}
  if(WX.sand>0.02){const n=times(Math.min(20,vh*0.075*WX.sand)),s=WX.dir<0?-1:1;
    for(let k=0;k<n;k++){const x=s>0?VX-8+rnd()*vw*0.7:VX+8+vw*(0.3+rnd()*0.7),y=VY+rnd()*vh,xi=Math.max(1,Math.min(W-2,x|0));if(y>colY[xi]-1)continue;fxP(x,y,s*(2.2+rnd()*2.4)*(0.7+WX.sand*0.6),(rnd()-0.42)*0.3,60+rnd()*110,(0.3+rnd()*0.5)*big,k&1?'#e6c58a':'#c99d5c',WPD)}}
  if(WX.ash>0.02){const n=times(Math.min(3,vw*0.0018*WX.ash));
    for(let k=0;k<n;k++){const x=viewX(),g=colY[x];if(g<VY)continue;const v=0.22+rnd()*0.35,dx=wd*0.5+(rnd()-0.5)*0.15,hot=rnd()<0.06,y=rnd()<0.5?top:VY+rnd()*vh;if(y>g-2)continue;fxP(x,y,dx,v,Math.min(1300,(Math.min(g,VY+vh+8)-y)/v*1.4),(0.3+rnd()*0.45)*big,hot?'#ff9a4a':'#8c8583',hot?{add:true,a:0.8}:WPA)}}
}
function douse(x,y){const i=(y<<WB)+x,t=type[i];if(t===FIREM){wake(i);type[i]=0;flags[i]=0;life[i]=0;temp[i]=Math.min(temp[i],120);fxP(x,y,0,-0.2,50,1.2,'#c9ced6',{a:0.3,grow:0.03})}
  else if(flags[i]&BURN){wake(i);flags[i]&=~(BURN|8);temp[i]=Math.min(temp[i],90);for(let q=0;q<2;q++)fxP(x+rnd(),y-0.5,(rnd()-0.5)*0.1,-0.18-rnd()*0.1,70,1,'#cfd4da',{a:0.32,grow:0.03})}}
/* what the weather does to the world: a handful of random cells per step, only on screen */
function wxActs(){
  if(WX.rain>0.03){
    for(let k=0;k<3;k++){if(rnd()>WX.rain)continue;const x=viewX(),g=colY[x],i=(g<<WB)+x;
      if(type[i]===DIRT&&life[i]>0){wake(i);life[i]=0}
      for(let y=Math.max(1,g-14);y<=g+2&&y<H-1;y++)douse(x,y)}
    // a strike burns for a moment, then the rain gets the better of it
    for(let k=wx.hot.length-1;k>=0;k--){const h=wx.hot[k];if(--h.t<=0){wx.hot.splice(k,1);continue}if(h.t<HZ*13)for(let q=0;q<100*WX.rain;q++){const x=Math.max(1,Math.min(W-2,h.x+Math.round((rnd()-0.5)*72))),y=Math.max(1,Math.min(H-2,h.y+Math.round((rnd()-0.6)*64)));if(type[(y<<WB)+x])douse(x,y)}}
    if(wx.wet<320&&rnd()<WX.rain*0.028){const x=viewX(),g=scanCol(x),i=(g<<WB)+x,t=type[i],a=i-W;if(g>2&&g<H-2&&mState[t]!==LIQUID&&type[a]===0&&mHard[t]>=1){setCell(a,WATER);wx.wet++}
      else if(t===LAVA){fxP(x,g-1,0,-0.3,60,1.4,'#dfe5ec',{a:0.35,grow:0.04});sfx('sizzle',x,g,0.3)}}}
  else if(wx.wet>0&&rnd()<0.03){const x=viewX(),g=colY[x],i=(g<<WB)+x;if(type[i]===WATER&&g<H-3&&mState[type[i+W*2]]!==LIQUID){wake(i);type[i]=0;flags[i]=0;life[i]=0;aux[i]=0;wx.wet--}else if(rnd()<0.1)wx.wet--}
  if(WX.snow>0.05){if(wx.snow<1400&&rnd()<WX.snow*0.09){const x=viewX(),g=scanCol(x),i=(g<<WB)+x,t=type[i];if(g>2&&g<H-6&&mState[t]!==LIQUID&&type[i-W]===0&&!(t===SNOW&&type[i+W]===SNOW&&type[i+W*2]===SNOW)&&temp[i]<30){setCell(i-W,SNOW);wx.snow++}}
    if(rnd()<WX.snow*0.4){const x=viewX(),g=colY[x];for(let y=Math.max(1,g-10);y<=g+1&&y<H-1;y++)if(rnd()<0.5)douse(x,y)}}
  else if(wx.snow>0&&frame%30===0)wx.snow--;
  if(WX.sand>0.1)for(let k=0;k<2;k++){if(rnd()>WX.sand*0.5)continue;const x=viewX(),i=(colY[x]<<WB)+x;if(type[i]===SAND&&vx[i]===0){wake(i);vx[i]=(WX.dir<0?-1:1)*(0.9+rnd()*1.6)*WX.wind;vy[i]=-0.35-rnd()*0.8}}
}
/* wind leans on smoke, steam and other gas out in the open. Rain washes smoke out of the air */
function wxWind(){
  const w=WX.wind*WX.dir,wash=WX.rain>0.25;if(w<0.12&&w>-0.12&&!wash)return;
  for(let k=0;k<3;k++){const cx=nvX0+((rnd()*(nvX1-nvX0+1))|0),cy=nvY0+((rnd()*(nvY1-nvY0+1))|0),c=cy*CW+cx;if(!cT[c])continue;
    const xb=cx<<CB;for(let r=0;r<(wash?6:3);r++){const y=(cy<<CB)+((rnd()*CS)|0),row=y<<WB;for(let x=xb;x<xb+CS;x++){const i=row+x,t=type[i];if(t===0||mState[t]!==GAS||y>=colY[x])continue;if(wash&&t===SMOKE&&rnd()<WX.rain*0.4){wake(i);type[i]=0;flags[i]=0;life[i]=0;continue}vx[i]=Math.max(-3,Math.min(3,vx[i]+w*1.5))}}}
}
/* ---- lightning ---- */
function boltPath(x0,y0,x1,y1,rough,out,w,depth){
  let pts=[[x0,y0],[x1,y1]];const L=Math.hypot(x1-x0,y1-y0);let amp=L*rough;
  while(L/pts.length>7){const n=[pts[0]];for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k];n.push([(a[0]+b[0])/2+(rnd()-0.5)*amp,(a[1]+b[1])/2+(rnd()-0.5)*amp*0.35],b)}pts=n;amp*=0.54}
  for(let k=1;k<pts.length;k++){out.push([pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1],w]);
    if(depth<2&&rnd()<0.09){const a=(rnd()-0.5)*1.9,l=L*(0.1+rnd()*0.22);boltPath(pts[k][0],pts[k][1],pts[k][0]+Math.sin(a)*l,pts[k][1]+Math.cos(a)*l*0.8,0.22,out,w*0.5,depth+1)}}
}
/* strikes the highest thing around, and prefers metal. With x given it strikes there */
function boltAt(x){
  const vw=viewW();let bx=-1,bs=1e9;
  if(x!==undefined){bx=x;scanCol(x)}
  else for(let k=0;k<26;k++){const q=Math.max(3,Math.min(W-4,Math.round(VX+rnd()*vw))),g=scanCol(q),t=type[(g<<WB)+q];const s=g-(mElec[t]===1?90:0)+rnd()*30;if(s<bs){bs=s;bx=q}}
  if(bx<0)return;const gy=colY[bx],i=(gy<<WB)+bx,t=type[i],top=Math.max(2,Math.min(VY-30,gy-260)),seg=[];
  boltPath(bx+(rnd()-0.5)*120,top,bx+0.5,gy,0.26,seg,0.9,0);wx.bolts.push({s:seg,t:34,m:34,x:bx,y:gy});if(wx.bolts.length>6)wx.bolts.shift();
  const d=Math.hypot(bx-VX-vw/2,gy-VY-viewH()/2);wx.q.push({t:2+d/6,x:bx,y:gy,v:Math.max(0.35,1-d/1400)});
  if(WX.rain>0.2&&wx.hot.length<6)wx.hot.push({x:bx,y:gy,t:HZ*14});
  if(!safeMode)G.flash=Math.max(G.flash,Math.max(0.25,0.9-d/1500));
  wake(i);temp[i]=Math.max(temp[i],mElec[t]?120:420);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=i+dy*W+dx,tj=type[j];if(!tj)continue;if(mElec[tj]||mMech[tj])sparkFrom(-1,j);else if(mFlam[tj]>0&&rnd()<(WX.rain>0.2?0.3:0.6)){wake(j);flags[j]|=BURN}}
  if(t===SAND&&rnd()<0.8)for(let q=0;q<5;q++){const j=i+q*W+(q>1?((rnd()*3)|0)-1:0);if(type[j]===SAND)setCell(j,GLASS,500)}
  fxSparks(bx+0.5,gy-0.5,22,'#dfe8ff',1.2);
  for(const n of npcs)if(Math.abs(n.x-bx)<4&&Math.abs(n.y-gy)<9){n.hp-=60;n.burn=Math.max(n.burn,40)}
  for(const u of units.slice()){const b=uBox(u);if(bx>=b[0]-1&&bx<=b[1]+1&&gy>=b[2]-4&&gy<=b[3]+4)uHurt(u,40)}
}
on('frame',dt=>{
  if(G.flash>0)G.flash=safeMode?0:Math.max(0,G.flash-dt/260);
  for(const b of wx.bolts){const q=b.t/b.m,a=safeMode?0.55*q:q*(b.t>26||(b.t<20&&b.t>14)?1:0.55);
    for(const s of b.s){if(s[2]<VX-20&&s[0]<VX-20)continue;fxBeam(s[0],s[1],s[2],s[3],s[4]*(0.6+q*0.6),'#eaf0ff',a);if(s[4]>0.8)fxBeam(s[0],s[1],s[2],s[3],s[4]*5,'#7f9bff',a*0.16)}
    if(!safeMode){fxGlow(b.x,b.y,26,'#b9c9ff',a*0.6);for(let k=0;k<5;k++)fxLight(b.x+(k-2)*26,b.y-14-k%2*30,a*1.3,a*1.45,a*2)}else fxLight(b.x,b.y-6,a*0.6,a*0.68,a*0.9)}
});
SAVES.weather={get:()=>({mode:wx.mode,front:wx.front,t:wx.t|0,dir:wx.dirT,wet:wx.wet,snow:wx.snow}),set:d=>{if(!d)return;setWeather(d.mode||'auto');wx.front=d.front||'fair';wx.t=+d.t||HZ*60;wx.dirT=d.dir<0?-1:1;wx.wet=+d.wet||0;wx.snow=+d.snow||0}};
SAVES.time={get:()=>({day:G.day,on:G.dayOn,len:G.dayLen}),set:d=>{if(!d)return;G.day=+d.day>=0?+d.day%1:0.4;G.dayOn=d.on!==false;G.dayLen=Math.max(60,+d.len||900);dayUi()}};
/* ---- settings: "Day and weather" ---- */
const clock=d=>{const m=Math.floor(d*1440+0.5)%1440;return String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
function dayUi(){const t=el('dayT');if(!t)return;setSw('tDay',G.dayOn);if(document.activeElement!==t||G.dayOn)t.value=Math.round(G.day*288);el('dayTv').textContent=clock(G.day);el('dayL').value=Math.round(G.dayLen/60);el('dayLv').textContent=Math.round(G.dayLen/60)+' min';el('wxMode').value=wx.mode}
if(el('dayT')){
  el('wxMode').innerHTML=WXMODES.map(m=>`<option value="${m[0]}">${m[1]}</option>`).join('');el('wxMode').value=wx.mode;
  try{const s=JSON.parse(localStorage.getItem('crucible.time')||'null');if(s){G.dayOn=s.on!==false;G.dayLen=Math.max(60,Math.min(3600,+s.len||900));if(!G.dayOn&&+s.day>=0)G.day=+s.day%1}}catch(e){}
  const keep=()=>{try{localStorage.setItem('crucible.time',JSON.stringify({on:G.dayOn,len:G.dayLen,day:G.day}))}catch(e){}};
  el('tDay').addEventListener('click',()=>{G.dayOn=!G.dayOn;keep();dayUi()});
  el('dayT').addEventListener('input',e=>{G.day=(+e.target.value/288)%1;el('dayTv').textContent=clock(G.day);keep()});
  el('dayL').addEventListener('input',e=>{G.dayLen=+e.target.value*60;el('dayLv').textContent=e.target.value+' min';keep()});
  el('wxMode').addEventListener('change',e=>setWeather(e.target.value));
  on('ready',dayUi);let ut=0;on('frame',dt=>{ut+=dt;if(ut<500)return;ut=0;if(el('setFly').classList.contains('open'))dayUi()});
}
TOOLS.push(['bolt','Lightning']);TOOLINFO.bolt='Click to call down lightning. It strikes the first thing below the sky in that column, starts fires, and sends current into metal and wires.';
TOOLFN.bolt=(x,y,first)=>{if(first)boltAt(Math.max(3,Math.min(W-4,x)))};
addTo('tools','@bolt');
