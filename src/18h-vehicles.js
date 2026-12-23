/* ================= Craft you can sit in: submarine, mole machine, helicopter, plane =================
   Each is a unit (see 10-units.js) with a turning, colliding body:
     u.x,u.y-K.oc  middle of the craft     u.a  how far it is turned (0 = level)     u.dir  1 faces right, -1 left
     K.hull  balls [x,y,radius,friction,part] that touch the ground, measured from the middle, facing right
     K.ii    how easily it turns     K.hard  hit speed it shrugs off     K.dmg  damage for each unit of speed above that
   vLeg is a sprung leg that rolls smoothly over rough ground. vShots are torpedoes and bombs. */
const vGr=new Map();
/* gradients are kept, they only depend on the drawing's own coordinates */
function vGrad(g,key,x0,y0,x1,y1,...st){let q=vGr.get(key);if(!q){q=g.createLinearGradient(x0,y0,x1,y1);for(let k=0;k<st.length;k+=2)q.addColorStop(st[k],st[k+1]);vGr.set(key,q)}return q}
const vRR=(g,x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
const vCi=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,6.2832)};
const vPoly=(g,...p)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let k=2;k<p.length;k+=2)g.lineTo(p[k],p[k+1])};
const vInk=(g,fill,line,w)=>{if(fill){g.fillStyle=fill;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=w||0.4;g.stroke()}};
const vClamp=(v,a,b)=>v<a?a:v>b?b:v,vNorm=a=>{a%=6.283185307;return a>Math.PI?a-6.283185307:a<-Math.PI?a+6.283185307:a};
/* a driver's head and shoulders, seen through a window */
function vCrew(g,x,y,s){g.fillStyle='#38424c';g.beginPath();g.ellipse(x,y+2.6*s,2.1*s,1.6*s,0,0,6.2832);g.fill();g.fillStyle='#e2ae86';vCi(g,x+0.15*s,y,1.35*s);g.fill();g.fillStyle='#f0a72c';g.beginPath();g.arc(x,y-0.15*s,1.55*s,Math.PI,6.2832);g.lineTo(x+2.1*s,y-0.1*s);g.closePath();g.fill()}
/* ---- what stops a craft: solids and powder, but not leaves, rail posts or bits still flying ---- */
const vThru=new Uint8Array(MAXM);
function vSolid(x,y){if(x<1||x>=W-1||y>=H-1)return true;if(y<0)return false;const i=(y<<WB)+x,t=type[i];if(t===0)return false;const s=mState[t];if(s!==SOLID&&s!==SPECIAL&&s!==POWDER)return false;
  if(vThru[t]||mHard[t]<=0.6||(mHard[t]<=2&&plIsPart(t)))return false;return!((flags[i]&LOOSE)&&vx[i]*vx[i]+vy[i]*vy[i]>0.3)}
const vH={x:0,y:0,d:0};
/* deepest overlap of a ball with the ground, and the way out */
function ballHit(cx,cy,r){const x0=Math.floor(cx-r),x1=Math.floor(cx+r),y0=Math.floor(cy-r),y1=Math.floor(cy+r),r2=r*r;let nx=0,ny=0,md=0;
  for(let y=y0;y<=y1;y++){const dy=cy-(cy<y?y:cy>y+1?y+1:cy);for(let x=x0;x<=x1;x++){const dx=cx-(cx<x?x:cx>x+1?x+1:cx),d2=dx*dx+dy*dy;if(d2>=r2||!vSolid(x,y))continue;
    const d=Math.sqrt(d2),p=r-d;if(d<1e-4)ny-=p;else{nx+=dx/d*p;ny+=dy/d*p}if(p>md)md=p}}
  if(md<=0.02)return false;const l=Math.hypot(nx,ny);if(l<1e-5){vH.x=0;vH.y=-1}else{vH.x=nx/l;vH.y=ny/l}vH.d=md;return true}
const vMid=u=>u.y-UK[u.kind].oc;
function vPt(u,lx,ly){const c=Math.cos(u.a),s=Math.sin(u.a);lx*=u.dir;return[u.x+lx*c-ly*s,vMid(u)+lx*s+ly*c]}
function vBox(u){const K=UK[u.kind],c=Math.abs(Math.cos(u.a||0)),s=Math.abs(Math.sin(u.a||0)),ex=c*K.hl+s*K.hh,ey=s*K.hl+c*K.hh,y=vMid(u);return[u.x-ex,u.x+ex,y-ey,y+ey]}
const vA={x:0,y:0,t:0};
/* sprung leg or wheel at (lx,ly), length L. Adds its push to vA, returns how far it is pressed in */
function vLeg(u,lx,ly,L,k,c){if(Math.cos(u.a)<0.35)return 0;const p=vPt(u,lx,ly),hx=p[0],hy=p[1],end=hy+L+1;let s=0,sl=0,sr=0;
  for(let q=-2;q<=2;q++){const x=Math.floor(hx+q);let y=Math.floor(hy-3);while(y<=end&&!vSolid(x,y))y++;const gy=Math.min(y,end);s+=gy;if(q<0)sl+=gy;else if(q>0)sr+=gy}
  const gy=s/5,z=hy+L-gy;if(z<=0)return 0;const m=vClamp((sr-sl)/6,-1.2,1.2),l=Math.hypot(m,1),nx=m/l,ny=-1/l,rx=hx-u.x,ry=gy-vMid(u),vn=(u.vx-u.w*ry)*nx+(u.vy+u.w*rx)*ny,f=Math.max(0,z*k-vn*c);
  vA.x+=nx*f;vA.y+=ny*f;vA.t+=(rx*ny-ry*nx)*f*UK[u.kind].ii;return z}
function vSnd(name,u,v){sfx(name,u.x,vMid(u),v===undefined?1:v)}
/* a running sound for this step: engine, drill, rotor */
function vHum(u,name,vol,rate){if(typeof sfxLoop==='function')sfxLoop(name,u.x,vMid(u),vol,rate,name+u.uid)}
function vCrash(u,vn,x,y,part){const K=UK[u.kind];if(part==='rotor'){if(u.rcd>0)return;u.rcd=9;fxSparks(x,y,10,'#ffd27a',1.2);vSnd('clang',u,0.8);uHurt(u,16);u.w+=(rnd()-0.5)*0.05;u.vy-=0.12;return}
  const over=vn-K.hard;if(over<=0){if(vn>0.35&&(u.thud||0)<=0){u.thud=20;fxDust(x,y,4,'#8d8272',0.25);vSnd('thud',u,Math.min(1,vn*0.5))}return}
  fxSparks(x,y,Math.min(18,4+over*10),'#ffc46a',1);fxDust(x,y,6,'#8d8272',0.5);shake(Math.min(2.5,over*1.2));vSnd('crash',u,Math.min(1,0.4+over*0.5));uHurt(u,over*K.dmg)}
/* moves the body by its speed plus the pushes in vA, and keeps it out of the ground */
function vRoll(u){const K=UK[u.kind];u.vx+=vA.x;u.vy+=vA.y;u.w+=vA.t;vA.x=vA.y=vA.t=0;if(u.rcd>0)u.rcd--;if(u.thud>0)u.thud--;
  const sp=Math.hypot(u.vx,u.vy);if(sp>5){u.vx*=5/sp;u.vy*=5/sp}u.w=vClamp(u.w,-0.12,0.12);
  const n=Math.min(8,Math.max(1,Math.ceil(sp+Math.abs(u.w)*K.hl)));u.gnd=false;const mu=u.mu===undefined?1:u.mu;
  for(let s=0;s<n&&!u.dead;s++){u.x+=u.vx/n;u.y+=u.vy/n;u.a+=u.w/n;
    for(const b of K.hull){const p=vPt(u,b[0],b[1]);if(!ballHit(p[0],p[1],b[2]))continue;const nx=vH.x,ny=vH.y,cy=vMid(u),rx=p[0]-nx*b[2]-u.x,ry=p[1]-ny*b[2]-cy,ax=u.vx-u.w*ry,ay=u.vy+u.w*rx,vn=ax*nx+ay*ny,out=Math.min(vH.d,1.3)*0.7;
      u.x+=nx*out;u.y+=ny*out;if(ny<-0.35)u.gnd=true;if(vn>=0)continue;
      const rn=rx*ny-ry*nx,j=-vn*1.12/(1+rn*rn*K.ii);u.vx+=nx*j;u.vy+=ny*j;u.w+=rn*j*K.ii;
      const tx=-ny,ty=nx,vt=ax*tx+ay*ty,rt=rx*ty-ry*tx,jm=b[3]*mu*(j+0.012),jt=vClamp(-vt/(1+rt*rt*K.ii),-jm,jm);u.vx+=tx*jt;u.vy+=ty*jt;u.w+=rt*jt*K.ii;
      vCrash(u,-vn,p[0]-nx*b[2],p[1]-ny*b[2],b[4]);if(u.dead)return}}
  if(vMid(u)<6){u.y=6+K.oc;if(u.vy<0)u.vy=0}
  if(u.x<K.hl*0.5){u.x=K.hl*0.5;u.vx=Math.max(0,u.vx)}if(u.x>W-K.hl*0.5){u.x=W-K.hl*0.5;u.vx=Math.min(0,u.vx)}
  // brushing through leaves and twigs
  if(sp>0.6&&(frame&1)){const p=vPt(u,(rnd()*2-1)*K.hl,(rnd()*2-1)*K.hh),x=p[0]|0,y=p[1]|0;if(x>1&&y>1&&x<W-1&&y<H-1){const i=(y<<WB)+x,t=type[i];if(t&&mHard[t]<=2&&plIsPart(t)){wake(i);flags[i]|=LOOSE;vx[i]=vClamp(u.vx*0.7,-5,5);vy[i]=vClamp(u.vy*0.5-0.5,-5,5)}}}}
/* how much of the hull is in liquid, 0 to 1 */
function vWet(u){const K=UK[u.kind];let n=0;for(const b of K.wet){const p=vPt(u,b[0],b[1]);if(liquidAt(Math.floor(p[0]),Math.floor(p[1])))n++}return n/K.wet.length}
/* heat and acid. lim is the temperature the craft stands */
function vHeat(u,lim,f){let hot=0;const b=vBox(u);for(let k=0;k<6;k++){const x=Math.round(b[0]+rnd()*(b[1]-b[0])),y=Math.round(b[2]+rnd()*(b[3]-b[2]));if(x<0||y<0||x>=W||y>=H)continue;const j=y*W+x;if(temp[j]>hot)hot=temp[j];if(mAcid[type[j]])uHurt(u,0.25)}if(hot>lim)uHurt(u,Math.min(4,(hot-lim)*(f||0.004)));return hot}
const vEdge=(u,k)=>{const v=u.in[k],p=u['p'+k];u['p'+k]=v;return v&&!p};
/* the miner inside, if one is */
function vRider(u){return u.riderN&&typeof PL!=='undefined'&&PL[u.riderN-1]&&PL[u.riderN-1].u||null}
/* smooth half turn when the craft changes the way it faces: u.fl runs from -1 to 1 */
function vFace(u){if(u.fl===undefined)u.fl=u.dir;u.fl+=(u.dir-u.fl)*0.14;if(Math.abs(u.fl-u.dir)<0.02)u.fl=u.dir}
function vBegin(g,u){g.translate(u.x,vMid(u));g.rotate(u.a);const f=u.fl===undefined?u.dir:u.fl;g.scale(Math.abs(f)<0.1?(f<0?-0.1:0.1):f,1)}
/* ---- lights ---- */
const vDark=(x,y)=>{const xi=vClamp(Math.round(x),0,W-1),yi=vClamp(Math.round(y),0,H-1);if(yi>surfY[xi]+6)return 1;let d=vClamp(0.5-sunH()*1.5,0,1);if(liquidAt(xi,yi))d=Math.max(d,0.6);return d};
/* a search light: soft cone, lights up what it falls on, stops at the first solid */
function vLamp(x,y,a,len,col,pow){if(pow<=0.03)return;const ca=Math.cos(a),sa=Math.sin(a),c=fxRGB(col);let L=len;for(let d=4;d<len;d+=2)if(vSolid(Math.floor(x+ca*d),Math.floor(y+sa*d))){L=d;break}
  fxGlow(x,y,3.4,col,0.85*pow);for(let d=2;d<L;){const r=2.4+d*0.17;fxGlow(x+ca*d,y+sa*d,r,col,0.095*pow*(1-d/len*0.85));d+=r*0.55}
  for(let d=9;d<L+6;d+=13){const f=pow*(1.15-0.75*d/len);fxLight(x+ca*d,y+sa*d,c[0]*f,c[1]*f,c[2]*f)}if(L<len)fxGlow(x+ca*L,y+sa*L,3+L*0.14,col,0.2*pow*(1-L/len*0.6))}
/* ---- torpedoes and bombs ---- */
const vShots=[];
on('wipe',()=>{vShots.length=0;vPings.length=0});
function vFire(o){if(vShots.length<60)vShots.push(Object.assign({t:0,ox:o.x,oy:o.y},o))}
on('step',()=>{for(let k=vShots.length-1;k>=0;k--){const s=vShots[k];s.ox=s.x;s.oy=s.y;s.t++;const wet=liquidAt(Math.floor(s.x),Math.floor(s.y));
  if(s.k==='torp'){if(wet){if(s.t<260){const w=Math.atan2(s.ty-s.y,s.tx-s.x);if(Math.hypot(s.tx-s.x,s.ty-s.y)>9&&!s.past)s.a+=vClamp(vNorm(w-s.a),-0.016,0.016);else s.past=1}const v=Math.min(1.9,0.5+s.t*0.02);s.vx+=(Math.cos(s.a)*v-s.vx)*0.08;s.vy+=(Math.sin(s.a)*v-s.vy)*0.08;
      if(s.t&1)fxP(s.x-Math.cos(s.a)*4,s.y-Math.sin(s.a)*4,(rnd()-0.5)*0.12,-0.05-rnd()*0.1,50+rnd()*70,0.5+rnd()*0.8,'#d8f4ff',{a:0.5,drag:0.02})}
    else{s.vy+=0.03;s.a=Math.atan2(s.vy,s.vx)}}
  else{s.vy+=0.03;s.vx*=0.998;if(wet){s.vx*=0.94;s.vy*=0.94}s.a=Math.atan2(s.vy,s.vx)}
  const n=Math.max(1,Math.ceil(Math.hypot(s.vx,s.vy)));let hit=s.t>1500;
  for(let q=0;q<n&&!hit;q++){s.x+=s.vx/n;s.y+=s.vy/n;const x=Math.floor(s.x),y=Math.floor(s.y);if(x<2||x>=W-2||y>=H-2){vShots.splice(k,1);hit=null;break}if(y<1)continue;if(s.t>6&&(vSolid(x,y)||uAt(s.x,s.y,s.own)))hit=true;if(s.t>6&&!hit)for(const m of npcs)if(m.state!=='dead'&&Math.abs(m.x-s.x)<2&&s.y<m.y+1&&s.y>m.y-m.h){hit=true;break}}
  if(hit===null)continue;if(hit){vShots.splice(k,1);const x=Math.floor(s.x),y=Math.floor(s.y),u=uAt(s.x,s.y,s.own);if(u)uHurt(u,s.pow*14);explode(x,y,s.pow,false);if(wet)for(let q=0;q<40;q++)fxP(s.x,s.y,(rnd()-0.5)*1.2,(rnd()-0.7)*0.9,80+rnd()*90,0.8+rnd()*1.8,'#dff6ff',{a:0.55,drag:0.03})}}});
on('draw',g=>{for(const s of vShots){g.save();g.translate(s.ox+(s.x-s.ox)*RA,s.oy+(s.y-s.oy)*RA);g.rotate(s.a);
  if(s.k==='torp'){vRR(g,-4,-1,7.4,2,1);vInk(g,vGrad(g,'torp',0,-1,0,1,0,'#dfe5e8',0.5,'#8d99a2',1,'#46505a'),'#20262c',0.2);g.fillStyle='#d2492e';g.beginPath();g.arc(3.2,0,1,-1.57,1.57);g.fill();g.fillStyle='#39434c';vPoly(g,-4,0,-5.4,-1.7,-3,-1);g.fill();vPoly(g,-4,0,-5.4,1.7,-3,1);g.fill();
    fxGlow(s.x-Math.cos(s.a)*4.6,s.y-Math.sin(s.a)*4.6,2.4,'#8fe0ff',0.5)}
  else{g.beginPath();g.ellipse(0.3,0,3.1,1.35,0,0,6.2832);vInk(g,vGrad(g,'bomb',0,-1.3,0,1.3,0,'#7f8b6a',0.5,'#525c42',1,'#2c3223'),'#1b1f16',0.2);g.fillStyle='#e8b13a';g.fillRect(1.3,-1.18,0.6,2.36);g.fillStyle='#3a4230';vPoly(g,-2.2,0,-4.4,-1.7,-3.6,0,-4.4,1.7);g.fill()}
  g.restore()}});
/* ---- a small line of instruments under the craft you drive ---- */
on('hud',c=>{const u=ctrlU;if(!u||u.dead)return;const K=UK[u.kind];if(!K.info)return;const b=uBox(u),t=K.info(u),w=K.warn?K.warn(u):'';c.save();c.font=`600 ${Math.max(9,SCX*2.9)}px -apple-system,system-ui,sans-serif`;c.textAlign='center';const x=u.x*SCX,y=(b[3]+6)*SCY;
  c.fillStyle='rgba(0,0,0,.6)';c.fillText(t,x+1,y+1);c.fillStyle='#d6d6d6';c.fillText(t,x,y);if(w){c.fillStyle='rgba(0,0,0,.6)';c.fillText(w,x+1,y+SCY*3.6+1);c.fillStyle='#ff7a5a';c.fillText(w,x,y+SCY*3.6)}c.restore()});
const vKmh=v=>Math.round(v*HZ*0.5*3.6/2);

/* ================= Submarine ================= */
const vPings=[];
/* one pulse: 240 rays go out, every edge between open space and rock is remembered and lights up as the ring gets there */
function vSonar(u){const x0=u.x,y0=vMid(u),R=330,pts=[];for(let k=0;k<260;k++){const a=k/260*6.2832,ca=Math.cos(a),sa=Math.sin(a);let was=false,n=0;for(let d=12;d<R;d++){const x=Math.floor(x0+ca*d),y=Math.floor(y0+sa*d);if(x<1||y<1||x>=W-1||y>=H-1)break;const now=vSolid(x,y);if(now!==was){pts.push([d,x+0.5,y+0.5,n===0?0:1]);was=now;if(++n>5)break}}}
  pts.sort((a,b)=>a[0]-b[0]);const who=[];for(const o of units)if(o!==u&&!o.riding){const d=Math.hypot(o.x-x0,o.y-y0);if(d<R)who.push([d,o])}for(const m of npcs){if(m.state==='dead')continue;const d=Math.hypot(m.x-x0,m.y-y0);if(d<R)who.push([d,m])}
  vPings.push({x:x0,y:y0,r:8,R,pts,k:0,who,t:0});vSnd('sonar',u)}
on('step',()=>{for(let i=vPings.length-1;i>=0;i--){const p=vPings[i];p.t++;if(p.r<p.R){p.r+=2.4;while(p.k<p.pts.length&&p.pts[p.k][0]<=p.r){const q=p.pts[p.k++];fxP(q[1],q[2],0,0,q[3]?380:240,q[3]?1.5:1.1,q[3]?'#5cf2c0':'#49b7e6',{add:true,a:q[3]?0.9:0.6})}}else if(p.t>560)vPings.splice(i,1)}});
on('draw',g=>{for(const p of vPings){if(p.r<p.R){const f=1-p.r/p.R;g.lineWidth=1.1;g.strokeStyle=`rgba(120,235,255,${0.55*f})`;vCi(g,p.x,p.y,p.r);g.stroke();g.lineWidth=5;g.strokeStyle=`rgba(90,200,255,${0.16*f})`;g.stroke();for(let k=0;k<26;k++){const a=k/26*6.2832;fxGlow(p.x+Math.cos(a)*p.r,p.y+Math.sin(a)*p.r,3,'#4fc6f0',0.16*f)}}
  for(const [d,o] of p.who){if(p.r<d||o.dead||o.state==='dead')continue;const age=p.t-(d-8)/2.4;if(age>420)continue;const h=o.kind?uH(o):o.h,w=o.kind?(uBox(o)[1]-uBox(o)[0])*0.5:3,cx=o.x,cy=o.y-h*0.5,r=Math.max(w,h*0.5)+3,al=Math.min(1,(420-age)/120);g.strokeStyle=`rgba(255,190,90,${0.9*al})`;g.lineWidth=0.7;for(let k=0;k<4;k++){const a=k*1.5708+0.785;g.beginPath();g.arc(cx,cy,r,a-0.35,a+0.35);g.stroke()}fxGlow(cx,cy,r*0.8,'#ffb14a',0.14*al)}}});
const subLampAt=u=>vPt(u,15.5,7);
defUnit('sub',{name:'Submarine',team:0,seat:true,tool:true,hp:620,h:18,oc:7.5,hl:23,hh:10.5,ii:0.0052,hard:1.5,dmg:50,boom:5,knock:1,
  hull:[[-15,0,5.2,0.5],[-6,0.4,6.4,0.5],[4,0.4,6.6,0.5],[15,0,6.2,0.5],[1,-9.5,2.4,0.4]],wet:[[-19,0],[-12,-5],[-12,5],[-4,-5.5],[-4,5.5],[4,-5.5],[4,5.5],[12,-5],[12,5],[19,0]],
  help:'You are steering the submarine: A and D for the screw, W fills the tanks with air to rise, S floods them to dive. The searchlight follows the pointer, hold the mouse button for torpedoes, F sends a sonar ping that shows caves and creatures. Too deep and the hull gives way. Esc gets out.',
  box:vBox,make(u){u.a=0;u.w=0;u.bal=1.2;u.rot=0;u.thr=0;u.la=u.dir>0?0.3:Math.PI-0.3;u.tcd=0;u.pcd=0;u.dep=0;u.pl=0;u.fl=u.dir},
  info:u=>u.wet<0.2?'Aground':`${Math.round(u.dep*0.5)} m deep · ${vKmh(Math.hypot(u.vx,u.vy))} km/h`,warn:u=>u.dep>345?'HULL IS CRUSHING, GO UP':u.dep>285?'Very deep: hull is creaking':'',
  step(u){const I=u.in,ctl=u.ctl,wet=u.wet=vWet(u),g=0.03;vFace(u);u.mu=1;const go=ctl?(I.r?1:0)-(I.l?1:0):0;if(go&&go!==u.dir&&wet>0.3)u.dir=go;
    const up=ctl&&I.u,dn=ctl&&I.d,tb=!ctl?1.3:up?1.75:dn?0.35:1;const ob=u.bal;u.bal+=(tb-u.bal)*0.02;
    if(wet>0.3&&Math.abs(u.bal-ob)>0.003&&(frame&1)&&Math.abs(tb-u.bal)>0.12){const p=vPt(u,(rnd()*2-1)*12,dn?-6.5:6.5);fxP(p[0],p[1],(rnd()-0.5)*0.2,(dn?-0.25:0.12)-rnd()*0.15,70+rnd()*90,0.5+rnd()*1.1,'#dff6ff',{a:0.55,g:-0.002,drag:0.02})}
    u.vy+=g-g*u.bal*Math.min(1,wet*1.12);
    if(wet>0){const c=Math.cos(u.a),s=Math.sin(u.a),al=u.vx*c+u.vy*s,ac=-u.vx*s+u.vy*c,na=al*(1-0.011*wet),nc=ac*(1-(up||dn?0.03:0.055)*wet);u.vx=na*c-nc*s;u.vy=na*s+nc*c;
      const th=vPt(u,-22,0),bite=liquidAt(Math.floor(th[0]),Math.floor(th[1]))?1:0.15;u.thr+=(go-u.thr)*0.05;u.vx+=c*u.thr*0.0165*bite;u.vy+=s*u.thr*0.0165*bite;
      const sp=Math.abs(al),pt=((dn?1:up?-1:0)*0.3*Math.min(1,0.45+sp)+vClamp(u.vy*0.14,-0.12,0.12))*u.dir;u.w+=(pt-u.a)*0.0011*wet;u.w*=1-0.055*wet;
      if(Math.abs(u.thr)>0.3&&(frame&1)){const p=vPt(u,-25,(rnd()*2-1)*3);fxP(p[0],p[1],-u.dir*(0.3+rnd()*0.4),(rnd()-0.5)*0.15,40+rnd()*60,0.5+rnd()*0.9,'#cfeefb',{a:0.4,drag:0.03,g:-0.001});const x=Math.floor(p[0]),y=Math.floor(p[1]);if(liquidAt(x,y)){const i=y*W+x;wake(i);vx[i]=vClamp(vx[i]-u.dir*0.8,-4,4)}}
      if(wet<0.9&&Math.hypot(u.vx,u.vy)>0.5)for(let q=0;q<2;q++){const p=vPt(u,20*rnd(),-2+rnd()*4);fxP(p[0],p[1],u.vx*0.5+(rnd()-0.5)*0.5,-0.3-rnd()*0.5,40+rnd()*40,0.5+rnd()*0.7,'#e6f7ff',{g:0.014,a:0.7,streak:1.5})}}
    else u.thr*=0.97;
    u.rot+=u.thr*0.35;u.pl+=((dn?0.5:up?-0.5:0)-u.pl)*0.08;
    if((frame+u.uid)%24===0){let d=0;const x=vClamp(Math.round(u.x),1,W-2);for(let y=Math.floor(vMid(u));y>0&&d<900;y--){if(mState[type[y*W+x]]!==LIQUID&&d>8)break;d++}u.dep=wet>0.2?d:0;if(u.dep>285&&ctl){vSnd('creak',u,vClamp((u.dep-285)/80,0.2,1))}if(u.dep>345)uHurt(u,(u.dep-345)*0.3+3)}
    if(u.tcd>0)u.tcd--;if(u.pcd>0)u.pcd--;
    if(ctl){const lp=subLampAt(u),w=Math.atan2(I.ay-lp[1],I.ax-lp[0]);u.la+=vClamp(vNorm(w-u.la),-0.09,0.09);
      if(I.fire&&u.tcd<=0){u.tcd=75;const p=vPt(u,21,3.6),a=u.dir>0?u.a:u.a+Math.PI,w2=a+vClamp(vNorm(Math.atan2(I.ay-p[1],I.ax-p[0])-a),-0.5,0.5);vFire({k:'torp',x:p[0],y:p[1],vx:u.vx+Math.cos(w2)*0.8,vy:u.vy+Math.sin(w2)*0.8,a:w2,tx:I.ax,ty:I.ay,own:u.uid,pow:7});u.vx-=Math.cos(a)*0.12;vSnd('torpedo',u);for(let q=0;q<14;q++)fxP(p[0],p[1],Math.cos(a)*rnd()*0.6,Math.sin(a)*0.4+(rnd()-0.5)*0.3,50+rnd()*60,0.6+rnd(),'#dff6ff',{a:0.6,drag:0.03})}
      if(vEdge(u,'f')&&u.pcd<=0){u.pcd=200;vSonar(u)}vHum(u,'sub',0.25+Math.abs(u.thr)*0.5,0.7+Math.abs(u.thr)*0.5)}
    vRoll(u);if(!u.dead)vHeat(u,420)},
  draw(g,u){const on=u.ctl,wet=u.wet||0,lp=subLampAt(u);g.save();vBegin(g,u);
    // screw and tail
    const pr=Math.abs(Math.cos(u.rot))*4.6;g.fillStyle='#b98a3c';g.beginPath();g.ellipse(-24,-pr*0.5,0.75,pr*0.55+0.3,0.12,0,6.2832);g.fill();g.beginPath();g.ellipse(-24,pr*0.5,0.75,pr*0.55+0.3,-0.12,0,6.2832);g.fill();g.fillStyle='#e0b562';vCi(g,-24.2,0,0.9);g.fill();
    vPoly(g,-15,-4,-21.5,-9,-24,-9,-21,-1);vInk(g,vGrad(g,'sFin',0,-9,0,0,0,'#c9553a',1,'#7d2c1e'),'#3c1610',0.3);vPoly(g,-15,4,-21.5,8.6,-24,8.6,-21,1);vInk(g,vGrad(g,'sFin2',0,0,0,9,0,'#8b3424',1,'#54190f'),'#2e0f0a',0.3);
    // sail
    g.beginPath();g.moveTo(-6,-5.5);g.lineTo(-4.4,-11.6);g.quadraticCurveTo(-4.2,-12.6,-3,-12.6);g.lineTo(4,-12.6);g.quadraticCurveTo(6,-12.4,6.6,-10.6);g.lineTo(8.6,-5.5);g.closePath();vInk(g,vGrad(g,'sSail',-6,0,8,0,0,'#7f8e99',0.4,'#dfe6e9',1,'#97a5ae'),'#2f3a43',0.35);
    g.fillStyle='#b8452f';g.fillRect(-4.7,-10.4,11,1.1);g.strokeStyle='#4a5863';g.lineWidth=0.7;vPoly(g,0,-12.6,0,-17.4,2,-17.4);g.stroke();g.lineWidth=0.35;vPoly(g,-2.6,-12.6,-3.2,-18.6);g.stroke();
    // hull
    const hull=()=>{g.beginPath();g.moveTo(-22,0);g.bezierCurveTo(-20,-4.6,-14,-7,-6,-7.1);g.lineTo(10,-7.1);g.bezierCurveTo(18.5,-7,23.6,-3.6,23.6,0);g.bezierCurveTo(23.6,3.8,18.5,7.2,10,7.3);g.lineTo(-6,7.3);g.bezierCurveTo(-14,7.2,-20,4.6,-22,0);g.closePath()};
    hull();vInk(g,vGrad(g,'sHull',0,-7.2,0,7.4,0,'#fbfdfd',0.22,'#dde5e8',0.55,'#a5b3bc',0.66,'#7b8a95',0.67,'#a63f2b',0.8,'#7f2d1e',1,'#43140c'),'#26303a',0.4);
    g.strokeStyle='rgba(20,32,44,.28)';g.lineWidth=0.25;for(const x of [-14,-7.5,9.8]){vPoly(g,x,-6.6,x,6.8);g.stroke()}g.fillStyle='rgba(30,40,52,.45)';for(let x=-18;x<10;x+=1.5){vCi(g,x,-5.2+(x<-13?(-13-x)*0.25:0),0.17);g.fill()}
    g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=0.5;g.beginPath();g.moveTo(-13,-6);g.quadraticCurveTo(-6,-6.6,8,-6.5);g.stroke();
    // vents, portholes
    g.fillStyle='#33404a';for(let k=0;k<4;k++)g.fillRect(-13.2+k*1.3,3.1,0.8,1.2);
    for(const x of [-11,-5.6,-0.2,5.2]){vCi(g,x,-1.2,1.75);vInk(g,'#54626d');vCi(g,x,-1.2,1.25);vInk(g,on?'#ffe2a0':'#28465a');g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=0.22;g.beginPath();g.arc(x,-1.2,0.85,3.4,4.6);g.stroke()}
    // glass nose
    g.beginPath();g.ellipse(16.4,-0.6,6,5.2,0,0,6.2832);vInk(g,'#53626e');g.save();g.beginPath();g.ellipse(16.6,-0.6,5.3,4.5,0,0,6.2832);g.clip();g.fillStyle=vGrad(g,on?'sGl1':'sGl0',12,-5,21,5,0,on?'#bff0f6':'#5b8596',0.5,on?'#4fa9bd':'#2d5262',1,on?'#1d5468':'#152b37');g.fillRect(10,-7,13,13);if(on){vCrew(g,15.2,-0.8,1.15);g.fillStyle='#27333c';g.fillRect(17.2,1.6,3.6,3)}g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.ellipse(18,-3.2,2.4,0.8,0.5,0,6.2832);g.fill();g.restore();
    g.strokeStyle='#66767f';g.lineWidth=0.45;g.beginPath();g.ellipse(16.6,-0.6,1.9,4.6,0,0,6.2832);g.stroke();
    // torpedo tube, planes, light bracket
    vCi(g,20.6,3.7,1.15);vInk(g,'#1c232a','#6b3022',0.35);g.save();g.translate(7,2.6);g.rotate(u.pl);vRR(g,-4,-0.75,7.4,1.5,0.75);vInk(g,vGrad(g,'sPl',0,-0.8,0,0.8,0,'#e06a4a',1,'#8b3322'),'#3c1610',0.25);g.restore();
    g.strokeStyle='#39444d';g.lineWidth=0.9;vPoly(g,14,5.6,15.5,7);g.stroke();g.restore();
    g.save();g.translate(lp[0],lp[1]);g.rotate(u.la);vRR(g,-1.4,-1.35,2.7,2.7,0.6);vInk(g,'#4b5760','#1e262d',0.25);g.fillStyle=on?'#fff6d6':'#8b98a0';g.fillRect(1.1,-1.1,0.55,2.2);g.restore();
    const dk=Math.max(0.35,vDark(u.x,vMid(u)));if(on){vLamp(lp[0]+Math.cos(u.la)*1.6,lp[1]+Math.sin(u.la)*1.6,u.la,150,'#dff3ff',dk);for(const x of [-11,-5.6,-0.2,5.2]){const p=vPt(u,x,-1.2);fxGlow(p[0],p[1],2.4,'#ffd27a',0.35*dk)}}
    const p=vPt(u,-3.2,-18.8);if(((frame>>5)+u.uid)%4===0||safeMode)fxGlow(p[0],p[1],1.8,wet>0.2?'#ff5a4a':'#59ff8a',0.7);if(on&&dk>0.5)fxLight(u.x,vMid(u),0.35,0.42,0.45)}});

/* ================= Mole machine ================= */
const MOLE={F:8,R:6.6,cut:7.8};
/* chews a disc of ground. Returns how much of it is still standing, 0 to 1 */
function moleCut(u,cx,cy,r,pow){const r2=r*r,by=vRider(u)||u,x0=Math.floor(cx-r),x1=Math.ceil(cx+r),y0=Math.floor(cy-r),y1=Math.ceil(cy+r);let left=0,all=0,hard=0;
  for(let y=y0;y<=y1;y++){if(y<1||y>=H-1)continue;for(let x=x0;x<=x1;x++){const dx=x+0.5-cx,dy=y+0.5-cy;if(dx*dx+dy*dy>r2)continue;all++;if(x<1||x>=W-1){left+=2;continue}const i=(y<<WB)+x,t=type[i];if(t===0)continue;const st=mState[t];if(st===LIQUID||st===GAS||st===FIRE)continue;
    const p=digChance(t);if(p<0){left+=3;if(rnd()<0.02)fxSparks(x,y,3,'#fff0b0',1);continue}
    if(!(st===POWDER||(flags[i]&LOOSE))&&p<1&&rnd()>p*pow*0.9){left++;hard++;continue}
    if(mVeh[t])vHole(i);wake(i);if(temp[i]>600)u.heat=Math.min(1.2,u.heat+0.0006);type[i]=0;flags[i]=0;life[i]=0;aux[i]=0;store[i]=0;vx[i]=0;vy[i]=0;elec[i]=0;pil[i]=0;vAtt[i]=0;
    u.got.set(t,(u.got.get(t)||0)+1);if(rnd()<0.05){const c=M[t].rgb;fxP(x,y,-Math.cos(u.h)*0.4+(rnd()-0.5)*0.7,-Math.sin(u.h)*0.4-rnd()*0.5,40+rnd()*50,0.6+rnd()*0.7,'#'+((1<<24)|(c[0]<<16)|(c[1]<<8)|c[2]).toString(16).slice(1),{g:0.015,hit:true})}}}
  if(hard){u.heat=Math.min(1.2,u.heat+Math.min(0.0016,hard*0.000022));if(rnd()<0.3)fxSparks(cx+Math.cos(u.h)*r*0.7,cy+Math.sin(u.h)*r*0.7,2,'#ffcf6a',0.9)}return all?left/all:0}
/* held when rock is close on both sides, or on one side with the drill against more rock */
function moleGrip(u){const c=Math.cos(u.h),s=Math.sin(u.h),y=vMid(u);let a=false,b=false;for(const k of [MOLE.F,0,-MOLE.F]){const x0=u.x+c*k,y0=y+s*k;for(let d=6;d<=9.6;d+=1.2){if(!a&&vSolid(Math.floor(x0-s*d),Math.floor(y0+c*d)))a=true;if(!b&&vSolid(Math.floor(x0+s*d),Math.floor(y0-c*d)))b=true}}if(a&&b)return true;if(!a&&!b)return false;for(const k of [20,22,24])for(const q of [-0.18,0,0.18])if(vSolid(Math.floor(u.x+Math.cos(u.h+q)*k),Math.floor(y+Math.sin(u.h+q)*k)))return true;return false}
defUnit('mole',{name:'Mole machine',team:0,seat:true,tool:true,hp:900,h:14,oc:6.7,hl:19,hh:7,ii:0.009,hard:2.4,dmg:45,boom:5,knock:0.5,hull:[[MOLE.F,0,MOLE.R,1],[0,0,MOLE.R-0.3,1],[-MOLE.F,0,MOLE.R,1]],
  help:'You are driving the mole machine: A and D roll along, hold the mouse button to drill towards the pointer in any direction, or steer the drill with W, A, S and D. Tracks on every side let it climb its own tunnels. Hard rock and lava heat the drill up, water and rest cool it. Esc gets out.',
  box:vBox,make(u){u.h=u.dir>0?0:Math.PI;u.a=0;u.w=0;u.heat=0;u.ds=0;u.dr=0;u.ha=0;u.got=new Map();u.stk=0;u.tr=0;u.fl=u.dir;u.gr=0},
  info:u=>`Drill ${Math.round(40+u.heat*860)} °C · ${Math.round(Math.max(0,vMid(u)-surfY[vClamp(Math.round(u.x),0,W-1)])*0.5)} m down`,warn:u=>u.heat>=1?'DRILL OVERHEATED':u.heat>0.75?'Drill is running hot':'',
  step(u){if(!(u.got instanceof Map))u.got=new Map();const I=u.in,ctl=u.ctl,cy=vMid(u);vFace(u);const kx=ctl?(I.r?1:0)-(I.l?1:0):0,ky=ctl?(I.d?1:0)-(I.u?1:0):0;
    const grip=moleGrip(u);u.gr+=((grip?1:0)-u.gr)*0.1;let dig=false,want=u.h,go=false;
    if(ctl&&I.fire&&Math.hypot(I.ax-u.x,I.ay-cy)>12){dig=true;go=true;want=Math.atan2(I.ay-cy,I.ax-u.x)}else if(ky||(kx&&(grip||u.stk>14))){dig=true;go=true;want=Math.atan2(ky,kx)}else if(kx){go=true;want=kx>0?0:Math.PI}
    if(go&&Math.abs(vNorm(want-u.h))>1.95){u.h=vNorm(u.h+Math.PI);u.stk=0}
    if(!dig&&go&&u.gnd&&Math.abs(u.vx)<0.1)u.stk++;else if(!go||(!dig&&Math.abs(u.vx)>0.2))u.stk=0;
    const hot=u.heat>=1;if(hot)u.hotT=160;if(u.hotT>0)u.hotT--;const pow=u.hotT>0?0.22:1;
    u.ds+=((dig?1:0)-u.ds)*0.04;u.dr+=u.ds*0.05*pow;const rel=go?vClamp(vNorm(want-u.h),-0.6,0.6):0;u.ha+=(rel-u.ha)*0.09;
    const c=Math.cos(u.h),s=Math.sin(u.h);let left=0;
    if(dig&&u.ds>0.4){const ha=u.h+u.ha,upx=Math.sin(u.a),upy=-Math.cos(u.a);left=moleCut(u,u.x+Math.cos(ha)*11+upx*1.05,cy+Math.sin(ha)*11+upy*1.05,MOLE.cut,pow);if((frame&1)===0)moleCut(u,u.x+Math.cos(ha)*18.5,cy+Math.sin(ha)*18.5,3.2,pow);if((frame&3)===0){moleCut(u,u.x+upx*0.7,cy+upy*0.7,7.1,pow*0.5);moleCut(u,u.x-c*8+upx*0.7,cy-s*8+upy*0.7,7.1,pow*0.5)}
      if(rnd()<0.35+left)fxDust(u.x+Math.cos(ha)*17,cy+Math.sin(ha)*17,1,'#a08c70',0.35);if((frame%5)===0&&u.lastGot){const p=vPt(u,-17,3);fxP(p[0],p[1],-c*0.5+(rnd()-0.5)*0.4,-s*0.5-rnd()*0.3,60,0.8,'#8a765c',{g:0.02,hit:true})}shake(0.12*u.ds)}
    // along the tunnel, or falling
    const held=grip&&(dig||!u.gnd||Math.abs(s)>0.35),base=dig?0.36:0.6,v=go?base*pow*Math.max(0,1-left*1.9):0;
    if(held){u.vx+=(c*v-u.vx)*0.2;u.vy+=(s*v-u.vy)*0.2;u.w=vClamp(vNorm(want-u.h)*(go?1:0),-1,1)*0.024*Math.min(1,v*3)}
    else{u.vy+=0.06;if(u.gnd&&go){const al=u.vx*c+u.vy*s,f=(v-al)*0.12;u.vx+=c*f;u.vy+=s*f;if(dig)u.w+=(vClamp(vNorm(want-u.h),-1,1)*0.02-u.w)*0.3}else if(u.gnd)u.vx*=0.9;u.w*=0.94}
    u.mu=go||held?0.02:0.8;const h0=u.h-u.a;vRoll(u);if(u.dead)return;u.h=vNorm(u.a+h0);
    // which side is up follows the heading, with some slack when it points straight up or down
    const nd=Math.cos(u.h)>0.12?1:Math.cos(u.h)<-0.12?-1:u.dir;u.dir=nd;u.a=vNorm(nd>0?u.h:u.h-Math.PI);
    u.tr+=(u.vx*Math.cos(u.h)+u.vy*Math.sin(u.h));
    const wet=liquidAt(Math.floor(u.x+c*12),Math.floor(cy+s*12)),lava=vHeat(u,1e9);if(lava>500)u.heat=Math.min(1.2,u.heat+Math.min(0.003,(lava-400)*2.2e-6));u.heat=Math.max(0,u.heat-(wet&&lava<200?0.004:dig?0.00012:0.0009));if(u.heat>=1.05&&(frame&7)===0)uHurt(u,2+(lava>900?3:0));if(wet&&u.heat>0.4&&lava<200&&rnd()<0.3)fxP(u.x+c*16,cy+s*16,(rnd()-0.5)*0.3,-0.4,70,1.6,'#e8eef0',{a:0.4,grow:0.03});
    if((frame+u.uid)%15===0){u.lastGot=u.got.size>0;if(u.got.size){const r=vRider(u);for(const [t,n] of u.got){if(ctl)minedTally.set(t,(minedTally.get(t)||0)+n);hook('mined',M[t].name,n,u.x,cy,r||u)}u.got.clear();if(ctl)say(digText())}}
    if(ctl){vHum(u,'engine',0.35+Math.abs(v)*0.4,0.7+Math.abs(v));if(u.ds>0.2)vHum(u,'drill',u.ds*(left>0.05?0.9:0.55),0.7+u.ds*0.5-left*0.3)}
    if(ctl&&(frame%9)===0){const p=vPt(u,-16.5,-6);fxP(p[0],p[1],-c*0.12,-0.22-rnd()*0.1,90+rnd()*60,0.9,'#4b4846',{a:0.4,grow:0.03,drag:0.02})}},
  draw(g,u){const on=u.ctl;g.save();vBegin(g,u);const ex=u.gr*0.7,sh=on?Math.sin(frame*1.3)*0.06+(u.ds>0.3?(rnd()-0.5)*0.25*u.ds:0):0;g.translate(0,sh);
    const track=(y,x0,x1,up)=>{vRR(g,x0,y-1.9,x1-x0,3.8,1.9);vInk(g,vGrad(g,'mTr'+up,0,y-2,0,y+2,0,'#4a4f55',0.5,'#24282c',1,'#121416'),'#0c0d0f',0.3);g.save();g.clip();g.strokeStyle='#6c737b';g.lineWidth=0.55;const o=((u.tr*(up?-1:1))%1.7+1.7)%1.7;for(let x=x0-2+o;x<x1+2;x+=1.7){vPoly(g,x,y-2,x,y-1.15);g.stroke()}for(let x=x0-2+1.7-o;x<x1+2;x+=1.7){vPoly(g,x,y+1.15,x,y+2);g.stroke()}g.restore();
      for(let x=x0+2;x<=x1-1.6;x+=(x1-x0-4)/4){vCi(g,x,y,1.15);vInk(g,'#7d868f','#1c2024',0.25);g.strokeStyle='#30363c';g.lineWidth=0.35;const a=u.tr*(up?-0.8:0.8);vPoly(g,x-Math.cos(a)*0.9,y-Math.sin(a)*0.9,x+Math.cos(a)*0.9,y+Math.sin(a)*0.9);g.stroke()}};
    track(-4.7-ex,-13.5,7,1);
    // exhausts
    g.strokeStyle='#3b4046';g.lineWidth=1.5;vPoly(g,-13,-3.5,-15.6,-6.6);g.stroke();g.strokeStyle='#8c949c';g.lineWidth=0.5;vPoly(g,-13.3,-4,-15.6,-6.7);g.stroke();
    // body
    g.beginPath();g.moveTo(-17,-1.6);g.quadraticCurveTo(-16.8,-4.6,-13.6,-4.7);g.lineTo(5,-5.2);g.lineTo(10.6,-4.6);g.lineTo(12.6,-3.4);g.lineTo(12.6,4.4);g.lineTo(-15,4.4);g.quadraticCurveTo(-17,4,-17,1.6);g.closePath();vInk(g,vGrad(g,'mBody',0,-5.2,0,4.6,0,'#ffd768',0.3,'#f0ae2c',0.7,'#c67e16',1,'#7d4a0a'),'#3b2505',0.4);
    g.save();g.clip();g.fillStyle='#26221c';g.fillRect(9,-6,3.6,12);g.fillStyle='#f4b631';for(let k=-3;k<4;k++){vPoly(g,9,k*2.8,12.6,k*2.8-2.4,12.6,k*2.8-1,9,k*2.8+1.4);g.fill()}g.restore();
    g.strokeStyle='rgba(60,34,4,.45)';g.lineWidth=0.28;for(const x of [-12,-4.6,2]){vPoly(g,x,-4.8,x,2.8);g.stroke()}g.strokeStyle='rgba(255,246,206,.8)';g.lineWidth=0.4;vPoly(g,-13.4,-4.2,4.9,-4.7);g.stroke();
    g.fillStyle='#3a2a12';for(let k=0;k<5;k++)g.fillRect(-11+k*1.2,-2.8,0.7,3.2);g.fillStyle='rgba(60,34,4,.6)';for(const x of [-15.4,-12.7,-3.9,1.3])for(const y of [-3.4,1.9]){vCi(g,x,y,0.24);g.fill()}
    // cab
    vPoly(g,2.7,-4.4,7.3,-4.2,8.4,-0.6,2.7,-0.4);vInk(g,vGrad(g,on?'mGl1':'mGl0',3,-4,8,0,0,on?'#d9f6ef':'#5f7c80',0.5,on?'#6cc1c0':'#38555b',1,on?'#25636c':'#1a2c31'),'#3b2505',0.5);if(on){g.save();g.clip();vCrew(g,5,-2,0.95);g.restore()}g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=0.3;vPoly(g,3.5,-3.6,4.8,-1.2);g.stroke();
    track(4.8+ex*0.3,-16,12,0);
    // drill head
    g.save();g.translate(12,0);g.rotate(u.ha*(u.fl<0?-1:1));vRR(g,-0.6,-5.6,2.6,11.2,0.9);vInk(g,vGrad(g,'mCol',0,-5.6,0,5.6,0,'#a4adb5',0.4,'#6a737c',1,'#2b3036'),'#15181b',0.3);
    g.beginPath();g.moveTo(1.8,-6.8);g.quadraticCurveTo(6,-5.4,10.6,0);g.quadraticCurveTo(6,5.4,1.8,6.8);g.closePath();vInk(g,vGrad(g,'mCone',0,-6.8,0,6.8,0,'#8b949c',0.28,'#eef2f4',0.5,'#a9b2ba',0.8,'#525b64',1,'#23282d'),'#181c20',0.35);g.save();g.clip();
    for(let k=0;k<6;k++){const p=((k/6+u.dr)%1+1)%1,x=1.6+p*9,h=6.9*(1-p*0.98);g.strokeStyle='rgba(18,22,26,.8)';g.lineWidth=0.9;g.beginPath();g.moveTo(x-0.9,-h);g.quadraticCurveTo(x+1.7,0,x+0.7,h);g.stroke();g.strokeStyle='rgba(255,255,255,.65)';g.lineWidth=0.35;g.beginPath();g.moveTo(x-0.35,-h);g.quadraticCurveTo(x+2.3,0,x+1.3,h);g.stroke()}
    if(u.heat>0.15){g.globalAlpha=Math.min(0.75,u.heat*0.8);g.fillStyle=vGrad(g,'mHot',2,0,10,0,0,'rgba(255,90,20,.25)',0.6,'#ff7a1e',1,'#ffe08a');g.fillRect(0,-7,12,14);g.globalAlpha=1}g.restore();
    g.fillStyle='#e9eef1';for(let k=0;k<5;k++){const y=-5.6+k*2.8;vPoly(g,1.6,y-0.7,3.2,y,1.6,y+0.7);g.fill()}g.restore();
    // lamps
    for(const y of [-5.1,3.1]){vCi(g,11,y,0.95);vInk(g,on?'#fff3c4':'#a29d8c','#3b2505',0.35)}g.restore();
    const dk=vDark(u.x,vMid(u)),ha=u.h+u.ha;if(on){const p=vPt(u,11.6,-5.1),q=vPt(u,11.6,3.1);vLamp(p[0],p[1],ha-0.08*u.dir,95,'#ffe9b0',Math.max(0.3,dk));fxGlow(q[0],q[1],2.6,'#ffe9b0',0.7);if(dk>0.4)fxLight(u.x,vMid(u),0.5,0.45,0.34)}
    if(u.heat>0.3){const p=[u.x+Math.cos(ha)*17,vMid(u)+Math.sin(ha)*17];fxGlow(p[0],p[1],9,'#ff6a1a',0.4*u.heat);fxLight(p[0],p[1],0.9*u.heat,0.35*u.heat,0.1*u.heat)}}});

/* ================= Helicopter ================= */
/* the wind under the rotor: throws up loose powder, water spray and smoke */
function heliWash(u,cy){if((frame+u.uid)&1||u.rpm<0.35)return;for(let k=0;k<5;k++){const dx=(rnd()*2-1)*19,x=Math.round(u.x+dx);if(x<2||x>=W-2)continue;const sg=dx<0?-1:1;
  for(let d=0;d<54;d++){const y=Math.round(cy+4+d);if(y<1)continue;if(y>=H-1)break;const i=(y<<WB)+x,t=type[i];if(t===0)continue;const st=mState[t],f=u.rpm*(1-d/54);
    if(st===GAS||st===FIRE){wake(i);vx[i]=vClamp(vx[i]+sg*0.5*f,-4,4);vy[i]=vClamp(vy[i]+0.5*f,-4,4);continue}
    if(st===POWDER||(flags[i]&LOOSE)){for(let q=0;q<2;q++){const j=i+q*W;if(q&&!(mState[type[j]]===POWDER))break;wake(j);vx[j]=vClamp(vx[j]+sg*(0.4+rnd()*1.3)*f,-4,4);vy[j]=vClamp(vy[j]-rnd()*1.5*f,-4,4)}const c=M[t].rgb;if(rnd()<0.5)fxP(x,y-1,sg*(0.2+rnd()*0.5)*f,-rnd()*0.2*f,60+rnd()*60,1.2+rnd()*1.6,vHex(c),{a:0.3*f,drag:0.02,grow:0.02})}
    else if(st===LIQUID){if(rnd()<f){fxP(x,y-0.5,sg*(0.2+rnd()*0.7)*f,-0.15-rnd()*0.5*f,40+rnd()*40,0.4+rnd()*0.6,'#dff2fb',{g:0.012,a:0.6,streak:1.5});wake(i);vx[i]=vClamp(vx[i]+sg*0.6*f,-3,3)}}
    else if(rnd()<0.12*f)fxDust(x,y-1,1,'#a59a86',0.4*f);break}}}
const vHexC=new Map();function vHex(c){const k=(c[0]<<16)|(c[1]<<8)|c[2];let h=vHexC.get(k);if(!h){h='#'+((1<<24)|k).toString(16).slice(1);vHexC.set(k,h)}return h}
defUnit('heli',{name:'Helicopter',team:0,seat:true,tool:true,hp:420,h:18,oc:9,hl:21,hh:9.5,ii:0.0075,hard:0.95,dmg:75,boom:5,knock:1,
  hull:[[8,0.6,4.6,0.5],[0,0,5,0.5],[-8,-1.4,3.2,0.5],[-17,-3.6,1.4,0.5],[-25,-4.4,1.6,0.5],[-16,-9.8,1,0.2,'rotor'],[16,-9.8,1,0.2,'rotor'],[0,-9.8,1.2,0.2,'rotor'],[8,7.2,1.3,0.7],[-8,7.2,1.3,0.7]],wet:[[8,0],[0,0],[-8,-1],[0,5]],
  help:'You are flying the helicopter: W climbs, S sinks, A and D tilt it to fly sideways, and it hovers by itself when you let go. Aim with the mouse: hold the button for the minigun, F fires rockets. The rotor blows sand, water and smoke about. Keep the blades off the rock. Esc gets out.',
  box:vBox,make(u){u.a=0;u.w=0;u.rpm=0;u.ph=0;u.ga=u.dir>0?0.2:Math.PI-0.2;u.rk=0;u.spin=0;u.fl=u.dir;u.sl=u.ga},
  info:u=>`${vKmh(Math.hypot(u.vx,u.vy))} km/h · ${Math.max(0,Math.round((surfY[vClamp(Math.round(u.x),0,W-1)]-u.y)*0.5))} m up`,warn:u=>u.wet>0.4?'Engine is flooded':u.hp<u.max*0.3?'Badly damaged':'',
  step(u){const I=u.in,ctl=u.ctl,g=0.03,cy=vMid(u),wet=u.wet=vWet(u);vFace(u);const lg=vLeg(u,7,4.6,4.6,0.022,0.13)+vLeg(u,-7,4.6,4.6,0.022,0.13),land=lg>0.3||u.gnd;
    const tr=wet>0.4?0:ctl?1:land?0:0.86;u.rpm+=(tr-u.rpm)*(ctl?0.012:land?0.006:0.02);u.ph+=u.rpm*0.55;
    if(ctl&&Math.abs(I.ax-u.x)>9)u.dir=I.ax>u.x?1:-1;
    const kx=ctl?(I.r?1:0)-(I.l?1:0):0,ca=Math.cos(u.a),sa=Math.sin(u.a);let ta=0,L=0;
    if(u.rpm>0.02){const R=u.rpm*u.rpm;if(ctl){ta=kx?kx*0.36:vClamp(-u.vx*0.32,-0.26,0.26);if(land&&!I.u)ta=0;const co=I.u?0.02+u.vy*0.004:I.d?(land?-0.02:-0.017+Math.max(0,u.vy-0.7)*0.05):land?-0.014:vClamp(u.vy*0.05,-0.02,0.02);L=R*(g+co)/Math.max(0.6,ca)}
      else L=R*1.352*vClamp(g-(land?0.02:0)+vClamp((0.32-u.vy)*-0.04,-0.004,0.03),0,0.06)}
    u.vx+=sa*L;u.vy+=g-ca*L;const dr=wet>0?1-0.05*wet:0.9925;u.vx*=dr;u.vy*=wet>0?dr:0.991;if(!land||L>g*0.9)u.w+=vClamp(vNorm(ta-u.a),-0.5,0.5)*0.0065*Math.max(0.3,u.rpm);u.w*=0.9;
    if(land&&!kx)u.vx*=u.rpm<0.5?0.8:0.94;if(cy<30)u.vy+=0.02;
    if(wet>0.3){u.vy-=0.026*wet;if((frame&15)===0)uHurt(u,1.5);if(rnd()<0.3)fxP(u.x+(rnd()-0.5)*20,cy,0,-0.2,60,1,'#dff6ff',{a:0.5})}
    heliWash(u,cy);
    if(u.cool>0)u.cool-=fireRate;if(u.rk>0)u.rk--;u.spin*=0.96;
    const m=vPt(u,9,5.6),ti=ctl?Math.atan2(I.ay-m[1],I.ax-m[0]):u.dir>0?0.2:Math.PI-0.2;u.ga+=vClamp(vNorm(ti-u.ga),-0.16,0.16);
    if(ctl){if(I.fire){u.spin=Math.min(1,u.spin+0.09);if(u.spin>0.7&&u.cool<=0){u.cool+=URATE[7];if(u.cool<0)u.cool=0;const a=u.ga;uShoot(u,m[0]+Math.cos(a)*7,m[1]+Math.sin(a)*7,a,7);if((frame&3)===0)vSnd('mini',u,0.7);if((frame&1)===0)fxP(m[0],m[1],-u.dir*0.2+(rnd()-0.5)*0.3,-0.3,60,0.55,'#e2b04a',{g:0.02,hit:true,streak:1.2});u.vx-=Math.cos(a)*0.0012}}
      if(I.f&&u.rk<=0){u.rk=34;const p=vPt(u,2,4.8),a=Math.atan2(I.ay-p[1],I.ax-p[0]);uShoot(u,p[0]+Math.cos(a)*7,p[1]+Math.sin(a)*7,a,4);vSnd('rocket',u,0.8);for(let q=0;q<8;q++)fxP(p[0],p[1],-Math.cos(a)*rnd()*0.7,-Math.sin(a)*rnd()*0.7,50+rnd()*50,1.4,'#c9c4bd',{a:0.4,grow:0.03,drag:0.03})}}
    if(u.rpm>0.08)vHum(u,'heli',0.7*u.rpm,0.55+u.rpm*0.45+Math.abs(L-g)*4);
    if(u.hp<u.max*0.4&&rnd()<0.35)fxP(u.x-u.dir*4,cy-7,(rnd()-0.5)*0.2,-0.25,110,1.8,'#2e2b2a',{a:0.45,grow:0.03});
    vRoll(u);if(!u.dead)vHeat(u,430)},
  draw(g,u){const on=u.ctl,lit=on||u.rpm>0.3;const m=vPt(u,9,5.6);g.save();vBegin(g,u);
    // skids
    g.strokeStyle='#59636c';g.lineWidth=0.7;vPoly(g,4.5,3.6,6,8.4);g.stroke();vPoly(g,-4.5,3.2,-6,8.4);g.stroke();g.lineWidth=1.05;g.strokeStyle='#2b3239';g.beginPath();g.moveTo(-10,8.6);g.lineTo(9.4,8.6);g.quadraticCurveTo(11.6,8.5,12.4,6.9);g.stroke();g.lineWidth=0.3;g.strokeStyle='#8b959d';vPoly(g,-9.6,8.25,9.2,8.25);g.stroke();
    // tail
    vPoly(g,-6,-4.6,-25,-5.3,-25.4,-3.7,-7,-0.4);vInk(g,vGrad(g,'hBoom',0,-5.4,0,0,0,'#6d93ad',0.4,'#3b617c',1,'#1d3446'),'#142330',0.35);
    vPoly(g,-22.4,-5,-25.6,-11.4,-28.4,-11.4,-26.4,-4.6,-27.6,-0.8,-25.4,-0.8,-23.4,-3.9);vInk(g,vGrad(g,'hFin',0,-11.4,0,0,0,'#ff9d45',0.5,'#d86a1d',1,'#7b3709'),'#40200a',0.35);
    vPoly(g,-20.4,-4.9,-17,-4.8,-17.8,-5.7,-20.8,-5.7);vInk(g,'#2b4a60','#142330',0.25);
    // mast and engine
    g.fillStyle='#444d55';g.fillRect(-0.7,-10.4,1.4,3.2);vRR(g,-2.2,-9.4,4.4,1.3,0.5);vInk(g,'#6a747d','#20262b',0.25);
    g.beginPath();g.moveTo(-9.6,-5);g.quadraticCurveTo(-9,-8.2,-5.4,-8.3);g.lineTo(1.6,-8.3);g.quadraticCurveTo(4,-8,4.6,-5.6);g.closePath();vInk(g,vGrad(g,'hEng',0,-8.3,0,-5,0,'#87a5ba',0.5,'#4d7088',1,'#294759'),'#142330',0.35);g.fillStyle='#17222b';for(let k=0;k<4;k++)g.fillRect(-1.6+k*1.05,-7.5,0.55,1.6);vRR(g,-11,-7.2,3.4,1.7,0.8);vInk(g,'#3a4148','#14181b',0.3);
    // body
    const body=()=>{g.beginPath();g.moveTo(13.6,1.4);g.bezierCurveTo(13.4,-1.8,9.4,-6.2,4,-6.4);g.lineTo(-5,-6.1);g.quadraticCurveTo(-9,-5.6,-11,-3.6);g.lineTo(-9.4,2.6);g.quadraticCurveTo(-7.6,5,-3.6,5.3);g.lineTo(7.4,5.4);g.quadraticCurveTo(13,5,13.6,1.4);g.closePath()};
    body();vInk(g,vGrad(g,'hBody',0,-6.4,0,5.4,0,'#8fb2c9',0.25,'#4f7b97',0.6,'#2d536c',1,'#142a3a'),'#101d28',0.4);g.save();body();g.clip();g.fillStyle='#f28a2e';vPoly(g,-12,1.2,14,2.6,14,4.1,-12,2.7);g.fill();g.fillStyle='#fff1da';vPoly(g,-12,2.75,14,4.15,14,4.6,-12,3.2);g.fill();g.restore();
    g.strokeStyle='rgba(8,18,26,.5)';g.lineWidth=0.3;vRR(g,-5.6,-5.2,6,8.6,0.8);g.stroke();vRR(g,-4.7,-4.4,4.2,3.4,0.6);vInk(g,vGrad(g,on?'hW1':'hW0',0,-4.4,0,-1,0,on?'#d6f2f5':'#53707e',1,on?'#4d97aa':'#22363f'),'#142330',0.3);g.strokeStyle='#dfe8ec';g.lineWidth=0.4;vPoly(g,-1.6,0.2,-0.2,0.2);g.stroke();
    g.fillStyle='rgba(8,18,26,.45)';for(let k=0;k<7;k++){vCi(g,-10+k*1.45,-4.9+(k<2?0.5:0),0.17);g.fill()}
    // canopy
    g.beginPath();g.moveTo(1.6,-5.9);g.lineTo(4,-5.9);g.bezierCurveTo(8.8,-5.7,12.4,-1.9,12.8,1);g.lineTo(6.4,1);g.lineTo(1.6,-0.6);g.closePath();vInk(g,vGrad(g,on?'hC1':'hC0',3,-6,11,2,0,on?'#e4fbff':'#71909e',0.45,on?'#7cc7d6':'#3e5f6d',1,on?'#286678':'#192d37'),'#101d28',0.45);if(on){g.save();g.clip();vCrew(g,5.4,-2.6,1.2);g.restore()}g.strokeStyle='#27475a';g.lineWidth=0.45;vPoly(g,6.4,-5.4,7,1);g.stroke();g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=0.4;g.beginPath();g.moveTo(8,-4);g.quadraticCurveTo(10.6,-2.4,11.6,-0.4);g.stroke();
    // rocket pod
    vRR(g,-3.6,3.4,8.4,2.9,1.2);vInk(g,vGrad(g,'hPod',0,3.4,0,6.3,0,'#7b858d',0.5,'#454e56',1,'#1f252a'),'#14181b',0.3);g.fillStyle='#0d1013';for(const y of [4.1,5.1])g.fillRect(4,y,0.8,0.6);g.fillStyle='#d2492e';g.fillRect(2.6,3.55,0.5,2.6);
    // tail rotor
    const tp=u.ph*2.3;g.save();g.translate(-27,-6.4);if(u.rpm>0.3){vCi(g,0,0,3.7);g.fillStyle='rgba(205,220,230,.16)';g.fill();g.strokeStyle='rgba(220,232,240,.35)';g.lineWidth=0.25;g.stroke()}g.rotate(tp);g.strokeStyle='rgba(38,46,53,.9)';g.lineWidth=0.65;vPoly(g,-3.6,0,3.6,0);g.stroke();vPoly(g,0,-3.6,0,3.6);g.stroke();g.restore();vCi(g,-27,-6.4,0.6);vInk(g,'#aeb8bf');
    // main rotor
    g.save();g.translate(0,-10.6);g.rotate(vClamp(-u.w*2,-0.06,0.06));if(u.rpm>0.25){g.beginPath();g.ellipse(0,0,23,1.05,0,0,6.2832);g.fillStyle=`rgba(200,215,225,${0.24*u.rpm})`;g.fill()}
    for(let k=0;k<2;k++){const c=Math.cos(u.ph+k*1.5708),l=23*Math.abs(c),dr=(1-u.rpm)*1.4;g.strokeStyle=k?'#3a444c':'#242c33';g.lineWidth=0.75;g.beginPath();g.moveTo(-l,dr*Math.abs(c));g.quadraticCurveTo(-l*0.4,-0.1,0,0);g.quadraticCurveTo(l*0.4,-0.1,l,dr*Math.abs(c));g.stroke();if(l>4){g.strokeStyle='#f0a72c';vPoly(g,l-1.8,dr*Math.abs(c),l,dr*Math.abs(c));g.stroke();vPoly(g,-l+1.8,dr*Math.abs(c),-l,dr*Math.abs(c));g.stroke()}}
    vRR(g,-1.4,-0.9,2.8,1.8,0.7);vInk(g,'#7b868f','#1b2126',0.25);g.restore();g.restore();
    // gun and lamp follow the pointer
    g.save();g.translate(m[0],m[1]);vCi(g,0,-0.4,1.8);vInk(g,'#3a434b','#14181b',0.3);g.rotate(u.ga);const rc=u.flash>0?0.7:0;for(let k=0;k<3;k++){const o=Math.sin(frame*u.spin*0.9+k*2.1)*0.55;g.strokeStyle=k===1?'#5e6871':'#2a3138';g.lineWidth=0.45;vPoly(g,0.6-rc,o,6.6-rc,o);g.stroke()}g.fillStyle='#4b555e';g.fillRect(-1.6-rc,-1,2.8,2);g.fillRect(5.2-rc,-0.8,0.6,1.6);g.restore();
    if(u.flash>0){const x=m[0]+Math.cos(u.ga)*8,y=m[1]+Math.sin(u.ga)*8;fxGlow(x,y,3.4+rnd()*1.6,'#ffd27a',safeMode?0.25:0.85);fxLight(x,y,0.8,0.6,0.25)}
    const dk=vDark(u.x,vMid(u));if(on){const p=vPt(u,11.4,4.2);vLamp(p[0],p[1],u.ga,140,'#eaf4ff',dk);if(dk>0.4)fxLight(u.x,vMid(u),0.3,0.33,0.36)}
    if(lit){const p=vPt(u,-28,-11.2),q=vPt(u,2,5.8);if(safeMode||((frame+u.uid*9)%90)<12)fxGlow(p[0],p[1],2.6,'#ff4a3a',0.9);if(safeMode||((frame+u.uid*9+45)%90)<12)fxGlow(q[0],q[1],2,'#5aff8a',0.8)}}});

/* ================= Plane ================= */
defUnit('plane',{name:'Plane',team:0,seat:true,tool:true,hp:360,h:18,oc:9.6,hl:20,hh:9,ii:0.0085,hard:0.8,dmg:85,boom:5,knock:1,
  hull:[[13,0,3.6,0.4],[5,-1,4.4,0.4],[-5,-0.8,3.4,0.4],[-14,-0.8,2,0.4],[-20,-3,1.6,0.4],[4,-6,1.6,0.4]],wet:[[10,0],[0,0],[-10,0]],
  help:'You are flying the plane. On the ground hold the key for the way it faces (A or D) to open the throttle, then W to lift off. In the air W pulls the nose up, S pushes it down, hold W for a loop, and the other way key slows down. Hold the mouse button for the guns, F drops a bomb. Too slow and it stalls. It lands on flat ground and on water. Esc gets out.',
  box:vBox,make(u){u.a=0;u.w=0;u.thr=0;u.pr=0;u.ph=0;u.bcd=0;u.inv=0;u.el=0;u.fl=u.dir;u.vf=1},
  info:u=>`Throttle ${Math.round(u.thr*100)}% · ${vKmh(Math.hypot(u.vx,u.vy))} km/h · ${Math.max(0,Math.round((surfY[vClamp(Math.round(u.x),0,W-1)]-u.y)*0.5))} m up`,warn:u=>u.stall?'STALL: nose down for speed':'',
  step(u){const I=u.in,ctl=u.ctl,g=0.015,cy=vMid(u),wet=u.wet=vWet(u);vFace(u);u.vf+=(1-u.vf)*0.12;
    const cl=vLeg(u,7.4,3.4,6.4,0.026,0.13),cb=vLeg(u,-11,2.6,7,0.02,0.12);let land=cl>0.2||cb>0.3||u.gnd;
    // floats on water
    let fw=0;for(const x of [9,-6]){const p=vPt(u,x,7.6);let d=0;while(d<7&&liquidAt(Math.floor(p[0]),Math.floor(p[1]+1.5-d)))d++;if(d){fw+=d;const q=Math.max(0,Math.min(0.03,d*0.0062)+(u.vy+u.w*(p[0]-u.x))*0.06);vA.y-=q;vA.t-=(p[0]-u.x)*q*UK.plane.ii;if(Math.abs(u.vx)>0.4&&rnd()<0.7)fxP(p[0],p[1]-d+2,-u.vx*0.2+(rnd()-0.5)*0.4,-0.2-rnd()*0.5,30+rnd()*40,0.5+rnd()*0.8,'#e8f7ff',{g:0.013,a:0.7,streak:1.2})}}
    if(fw){land=true;u.vx*=1-0.0012*fw;u.vy*=0.985}
    const fk=ctl&&(u.dir>0?I.r:I.l),bk=ctl&&(u.dir>0?I.l:I.r);
    if(fk)u.thr=Math.min(1,u.thr+0.012);else if(bk)u.thr=Math.max(0,u.thr-0.016);else if(!ctl)u.thr=Math.max(0,u.thr-0.006);
    let c=Math.cos(u.a),s=Math.sin(u.a);let hx=c*u.dir,hy=s*u.dir;const nx=s,ny=-c;let sp=u.vx*hx+u.vy*hy;const vn=u.vx*nx+u.vy*ny;
    if(land&&bk&&Math.abs(sp)<0.3&&u.thr<=0&&c>0.7){u.dir=-u.dir;u.a=-u.a;return}
    const vs=0.92,lf=sp>0?Math.min(1,(sp/vs)*(sp/vs)):0;u.stall=!land&&lf<0.8;
    u.pr+=((ctl||u.thr>0.02?0.12+u.thr*0.88:0)-u.pr)*0.03;u.ph+=u.pr*0.8;const T=(wet>0.5?0:u.thr)*0.0185;
    u.vx+=hx*T;u.vy+=hy*T+g;
    if(sp>0){const li=g*c*lf*(land&&!(ctl&&I.u)?0.85:1);u.vx+=nx*li;u.vy+=ny*li;const m=Math.hypot(u.vx,u.vy),df=vNorm(Math.atan2(hy,hx)-Math.atan2(u.vy,u.vx)),k=0.09*Math.min(1,sp);if(Math.abs(df)<1.3){const q=Math.atan2(u.vy,u.vx)+df*k;u.vx=Math.cos(q)*m;u.vy=Math.sin(q)*m}else{u.vx-=nx*vn*k;u.vy-=ny*vn*k}}
    const dg=0.0078+Math.min(0.008,Math.abs(vn)*0.006)+(bk&&!land?0.006:0);u.vx-=hx*sp*dg;u.vy-=hy*sp*dg;
    if(wet>0.3){u.vx*=0.95;u.vy*=0.95;u.vy-=0.028*wet}
    // stick
    const st=ctl?(I.u?1:0)-(I.d?1:0):0,au=Math.min(1,Math.max(0,sp)/1.05);u.el+=(st*0.5-u.el)*0.15;let tw=-u.dir*st*0.038*au;
    const v2=Math.hypot(u.vx,u.vy);if(!land&&v2>0.3){const df=vNorm(Math.atan2(u.vy,u.vx)-Math.atan2(hy,hx));if(!st)tw+=df*0.012*au;if(lf<1)tw+=vClamp(df,-1,1)*0.02*(1-lf)}
    if(!land||(st>0&&sp>0.6))u.w+=(tw-u.w)*0.12;else u.w*=0.9;
    if(land&&!fw){const mu=bk||!ctl?0.03:0.0025;u.vx*=1-mu;if(!fk&&u.thr<0.05&&Math.abs(u.vx)<0.02)u.vx=0;if(Math.abs(u.vx)>0.5&&rnd()<0.2)fxDust(u.x+u.dir*7,u.y,1,'#a99a7e',0.3)}
    // roll the right way up after half a loop
    if(!land&&c<-0.45&&!st){if(++u.inv>26){u.inv=0;u.dir=-u.dir;u.fl=u.dir;u.a=vNorm(u.a+Math.PI);u.vf=-1}}else u.inv=0;
    if(cy<40&&u.vy<0)u.vy+=0.03;
    if(u.cool>0)u.cool-=fireRate;if(u.bcd>0)u.bcd--;
    if(ctl){c=Math.cos(u.a);s=Math.sin(u.a);hx=c*u.dir;hy=s*u.dir;const ha=Math.atan2(hy,hx);
      if(I.fire&&u.cool<=0){u.cool+=URATE[5]*0.8;if(u.cool<0)u.cool=0;const m=vPt(u,14,2.6),a=ha+vClamp(vNorm(Math.atan2(I.ay-m[1],I.ax-m[0])-ha),-0.2,0.2);uShoot(u,m[0]+hx*3,m[1]+hy*3,a,5);u.mx=m;vSnd('auto',u,0.7)}
      if(I.f&&u.bcd<=0){u.bcd=60;const p=vPt(u,2,6);vFire({k:'bomb',x:p[0],y:p[1],vx:u.vx,vy:u.vy+0.1,a:ha,own:u.uid,pow:9});vSnd('drop',u,0.7)}}
    if(u.pr>0.06)vHum(u,'plane',0.25+u.pr*0.5,0.5+u.pr*0.5+Math.min(0.25,Math.max(0,sp)*0.07));
    if(!land&&sp>1.7&&Math.abs(u.w)>0.02&&(frame&1)){const p=vPt(u,2,1.4);fxP(p[0],p[1],0,0,70,0.5,'#ffffff',{a:0.35,grow:0.006})}
    if(u.thr>0.7&&(frame&7)===0){const p=vPt(u,9,3);fxP(p[0],p[1],u.vx*0.5,u.vy*0.5-0.05,50,0.7,'#5a5654',{a:0.22,grow:0.03})}
    if(u.hp<u.max*0.45&&rnd()<0.5){const p=vPt(u,11,-3);fxP(p[0],p[1],(rnd()-0.5)*0.2,-0.12,130,1.6,'#2b2827',{a:0.5,grow:0.03})}
    vRoll(u);u.a=vNorm(u.a);if(!u.dead)vHeat(u,420)},
  draw(g,u){const on=u.ctl;g.save();vBegin(g,u);g.scale(1,Math.abs(u.vf)<0.1?0.1:u.vf);
    // floats with wheels
    g.strokeStyle='#4b545c';g.lineWidth=0.8;vPoly(g,8.4,3,9.4,7.6);g.stroke();vPoly(g,1.5,3,0,7.6);g.stroke();g.lineWidth=0.5;vPoly(g,8.4,3,0,7.6);g.stroke();
    for(const [x,r] of [[7.4,1.75],[-4.6,1.3]]){vCi(g,x,8.1,r);vInk(g,'#1f2327','#0d0f11',0.3);vCi(g,x,8.1,r*0.45);vInk(g,'#b6bfc6')}
    g.beginPath();g.moveTo(-9,7);g.quadraticCurveTo(-4,6.5,8,6.6);g.quadraticCurveTo(14,6.7,15,6.9);g.quadraticCurveTo(13.4,8.8,9,9);g.lineTo(-1,9);g.lineTo(-2,8.4);g.lineTo(-9,7.6);g.closePath();vInk(g,vGrad(g,'pFl',0,6.5,0,9,0,'#fdf6e4',0.5,'#d8c8a4',1,'#8a7a58'),'#3d3521',0.3);
    // tail
    g.beginPath();g.moveTo(-13,-2.6);g.quadraticCurveTo(-17.4,-4,-18.2,-8.6);g.quadraticCurveTo(-19,-9.6,-21.6,-9.1);g.lineTo(-21.6,-0.4);g.closePath();vInk(g,vGrad(g,'pFin',0,-9.4,0,0,0,'#f6ecd4',0.45,'#e3d1a6',0.46,'#c33e2c',1,'#7c1f14'),'#3a130c',0.35);g.strokeStyle='rgba(58,19,12,.6)';g.lineWidth=0.3;vPoly(g,-19.4,-9.2,-19.4,-0.8);g.stroke();
    // body
    const body=()=>{g.beginPath();g.moveTo(16.6,-3.2);g.quadraticCurveTo(17.4,0,16.6,3.3);g.lineTo(9,4.4);g.quadraticCurveTo(-4,4.4,-21.4,0.7);g.lineTo(-21.6,-1.2);g.quadraticCurveTo(-10,-3.2,-3,-4.3);g.lineTo(9,-4.6);g.closePath()};
    body();vInk(g,vGrad(g,'pBody',0,-4.6,0,4.5,0,'#f27a5c',0.25,'#cf4631',0.62,'#a32c1d',1,'#4f120b'),'#35100a',0.4);g.save();body();g.clip();g.fillStyle='#f6ecd4';vPoly(g,10,-1,-22,-0.9,-22,0.1,10,1.2);g.fill();g.fillStyle=vGrad(g,'pCow',0,-4.6,0,4.5,0,'#a3adb5',0.3,'#5f6a73',0.7,'#353d44',1,'#14181b');g.fillRect(10,-6,8,12);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(10,-3.7,7,0.5);g.fillStyle='rgba(0,0,0,.55)';g.fillRect(10,-6,0.35,12);for(let k=0;k<4;k++)g.fillRect(11.4+k*1.3,-2.2,0.6,2.2);g.restore();
    g.fillStyle='#22282d';for(let k=0;k<4;k++){vRR(g,10.6+k*1.35,2,1.1,0.8,0.3);g.fill()}g.strokeStyle='rgba(53,16,10,.55)';g.lineWidth=0.26;for(const x of [5,-3.4,-9,-15]){vPoly(g,x,-4.2+(x<-3?(-3-x)*0.16:0),x,4.2-(x<-3?(-3-x)*0.2:0));g.stroke()}
    vCi(g,-7.6,0.1,1.9);vInk(g,'#f6ecd4','#35100a',0.25);vPoly(g,-9,0.9,-7.6,-1.4,-6.2,0.9);vInk(g,'#2c5f86');
    // canopy
    g.beginPath();g.moveTo(-3.4,-4.2);g.quadraticCurveTo(-1.6,-7.6,1.6,-7.7);g.quadraticCurveTo(5.8,-7.6,7.8,-4.5);g.closePath();vInk(g,vGrad(g,on?'pC1':'pC0',0,-7.7,0,-4.2,0,on?'#effdff':'#87a3ae',0.5,on?'#8fd3de':'#486672',1,on?'#357888':'#1d333d'),'#35100a',0.4);if(on){g.save();g.clip();vCrew(g,1.8,-5.7,1.05);g.restore()}g.strokeStyle='#5c1d13';g.lineWidth=0.4;vPoly(g,-0.4,-7.3,-0.4,-4.4);g.stroke();vPoly(g,4.4,-7.1,4.6,-4.5);g.stroke();g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=0.35;g.beginPath();g.arc(1.8,-3.6,3.5,4.2,4.9);g.stroke();
    // bomb under the wing, guns, wing
    if(u.bcd<20){g.beginPath();g.ellipse(2.4,4.8,2.8,1.05,0,0,6.2832);vInk(g,vGrad(g,'bombw',0,3.8,0,5.8,0,'#7f8b6a',1,'#2c3223'),'#1b1f16',0.2);g.fillStyle='#e8b13a';g.fillRect(3.4,3.9,0.5,1.8)}
    const rc=u.flash>0?0.6:0;g.fillStyle='#2b3238';g.fillRect(8-rc,2.2,7,0.75);g.fillStyle='#68727a';g.fillRect(8-rc,2.2,7,0.22);
    g.beginPath();g.moveTo(10.6,2.2);g.quadraticCurveTo(9.6,0.6,5,0.7);g.quadraticCurveTo(-1,1,-5,2.6);g.quadraticCurveTo(2,3.6,8,3.4);g.quadraticCurveTo(10.4,3.2,10.6,2.2);g.closePath();vInk(g,vGrad(g,'pWing',0,0.6,0,3.6,0,'#ffeccb',0.35,'#e9d3a3',0.7,'#b59662',1,'#6c5530'),'#35240f',0.35);g.strokeStyle='rgba(53,36,15,.45)';g.lineWidth=0.25;vPoly(g,-1.6,1.6,-1.2,3);g.stroke();
    // elevator
    g.save();g.translate(-18,-1);g.rotate(u.el*0.9);vRR(g,-4,-0.55,5.6,1.1,0.55);vInk(g,vGrad(g,'pEl',0,-0.6,0,0.6,0,'#fdf2d8',1,'#a88d58'),'#35240f',0.25);g.restore();
    // propeller
    g.beginPath();g.moveTo(16.8,-1.5);g.quadraticCurveTo(19.4,-1,19.8,0);g.quadraticCurveTo(19.4,1,16.8,1.5);g.closePath();vInk(g,vGrad(g,'pSp',0,-1.5,0,1.5,0,'#fff3d8',0.5,'#e0a93a',1,'#7a500f'),'#35240f',0.25);
    const pc=Math.abs(Math.cos(u.ph));if(u.pr>0.2){g.beginPath();g.ellipse(17.9,0,0.95,8.2,0,0,6.2832);g.fillStyle=`rgba(210,220,226,${0.28*Math.min(1,u.pr*1.4)})`;g.fill()}g.strokeStyle='#33291c';g.lineWidth=0.8;vPoly(g,17.9,-8.2*pc,17.9,8.2*pc);g.stroke();if(pc>0.3){g.strokeStyle='#f0a72c';vPoly(g,17.9,-8.2*pc,17.9,-8.2*pc+1.3);g.stroke();vPoly(g,17.9,8.2*pc,17.9,8.2*pc-1.3);g.stroke()}
    g.restore();
    if(u.flash>0){const p=vPt(u,16.5,2.6);fxGlow(p[0],p[1],3.4+rnd()*1.6,'#ffd27a',safeMode?0.25:0.8);fxLight(p[0],p[1],0.7,0.5,0.2)}
    const dk=vDark(u.x,vMid(u));if(on){const p=vPt(u,10.6,1.8);vLamp(p[0],p[1],Math.atan2(Math.sin(u.a)*u.dir,Math.cos(u.a)*u.dir)+0.12*u.dir,120,'#fff2d2',dk);const q=vPt(u,-21,-9.4);if(safeMode||((frame+u.uid*7)%100)<12)fxGlow(q[0],q[1],2.4,'#ff4a3a',0.8);if(dk>0.4)fxLight(u.x,vMid(u),0.28,0.28,0.26)}}});

/* ---- tools, items, recipes ---- */
TOOLS.push(['sub','Submarine'],['mole','Mole machine'],['heli','Helicopter'],['plane','Plane']);
Object.assign(TOOLINFO,{
  sub:'Click in deep water to launch a submarine, then click it with this tool to steer it. A and D for the screw, W rises, S dives, the mouse aims the searchlight and fires torpedoes, F sends a sonar ping that lights up caves, rock and creatures. The hull starts to creak near 145 m and gives way below 170 m.',
  mole:'Click to set down a mole machine, then click it to drive. Hold the mouse button and it drills towards the pointer through soil, rock and ore, leaving a clean tunnel. Tracks above and below hold it in shafts at any angle. Hard rock and lava heat up the drill.',
  heli:'Click to set down a helicopter, then click it to fly. W climbs, S sinks, A and D fly sideways, hands off means hover. Mouse for the minigun, F for rockets. Its wind throws up sand, spray and smoke. The blades break on rock.',
  plane:'Click on flat ground or water to set down a plane, then click it to fly. Hold A or D for throttle, W to take off and climb, S to dive, hold W for a loop. Mouse for the guns, F drops bombs. Below about 100 km/h it stalls.'});
addTo('mach','@sub','@mole','@heli','@plane');addTo('weap','@heli','@plane','@sub');
/* what they cost and look like in the inventory: see the end of 18i-rails.js */
defItem('Submarine',{unit:'sub'});defItem('Mole machine',{unit:'mole'});defItem('Helicopter',{unit:'heli'});defItem('Plane',{unit:'plane'});
