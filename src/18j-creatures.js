/* ================= Wild creatures =================
   Animals on the surface and stranger things in the caves. They are units (see 10-units.js), drawn smoothly.
   This file also holds what every living thing shares: drawing helpers, legs, tails, senses and thrown things.
     G.wild=false      turns wild life off (creatures, sea life)
     wildPut(kind,x,y) places one         lfShoot(kind,x,y,vx,vy,by)  throws an ember, frost, spine, orb, arrow, dart, water
     lfPrey(u,range)   nearest thing a hunter would go for            lfBite(o,damage,u,kx,ky) hurts it */
G.wild=true;
const lfTAU=Math.PI*2,lfT=()=>(frame+RA)/HZ,lfX=u=>u.ox+(u.x-u.ox)*RA,lfY=u=>u.oy+(u.y-u.oy)*RA;
const lfCl=(v,a,b)=>v<a?a:v>b?b:v,lfMix=(a,b,t)=>a+(b-a)*t,lfE=t=>{t=lfCl(t,0,1);return t*t*(3-2*t)};
const lfAng=(a,b)=>{let d=(b-a)%lfTAU;if(d>Math.PI)d-=lfTAU;else if(d<-Math.PI)d+=lfTAU;return d};
/* a colour made lighter or darker, remembered */
const lfSh={};
function lfC(h,f){const k=h+f;let c=lfSh[k];if(c)return c;const q=hexRGB(h).map(v=>Math.round(f<=1?v*f:v+(255-v)*(f-1)));return lfSh[k]=`rgb(${q[0]},${q[1]},${q[2]})`}
/* closed smooth shape through flat control points */
function lfBlob(g,p,c){const n=p.length;g.beginPath();g.moveTo((p[n-2]+p[0])/2,(p[n-1]+p[1])/2);
  for(let k=0;k<n;k+=2){const q=(k+2)%n;g.quadraticCurveTo(p[k],p[k+1],(p[k]+p[q])/2,(p[k+1]+p[q+1])/2)}g.closePath();if(c){g.fillStyle=c;g.fill()}}
function lfPoly(g,p,c){g.beginPath();g.moveTo(p[0],p[1]);for(let k=2;k<p.length;k+=2)g.lineTo(p[k],p[k+1]);g.closePath();if(c){g.fillStyle=c;g.fill()}}
function lfEll(g,x,y,rx,ry,c,a){g.beginPath();g.ellipse(x,y,Math.max(0.01,rx),Math.max(0.01,ry),a||0,0,lfTAU);if(c){g.fillStyle=c;g.fill()}}
/* a limb that gets thinner: round ends, radius r0 to r1 */
function lfTaper(g,x0,y0,r0,x1,y1,r1,c){const a=Math.atan2(y1-y0,x1-x0),s=Math.sin(a),k=Math.cos(a);g.beginPath();g.arc(x0,y0,r0,a+Math.PI/2,a-Math.PI/2);g.lineTo(x1+s*r1,y1-k*r1);g.arc(x1,y1,r1,a-Math.PI/2,a+Math.PI/2);g.closePath();g.fillStyle=c;g.fill()}
/* where the knee goes for a hip, a foot and two bone lengths. bend 1 or -1 */
const lfK=[0,0];
function lfKnee(hx,hy,fx,fy,a,b,bend){const dx=fx-hx,dy=fy-hy,d=Math.max(0.01,Math.min(a+b-0.01,Math.hypot(dx,dy))),q=(a*a-b*b+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-q*q)),L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
  lfK[0]=hx+ux*q-uy*h*bend;lfK[1]=hy+uy*q+ux*h*bend;return lfK}
function lfLeg(g,hx,hy,fx,fy,a,b,bend,r0,r1,r2,c){const k=lfKnee(hx,hy,fx,fy,a,b,bend),kx=k[0],ky=k[1];lfTaper(g,hx,hy,r0,kx,ky,r1,c);lfTaper(g,kx,ky,r1,fx,fy,r2,c)}
/* walking foot: phase in turns -> offset from the hip, stride and lift */
const lfF=[0,0];
function lfGait(ph,st,lift){const s=ph-Math.floor(ph);if(s<0.6){lfF[0]=st*(0.5-s/0.6);lfF[1]=0}else{const q=(s-0.6)/0.4;lfF[0]=st*(lfE(q)-0.5);lfF[1]=-Math.sin(q*Math.PI)*lift}return lfF}
/* tails and necks: a chain of points that follows its first one. sx, sy is where it would like to hang */
function lfTrail(p,x,y,seg,sx,sy,k){p[0]=x;p[1]=y;for(let q=2;q<p.length;q+=2){let dx=p[q]-p[q-2]+sx*k,dy=p[q+1]-p[q-1]+sy*k;const d=Math.hypot(dx,dy)||1;p[q]=p[q-2]+dx/d*seg;p[q+1]=p[q-1]+dy/d*seg}}
const lfPts=(n,x,y,dx,dy)=>{const p=[];for(let k=0;k<n;k++)p.push(x+dx*k,y+dy*k);return p};
/* a rope or tail drawn from such a chain: w(t) is the half width at t = 0..1 */
function lfRope(g,p,w,c){const n=p.length/2;g.beginPath();const L=[];
  for(let k=0;k<n;k++){const a=k?k-1:0,b=k<n-1?k+1:k,dx=p[b*2]-p[a*2],dy=p[b*2+1]-p[a*2+1],d=Math.hypot(dx,dy)||1,r=w(k/(n-1));L.push(p[k*2]-dy/d*r,p[k*2+1]+dx/d*r,p[k*2]+dy/d*r,p[k*2+1]-dx/d*r)}
  g.moveTo(L[0],L[1]);for(let k=1;k<n;k++){const j=k*4,i=j-4;g.quadraticCurveTo(L[i],L[i+1],(L[i]+L[j])/2,(L[i+1]+L[j+1])/2)}
  g.lineTo(L[n*4-4],L[n*4-3]);g.lineTo(L[n*4-2],L[n*4-1]);
  for(let k=n-2;k>=0;k--){const j=k*4+2,i=j+4;g.quadraticCurveTo(L[i],L[i+1],(L[i]+L[j])/2,(L[i+1]+L[j+1])/2)}
  g.lineTo(L[2],L[3]);g.closePath();g.fillStyle=c;g.fill()}
/* an eye that blinks now and then */
const lfBlink=u=>{const t=(frame+u.uid*37)%430;return t<14?1-Math.abs(t-7)/7:0};
function lfEye(g,x,y,r,c,u,px,py){const b=1-lfBlink(u);lfEll(g,x,y,r,r*Math.max(0.08,b),c);if(b>0.3)lfEll(g,x+(px||0)*r*0.4,y+(py||0)*r*0.4,r*0.5,r*0.62*b,'#0a0a0c')}
/* ---- senses and motion ---- */
const lfPy=o=>o.uid?o.y-uH(o)*0.5:o.y-o.h*0.5;
function lfPrey(u,R){let best=null,bd=R;const T=uTeam(u);
  for(const o of units){if(o===u||o.dead||o.riding)continue;const K=UK[o.kind],m=o.kind==='miner',t=uTeam(o);if(!(K.prey||m||t===0)||t===T)continue;const d=Math.hypot(o.x-u.x,o.y-uH(o)*0.5-u.y)*(m||K.prey?1:1.7);if(d<bd){bd=d;best=o}}
  for(const n of npcs){if(n.war||n.state==='dead')continue;const d=Math.hypot(n.x-u.x,n.y-4-u.y);if(d<bd){bd=d;best=n}}return best}
const lfGone=o=>!o||(o.uid?o.dead||o.riding:o.state==='dead'||npcs.indexOf(o)<0);
function lfBite(o,d,u,kx,ky){if(o.uid)uHurt(o,d,u);else o.hp-=d;o.vx+=kx||0;o.vy+=ky||0;fxDust(o.x,lfPy(o),4,'#b03a34',0.4)}
/* heat, frost and acid around a creature. Checked every fourth step */
function lfEnv(u,hot,cold){if((frame+u.uid)&3)return;const b=uBox(u);for(let k=0;k<3;k++){const x=Math.round(b[0]+rnd()*(b[1]-b[0])),y=Math.round(b[2]+rnd()*(b[3]-b[2]));if(x<0||y<0||x>=W||y>=H)continue;const j=y*W+x,T=temp[j];
  if(T>hot){uHurt(u,Math.min(14,(T-hot)*0.012+0.6));u.scare=60;u.scx=x;if(u.dead)return}else if(T<cold)uHurt(u,0.4);if(u.dead)return;if(mAcid[type[j]]){uHurt(u,1.5);if(u.dead)return}}}
/* walk on the ground: want -1..1, top speed, half width, highest step. Sets u.sup and u.wall */
function lfWalk(u,want,max,hw,climb){const y0=u.y,sup=uGround(u,hw);u.sup=sup;u.wall=false;
  if(sup){const d=u.y-y0;if(d&&Math.abs(d)<4)u.yo-=d}u.yo*=0.87;
  u.vx+=(want*max-u.vx)*(sup?0.13:0.03);if(Math.abs(u.vx)<0.004){u.vx=0;return sup}
  const s=Math.sign(u.vx),fx=Math.round(u.x+u.vx+s*hw),fy=Math.round(u.y);let top=0;for(let k=Math.ceil(uH(u))-1;k>=0;k--)if(blocks(fx,fy-k)){top=k+1;break}
  if(!top)u.x+=u.vx;else if(top<=climb&&sup){u.x+=u.vx*0.6;u.y-=1;u.yo+=1}else{u.vx=0;u.wall=true}
  if(u.x<6){u.x=6;u.wall=true}else if(u.x>W-7){u.x=W-7;u.wall=true}
  return sup}
/* slope of the ground under a walker, smoothed */
function lfTilt(u,hw){if(((frame+u.uid)&3)===0){const h=x=>{x=Math.round(x);let y=Math.round(u.y)-4;for(let k=0;k<9;k++,y++)if(blocks(x,y+1))return y;return u.y+(u.sup?5:0)};u.tw=u.sup?lfCl(Math.atan2(h(u.x+hw)-h(u.x-hw),hw*2),-0.75,0.75):0}u.tilt+=((u.tw||0)-u.tilt)*0.08;u.fd+=(u.dir-u.fd)*0.13}
const lfDrop=(x,y,n)=>{x=Math.round(x);y=Math.round(y);for(let k=1;k<=n;k++)if(blocks(x,y+k))return k-1;else if(liquidAt(x,y+k))return n;return n};
const lfFree=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>1&&y>1&&x<W-2&&y<H-2&&!blocks(x,y)&&!liquidAt(x,y)};
/* start of a creature's drawing: place, facing (turns smoothly), slope, and fade-in. Remember g.restore() */
function lfAt(g,u,s){g.filter='none';if(u.age<70)g.globalAlpha=lfE(u.age/70);const j=u.hit>1?(rnd()-0.5)*0.7:0;g.save();g.translate(u.x+j,u.y+(u.yo||0)+(UK[u.kind].h>1?1:0));if(u.tilt)g.rotate(u.tilt);const f=u.fd===undefined?u.dir:Math.abs(u.fd)<0.18?0.18*(u.fd<0?-1:1):u.fd;g.scale(f*(s||1),s||1)}
const lfDim=u=>u.hit>2?1.35:1;
/* loose bits of a material dropped by a creature, or straight into the bag when a miner did it */
function lfLoot(u,by,name,n,item){const who=by&&by.kind==='miner'?by:null;if(who&&(item||id(name)>0)){invAdd(item||name,n);return}
  const t=id(name);if(t<=0)return;const b=uBox(u),cx=(b[0]+b[1])/2,cy=(b[2]+b[3])/2;for(let k=0,c=0;k<n*6&&c<n;k++){const x=Math.round(cx+(rnd()-0.5)*8),y=Math.round(cy+(rnd()-0.5)*8);if(x<2||y<2||x>=W-2||y>=H-2)continue;const i=y*W+x;if(type[i])continue;setCell(i,t);flags[i]|=LOOSE;vx[i]=(rnd()-0.5)*1.6;vy[i]=-rnd()*1.4;c++}}
/* ---- thrown things ---- */
const lfShots=[],LFS={
  ember:{g:0.02,r:3,d:16,heat:700,c:'#ff8a34',c2:'#ffe0a0',s:1.5},frost:{g:0.004,r:4,d:13,cold:-70,c:'#a8e6ff',c2:'#f2fdff',s:1.5},
  spine:{g:0.02,r:2.5,d:12,c:'#e4d7b0',s:0.5,stick:1},arrow:{g:0.035,r:2.5,d:22,c:'#e8dcc0',s:0.35,stick:1},
  orb:{g:0,r:6,d:22,c:'#b9c6ff',c2:'#ffffff',s:2,zap:1},water:{g:0.05,r:4,d:14,c:'#5fc0ff',c2:'#dff4ff',s:1.6,wet:1},rock:{g:0.05,r:5,d:34,c:'#8a7f74',s:2.4,boom:2}};
function lfShoot(kind,x,y,vx,vy,by,o){if(lfShots.length<160)lfShots.push(Object.assign({k:kind,x,y,vx,vy,ox:x,oy:y,by,t:0,life:600},o))}
/* speed that lobs a thing from here to there */
function lfLob(x0,y0,x1,y1,sp,g){const dx=x1-x0,dy=y1-y0,t=Math.max(8,Math.hypot(dx,dy)/sp);return[dx/t,dy/t-0.5*g*t]}
function lfHitAt(s,q,x,y){const xi=Math.round(x),yi=Math.round(y),j=yi*W+xi,A=q.r;
  if(q.zap&&xi>0&&yi>0&&xi<W&&yi<H){sparkFrom(-1,j);fxSparks(x,y,14,q.c,1)}else fxSparks(x,y,q.stick?3:9,q.c,0.7);
  if(q.boom)explode(xi,yi,q.boom,false);
  if(q.heat||q.cold||q.wet)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const xx=xi+dx,yy=yi+dy;if(dx*dx+dy*dy>5||xx<1||yy<1||xx>=W-1||yy>=H-1)continue;const i=yy*W+xx,t=type[i];if(t===WALL)continue;wake(i);
    if(q.heat){temp[i]=Math.max(temp[i],q.heat);if(mFlam[t]>0)flags[i]|=BURN;if(!t&&rnd()<0.5){setCell(i,FIREM,900);life[i]=(8+rnd()*16)|0}}
    else if(q.cold){temp[i]=Math.min(temp[i],q.cold);if(!t&&rnd()<0.3)setCell(i,SNOW,-20)}else if(!t&&rnd()<0.4)setCell(i,WATER)}
  for(const o of units.slice()){if(o===s.by||o.dead||(s.by&&uTeam(o)===uTeam(s.by))||(s.only!==undefined&&uTeam(o)!==s.only))continue;const b=uBox(o),dx=Math.max(b[0]-x,0,x-b[1]),dy=Math.max(b[2]-y,0,y-b[3]);if(dx*dx+dy*dy<A*A)uHurt(o,s.d||q.d,s.by)}
  if(s.only===undefined)for(const n of npcs)if(n.state!=='dead'&&Math.abs(n.x-x)<A+1&&Math.abs(n.y-4-y)<A+4){n.hp-=s.d||q.d;n.vx+=s.vx*0.3;if(q.heat)n.burn=60}}
function lfShotStep(){for(let k=lfShots.length-1;k>=0;k--){const s=lfShots[k],q=LFS[s.k];s.t++;s.ox=s.x;s.oy=s.y;s.vy+=q.g;const n=Math.max(1,Math.ceil(Math.hypot(s.vx,s.vy)));let end=--s.life<=0;
    for(let c=0;c<n&&!end;c++){s.x+=s.vx/n;s.y+=s.vy/n;if(s.x<2||s.x>W-3||s.y>H-3||s.y<-200){end=true;s.life=0;break}if(s.y<1)continue;
      if(s.t>3&&(blocks(Math.round(s.x),Math.round(s.y))||(liquidAt(Math.round(s.x),Math.round(s.y))&&!q.wet)))end=true;
      else{const u=uAt(s.x,s.y,s.by?s.by.uid:0,0);if(u&&(s.only===undefined||uTeam(u)===s.only))end=true;else if(s.only===undefined)for(const m of npcs)if(m.state!=='dead'&&Math.abs(m.x-s.x)<2.5&&s.y>m.y-m.h-1&&s.y<m.y+1){end=true;break}}}
    if(end){if(s.life>0)lfHitAt(s,q,s.x,s.y);lfShots[k]=lfShots[lfShots.length-1];lfShots.pop()}}}
on('step',()=>{if(lfShots.length)lfShotStep()});
on('draw',g=>{for(const s of lfShots){const q=LFS[s.k],x=lfX(s),y=lfY(s);if(x<VX-20||x>VX+viewW()+20||y<VY-20||y>VY+viewH()+20)continue;const a=Math.atan2(s.vy,s.vx);
    if(q.stick){const L=s.k==='arrow'?4.5:3.2;g.strokeStyle=q.c;g.lineWidth=q.s;g.beginPath();g.moveTo(x-Math.cos(a)*L,y-Math.sin(a)*L);g.lineTo(x,y);g.stroke();if(s.k==='arrow'){g.fillStyle='#c9d2da';lfPoly(g,[x+Math.cos(a)*1.1,y+Math.sin(a)*1.1,x+Math.cos(a+2.3)*0.7,y+Math.sin(a+2.3)*0.7,x+Math.cos(a-2.3)*0.7,y+Math.sin(a-2.3)*0.7],'#c9d2da')}continue}
    lfEll(g,x,y,q.s,q.s*0.85,q.c,a);if(q.c2){lfEll(g,x,y,q.s*0.55,q.s*0.5,q.c2);fxGlow(x,y,q.s*4,q.c,0.5);fxLight(x,y,...lfRGB(q.c,0.9));if((frame&1)===0)fxP(x,y,(rnd()-0.5)*0.1-s.vx*0.1,(rnd()-0.5)*0.1-s.vy*0.1,26,q.s*0.6,q.c,{add:true,a:0.6,drag:0.03})}}});
const lfRGBm={};function lfRGB(h,f){const k=h+f;return lfRGBm[k]||(lfRGBm[k]=hexRGB(h).map(v=>v/255*f))}
on('wipe',()=>{lfShots.length=0});

/* food from the hunt */
{const ic=typeof svg==='function'?svg:p=>'<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>',eat=n=>(x,y,u)=>{if(!u||u.hp>=u.max)return false;u.hp=Math.min(u.max,u.hp+n);sfx('eat',u.x,u.y,0.5)};
defItem('Meat',{desc:'Heals 20 health. From animals.',icon:ic('<path d="M5 14c-1-5 4-10 9-9 5 0 6 5 3 9-3 4-9 6-12 0Z" fill="#b5473c" stroke="#e58a76" stroke-width="1.6"/><path d="M15 9.5h.1" stroke="#f2ded0" stroke-width="3.4"/>'),use:eat(20)});
defItem('Fish',{desc:'Heals 14 health. From lakes and the sea.',icon:ic('<path d="M3 12c4-6 10-6 14-1l4-3v8l-4-3c-4 5-10 5-14-1Z" fill="#5f93b8" stroke="#b9dcf0" stroke-width="1.5"/><path d="M7.5 11h.1" stroke="#0e1a22" stroke-width="2"/>'),use:eat(14)})}

/* ================= the cave kinds ================= */
const wildMake=(hp,o)=>u=>{u.hp=u.max=hp;u.wild=true;u.age=0;u.yo=0;u.tilt=0;u.fd=u.dir=rnd()<0.5?1:-1;u.th=(rnd()*60)|0;u.want=0;u.scare=0;u.scx=0;u.sd=rnd();u.hw=0;if(o)o(u)};
const wildTick=u=>{u.age++;if(u.scare>0)u.scare--;return u.age};
const ctrBox=(rx,ry)=>u=>[u.x-rx,u.x+rx,u.y-ry,u.y+ry];
/* ---- lumen moth: drifts, likes light, harmless ---- */
const MOTHC=[['#6fe8d0','#2c7f86','#d9fff4'],['#b48cff','#4e3a8f','#efe2ff'],['#ffc06a','#8a4e22','#fff0cf'],['#7fb6ff','#2f4f92','#e2efff']];
defUnit('moth',{name:'Lumen moth',team:2,boom:0,debris:0,noBar:true,h:1,box:ctrBox(2.6,2.4),make:wildMake(8,u=>{u.c=(rnd()*MOTHC.length)|0;u.hx=u.x;u.hy=u.y;u.s=0.8+rnd()*0.5}),
  step(u){wildTick(u);if(uFar(u))return;const t=frame*0.008+u.sd*40;
    if((frame+u.uid)%40===0){if(rnd()<0.3){u.hx+=(rnd()-0.5)*70;u.hy+=(rnd()-0.5)*40}for(let k=0;k<4;k++){const x=Math.round(u.x+(rnd()-0.5)*80),y=Math.round(u.y+(rnd()-0.5)*50);if(x>1&&y>1&&x<W-1&&y<H-1&&(type[y*W+x]===GLOWCAP||type[y*W+x]===LANTERN)){u.hx=x;u.hy=y-5;break}}}
    let ax=(u.hx-u.x)*0.0007+Math.sin(t*2.1)*0.012,ay=(u.hy-u.y)*0.0009+Math.cos(t*2.9+u.sd*9)*0.014;if(u.scare>0){ax+=u.x>u.scx?0.03:-0.03;ay-=0.01}
    u.vx=(u.vx+ax)*0.965;u.vy=(u.vy+ay)*0.965;const nx=u.x+u.vx*2,ny=u.y+u.vy*2;
    if(lfFree(nx,u.y))u.x+=u.vx;else{u.vx*=-0.6;u.hx=u.x-(u.hx-u.x)*0.5}if(lfFree(u.x,ny))u.y+=u.vy;else{u.vy*=-0.6;u.hy=u.y-(u.hy-u.y)*0.5}
    lfEnv(u,120,-60)},
  draw(g,u){const c=MOTHC[u.c],fl=Math.abs(Math.cos((frame+RA)*0.19+u.sd*20)),s=u.s;lfAt(g,u,s);g.rotate(u.vx*1.4);
    for(const q of[-1,1]){g.save();g.scale(q*(0.3+0.7*fl),1);lfBlob(g,[0.2,0.1,1.6,0.3,2.7,1.4,2.2,2.7,1,2,0.2,0.9],lfC(c[1],1.05));lfBlob(g,[0.1,-0.5,1.2,-2.6,3.2,-2.6,3.6,-1,2.1,0.4,0.3,0.4],c[0]);lfEll(g,2.3,-1.35,0.62,0.5,c[2]);lfEll(g,2.35,-1.35,0.3,0.26,c[1]);
      g.strokeStyle=c[1];g.lineWidth=0.12;g.beginPath();g.moveTo(0.3,-0.2);g.lineTo(3,-2.1);g.moveTo(0.3,0);g.lineTo(3.2,-1);g.stroke();g.restore();
      g.strokeStyle=c[2];g.lineWidth=0.16;g.beginPath();g.moveTo(q*0.2,-1.3);g.quadraticCurveTo(q*0.5,-2.4,q*1.3,-2.7);g.stroke()}
    lfEll(g,0,0.2,0.48,1.5,lfC(c[1],0.7));lfEll(g,0,-1,0.55,0.55,lfC(c[2],0.85));g.restore();const a=safeMode?0.3:0.26+0.08*Math.sin(frame*0.05+u.sd*9);fxGlow(u.x,u.y,8*s,c[0],a);fxLight(u.x,u.y,...lfRGB(c[0],0.5))},
  die(u,by){fxSparks(u.x,u.y,8,MOTHC[u.c][0],0.4);if(by&&by.kind==='miner')lfLoot(u,by,'Glowcap',1)}});

/* ---- wallskitter: eight planted legs, walks on any surface and leaps ---- */
const SKO=[];for(let r=2;r<=8;r+=2)for(let k=0;k<10;k++){const a=k/10*lfTAU+r*0.3;SKO.push([Math.cos(a)*r,Math.sin(a)*r,1/r])}
function skSense(u){let nx=0,ny=0,near=99;for(const o of SKO){if(blocks(Math.round(u.x+o[0]),Math.round(u.y+o[1]))){nx-=o[0]*o[2]*o[2];ny-=o[1]*o[2]*o[2];near=Math.min(near,1/o[2])}}const d=Math.hypot(nx,ny);u.near=near;if(d>0.001){u.nx+=(nx/d-u.nx)*0.2;u.ny+=(ny/d-u.ny)*0.2;const q=Math.hypot(u.nx,u.ny)||1;u.nx/=q;u.ny/=q}return near<90}
function skFoot(u,k){const side=k<4?-1:1,q=k&3,tx=-u.ny,ty=u.nx,al=(q-1.5)*3.6+u.mv*2.4,ox=u.x+tx*(al+side*0.8),oy=u.y+ty*(al+side*0.8),rx=tx*(al*0.55+side*2.2)-u.nx*6,ry=ty*(al*0.55+side*2.2)-u.ny*6,L=Math.hypot(rx,ry);
  for(let s=0;s<14;s++){const x=ox+rx/L*s,y=oy+ry/L*s;if(blocks(Math.round(x),Math.round(y)))return[x,y]}return[ox+rx/L*7,oy+ry/L*7]}
defUnit('skitter',{name:'Wallskitter',team:1,boom:0,debris:0,h:1,box:ctrBox(5.5,4.5),make:wildMake(70,u=>{u.nx=0;u.ny=-1;u.mv=1;u.air=true;u.pc=120;u.f=[];u.f0=[];u.ft=new Float32Array(8).fill(1);for(let k=0;k<8;k++){u.f.push([u.x,u.y+5]);u.f0.push([u.x,u.y+5])}u.dp=lfCl((u.y-surfY[lfCl(u.x|0,0,W-1)])/900,0,1);u.hp=u.max=60+u.dp*110;u.or=0}),
  step(u){wildTick(u);if(uFar(u))return;if(u.pc>0)u.pc--;
    if((frame+u.uid)%16===0){if(lfGone(u.prey)||rnd()<0.1)u.prey=lfPrey(u,150);const p=u.prey;
      if(p){const dx=p.x-u.x,dy=lfPy(p)-u.y,al=dx*-u.ny+dy*u.nx;u.mv=Math.abs(al)>3?(al>0?1:-1):u.mv;u.sp=0.46;
        const d=Math.hypot(dx,dy);if(!u.air&&u.pc<=0&&d<60&&d>7&&uLOS(u.x,u.y,p.x,lfPy(p))){u.wind=26;u.pc=230}}
      else{u.sp=rnd()<0.25?0:0.2;if(rnd()<0.12)u.mv=-u.mv}}
    if(u.wind>0){u.sp=0;if(--u.wind===0&&u.prey){const p=u.prey,v=lfLob(u.x,u.y,p.x+(p.vx||0)*14,lfPy(p),2.3,0.05);u.vx=v[0];u.vy=v[1];u.air=true;u.at=0}}
    if(u.air){u.at=(u.at||0)+1;u.vy=Math.min(4,u.vy+0.05);const n=Math.ceil(Math.hypot(u.vx,u.vy))||1;for(let k=0;k<n;k++){const x=u.x+u.vx/n,y=u.y+u.vy/n;if(blocks(Math.round(x),Math.round(y))){u.vx=u.vy=0;u.air=false;break}u.x=x;u.y=y}
      if(u.at>14&&skSense(u)&&u.near<=4){u.air=false;u.vx=u.vy=0}}
    else{if(!skSense(u)){u.air=true;u.at=20}else{const s=(u.sp||0)*u.mv,tx=-u.ny,ty=u.nx;let vx=tx*s,vy=ty*s;const e=u.near-4.2;vx-=u.nx*lfCl(e*0.12,-0.5,0.35);vy-=u.ny*lfCl(e*0.12,-0.5,0.35);
        if(liquidAt(Math.round(u.x+vx*6),Math.round(u.y+vy*6))){u.mv=-u.mv;vx=vy=0}
        if(!blocks(Math.round(u.x+vx),Math.round(u.y+vy))){u.x+=vx;u.y+=vy}else{u.x+=u.nx*0.4;u.y+=u.ny*0.4}}}
    // one or two feet at a time let go and reach for a new hold
    const k=(frame>>1)&7;for(const q of[k,(k+5)&7]){if(u.ft[q]<1)continue;const f=u.f[q],w=u.air?null:skFoot(u,q);if(!w){u.f0[q]=f.slice();const side=q<4?-1:1,a=Math.atan2(u.ny,u.nx)+side*(1.7+(q&3)*0.35);u.f[q]=[u.x+Math.cos(a)*7,u.y+Math.sin(a)*7];u.ft[q]=0.4;continue}if(Math.hypot(f[0]-w[0],f[1]-w[1])>3){u.f0[q]=f.slice();u.f[q]=w;u.ft[q]=0}}
    for(let q=0;q<8;q++)if(u.ft[q]<1)u.ft[q]=Math.min(1,u.ft[q]+0.11);
    u.or+=lfAng(u.or,Math.atan2(u.nx,-u.ny))*0.14;u.fd+=(u.mv-u.fd)*0.12;
    const p=u.prey;if(p&&!lfGone(p)&&u.cool<=0&&Math.abs(p.x-u.x)<6&&Math.abs(lfPy(p)-u.y)<7){u.cool=70;u.bt=16;lfBite(p,9+u.dp*13,u,Math.sign(p.x-u.x)*0.4,-0.3)}if(u.cool>0)u.cool--;if(u.bt>0)u.bt--;
    lfEnv(u,300,-90)},
  draw(g,u){g.filter='none';const d=u.dp,A=d<0.35?'#8a6238':d<0.7?'#4c5063':'#2d2838',B=d<0.35?'#5a3d24':d<0.7?'#2f3342':'#1a1723',gl=d<0.35?'#ffb347':d<0.7?'#69d6ff':'#ff5470';if(u.age<70)g.globalAlpha=lfE(u.age/70);
    const cr=u.wind>0?1.4*Math.sin(Math.min(1,(26-u.wind)/12)*1.57):0,X=u.x-u.nx*cr,Y=u.y-u.ny*cr,ca=Math.cos(u.or),sa=Math.sin(u.or);
    const leg=(q)=>{const t=lfE(u.ft[q]),lx=lfMix(u.f0[q][0],u.f[q][0],t)+u.nx*Math.sin(t*3.14)*2,ly=lfMix(u.f0[q][1],u.f[q][1],t)+u.ny*Math.sin(t*3.14)*2,i=q&3,side=q<4?-1:1,hx0=(i-1.5)*1.5,hx=X+ca*hx0,hy=Y+sa*hx0,al=(lx-hx)*ca+(ly-hy)*sa,k=lfKnee(hx,hy,lx,ly,5.4,6.4,al>0?-1:1);
      const kx=k[0],ky=k[1],c=side<0?lfC(B,0.8):A;lfTaper(g,hx,hy,0.75,kx,ky,0.5,c);lfTaper(g,kx,ky,0.5,lx,ly,0.16,side<0?B:lfC(A,0.86));lfEll(g,kx,ky,0.55,0.55,lfC(c,1.18));void hx0};
    for(let q=0;q<4;q++)leg(q);
    g.save();g.translate(X,Y);g.rotate(u.or);const f=Math.abs(u.fd)<0.2?0.2:u.fd,br=Math.sin(frame*0.045+u.sd*9)*0.18;g.scale(f,1);
    lfBlob(g,[-1,-1.6,-3.4,-3.4-br,-6.8,-2.4-br,-7.2,0.4,-4.6,2,-1.2,1.5],A);lfBlob(g,[-1.4,-1.5,-3.6,-3-br,-6.2,-2.2-br,-5.2,-1,-3,-0.9],lfC(A,1.25));
    for(let k=0;k<4;k++){const x=-2.6-k*1.15;lfEll(g,x,-0.5+k*0.12,0.42,0.95-k*0.1,gl);lfPoly(g,[x-0.4,-2.5-br+k*0.12,x-0.95,-4-br+k*0.3,x+0.4,-2.6-br+k*0.1],B)}
    lfBlob(g,[-1.6,-1.3,0.6,-2.1,3,-1.4,3.5,0.3,2,1.6,-1,1.4],lfC(A,0.92));lfBlob(g,[-1,-1.2,0.8,-1.8,2.6,-1.2,1,-0.7],lfC(A,1.2));
    const jaw=u.bt>0?Math.sin(u.bt*0.4)*0.9:0.15+0.1*Math.sin(frame*0.06+u.sd);for(const s of[-1,1]){g.strokeStyle=lfC(B,0.9);g.lineWidth=0.5;g.beginPath();g.moveTo(3.1,0.5+s*0.3);g.quadraticCurveTo(4.8,0.6+s*(0.9+jaw),5,0.7+s*0.2);g.stroke()}
    lfEye(g,2.6,-0.45,0.5,gl,u,1);lfEye(g,1.75,-0.95,0.34,gl,u,1);lfEll(g,3.1,0.15,0.24,0.24,gl);lfEll(g,1.1,-1.2,0.2,0.2,gl);g.restore();
    for(let q=4;q<8;q++)leg(q);fxGlow(X-ca*3.6*f,Y-sa*3.6*f,4.5,gl,0.28);fxLight(X,Y,...lfRGB(gl,0.22))},
  die(u,by){fxDust(u.x,u.y,16,'#6a5a48',0.5);lfLoot(u,by,'Coal',2+((rnd()*3)|0));if(u.dp>0.5&&rnd()<0.5)lfLoot(u,by,'Iron',3)}});

/* ---- drapewing: hangs from the roof, swoops, goes back ---- */
defUnit('drape',{name:'Drapewing',team:1,boom:0,debris:0,h:1,box:ctrBox(5,4),make:wildMake(34,u=>{u.m='seek';u.op=1;u.fl=rnd()*6;u.ry=u.y-20;u.ps=1;const y=lfRoof(u.x,u.y,60);if(y>0){u.m='hang';u.y=y+4.2;u.op=0}}),
  step(u){wildTick(u);if(uFar(u))return;if(u.cool>0)u.cool--;
    if((frame+u.uid)%14===0){if(lfGone(u.prey))u.prey=null;const R=u.m==='hang'?95:170;if(!u.prey&&u.cool<=0)u.prey=lfPrey(u,R);
      if(u.m==='hang'){if(!blocks(Math.round(u.x),Math.round(u.y-5))&&!blocks(Math.round(u.x),Math.round(u.y-4)))u.m='seek';else if(u.scare>0||(u.prey&&u.cool<=0&&uLOS(u.x,u.y,u.prey.x,lfPy(u.prey)))){u.m='swoop';u.vy=0.8;u.st=0;if(typeof sfx==='function')sfx('flap',u.x,u.y,0.3)}}
      else if(u.m==='seek'){u.gx=u.x+(rnd()-0.5)*90;u.gy=u.y-20-rnd()*20;const y=lfRoof(u.x,u.y,40);if(y>0&&u.y-y<7&&!u.prey){u.m='hang';u.y=y+4.2;u.vx=u.vy=0}else if(u.prey&&u.cool<=0){u.m='swoop';u.st=0}}}
    if(u.m==='hang'){u.op+=(0-u.op)*0.07;u.vx=0;lfEnv(u,300,-90);return}
    u.op+=(1-u.op)*0.12;let gx=u.gx||u.x,gy=u.gy||u.y-20,sp=1.05;
    if(u.m==='swoop'){u.st++;const p=u.prey;if(!p||lfGone(p)||u.st>420){u.m='seek';u.prey=null}else{gx=p.x+(p.vx||0)*10;gy=lfPy(p);sp=1.75;if(Math.abs(p.x-u.x)<5.5&&Math.abs(gy-u.y)<6){lfBite(p,8,u,u.vx*0.35,-0.25);u.m='seek';u.cool=130;u.gx=u.x+u.vx*50;u.gy=u.y-34}}}
    const dx=gx-u.x,dy=gy-u.y,d=Math.hypot(dx,dy)||1;u.vx+=(dx/d*sp-u.vx)*0.045;u.vy+=(dy/d*sp-u.vy)*0.045;u.vy+=Math.sin(u.fl)*0.012;
    u.fl+=0.2+Math.max(0,-u.vy)*0.12-(u.m==='swoop'&&u.vy>0.5?0.13:0);
    if(lfFree(u.x+u.vx*3,u.y))u.x+=u.vx;else{u.vx*=-0.7;u.gx=u.x+Math.sign(u.vx)*50}if(lfFree(u.x,u.y+u.vy*3))u.y+=u.vy;else{u.vy*=-0.5;u.gy=u.y+Math.sign(u.vy)*20}
    if(Math.abs(u.vx)>0.15)u.dir=u.vx>0?1:-1;u.fd+=(u.dir-u.fd)*0.12;lfEnv(u,300,-90)},
  draw(g,u){const o=u.op,A='#5b3f55',B='#3a2737',M='#8c4a5c',f=Math.sin(u.fl),t=lfT();lfAt(g,u,1.05);g.rotate((1-o)*Math.PI+o*lfCl(u.vy*0.35,-0.5,0.6));
    const br=Math.sin(t*2.2+u.sd*7)*0.12;
    const cloak=o<0.3;const wing=(far)=>{if(cloak){if(far)return;const w=Math.sin(t*0.9+u.sd*5)*0.1;lfBlob(g,[2.3,-1.7-w,-0.4,-2.4-w,-3.4,-1.5,-4.6,0.3,-2.2,1.9,0.8,2.1+w,2.5,1.2],M);lfBlob(g,[1.9,-1.4,-0.6,-1.9,-3,-1.2,-1.4,-0.7,1,-0.7],lfC(M,1.18));g.strokeStyle=B;g.lineWidth=0.28;g.beginPath();for(const q of[-1.1,0.1,1.2]){g.moveTo(2.2,q);g.quadraticCurveTo(-0.8,q*1.5,-4.1,q*0.3)}g.stroke();return}
      const ux=lfMix(1.4,far?-2:-1.4,o),uy=lfMix(0.5,-1.2,o),ang=lfMix(1.45,-0.55+f*0.95,o),L1=5,L2=lfMix(3.4,7.4,o),ex=ux-Math.cos(ang)*L1*lfMix(0.25,0.62,o),ey=uy+Math.sin(ang)*L1*lfMix(0.7,1,o)-(1-o)*2.2,b=ang+lfMix(-2.7,0.55-f*0.5,o),tx=ex-Math.cos(b)*L2*lfMix(0.12,0.9,o),ty=ey+Math.sin(b)*L2;
      const c=far?lfC(M,0.62):M,bx=lfMix(0.6,-2.6,o),by=lfMix(3.2,1.2,o);g.beginPath();g.moveTo(ux,uy);g.lineTo(ex,ey);g.quadraticCurveTo((ex+tx)/2-0.4,(ey+ty)/2-0.5,tx,ty);g.quadraticCurveTo(lfMix(tx,bx,0.35)+0.3,lfMix(ty,by,0.35)-0.9,lfMix(tx,bx,0.5),lfMix(ty,by,0.5)+0.5);g.quadraticCurveTo(lfMix(tx,bx,0.75),lfMix(ty,by,0.75)-0.7,bx,by);g.closePath();g.fillStyle=c;g.fill();
      g.strokeStyle=far?B:A;g.lineWidth=0.42;g.beginPath();g.moveTo(ux,uy);g.lineTo(ex,ey);g.lineTo(tx,ty);g.moveTo(ex,ey);g.lineTo(lfMix(tx,bx,0.5),lfMix(ty,by,0.5)+0.4);g.stroke()};
    wing(true);
    for(const q of[-0.5,0.3]){g.strokeStyle=B;g.lineWidth=0.35;g.beginPath();g.moveTo(-2+q,0.9);g.lineTo(-2.4+q-o*0.8,lfMix(3.6,1.7,o));g.lineTo(-2+q-o*0.8,lfMix(4,2,o));g.stroke()}
    lfBlob(g,[2.6,-1.2,0.4,-1.9-br,-2.4,-1.1,-3.6,0.2,-2,1.3+br,0.6,1.5+br,2.6,0.8],A);lfBlob(g,[1.8,0.5,0,1.3+br,-1.8,1,-0.6,0.3],lfC(M,1.15));
    lfBlob(g,[2,-1.6,3.6,-2,4.9,-0.7,5.2,0.2,3.6,1,2,0.7],lfC(A,1.12));lfPoly(g,[2.5,-1.4,1.6,-4,3.5,-1.8],B);lfPoly(g,[3.1,-1.6,2.9,-3.9,4,-1.5],lfC(A,1.05));lfPoly(g,[4.6,0.3,4.75,1.2,4.95,0.25],'#f0e6d2');lfPoly(g,[4.1,0.6,4.2,1.35,4.45,0.5],'#f0e6d2');
    lfEye(g,3.8,-0.75,0.44,'#ffd24a',u,1);wing(false);g.restore()},
  die(u,by){fxDust(u.x,u.y,12,'#5b3f55',0.5);lfLoot(u,by,'Coal',1)}});
function lfRoof(x,y,n){x=Math.round(x);y=Math.round(y);for(let k=1;k<=n;k++){if(y-k<2)return-1;if(blocks(x,y-k))return y-k}return-1}

/* ---- loamworm: swims through soft ground far below the surface. It digs only toward prey, and the tunnel closes again behind it ---- */
const lwFill=[],LWTOP=60;let lwAt=0;
on('step',()=>{if(!lwFill.length)return;for(let k=0;k<6&&lwAt<lwFill.length&&lwFill[lwAt][2]<=frame;k++){const q=lwFill[lwAt],x=q[0]&WM,y=q[0]>>WB;let busy=false;for(const u of units)if((u.kind==='miner'||u.kind==='loam')&&Math.abs(u.x-x)<9&&Math.abs(u.y-y)<14){busy=true;break}
    if(busy){q[2]=frame+240;lwFill.push(q);lwAt++;continue}lwAt++;if(!type[q[0]]||mState[type[q[0]]]===GAS)setCell(q[0],q[1])}if(lwAt>500||lwAt>=lwFill.length){lwFill.splice(0,lwAt);lwAt=0}});
on('wipe',()=>{lwFill.length=0;lwAt=0});SAVES.burrows={get:()=>lwFill.slice(lwAt).map(q=>[q[0],q[1]]),set:d=>{lwFill.length=0;lwAt=0;for(const q of d||[])lwFill.push([q[0],q[1],0])}};
const LWN=15,LSEG=2.9;
const lwSoft=t=>t!==0&&t!==WALL&&(mState[t]===SOLID||mState[t]===POWDER)&&mHard[t]<=4.2&&!mVeh[t]&&mState[t]!==SPECIAL;
defUnit('loam',{name:'Loamworm',team:1,boom:0,debris:0,h:1,box(u){const p=u.p;return[Math.min(u.x-4,p[8]-3),Math.max(u.x+4,p[8]+3),Math.min(u.y-4,p[9]-3),Math.max(u.y+4,p[9]+3)]},
  make:wildMake(120,u=>{u.a=rnd()*lfTAU;u.p=lfPts(LWN,u.x,u.y,0,1.5);u.dig=420;u.jaw=0;u.rest=0}),
  step(u){wildTick(u);if(uFar(u))return;if(u.cool>0)u.cool--;const xi=Math.round(u.x),yi=Math.round(u.y),inG=xi>3&&yi>3&&xi<W-3&&yi<H-3?type[yi*W+xi]:WALL,free=inG===0||mState[inG]===GAS||mState[inG]===LIQUID;
    let held=!free;if(free){let n=0;for(let k=0;k<8;k++)if(blocks(Math.round(u.x+Math.cos(k*0.785)*4.4),Math.round(u.y+Math.sin(k*0.785)*4.4)))n++;held=n>=4}
    const top=surfY[lfCl(xi,0,W-1)]+LWTOP;if((frame+u.uid)%18===0){if(lfGone(u.prey)||rnd()<0.1)u.prey=lfPrey(u,170);if(u.prey&&lfPy(u.prey)<top-20)u.prey=null;if(!u.prey&&rnd()<0.2)u.ga=rnd()*lfTAU;
      if(u.prey)u.ga=Math.atan2(lfPy(u.prey)-u.y,u.prey.x-u.x);if(yi<top+6)u.ga=1.57+(rnd()-0.5)*0.6}
    if(held){const d=u.prey?Math.hypot(u.prey.x-u.x,lfPy(u.prey)-u.y):999,sp=u.rest>0?0:u.prey?(d<50?0.6:0.32):free?0.12:0;if(u.rest>0)u.rest--;u.a+=lfCl(lfAng(u.a,(u.ga||0)+Math.sin(frame*0.03+u.sd*9)*0.35),-0.035,0.035);
      const nx=u.x+Math.cos(u.a)*3.2,ny=u.y+Math.sin(u.a)*3.2,nt=nx>4&&ny>4&&nx<W-4&&ny<H-4?type[Math.round(ny)*W+Math.round(nx)]:WALL;
      if(nt&&!lwSoft(nt)&&mState[nt]!==LIQUID&&mState[nt]!==GAS){u.a+=u.sd<0.5?0.12:-0.12;u.vx=u.vy=0}
      else{u.vx=Math.cos(u.a)*sp;u.vy=Math.sin(u.a)*sp;if(u.dig<=0&&!free){u.vx*=0.4;u.vy*=0.4}
        if(sp>0&&Math.round(u.x+u.vx)!==xi|Math.round(u.y+u.vy)!==yi){const r=u.dig>0?3:2;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+1)continue;const x=xi+dx,y=yi+dy;if(x<2||y<2||x>=W-2||y>=H-2)continue;const j=y*W+x,t=type[j];if(lwSoft(t)&&y>top-4){lwFill.push([j,t,frame+HZ*4+((LWN*LSEG/0.32)|0)]);setCell(j,0);u.dig-=0.05;if(rnd()<0.12)fxP(x,y,(rnd()-0.5)*0.5,-rnd()*0.4,40,0.5,'#7a5636',{g:0.02,hit:true})}}}}}
    else{u.vy=Math.min(3.4,u.vy+0.05);u.vx*=0.995;if(Math.hypot(u.vx,u.vy)>0.2)u.a+=lfAng(u.a,Math.atan2(u.vy,u.vx))*0.1}
    if(!blocks(Math.round(u.x+u.vx),Math.round(u.y+u.vy))||lwSoft(type[Math.round(u.y+u.vy)*W+Math.round(u.x+u.vx)]||0)){u.x+=u.vx;u.y+=u.vy}else{u.vx*=-0.3;u.vy=-Math.abs(u.vy)*0.2}
    if(u.y>H-6)u.y=H-6;lfTrail(u.p,u.x,u.y,LSEG,0,held?0:0.02,1);
    for(let k=2;k<LWN;k++){const x=Math.round(u.p[k*2]),y=Math.round(u.p[k*2+1]);if(!blocks(x,y)&&!blocks(x,y+3)&&!held)u.p[k*2+1]+=0.12}
    const p=u.prey;let jw=0;if(p&&!lfGone(p)){const d=Math.hypot(p.x-u.x,lfPy(p)-u.y);jw=d<34?1:0;if(d<7&&u.cool<=0){u.cool=90;u.rest=50;lfBite(p,17,u,Math.cos(u.a)*0.5,-0.6)}}u.jaw+=(jw-u.jaw)*0.1;lfEnv(u,350,-90)},
  draw(g,u){g.filter='none';if(u.age<70)g.globalAlpha=lfE(u.age/70);const p=u.p,A='#b9785a',w=t=>(2.7*(1-Math.pow(t,3)*0.8)+Math.sin(t*22-frame*0.07)*0.22)*(t<0.05?0.9:1);
    lfRope(g,p,t=>w(t)+0.35,'#5a3226');lfRope(g,p,w,A);lfRope(g,p,t=>w(t)*0.35,lfC(A,1.22));
    for(let k=1;k<LWN-1;k++){const dx=p[k*2]-p[k*2-2],dy=p[k*2+1]-p[k*2-1],d=Math.hypot(dx,dy)||1,r=w(k/(LWN-1));g.strokeStyle=k===3||k===4?'#e7b08c':'#8d523c';g.lineWidth=k===3||k===4?0.9:0.35;g.beginPath();g.moveTo(p[k*2]-dy/d*r,p[k*2+1]+dx/d*r);g.quadraticCurveTo(p[k*2]+dx/d*0.8,p[k*2+1]+dy/d*0.8,p[k*2]+dy/d*r,p[k*2+1]-dx/d*r);g.stroke();
      if(k%2)for(const s of[-1,1]){g.strokeStyle='#4a281e';g.lineWidth=0.2;g.beginPath();g.moveTo(p[k*2]-dy/d*r*s,p[k*2+1]+dx/d*r*s);g.lineTo(p[k*2]-dy/d*(r+0.9)*s+dx/d*0.6,p[k*2+1]+dx/d*(r+0.9)*s+dy/d*0.6);g.stroke()}}
    g.translate(u.x,u.y);g.rotate(u.a);const j=u.jaw;lfEll(g,1,0,1.9+j*0.4,2.1+j*0.5,'#3a1518');for(const q of[-1,0,1]){g.save();g.rotate(q*(0.35+j*0.85));lfBlob(g,[0,-1.5+Math.abs(q)*0.5,2.4,-1.3,4.6,q*0.2,2.4,1.3,0,1.5-Math.abs(q)*0.5],q?A:lfC(A,1.12));lfPoly(g,[3.4,-0.5,5,q*0.2,3.4,0.5],'#f0e2c4');g.restore()}},
  die(u,by){for(let k=0;k<LWN;k+=2)fxDust(u.p[k*2],u.p[k*2+1],4,'#b9785a',0.4);lfLoot(u,by,'Clay',8)}});

/* ---- prismback: slow grazer with a crystal garden on its shell, pulls in when hurt ---- */
const PRISM=[['Blue crystal','#4aa8ff'],['Violet crystal','#b06bff'],['Green crystal','#4fe88a']];
defUnit('prism',{name:'Prismback',team:2,boom:0,debris:0,noBar:false,h:9,armor:0.6,box:u=>[u.x-8,u.x+8,u.y-10,u.y+1],make:wildMake(150,u=>{u.c=(rnd()*3)|0;u.tk=0;u.eat=0;u.sh=[];for(let k=0;k<7;k++)u.sh.push([-5.2+k*1.7+rnd()*0.6,2.6+rnd()*3.4*(1-Math.abs(k-3)/6),(rnd()-0.5)*0.4+(k-3)*0.16,0.7+rnd()*0.5])}),
  step(u){wildTick(u);if(uFar(u)){if((frame&7)===0)uGround(u,4);return}
    if(u.hit===4)u.tuck=260;if(u.tuck>0)u.tuck--;u.tk+=((u.tuck>0?1:0)-u.tk)*0.07;
    if((frame+u.uid)%50===0){if(rnd()<0.35)u.want=rnd()<0.45?0:rnd()<0.5?-1:1;if(u.want){u.dir=u.want;if(lfDrop(u.x+u.dir*8,u.y,12)>=10)u.want=u.dir=-u.dir}}
    const w=u.tuck>0?0:u.want;lfWalk(u,w,0.09,4,4);if(u.wall&&w){u.want=-w;u.dir=u.want}u.eat+=((w?0:1)-u.eat)*0.03;u.anim+=Math.abs(u.vx)/6.5;lfTilt(u,5);lfEnv(u,520,-120)},
  draw(g,u){const c=PRISM[u.c][1],A='#6d6f86',B='#474960',t=lfT(),tk=u.tk,br=Math.sin(t*1.6+u.sd*8)*0.15;lfAt(g,u);
    const leg=(hx,ph,far)=>{const f=lfGait(u.anim+ph,3.9,1.1),y=-3.6+tk*1.6;lfLeg(g,hx,y,hx+f[0]*(1-tk),f[1]-0.4,2.2,2.2,hx>0?-1:1,1.35,1,0.85,far?B:lfC(A,0.9));lfEll(g,hx+f[0]*(1-tk)+0.35,f[1]-0.4,1.15,0.5,far?lfC(B,0.8):B)};
    leg(-4,0.5,true);leg(3.6,0,true);
    lfRope(g,[-6.6,-4,-8-br,-3.4,-9.6+tk*1.6,-2.4+Math.sin(t*1.3)*0.3],q=>1-0.75*q,A);
    const hd=u.eat*(0.5+0.12*Math.sin(t*5))*(1-tk),hx=6.4-tk*2.6,hy=-4.8+hd*3.6;lfTaper(g,4.4,-4.6,1.9,hx,hy,1.4,A);lfBlob(g,[hx-1.3,hy-1.5,hx+1.2,hy-1.5,hx+3,hy-0.2+hd,hx+3.1,hy+1+hd,hx+1.2,hy+1.2,hx-1.2,hy+1],lfC(A,1.12));lfEll(g,hx+2.8,hy+0.5+hd,0.24,0.2,B);lfEye(g,hx+0.7,hy-0.45,0.42,c,u,1);lfPoly(g,[hx-0.4,hy-1.2,hx-1.5,hy-2.7,hx-1.1,hy-0.8],B);
    leg(-4.6,0,false);leg(4.2,0.5,false);
    g.translate(0,tk*1.2);for(const s of u.sh){g.save();g.translate(s[0],-7.6+Math.abs(s[0])*0.14);g.rotate(s[2]);lfPoly(g,[-s[3],0.8,-s[3]*0.9,-s[1]*0.7,0,-s[1]-0.6,s[3]*0.9,-s[1]*0.65,s[3],0.8],lfC(c,0.75));lfPoly(g,[0,0.8,0,-s[1]-0.6,s[3]*0.9,-s[1]*0.65,s[3],0.8],c);lfPoly(g,[-s[3]*0.55,0,-s[3]*0.45,-s[1]*0.6,-s[3]*0.1,-s[1]*0.7,-s[3]*0.15,0],lfC(c,1.6));g.restore()}
    lfBlob(g,[-7.6,-3.4,-7.4,-6.8,-4,-9.2-br,0.6,-9.6-br,5,-8.4,6.4,-5.4,5.6,-3.4,0,-2.7],B);lfBlob(g,[-7,-4.6,-6,-7.4,-3,-8.8-br,1,-9.1-br,4.4,-7.8,5.4,-5.8,0,-5.2],lfC(A,0.95));
    g.strokeStyle=B;g.lineWidth=0.4;for(let k=-2;k<=2;k++){g.beginPath();g.moveTo(k*2.4-0.8,-8.8+k*k*0.35);g.quadraticCurveTo(k*2.5-1.2,-6,k*2.5-0.6,-3.3);g.stroke()}
    g.restore();fxGlow(u.x,u.y-10,11,c,0.3);fxLight(u.x,u.y-10,...lfRGB(c,0.7))},
  die(u,by){fxSparks(u.x,u.y-6,20,PRISM[u.c][1],0.8);lfLoot(u,by,PRISM[u.c][0],10+((rnd()*8)|0))}});

/* ---- cinder newt: lives by the magma, spits embers ---- */
defUnit('newt',{name:'Cinder newt',team:1,boom:0,debris:0,h:6,box:u=>[u.x-7,u.x+7,u.y-6,u.y+1],make:wildMake(110,u=>{u.t=lfPts(8,u.x,u.y-2.5,-1.8*u.dir,0);u.gl=0;u.sp=0}),
  step(u){wildTick(u);if(uFar(u)){if((frame&7)===0)uGround(u,3);return}if(u.cool>0)u.cool--;
    if((frame+u.uid)%20===0){if(lfGone(u.prey)||rnd()<0.1)u.prey=lfPrey(u,170);const p=u.prey;
      if(p){const dx=p.x-u.x,d=Math.abs(dx);u.dir=dx>0?1:-1;u.want=d>90?1:d<40?-1:0;u.fast=1;if(u.cool<=0&&d<130&&uLOS(u.x+u.dir*7,u.y-5,p.x,lfPy(p))){u.sp=44;u.cool=190}}
      else{u.fast=0;if(rnd()<0.3)u.want=rnd()<0.5?0:1;if(rnd()<0.12)u.dir=-u.dir;if(lfDrop(u.x+u.dir*7,u.y,12)>=10)u.dir=-u.dir}}
    if(u.sp>0){u.want=0;if(--u.sp===10&&u.prey){const x=u.x+u.dir*8,y=u.y-5;for(let k=0;k<3;k++){const v=lfLob(x,y,u.prey.x+(rnd()-0.5)*10,lfPy(u.prey),2.2+k*0.25,0.02);lfShoot('ember',x,y,v[0],v[1],u)}}}
    u.gl+=((u.sp>0?1:0)-u.gl)*0.09;lfWalk(u,(u.want||0)*u.dir,u.fast?0.4:0.18,3,4);if(u.wall){if(!u.prey)u.dir=-u.dir;else if(u.sup)u.vy=-2}
    u.anim+=Math.abs(u.vx)/4.4;lfTilt(u,4);const c=Math.cos(u.tilt)*u.fd;lfTrail(u.t,u.x-4.4*c,u.y-1.7+(u.yo||0),1.9,-u.dir*0.5,Math.sin(frame*0.05+u.sd*9)*0.35-0.05,0.35);lfEnv(u,2600,-20)},
  draw(g,u){const A='#3b2f34',B='#251c21',pu=safeMode?0.8:0.7+0.3*Math.sin(frame*0.05+u.sd*8),hot=u.gl>0.4?'#ffd27a':'#ff7a2e';g.filter='none';if(u.age<70)g.globalAlpha=lfE(u.age/70);
    lfRope(g,u.t,t=>1.7*(1-t)+0.18,A);lfRope(g,u.t,t=>0.36*(1-t),hot);lfAt(g,u);
    const leg=(hx,ph,far)=>{const f=lfGait(u.anim+ph,2.7,0.9);lfLeg(g,hx,-2.4,hx+f[0]+0.5,f[1]-0.2,1.9,1.9,hx>0?-1:1,0.7,0.5,0.38,far?B:lfC(A,1.1));for(const q of[-0.1,0.5,1])lfEll(g,hx+f[0]+0.5+q,f[1]-0.15,0.3,0.2,far?B:A)};leg(-3.6,0.5,true);leg(2.8,0,true);
    const br=Math.sin(lfT()*3+u.sd*7)*0.14;for(let k=0;k<6;k++){const x=-4+k*1.55,h=2+Math.sin(k*0.63)*1.2+u.gl*0.8;lfPoly(g,[x-0.7,-4,x-1.1+Math.sin(frame*0.04+k)*0.2,-4-h,x+0.7,-4.1],k&1?'#c4461e':'#e8692a')}
    lfBlob(g,[-5.4,-2.4,-4.6,-4.4-br,-1,-5-br,3,-4.9,4.6,-3.4,4,-1.6,0,-1.1,-4,-1.3],A);lfBlob(g,[-3.6,-1.5,0,-1.3,3.6,-1.9,2,-2.6,-2,-2.4],lfC('#ff7a2e',0.55+0.4*u.gl));
    g.strokeStyle=hot;g.globalAlpha*=pu;g.lineWidth=0.3;g.beginPath();g.moveTo(-4,-3);g.lineTo(-2.6,-3.7);g.lineTo(-1.6,-3);g.lineTo(-0.2,-3.9);g.lineTo(1.2,-3.2);g.lineTo(2.6,-4);g.moveTo(-1.6,-3);g.lineTo(-1.2,-2.2);g.moveTo(1.2,-3.2);g.lineTo(1.5,-2.4);g.stroke();g.globalAlpha=1;
    const j=u.gl*0.9;lfBlob(g,[3,-2.6,4.6,-1.9+j,7.6,-2+j*1.3,7.4,-2.7+j,4,-3],lfC(A,0.9));if(j>0.1)lfEll(g,6,-2.7+j*0.4,1.4,0.3+j*0.5,'#ffcf70');lfBlob(g,[2.8,-4.9,5,-5.3-j*0.4,7.7,-4-j*0.5,7.9,-3-j*0.2,5,-2.6,3,-2.6],lfC(A,1.15));lfEye(g,5.3,-4.2-j*0.3,0.46,'#ffe27a',u,1);lfEll(g,7.3,-3.6-j*0.4,0.16,0.12,B);
    leg(-4,0,false);leg(3.3,0.5,false);g.restore();fxGlow(u.x+u.dir*2,u.y-3.5,8+u.gl*7,'#ff6a1e',0.28*pu+u.gl*0.4);fxLight(u.x,u.y-3,0.75+u.gl*0.6,0.3+u.gl*0.3,0.1)},
  die(u,by){fxSparks(u.x,u.y-3,16,'#ff8a34',0.8);lfLoot(u,by,'Obsidian',6);if(rnd()<0.25)lfLoot(u,by,'Ruby',1)}});

/* ================= surface animals ================= */
/* danger nearby: people walking up, hunters, machines, blasts. Sets u.scare and the side it is on */
function lfAlarm(u,R){for(const o of units){if(o===u||o.dead||o.riding)continue;const t=uTeam(o);if(t===2)continue;const r=t===1?R*1.8:R*(o.kind==='miner'?1:1.4);if(Math.abs(o.x-u.x)<r+uH(o)*0.7&&Math.abs(o.y-u.y)<r+uH(o)){u.scare=170;u.scx=o.x;return}}
  for(const n of npcs)if(n.state!=='dead'&&Math.abs(n.x-u.x)<R*0.6&&Math.abs(n.y-u.y)<R*0.6){u.scare=120;u.scx=n.x;return}}
on('boom',(x,y,p)=>{for(const u of units)if(u.wild&&Math.abs(u.x-x)<60+p*22&&Math.abs(u.y-y)<60+p*22){u.scare=260;u.scx=x}});
function landStep(u,o){wildTick(u);if(uFar(u)){if((frame&7)===0)uGround(u,o.hw);return}
  const T=(frame+u.uid)%24===0;if(T){lfAlarm(u,o.R);if(u.scare<=0){if(rnd()<0.22){u.want=rnd()<o.idle?0:1;if(rnd()<0.4)u.dir=-u.dir}}if(u.want&&lfDrop(u.x+u.dir*(o.hw+4),u.y,16)>=14){u.dir=-u.dir;if(u.scare>0)u.scx=u.x+u.dir*-40}}
  const run=u.scare>0;if(run){u.want=1;if(u.scare>40)u.dir=u.x>u.scx?1:-1}
  if(liquidAt(Math.round(u.x),Math.round(u.y-2))){u.vy=Math.max(-0.5,u.vy-0.26);u.want=1}
  o.go(u,run);if(u.wall&&u.sup){if(run&&!blocks(Math.round(u.x+u.dir*(o.hw+2)),Math.round(u.y-11))&&!blocks(Math.round(u.x+u.dir*(o.hw+2)),Math.round(u.y-11-uH(u))))u.vy=-2.2;else{u.dir=-u.dir;if(run)u.scx=u.x-u.dir*60}}
  u.eat+=((u.want||!u.sup?0:1)-u.eat)*0.03;lfTilt(u,o.hw+1);lfEnv(u,110,-70)}
/* ---- deer ---- */
const DEERC=[['#a9713f','#e9d3ae','#6b4526'],['#8a5a3a','#e2cba8','#523221'],['#c08a4e','#f2e0bd','#7a5230']];
defUnit('deer',{name:'Fernstag',team:2,boom:0,debris:0,noBar:true,h:12,box:u=>[u.x-6,u.x+6,u.y-14,u.y+1],make:wildMake(60,u=>{u.c=(rnd()*3)|0;u.st=rnd()<0.55;u.eat=0;u.s=0.86+rnd()*0.24}),
  step(u){landStep(u,{hw:4,R:55,idle:0.6,go(u,r){lfWalk(u,u.want*u.dir,r?1.15:0.2,4,5);u.g=(u.g||0)+((r?1:0)-(u.g||0))*0.06;u.anim+=Math.abs(u.vx)/lfMix(8.6,15,u.g)}})},
  draw(g,u){const c=DEERC[u.c],A=c[0],B=c[2],t=lfT(),r=u.g||0;lfAt(g,u,u.s);const bob=-Math.abs(Math.sin(u.anim*Math.PI*2))*r*1.3-Math.sin(u.anim*12.56)*0.15*(u.vx?1:0),pit=r*Math.sin(u.anim*lfTAU)*0.13;
    const leg=(hx,ph,far,fr)=>{const f=lfGait(u.anim+ph,lfMix(5.2,9,r),lfMix(1.2,2.6,r)),c1=far?lfC(A,0.68):lfC(A,0.94);let fy=f[1]-0.2;if(!u.sup)fy-=1;const k=lfKnee(hx,-7.4+bob,hx+f[0],fy,3.9,4,fr?-1:1),kx=k[0],ky=k[1];lfTaper(g,hx,-7.6+bob,fr?1.15:1.5,kx,ky,0.5,c1);lfTaper(g,kx,ky,0.46,hx+f[0],fy,0.32,far?lfC(B,0.8):B);lfPoly(g,[hx+f[0]-0.4,fy-0.3,hx+f[0]+0.75,fy+0.25,hx+f[0]-0.4,fy+0.25],'#2a1c14')};
    leg(-3.4,0.5,true,false);leg(3,lfMix(0,0.75,r),true,true);g.save();g.translate(0,bob);g.rotate(pit);
    const fl=Math.sin(t*3+u.sd*9)>0.9||r>0.5?1:0;lfBlob(g,[-4.6,-9.6,-6.2,-9.4-fl*1.6,-6.5,-8.1-fl*1.4,-5.4,-7.6],'#f3e6cd');
    lfBlob(g,[-5,-9.6,-3,-10.8,0.6,-10.2,3.6,-10.9,4.9,-9,4,-6.6,1,-6,-2.6,-6.4,-4.9,-7.2],A);lfBlob(g,[-3.4,-6.6,0,-6.1,3.2,-6.7,1,-7.3,-2,-7.3],c[1]);
    for(let k=0;k<5;k++)lfEll(g,-3+k*1.25,-9.5+(k%2)*0.9,0.24,0.2,c[1]);
    const gr=u.eat*(1-r),nod=Math.sin(t*4.4+u.sd*5)*0.12*gr,na=lfMix(-1.05-r*-0.2,0.62+nod,gr),nx=4+Math.cos(na)*5.2,ny=-9.4+Math.sin(na)*5.2;lfTaper(g,3.6,-9,1.75,nx,ny,1,A);
    g.translate(nx,ny);g.rotate(lfMix(0.12,0.95,gr));lfBlob(g,[-1.3,-1,0.6,-1.3,2.7,-0.2,3.1,0.4,2.4,0.9,0,0.95,-1.2,0.6],lfC(A,1.08));lfEll(g,2.85,0.25,0.36,0.32,'#241812');lfEye(g,0.6,-0.4,0.34,'#1d130d',u);lfEll(g,0.72,-0.52,0.1,0.1,'#fff');
    const ew=Math.sin(t*2.3+u.sd*20)>0.8?0.4:0;for(const q of[0,0.7]){g.save();g.translate(-0.8+q*0.5,-0.9);g.rotate(-2.1-q*0.3-ew+gr*0.5);lfEll(g,1.1,0,1.25,0.45,q?lfC(A,0.9):A);lfEll(g,1.1,0.05,0.8,0.22,c[1]);g.restore()}
    if(u.st){g.strokeStyle='#d8c6a2';for(const q of[0,0.55]){g.lineWidth=0.42-q*0.15;g.beginPath();g.moveTo(-0.3+q,-1.1);g.quadraticCurveTo(-2.2+q,-3,-1+q,-5.4);g.moveTo(-1.35+q,-2.5);g.quadraticCurveTo(0+q,-2.9,0.7+q,-4.2);g.moveTo(-1.5+q,-3.7);g.quadraticCurveTo(-2.9+q,-4,-3.2+q,-5.2);g.stroke()}}
    g.restore();leg(-3.9,0,false,false);leg(3.5,lfMix(0.5,0.65,r),false,true);g.restore()},
  die(u,by){fxDust(u.x,u.y-7,10,'#a9713f',0.4);lfLoot(u,by,'',2,by&&ITEMS.Meat?'Meat':null)}});
/* ---- hare ---- */
defUnit('hare',{name:'Hare',team:2,boom:0,debris:0,noBar:true,h:5,box:u=>[u.x-2.6,u.x+2.6,u.y-5,u.y+1],make:wildMake(18,u=>{u.eat=0;u.hop=0;u.wt=biomeAt(u.x)===0}),
  step(u){landStep(u,{hw:1.5,R:44,idle:0.55,go(u,r){if(u.sup&&u.want&&u.hop<=0){u.vy=r?-1.75:-1.05;u.vx=u.dir*(r?1.35:0.45);u.hop=r?12:34+rnd()*30}if(u.hop>0)u.hop--;const v=u.vx;lfWalk(u,u.sup?0:u.dir*u.want,r?1.35:0.45,1.5,4);if(!u.sup)u.vx=v}})},
  draw(g,u){const A=u.wt?'#eef3f8':'#a5835f',B=u.wt?'#c3d0dd':'#7a5d41',C=u.wt?'#ffffff':'#dcc6a4',t=lfT(),air=u.sup?0:1,st=lfCl(-u.vy*0.4,-0.5,0.7)*air;lfAt(g,u);g.rotate(-st*0.7);g.scale(1+Math.abs(st)*0.3,1-Math.abs(st)*0.18);
    const n=Math.sin(t*9+u.sd*9)*0.07*u.eat;lfEll(g,-2.5,-1.7,0.7,0.62,C);lfTaper(g,-1.2,-1.3,0.95,-1.6-air*1.4,-0.3+air*0.2,0.4,B);lfTaper(g,1.1,-1.3,0.5,1.3+air*1.3,-0.25,0.3,B);
    lfBlob(g,[-2.4,-1,-2.3,-2.9,-0.4,-3.3,1.2,-2.7,1.7,-1.6,0.8,-0.6,-1.4,-0.5],A);lfEll(g,-1.1,-1.3,1.15,1.05,lfC(A,0.94));lfTaper(g,-1,-0.7,0.5,0.1-air*1.8,-0.3+air*0.3,0.34,lfC(A,0.9));
    const er=air?0.7:Math.sin(t*1.7+u.sd*14)*0.12;for(const q of[0.3,0]){g.save();g.translate(1.1+q,-3.4+n);g.rotate(-1.75-er-q*0.5);lfEll(g,1.35,0,1.5,0.4,q?B:A);lfEll(g,1.4,0.04,1.05,0.2,'#d9a49a');g.restore()}
    lfBlob(g,[0.4,-3.3+n,1.6,-3.8+n,2.8,-2.8+n,2.7,-2.1+n,1.5,-1.8+n,0.5,-2.2+n],A);lfEye(g,1.9,-2.95+n,0.27,'#1b1310',u);lfEll(g,2.68,-2.5+n,0.15,0.12,'#d98d86');g.restore()},
  die(u,by){fxDust(u.x,u.y-2,6,'#cdbfae',0.3);lfLoot(u,by,'',1,by&&ITEMS.Meat?'Meat':null)}});
/* ---- frill lizard of the hot lands ---- */
const LIZC=[['#c99648','#7f5524','#e8553a'],['#a4604a','#5f3026','#f0a63a'],['#6d6a5e','#3c3a36','#ff7a35']];
defUnit('lizard',{name:'Sunskink',team:2,boom:0,debris:0,noBar:true,h:4,box:u=>[u.x-4,u.x+4,u.y-4,u.y+1],make:wildMake(20,u=>{const b=biomeAt(u.x);u.c=b===8?2:b===6?1:0;u.eat=0;u.t=lfPts(7,u.x,u.y-1.2,-u.dir*1.1,0);u.fr=0}),
  step(u){landStep(u,{hw:2,R:40,idle:0.75,go(u,r){lfWalk(u,u.want*u.dir,r?1.05:0.42,2,5);u.anim+=Math.abs(u.vx)/3.4}});u.fr+=((u.scare>120?1:0)-u.fr)*0.1;const w=u.vx?Math.sin(u.anim*lfTAU)*0.8:Math.sin(frame*0.02+u.sd*9)*0.2;lfTrail(u.t,u.x-2.2*u.fd,u.y-0.15+(u.yo||0),1.15,-u.dir*0.5,w*0.35+0.02,0.4)},
  draw(g,u){const c=LIZC[u.c],A=c[0],B=c[1];g.filter='none';if(u.age<70)g.globalAlpha=lfE(u.age/70);lfRope(g,u.t,t=>0.75*(1-t)+0.08,A);lfAt(g,u);
    const leg=(hx,ph,far)=>{const f=lfGait(u.anim+ph,2.1,0.7);lfLeg(g,hx,-1.2,hx+f[0],f[1]-0.1,1.05,1.05,hx>0?-1:1,0.36,0.26,0.2,far?B:lfC(A,0.9));lfEll(g,hx+f[0]+0.25,f[1]-0.1,0.42,0.16,far?B:A)};leg(-1.7,0.5,true);leg(1.4,0,true);
    const br=u.vx?0:Math.sin(lfT()*4+u.sd*6)*0.1,up=(u.vx?0:0.35+0.25*Math.max(0,Math.sin(lfT()*2.6+u.sd*5)));lfBlob(g,[-2.6,-1.1,-1.8,-2-br,0.6,-2.1-br-up*0.4,2.2,-1.8-up*0.6,2.2,-0.9-up*0.4,0,-0.5,-2,-0.6],A);for(let k=0;k<5;k++)lfEll(g,-1.8+k*0.85,-1.75-(k>2?up*0.3:0),0.28,0.24,B);
    if(u.fr>0.05)lfBlob(g,[1.8,-0.9,1.4-u.fr,-3.4*u.fr-1,2.4,-3.8*u.fr-1,3,-1.6,2.4,0.4*u.fr-0.8],c[2]);lfBlob(g,[1.7,-1.9-up,3,-2.2-up,4.2,-1.4-up,4.1,-0.9-up,2.8,-0.7-up*0.9,1.7,-0.9-up*0.7],lfC(A,1.12));lfEye(g,3,-1.65-up,0.24,'#ffd76a',u,0.6);
    if((frame+u.uid*31)%240<16){g.strokeStyle='#d4505a';g.lineWidth=0.14;g.beginPath();g.moveTo(4.1,-1.05-up);g.lineTo(5.3,-1.1-up);g.lineTo(5.7,-1.4-up);g.moveTo(5.3,-1.1-up);g.lineTo(5.7,-0.8-up);g.stroke()}leg(-1.9,0,false);leg(1.7,0.5,false);g.restore()},
  die(u,by){fxDust(u.x,u.y-1,5,LIZC[u.c][0],0.3)}});
/* ---- small birds: peck, take off together, land further on ---- */
const BIRC=[['#e6eef6','#8fa6bd','#f0a23c'],['#4f7fae','#dfe8ee','#e0a040'],['#d9693e','#f1dcb8','#4a4a52'],['#f4f6f8','#6b7785','#f0b03c'],['#2fae7a','#f2d64a','#e0533c'],['#a06bd0','#f0d2ec','#f0b03c'],['#b8573a','#f0d9ae','#3c3630'],['#c9a562','#f4e8cb','#5a4428'],['#3a3a44','#c4553a','#d9a050']];
defUnit('bird',{name:'Bird',team:2,boom:0,debris:0,noBar:true,h:3,box:u=>[u.x-2,u.x+2,u.y-3.4,u.y+0.6],make:wildMake(7,u=>{u.c=biomeAt(u.x);u.fl=rnd()*6;u.fly=0;u.op=0;u.eat=0;u.hop=0}),
  step(u){wildTick(u);if(uFar(u)&&!u.fly)return;if((frame+u.uid)%20===0){if(!u.fly){lfAlarm(u,46);if(u.scare>60||rnd()<0.004)birdUp(u)}}
    if(!u.fly){u.op+=(0-u.op)*0.15;if(u.hop>0)u.hop--;else if(u.sup&&rnd()<0.012){u.vy=-0.7;u.vx=(rnd()<0.75?u.dir:-u.dir)*0.32;u.dir=Math.sign(u.vx);u.hop=30+rnd()*90}const v=u.vx;lfWalk(u,0,0.3,1,3);if(!u.sup)u.vx=v;if(!u.sup&&u.vy>1.4)birdUp(u);u.fd+=(u.dir-u.fd)*0.2;lfEnv(u,90,-60);return}
    u.op+=(1-u.op)*0.2;u.fly--;const land=u.fly<240,hx=u.dir*(land?0.75:1.25);u.vx+=(hx-u.vx)*0.03;let gy=surfY[lfCl(Math.round(u.x+u.dir*30),0,W-1)]-(land?0:55+u.sd*40);u.vy+=(lfCl((gy-u.y)*0.02,-0.8,0.55)-u.vy)*0.04;
    if(!lfFree(u.x+u.vx*8,u.y)){if(lfFree(u.x+u.vx*8,u.y-14))u.vy=Math.min(u.vy,-0.5);else u.dir=-u.dir;u.vx*=0.9}
    if(lfFree(u.x+u.vx,u.y+u.vy)||blocks(Math.round(u.x),Math.round(u.y))){u.x+=u.vx;u.y+=u.vy}else{if(u.vy>=0&&land&&blocks(Math.round(u.x),Math.round(u.y)+1)){u.fly=0;u.vx=u.vy=0;u.sup=true}else{u.vy=-0.3;u.vx*=0.5}}
    if(u.fly<=1)u.fly=liquidAt(Math.round(u.x),Math.round(u.y)+3)?400:120;if(u.x<20)u.dir=1;if(u.x>W-20)u.dir=-1;u.fl+=u.vy>0.25?0.06:0.42;u.fd+=(u.dir-u.fd)*0.14;u.yo=0;u.tilt=0;lfEnv(u,140,-70)},
  draw(g,u){const c=BIRC[u.c]||BIRC[2],o=u.op,A=c[0],t=lfT(),pk=u.fly?0:Math.max(0,Math.sin(t*1.9+u.sd*30)-0.55)*2.2,f=Math.sin(u.fl);lfAt(g,u);if(o>0.1)g.rotate(lfCl(u.vy*0.5,-0.4,0.4)*o);const y=-1.7+o*0.2;
    const wing=(far)=>{const w=f*2.7*o,cw=far?lfC(A,0.62):lfC(A,0.82);if(o<0.3)lfBlob(g,[0.6,y-0.7,-0.6,y-0.8,-2.3,y+0.1,-1,y+0.5,0.4,y+0.3],cw);else lfBlob(g,[0.8,y-0.4,0.3,y-0.6-w*0.6,-0.9,y-0.4-w*1.25,-1.7,y-0.1-w,-1.1,y+0.1],cw)};
    if(o>0.3)wing(true);if(o<0.7){g.strokeStyle=c[2];g.lineWidth=0.18;g.beginPath();g.moveTo(-0.2,-0.9);g.lineTo(-0.1,0);g.lineTo(0.35,0);g.moveTo(0.3,-0.9);g.lineTo(0.35,0);g.lineTo(0.8,0);g.stroke()}
    lfPoly(g,[-1.3,y-0.3,-3.3,y-0.35+f*0.1*o,-3.2,y+0.2,-1.2,y+0.35],lfC(A,0.7));lfBlob(g,[1.2,y-0.7,-0.2,y-1,-1.7,y-0.2,-1.3,y+0.6,0.2,y+0.9,1.3,y+0.4],A);lfBlob(g,[1.1,y-0.1,0.2,y+0.1,-0.9,y+0.5,0.2,y+0.85,1.1,y+0.4],c[1]);
    const hx=1.3+pk*0.35,hy=y-0.75+pk*0.95;lfEll(g,hx,hy,0.78,0.72,A);lfPoly(g,[hx+0.6,hy-0.15,hx+1.6,hy+0.12+pk*0.3,hx+0.6,hy+0.3],c[2]);lfEye(g,hx+0.25,hy-0.12,0.17,'#111',u);wing(false);g.restore()},
  die(u,by){fxDust(u.x,u.y-1,7,(BIRC[u.c]||BIRC[2])[0],0.3)}});
function birdUp(u){if(u.fly)return;u.fly=420+rnd()*420;u.vy=-1;u.y-=1;u.dir=u.scare>0?(u.x>u.scx?1:-1):rnd()<0.5?1:-1;for(const o of units)if(o.kind==='bird'&&!o.fly&&Math.abs(o.x-u.x)<34&&rnd()<0.85){o.fly=420+rnd()*420;o.vy=-0.9-rnd()*0.3;o.y-=1;o.dir=u.dir}}

/* ================= who lives where ================= */
/* w(d depth in cells, f share of the way to the bottom, b biome, night) -> weight */
const WILD={
  moth:{max:8,at:'air',n:3,w:(d,f,b)=>d>18?(b===5?3:1.3)*(1-f*0.7):0},
  skitter:{max:5,at:'wall',n:1,bad:1,w:(d,f)=>d>45?0.6+f*1.7:0},
  drape:{max:4,at:'roof',n:2,bad:1,w:(d,f)=>d>40?0.7+f*0.9:0},
  loam:{max:2,at:'soil',n:1,bad:1,w:(d,f,b)=>d>LWTOP+10&&d<430&&b!==3&&b!==8?0.4:0},
  prism:{max:3,at:'floor',n:1,w:(d,f)=>d>150?0.55+f:0},
  newt:{max:4,at:'floor',n:1,bad:1,w:(d,f,b)=>f>0.55?2.2*f:b===8&&d>60?1.4:0},
  deer:{max:4,at:'top',n:2,w:(d,f,b,n)=>d<0?(b===1||b===2?1.2:b===4?0.5:0)*(n?0.4:1):0},
  hare:{max:4,at:'top',n:2,w:(d,f,b)=>d<0?(b===0?2:b===1||b===2?0.7:0):0},
  lizard:{max:5,at:'top',n:2,w:(d,f,b,n)=>d<0?(b===7||b===6?2:b===8?1.4:0)*(n?0.3:1):0},
  bird:{max:9,at:'top',n:4,w:(d,f,b,n)=>d<0?(b===3?0:b===5?0.8:1.4)*(n?0.15:1):0}};
const WKEYS=Object.keys(WILD),WMAX=26;let wfX=-9999,wfY=0;
function wildPut(kind,x,y){const u=addUnit(kind,Math.round(x),Math.round(y));if(u)u.wild=true;return u}
function wildDrop(u){const k=units.indexOf(u);if(k>=0){if(u.ctl)return;units.splice(k,1);uTeamOf.delete(u.uid);u.dead=true}}
const wildSpots=()=>{const L=[];if(viewW()<1500)L.push([VX+viewW()/2,VY+viewH()/2]);for(const u of units)if(u.kind==='miner'&&!u.dead)L.push([u.x,u.y]);return L};
const wildSeen=(x,y,m)=>x>VX-m&&x<VX+viewW()+m&&y>VY-m&&y<VY+viewH()+m;
/* first open ground from above, or -1: skips trees, roofs and water */
function lfOpenTop(x){if(x<8||x>W-9)return-1;const s=surfY[x];for(let y=Math.max(3,s-26);y<s+40&&y<H-4;y++){const t=type[y*W+x];if(!t||mState[t]===GAS)continue;if(mState[t]===LIQUID||y<s-9)return-1;return blocks(x,y)?y-1:-1}return-1}
const lfRoomy=(x,y,r)=>!type[y*W+x]&&!type[(y-r)*W+x]&&!type[(y+r)*W+x]&&!type[y*W+x-r]&&!type[y*W+x+r];
function wildFind(at,x,y){x|=0;y|=0;if(x<12||y<12||x>W-13||y>H-24)return null;
  if(at==='top'){const g=lfOpenTop(x);return g>0&&!blocks(x,g-6)?[x,g]:null}
  if(y<surfY[x]+12)return null;
  if(at==='soil'){const t=type[y*W+x];return lwSoft(t)&&lwSoft(type[(y-6)*W+x])&&lwSoft(type[(y+6)*W+x])?[x,y]:null}
  if(!lfRoomy(x,y,5))return null;if(at==='air')return[x,y];
  if(at==='roof'){const q=lfRoof(x,y,50);return q>0?[x,q+6]:null}
  for(let k=1;k<50;k++)if(liquidAt(x,y+k))return null;else if(blocks(x,y+k))return[x,at==='wall'?y+k-4:y+k-1];return null}
function wildTry(sx,sy,see,cnt,night){const hw=viewW()/2,hh=viewH()/2,x=(sx+(rnd()-0.5)*(hw*2+300))|0;if(x<12||x>W-13)return;let y=(sy+(rnd()-0.5)*(hh*2+220))|0;const s=surfY[x],top=y<s+12||(Math.abs(s-sy)<hh+90&&rnd()<0.3);
  let d=y-s;if(top)d=-1;const f=lfCl(d/(H-s),0,1),b=biomeAt(x);let sum=0;const w=WKEYS.map(k=>{const o=WILD[k];let v=(cnt[k]||0)>=o.max?0:o.w(d,f,b,night);if(top&&night&&k==='skitter'&&b!==3)v=0.5;if(top&&night&&k==='moth')v=0.6;if(o.bad&&G.mode!=='play')v=0;sum+=v;return v});if(sum<=0)return;
  let r=rnd()*sum,k=0;while(k<w.length-1&&(r-=w[k])>0)k++;const kind=WKEYS[k],o=WILD[kind];if(kind==='loam'){const s0=BIOMES.find(b=>b.id==='plains')||BIOMES[0];if(!s0||Math.abs(x-s0.home[0])<300||villNear(x,200))return}const p=wildFind(top?'top':o.at,x,y);if(!p)return;if(wildSeen(p[0],p[1],14)&&!(see&&!o.bad)&&kind!=='loam')return;
  if(top&&(kind==='skitter'))p[1]-=4;if(top&&kind==='moth')p[1]-=12;const n=1+((rnd()*o.n)|0);for(let q=0;q<n&&(cnt[kind]||0)<o.max;q++){let px=p[0],py=p[1];if(q){px+=((rnd()-0.5)*26)|0;const z=wildFind(top?'top':o.at,px,py);if(!z)continue;px=z[0];py=z[1]}if(wildPut(kind,px,py)){cnt[kind]=(cnt[kind]||0)+1;cnt.n++}}}
let wfBurst=0,wfCnt=null;
on('step',()=>{if(war.on||genBusy())return;if(frame%30){if(wfBurst>0&&wfCnt&&G.wild&&wfCnt.n<WMAX){wfBurst-=2;const n=isNight();for(let k=0;k<2;k++)wildTry(wfX,wfY,true,wfCnt,n)}return}const L=wildSpots(),cnt=wfCnt={n:0},hw=viewW()/2+280,hh=viewH()/2+230;
  for(let k=units.length-1;k>=0;k--){const u=units[k];if(!u.wild||u.sea)continue;let near=false;for(const p of L)if(Math.abs(u.x-p[0])<hw&&Math.abs(u.y-p[1])<hh){near=true;break}if(!near||!G.wild||(G.mode!=='play'&&uTeam(u)===1&&!wildSeen(u.x,u.y,20))){wildDrop(u);continue}cnt[u.kind]=(cnt[u.kind]||0)+1;cnt.n++}
  if(!G.wild||!L.length||units.length>150)return;const p=L[(frame/30|0)%L.length],jump=Math.hypot(p[0]-wfX,p[1]-wfY)>viewW()*0.45;if(L.length<2||jump){wfX=p[0];wfY=p[1]}
  if(jump)wfBurst=48;const night=isNight();for(let k=0;k<4&&cnt.n<WMAX;k++)wildTry(p[0],p[1],false,cnt,night)});
