/* ================= Life in the water =================
   Schools of small fish are kept here as plain arrays and never block a shot. Everything larger is a unit.
   Lakes get small schools and pond fish, the sea gets the rest. G.wild=false turns all of it off. */
const swW=new Uint8Array(MAXM);for(const t of waters)swW[t]=1;
const swIs=(x,y)=>x>1&&y>1&&x<W-2&&y<H-2&&swW[type[Math.round(y)*W+Math.round(x)]]===1;
const swSch=[];let swJumpX=-9999,swJumpY=0;
function swSplash(x,y,n){for(let k=0;k<n;k++)fxP(x+(rnd()-0.5)*4,y,(rnd()-0.5)*0.7,-0.3-rnd()*0.9,40+rnd()*40,0.45+rnd()*0.5,k&1?'#cfeeff':'#8ccbf0',{g:0.022,a:0.8,hit:true})}
/* one swimming step: head for (gx, gy) at speed sp, keep o.r cells off the walls, fall and flop out of water. true while in water */
function swMove(u,gx,gy,sp,o){const wet=swIs(u.x,u.y);
  if(!wet){if(u.wet){swSplash(u.x,u.y,o.r);u.wet=false}u.dry=(u.dry||0)+1;u.vy=Math.min(3.5,u.vy+0.05);const nx=u.x+u.vx,ny=u.y+u.vy;
    if(blocks(Math.round(nx),Math.round(ny+o.r*0.35))||blocks(Math.round(nx),Math.round(ny))){if(u.vy>0&&rnd()<0.045){u.vy=-0.6-rnd()*0.7;u.vx=(rnd()-0.5)*0.9;u.flop=1;fxDust(u.x,u.y+1,2,'#b9c4c9',0.2)}else{u.vy=Math.min(0,u.vy)*0.5;u.vx*=0.7;if(blocks(Math.round(u.x),Math.round(u.y+1))&&blocks(Math.round(u.x),Math.round(u.y)))u.y-=0.5}}else{u.x=nx;u.y=ny}
    if(u.dry>240&&(frame&15)===0)uHurt(u,u.max*0.006);return false}
  if(!u.wet){if(u.dry>12)swSplash(u.x,u.y,o.r*1.5);u.wet=true;u.dry=0;u.flop=0}
  if((frame+u.uid)%5===0){let ax=0,ay=0;for(let k=0;k<8;k++){const c=Math.cos(k*0.7854),s=Math.sin(k*0.7854);if(!swIs(u.x+c*o.r,u.y+s*o.r*0.8)){ax-=c;ay-=s}else if(!swIs(u.x+c*o.r*2,u.y+s*o.r*1.4)){ax-=c*0.4;ay-=s*0.4}}u.ax=ax;u.ay=ay}
  const dx=gx-u.x,dy=gy-u.y,d=Math.hypot(dx,dy)||1,k=Math.min(1,d/14)*sp;u.vx+=(dx/d*k-u.vx)*o.t+(u.ax||0)*o.t*0.22;u.vy+=(dy/d*k*0.8-u.vy)*o.t+(u.ay||0)*o.t*0.22;
  const v=Math.hypot(u.vx,u.vy),m=sp*1.5+0.05;if(v>m){u.vx*=m/v;u.vy*=m/v}
  const nx=u.x+u.vx,ny=u.y+u.vy;if(swIs(nx,ny)||(u.leap>0&&!blocks(Math.round(nx),Math.round(ny)))){u.x=nx;u.y=ny}else{u.vx*=-0.4;u.vy=swIs(u.x,u.y+2)?0.1:-0.05}
  if(Math.abs(u.vx)>0.06)u.dir=u.vx>0?1:-1;return true}
function swPose(u,k){u.fd+=(u.dir-u.fd)*(k||0.09);const p=u.flop?0:lfCl(Math.atan2(u.vy,Math.abs(u.vx)+0.12),-1.2,1.2);u.pt=(u.pt||0)+(p-(u.pt||0))*0.09;u.anim+=0.045+Math.hypot(u.vx,u.vy)*(u.beat||0.22)}
/* a new place to swim to, near here and in the water */
function swRoam(u,R,V){for(let k=0;k<5;k++){const x=u.x+(rnd()-0.5)*R*2,y=u.y+(rnd()-0.5)*(V||R*0.6);if(swIs(x,y)&&swIs(x,y-4)&&swIs((x+u.x)/2,(y+u.y)/2)){u.gx=x;u.gy=y;return}}}
const swMake=(hp,o)=>u=>{u.hp=u.max=hp;u.wild=u.sea=true;u.age=0;u.yo=0;u.tilt=0;u.fd=u.dir=rnd()<0.5?1:-1;u.scare=0;u.scx=0;u.sd=rnd();u.wet=true;u.dry=0;u.gx=u.x;u.gy=u.y;u.pt=0;u.anim=rnd()*9;if(o)o(u)};
function swAt(g,u,s,al){g.filter='none';g.globalAlpha=(al||0.93)*(u.age<90?lfE(u.age/90):1);g.save();g.translate(u.x,u.y);const f=Math.abs(u.fd)<0.16?0.16*(u.fd<0?-1:1):u.fd;g.scale(f*s,s);g.rotate(u.pt+(u.flop?Math.sin(frame*0.35)*0.5:0))}
/* fish skin: body from nose (x=L/2) to tail root, bending more toward the tail. Returns the tail root height */
function swBody(g,L,top,bot,amp,ph,c,belly){const T=[],B=[],n=9;let ye=0;for(let k=0;k<=n;k++){const t=k/n,x=L*(0.5-t*0.86),y=Math.sin(ph-t*2.6)*amp*t*t;ye=y;T.push(x,y-top(t));B.push(x,y+bot(t))}
  const run=(q)=>{for(let k=2;k<q.length-2;k+=2)g.quadraticCurveTo(q[k],q[k+1],(q[k]+q[k+2])/2,(q[k+1]+q[k+3])/2);g.lineTo(q[q.length-2],q[q.length-1])};
  const R=[];for(let k=B.length-2;k>=0;k-=2)R.push(B[k],B[k+1]);g.beginPath();g.moveTo(T[0],T[1]);run(T);g.lineTo(R[0],R[1]);run(R);g.closePath();g.fillStyle=c;g.fill();
  if(belly){const M=[];for(let k=B.length-2;k>=0;k-=2)M.push(B[k],B[k+1]-(B[k+1]-T[k+1])*0.36);g.beginPath();g.moveTo(M[0],M[1]);run(M);const q=[];for(let k=0;k<B.length;k+=2)q.push(B[k],B[k+1]);g.lineTo(q[0],q[1]);run(q);g.closePath();g.fillStyle=belly;g.fill()}return ye}
/* how far the spine has bent at x, so fins stay on it */
const swY=(x,L,amp,ph)=>{const t=(0.5-x/L)/0.86;return Math.sin(ph-t*2.6)*amp*t*t};
/* tail fin: seen edge-on twice a beat */
function swTail(g,x,y,len,h,ph,c,fork){const s=0.35+0.65*Math.abs(Math.cos(ph));g.save();g.translate(x,y);g.scale(s,1);lfBlob(g,[1,-0.3,-len*0.5,-h*0.55,-len,-h,-len*(fork||0.6),0,-len,h,-len*0.5,h*0.55,1,0.3],c);g.restore()}

/* ---- three larger fish ---- */
const FISHK=[
  {n:'Sailback bream',L:9,s:'#e0a23a',b:'#fbe9b8',f:'#b5542f',sp:0.3,hp:22},
  {n:'Ribbon pike',L:15,s:'#4f7f63',b:'#d9e6bf',f:'#2f5144',sp:0.42,hp:34},
  {n:'Lampjaw',L:10,s:'#3a3350',b:'#5b4d78',f:'#241f38',sp:0.2,hp:40}];
defUnit('fish',{name:'Fish',team:2,boom:0,debris:0,noBar:true,h:1,box:u=>{const L=FISHK[u.c].L*0.45;return[u.x-L,u.x+L,u.y-2.6,u.y+2.6]},make:swMake(22,u=>{const fresh=type[Math.round(u.y)*W+Math.round(u.x)]===WATER,deep=u.y-surfTop(u.x)>120;u.c=fresh?rnd()<0.6?0:1:deep?2:rnd()<0.6?0:1;u.hp=u.max=FISHK[u.c].hp;u.s=0.8+rnd()*0.4;u.leap=0}),
  step(u){wildTick(u);if(uFar(u))return;const K=FISHK[u.c],run=u.scare>0;if((frame+u.uid)%40===0){swScare(u,46);if(run){u.gx=u.x+(u.x>u.scx?60:-60);u.gy=u.y+10}else if(rnd()<0.4)swRoam(u,70)
      if(u.c<2&&rnd()<0.02&&swIs(u.x,u.y-3)&&!swIs(u.x,u.y-16)){u.leap=90;u.vy=-1.7;u.vx=u.dir*0.8}}
    if(u.leap>0){u.leap--;if(u.wet){u.vy=Math.min(u.vy,-1.45);u.gy=u.y-30}}
    swMove(u,u.gx,u.gy,run?K.sp*3:u.leap>0?1.6:K.sp,{r:K.L*0.5,t:run?0.09:0.035});swPose(u);lfEnv(u,70,-30)},
  draw(g,u){const K=FISHK[u.c],ph=u.anim*2,L=K.L,c=u.c,t=lfT();swAt(g,u,u.s);const tb=(a,m,e)=>q=>a*Math.pow(Math.sin(Math.min(1,q*m+0.012)*Math.PI*0.5),0.58)*(1-Math.pow(q,e)*0.88);
    if(c===0){lfBlob(g,[2.6,-1.6,1.4,-4.4,-0.6,-4.9+Math.sin(ph)*0.2,-3,-2.2,-2,-1],K.f);g.strokeStyle=lfC(K.f,1.3);g.lineWidth=0.2;g.beginPath();for(let k=0;k<4;k++){g.moveTo(1.8-k*1.1,-1.6);g.lineTo(1-k*0.9,-4+k*0.5)}g.stroke();lfBlob(g,[-0.4,1.6,-1.6,3.2,-2.8,2.4,-2.2,1],K.f);const y=swBody(g,L,tb(2.3,3,2.4),tb(2,3,2.2),0.7,ph,K.s,K.b);swTail(g,-3.1,y,2.6,2.1,ph,K.f);g.strokeStyle=lfC(K.s,0.72);g.lineWidth=0.55;g.beginPath();for(const x of[1.4,-0.2,-1.7]){g.moveTo(x,-1.9);g.quadraticCurveTo(x-0.5,0,x,1)}g.stroke();lfEye(g,3,-0.55,0.42,'#fff3cf',u,0.4)}
    else if(c===1){{const q=swY(-3.9,L,1.3,ph);lfBlob(g,[-2.4,q-0.3,-3.6,q-2.7,-5.2,q-2.3,-4.6,q-0.1],K.f);lfBlob(g,[-2.6,q+0.2,-3.7,q+2.4,-5.1,q+2,-4.6,q+0.1],K.f)}const y=swBody(g,L,tb(1.5,2.4,3),tb(1.4,2.4,3),1.3,ph,K.s,K.b);swTail(g,-5.4,y,2.8,1.9,ph,K.f);for(let k=0;k<7;k++)lfEll(g,4-k*1.35,-0.3+Math.sin(ph-(0.15+k*0.1)*2.6)*1.3*Math.pow(0.1+k*0.11,2),0.42,0.3,lfC(K.s,1.35));lfBlob(g,[7,-0.7,8.7,-0.1,8.6,0.35,6.6,0.7],lfC(K.s,1.1));lfEye(g,5.7,-0.5,0.36,'#ffe58a',u,0.6)}
    else{const y=swBody(g,L,tb(2.8,3.4,1.5),tb(2.6,3.4,1.5),0.6,ph,K.s,K.b);swTail(g,-3.3,y,2.2,1.7,ph,K.f);const op=0.5+0.3*Math.sin(t*1.4+u.sd*7);lfBlob(g,[4.6,-0.6,2.2,0.2,2.6,1.3+op,5.4,0.9+op],'#150f22');g.fillStyle='#e9e2ff';for(let k=0;k<5;k++){lfPoly(g,[2.8+k*0.5,0.15-k*0.13,3+k*0.5,0.95-k*0.13,3.2+k*0.5,0.1-k*0.13],'#e9e2ff')}
      const lx=6.2+Math.sin(t*1.7+u.sd*5)*0.5,ly=-3.4+Math.sin(t*2.3+u.sd*3)*0.4;g.strokeStyle=K.b;g.lineWidth=0.25;g.beginPath();g.moveTo(1.8,-2.3);g.quadraticCurveTo(3.4,-5.6,lx,ly);g.stroke();lfEll(g,lx,ly,0.6,0.6,'#bff6e0');lfEye(g,2.5,-0.95,0.5,'#c7ffe9',u,0.3)}
    if(c<2){const w=Math.sin(ph*0.8)*0.5;lfBlob(g,[L*0.16,0.4,L*0.02,1.9+w,-L*0.08,1.6+w,L*0.05,0.5],lfC(K.f,1.15))}g.restore();if(c===2){const x=u.x+u.fd*6*u.s,y=u.y-3.4*u.s;fxGlow(x,y,7,'#7dffd0',0.45);fxLight(x,y,0.25,0.75,0.6)}},
  die(u,by){fxDust(u.x,u.y,6,'#c9d6d9',0.3);if(by&&by.kind==='miner')invAdd('Fish',1)}});
/* water surface above a column (or the ground line where it is dry) */
function surfTop(x){x=lfCl(Math.round(x),1,W-2);const b=BIOMES[biomeAt(x)];return b&&b.id==='ocean'?b.home[1]+14:surfY[x]-6}
function swScare(u,R){for(const o of units){if(o.dead||o.riding||o===u)continue;const K=UK[o.kind];if(uTeam(o)===2&&!K.scary)continue;const r=R+uH(o)*0.4;if(Math.abs(o.x-u.x)<r&&Math.abs(lfPy(o)-u.y)<r){u.scare=100;u.scx=o.x;return}}}

/* ---- bell drifter: a pulsing jellyfish with trailing arms ---- */
const JELC=['#ff8fd0','#7fd8ff','#b79bff','#ffc48a'];
defUnit('jelly',{name:'Bell drifter',team:2,boom:0,debris:0,noBar:true,h:1,box:ctrBox(4,5),make:swMake(16,u=>{u.c=(rnd()*4)|0;u.s=0.7+rnd()*0.7;u.ar=[];for(let k=0;k<5;k++)u.ar.push(lfPts(6,u.x,u.y,0,1.6))}),
  step(u){wildTick(u);if(uFar(u))return;u.anim+=0.03;const p=Math.sin(u.anim),thr=p>0.6;if((frame+u.uid)%90===0)swRoam(u,60,70);
    if(!swIs(u.x,u.y))swMove(u,u.gx,u.gy,0.1,{r:4,t:0.02});else{u.wet=true;u.dry=0;u.flop=0;const dx=u.gx-u.x;u.vx+=(lfCl(dx*0.01,-0.09,0.09)-u.vx)*0.01;u.vy+=thr?-0.006*(u.gy<u.y?1.6:0.4):0.0017;u.vy*=0.985;u.vx*=0.995;const nx=u.x+u.vx,ny=u.y+u.vy;if(swIs(nx,ny-3)&&swIs(nx,ny+3)){u.x=nx;u.y=ny}else{u.vx*=-0.5;u.vy*=-0.4}}
    for(let k=0;k<5;k++)lfTrail(u.ar[k],u.x+(k-2)*1.15*u.s,u.y+1.2*u.s,1.5*u.s,Math.sin(frame*0.02+k*1.3+u.sd*9)*0.14,0.2,0.6);
    if((frame+u.uid)%30===0)for(const n of npcs)if(n.state!=='dead'&&Math.abs(n.x-u.x)<5&&Math.abs(n.y-4-u.y)<9)n.hp-=4;lfEnv(u,60,-20)},
  draw(g,u){const c=JELC[u.c],s=u.s,p=Math.sin(u.anim),w=3.6*(1-0.16*p)*s,h=3.3*(1+0.14*p)*s;g.filter='none';const a=u.age<90?lfE(u.age/90):1;g.globalAlpha=0.55*a;for(let k=0;k<5;k++){const r=k===1||k===3;lfRope(g,u.ar[k],t=>(r?0.75:0.26)*s*(1-t*0.8)*(1+0.3*Math.sin(t*9+frame*0.05)),r?lfC(c,1.35):c)}
    g.translate(u.x,u.y);g.rotate(lfCl(u.vx*2,-0.35,0.35));g.globalAlpha=0.62*a;lfBlob(g,[-w,1.1*s,-w*1.02,-h*0.6,-w*0.5,-h*1.25,w*0.5,-h*1.25,w*1.02,-h*0.6,w,1.1*s,w*0.5,0.5*s,0,1.1*s,-w*0.5,0.5*s],c);g.globalAlpha=0.7*a;lfBlob(g,[-w*0.6,0,-w*0.55,-h*0.6,0,-h*0.95,w*0.55,-h*0.6,w*0.6,0,0,-h*0.2],lfC(c,1.5));g.globalAlpha=0.9*a;for(let k=-1;k<=1;k++)lfEll(g,k*w*0.34,-h*0.5,0.5*s,0.75*s,lfC(c,0.75));lfEll(g,-w*0.4,-h*0.85,0.8*s,0.3*s,'#ffffff',-0.6);
    const gl=safeMode?0.35:0.3+0.12*Math.max(0,p);fxGlow(u.x,u.y,10*s,c,gl);fxLight(u.x,u.y,...lfRGB(c,0.6))},die(u){fxDust(u.x,u.y,8,JELC[u.c],0.3)}});

/* ---- turtle ---- */
defUnit('turtle',{name:'Kelpback turtle',team:2,boom:0,debris:0,noBar:true,h:1,armor:0.5,box:ctrBox(6.5,3.5),make:swMake(90,u=>{u.beat=0.12;u.s=0.85+rnd()*0.4}),
  step(u){wildTick(u);if(uFar(u))return;if((frame+u.uid)%80===0){swScare(u,40);if(rnd()<0.6||u.scare>0)swRoam(u,110,70)}swMove(u,u.gx,u.gy,u.scare>0?0.5:0.19,{r:7,t:0.02});swPose(u,0.05);lfEnv(u,70,-30)},
  draw(g,u){const f=Math.sin(u.anim*1.3),f2=Math.sin(u.anim*1.3-0.9),A='#6f9a62',B='#3f5f41',S='#7a5a38';swAt(g,u,u.s);
    const flip=(x,y,a,l,c)=>{g.save();g.translate(x,y);g.rotate(a);lfBlob(g,[0,-0.9,l*0.5,-1.2,l,-0.4,l*1.02,0.3,l*0.5,0.9,0,0.8],c);g.restore()};flip(2.6,0.8,2.1+f*0.75,5,B);flip(-3.8,0.8,2.5+f2*0.4,2.6,B);
    lfBlob(g,[-4.6,0.2,-6.4,0.6,-4.6,1],A);const n=f2*0.25;lfTaper(g,3.6,0,1.1,6,-0.5+n,0.95,A);lfBlob(g,[5.2,-1.4+n,7,-1.5+n,8.2,-0.5+n,7.9,0.3+n,6.4,0.6+n,5.2,0.3+n],lfC(A,1.12));lfEye(g,6.9,-0.65+n,0.3,'#1a1a14',u);
    lfBlob(g,[-4.8,0.6,-2,1.7,2.4,1.6,4.6,0.6,2,0.2,-2,0.2],'#e6d6a4');lfBlob(g,[-5.4,0.8,-4.6,-1.4,-1.4,-3.3,2,-2.9,4.6,-0.9,4.9,0.7,0,1.1],S);lfBlob(g,[-4.6,0,-3.6,-1.5,-1,-2.8,1.8,-2.5,3.9,-0.8,0,-0.6],lfC(S,1.25));g.strokeStyle=lfC(S,0.65);g.lineWidth=0.3;g.beginPath();for(const x of[-2.7,-0.6,1.6]){g.moveTo(x-0.4,-2.7+Math.abs(x)*0.25);g.lineTo(x,-0.9);g.lineTo(x-0.7,0.8);g.moveTo(x,-0.9);g.lineTo(x+1.6,-0.9)}g.stroke();
    for(let k=0;k<5;k++){const x=-3+k*1.4;g.strokeStyle=k&1?'#3f9a5a':'#2f7a4b';g.lineWidth=0.35;g.beginPath();g.moveTo(x,-2.4+Math.abs(k-2)*0.4);g.quadraticCurveTo(x-0.6,-3.6,x-1.2+Math.sin(frame*0.03+k)*0.4,-4.2+Math.abs(k-2)*0.4);g.stroke()}
    flip(2.2,1,1.9-f*0.85,5.6,A);flip(-3.6,1,2.6-f2*0.4,2.8,A);g.restore()}});

/* ---- veil ray ---- */
defUnit('ray',{name:'Veil ray',team:2,boom:0,debris:0,noBar:true,h:1,box:ctrBox(7,3),make:swMake(60,u=>{u.t=lfPts(8,u.x,u.y,-1.8*u.dir,0);u.s=0.8+rnd()*0.7;u.beat=0.1;u.leap=0}),
  step(u){wildTick(u);if(uFar(u))return;if((frame+u.uid)%70===0){swScare(u,44);if(rnd()<0.5||u.scare>0)swRoam(u,130,60);if(rnd()<0.02&&!swIs(u.x,u.y-26)){u.leap=100}}if(u.leap>0){u.leap--;if(u.wet){u.vy=Math.min(u.vy-0.03,-0.6);if(u.vy<-1.9)u.vy=-1.9}}
    swMove(u,u.gx,u.gy,u.scare>0?0.8:0.3,{r:7,t:0.025});swPose(u,0.05);lfTrail(u.t,u.x-6*u.fd*u.s,u.y+0.3-Math.sin(u.pt)*-6*u.s*0,1.9*u.s,-u.dir*0.4,0.03,0.4);lfEnv(u,70,-30)},
  draw(g,u){const A='#3f5878',B='#26374e',f=Math.sin(u.anim*1.2),f2=Math.sin(u.anim*1.2-0.8);g.filter='none';g.globalAlpha=0.93;lfRope(g,u.t,t=>0.5*(1-t)+0.1,B);swAt(g,u,u.s);
    lfBlob(g,[4,-0.2,0.6,-1.2-f*2.2,-2.4,-3.4-f*4,-4.6,-2.2-f2*3.4,-4,-0.2,-1,0.3],B);
    lfBlob(g,[6.6,0,5,-1.1,1,-1.6,-3.4,-0.9,-6.4,0.1,-3,0.9,2,1.1,5.2,0.8],A);lfBlob(g,[5,0.6,1.6,1,-2.6,0.8,1,0.4],'#dfe8ee');
    lfBlob(g,[4.4,0.1,1.4,1.4+f*2.6,-1.6,3.6+f*4.6,-4.4,2.6+f2*3.8,-4.4,0.4,-1,-0.4],lfC(A,1.12));for(let k=0;k<5;k++)lfEll(g,1.6-k*1.15,0.7+(1+f)*(0.4+k*0.3),0.42-k*0.03,0.34,'#a9c6e0');
    lfBlob(g,[6.2,0.2,7.8,0.9,7.9,1.6,6.2,1.1],B);lfEye(g,4.9,-0.55,0.32,'#ffe9a8',u,0.5);g.restore()}});

/* ---- razorfin: hunts whatever swims ---- */
defUnit('shark',{name:'Razorfin',team:1,boom:0,debris:0,h:1,scary:true,box:u=>[u.x-12,u.x+12,u.y-4.5,u.y+4.5],make:swMake(240,u=>{u.beat=0.14;u.jaw=0;u.s=0.9+rnd()*0.3;u.leap=0}),
  step(u){wildTick(u);if(uFar(u))return;if(u.cool>0)u.cool--;
    if((frame+u.uid)%20===0){let p=lfPrey(u,230);if(p&&!swIs(p.x,lfPy(p))&&!swIs(p.x,p.y+2))p=null;if(!p&&rnd()<0.12)for(const o of units)if(o.kind==='fish'&&!o.dead&&Math.hypot(o.x-u.x,o.y-u.y)<90){p=o;break}u.prey=p;if(!p&&rnd()<0.2)swRoam(u,170,90)}
    let sp=0.36,gx=u.gx,gy=u.gy;const p=u.prey;if(p&&!lfGone(p)){const py=lfPy(p),d=Math.hypot(p.x-u.x,py-u.y);if(u.cool>60){gx=u.x+(u.x>p.x?90:-90);gy=u.y+12;sp=0.7}else{gx=p.x;gy=py;sp=d<90?1.35:0.8;if(d<26&&py<u.y-7&&u.wet&&!swIs(p.x,py-3))u.leap=30}
      u.jaw+=((d<34&&u.cool<=60?1:0)-u.jaw)*0.12;if(u.cool<=0&&Math.abs(p.x-(u.x+u.dir*8*u.s))<6&&Math.abs(py-u.y)<7){u.cool=170;lfBite(p,p.kind==='fish'?99:26,u,u.vx*0.5,-0.3);swSplash(u.x+u.dir*9,u.y,8)}}else u.jaw*=0.93;
    if(u.leap>0)u.leap--;swMove(u,gx,gy,sp,{r:10,t:u.prey?0.05:0.02});swPose(u,0.07);lfEnv(u,70,-30)},
  draw(g,u){const A='#51606f',B='#36424f',C='#dfe6ea',ph=u.anim*2,j=u.jaw;swAt(g,u,u.s);lfBlob(g,[2,2,-1.6,5.6,-3,5.4,-1.6,1.6],B);
    lfPoly(g,[2.2,-2.6,-1.2,-7.4,-2.2,-7.2,-2.4,-2.2],A);lfPoly(g,[0.6,-4.6,-1.2,-7.4,-2.2,-7.2,-2.3,-5.6,-1.4,-5.2],B);
    const y=swBody(g,25,t=>3.1*Math.pow(Math.sin(Math.min(1,t*2.2+0.01)*1.571),0.62)*(1-Math.pow(t,1.7)*0.86),t=>2.8*Math.pow(Math.sin(Math.min(1,t*2.2+0.01)*1.571),0.7)*(1-Math.pow(t,1.5)*0.88),1.5,ph,A,C);
    const s=0.4+0.6*Math.abs(Math.cos(ph));g.save();g.translate(-8.6,y);g.scale(s,1);lfBlob(g,[1.4,-0.6,-1.6,-2.4,-5.2,-6.4,-5.8,-5.4,-3,0,-4.6,3.8,-3.8,4.2,-0.6,1.2,1.4,0.6],B);g.restore();{const q=swY(-5.6,25,1.5,ph);lfPoly(g,[-4.6,q-0.9,-6.8,q-2.9,-6.7,q-0.5],B)}
    g.strokeStyle=B;g.lineWidth=0.35;g.beginPath();for(let k=0;k<4;k++){g.moveTo(5.4-k*0.95,-1.2);g.quadraticCurveTo(4.9-k*0.95,0,5.2-k*0.95,1.2)}g.stroke();
    if(j>0.05){lfBlob(g,[12.2,0,8,0.4,7.6,1.4+j*2,10.6,1.6+j*1.7],'#4d1a22');for(let k=0;k<6;k++){lfPoly(g,[8.2+k*0.65,0.5-k*0.06,8.5+k*0.65,1.35-k*0.06,8.85+k*0.65,0.45-k*0.06],'#fff');lfPoly(g,[8.1+k*0.5,1.5+j*1.6,8.35+k*0.5,0.8+j*1.5,8.6+k*0.5,1.5+j*1.6],'#fff')}}else{g.strokeStyle=B;g.lineWidth=0.3;g.beginPath();g.moveTo(11.4,1);g.quadraticCurveTo(9.4,1.9,7.4,1.2);g.stroke()}
    g.strokeStyle='#8c3a34';g.lineWidth=0.32;g.beginPath();g.moveTo(2.4,-2.2);g.lineTo(-0.4,-1);g.moveTo(1.4,-2.4);g.lineTo(-1,-1.5);g.stroke();lfEye(g,8.8,-0.9,0.5,'#ffd23a',u,0.5);lfBlob(g,[3.4,1.6,1.4,5.2+Math.sin(ph*0.5)*0.5,-1,6,0.6,1.8],lfC(A,0.9));g.restore()},
  die(u,by){fxDust(u.x,u.y,20,'#8c3a34',0.5);if(by&&by.kind==='miner')invAdd('Fish',5)}});

/* ---- songwhale: the rare gentle giant ---- */
defUnit('giant',{name:'Songwhale',team:2,boom:0,debris:0,noBar:true,h:1,armor:0.25,box:u=>[u.x-44,u.x+44,u.y-13,u.y+13],make:swMake(3000,u=>{u.beat=0.03;u.s=1;u.song=0;u.spt=0}),
  step(u){wildTick(u);if(uFar(u))return;if((frame+u.uid)%120===0){if(rnd()<0.5)swRoam(u,420,120);if(rnd()<0.08){u.song=240;sfx('whale',u.x,u.y,0.8)}if(!swIs(u.x,u.y-34)&&rnd()<0.5)u.spt=70}
    if(u.song>0)u.song--;if(u.spt>0){u.spt--;const x=u.x+u.fd*24,y=u.y-13;for(let k=0;k<2;k++)fxP(x,y,(rnd()-0.5)*0.35,-1-rnd()*0.7,60+rnd()*40,0.8+rnd(),'#dff2ff',{g:0.018,a:0.5,grow:0.02})}
    swMove(u,u.gx,u.gy,0.26,{r:30,t:0.006});u.fd+=(u.dir-u.fd)*0.018;const p=lfCl(Math.atan2(u.vy,Math.abs(u.vx)+0.12),-0.4,0.4);u.pt+=(p-u.pt)*0.02;u.anim+=0.012+Math.hypot(u.vx,u.vy)*0.04},
  draw(g,u){const A='#35506e',B='#22364d',C='#c4d6de',f=Math.sin(u.anim),gl=safeMode?0.8:0.6+0.4*Math.sin(frame*0.02);swAt(g,u,u.s,0.95);const ph=u.anim;
    g.save();g.translate(12,6);g.rotate(2.2+f*0.3);lfBlob(g,[0,-3,9,-3.6,19,-1,20,1,9,3,0,3],B);g.restore();
    const y=swBody(g,96,t=>12.4*Math.pow(Math.sin(Math.min(1,t*2.6+0.006)*1.571),0.5)*(1-Math.pow(t,1.6)*0.9),t=>12*Math.pow(Math.sin(Math.min(1,t*2.6+0.006)*1.571),0.5)*(1-Math.pow(t,1.35)*0.9),5.5,ph,A,C);
    const ta=Math.cos(ph-2.6)*0.5;g.save();g.translate(-33,y);g.rotate(-ta);lfBlob(g,[3,-1.3,-6,-2.4,-15,-6-ta*8,-17,-4-ta*8,-10,0,-16,5+ta*6,-14,6.5+ta*6,-6,2.4,3,1.3],B);g.restore();
    g.strokeStyle=lfC(C,0.75);g.lineWidth=0.5;g.beginPath();for(let k=0;k<7;k++){g.moveTo(39-k*0.4,4+k*1.05);g.quadraticCurveTo(24,6.6+k*1.05,6+k,5.4+k*0.9)}g.stroke();
    {const q=swY(-13,96,5.5,ph);lfBlob(g,[-6,q-6,-12,q-11.5,-16.5,q-11,-15,q-4],B)}g.strokeStyle=B;g.lineWidth=0.7;g.beginPath();g.moveTo(47,2.4);g.quadraticCurveTo(38,5.4,28,2.6);g.stroke();
    for(let k=0;k<16;k++){const t=0.1+k*0.048,x=96*(0.5-t*0.86),yy=Math.sin(ph-t*2.6)*5.5*t*t-6+Math.sin(k*1.7)*2.4;g.globalAlpha=0.95*gl;lfEll(g,x,yy,0.8+0.4*Math.sin(k*2.3),0.7,'#9af0e4')}g.globalAlpha=0.95;for(let k=0;k<9;k++)lfEll(g,40-k*1.6,-5.4+Math.sin(k*2.1)*1.6,0.7,0.5,'#c9c4b2');
    lfEll(g,29.5,1.2,1.9,1.6,B);lfEye(g,29.7,1.2,1.15,'#f0e2b6',u,0.3);g.save();g.translate(14,8);g.rotate(2-f*0.35);lfBlob(g,[0,-3.4,10,-4.2,22,-1.4,23,1,10,3.4,0,3.4],lfC(A,1.1));g.strokeStyle=B;g.lineWidth=0.4;g.beginPath();for(const q of[-1.2,0.4,1.6]){g.moveTo(3,q);g.lineTo(19,q*0.4)}g.stroke();g.restore();g.restore();
    for(let k=0;k<3;k++)fxLight(u.x+(k-1)*26*u.fd,u.y-4,0.18*gl,0.5*gl,0.48*gl);if(u.song>0){const q=(240-u.song)/240;for(let k=0;k<3;k++){const r=((q*3+k/3)%1);g.globalAlpha=(1-r)*0.35*Math.sin(q*3.14);g.strokeStyle='#bff5ec';g.lineWidth=0.8;g.beginPath();g.arc(u.x+u.fd*34,u.y,10+r*60,0,lfTAU);g.stroke()}}}});

/* ---- schools ---- */
const SCHC=[['#f5b53c','#fff2c9'],['#58c7f0','#e8fbff'],['#ef6a55','#ffe1d2'],['#b9c7d6','#ffffff'],['#8fe07a','#f2ffe0']];
function swSchool(x,y,fresh,see){const n=8+((rnd()*9)|0),s={x,y,gx:x,gy:y,c:fresh?rnd()<0.5?3:4:(rnd()*3)|0,n,p:new Float32Array(n*5),age:see?0:60,sc:0,scx:0,id:(rnd()*999)|0,k:fresh?0.8:0.85+rnd()*0.5};for(let k=0;k<n;k++){s.p[k*5]=x+(rnd()-0.5)*10;s.p[k*5+1]=y+(rnd()-0.5)*5;s.p[k*5+4]=rnd()*6}swSch.push(s);return s}
function swSchStep(s){s.age++;if(s.sc>0)s.sc--;const p=s.p,n=s.n,T=(frame+s.id)%30===0;
  if(T){let cx=0,cy=0;for(let k=0;k<n;k++){cx+=p[k*5];cy+=p[k*5+1]}s.x=cx/n;s.y=cy/n;for(const o of units){if(o.dead||(uTeam(o)===2&&!UK[o.kind].scary))continue;if(Math.abs(o.x-s.x)<40&&Math.abs(lfPy(o)-s.y)<34){s.sc=110;s.scx=o.x;s.scy=lfPy(o);break}}for(const q of npcs)if(Math.abs(q.x-s.x)<22&&Math.abs(q.y-s.y)<22){s.sc=90;s.scx=q.x;s.scy=q.y}
    if(s.sc>0){s.gx=s.x+(s.x>s.scx?50:-50);s.gy=s.y+(s.y>s.scy?16:-6)}else if(rnd()<0.16||!swIs(s.gx,s.gy))for(let k=0;k<5;k++){const x=s.x+(rnd()-0.5)*150,y=s.y+(rnd()-0.5)*56;if(swIs(x,y)&&swIs(x,y-5)&&swIs((x+s.x)/2,(y+s.y)/2)){s.gx=x;s.gy=y;break}}}
  const sp=s.sc>0?1:0.32,q=(frame+s.id)%n;
  for(let k=0;k<n;k++){const j=k*5;let ax=s.gx-p[j],ay=s.gy-p[j+1];const d=Math.hypot(ax,ay)||1;ax=ax/d*Math.min(1,d/16)*sp;ay=ay/d*Math.min(1,d/16)*sp*0.7;const m=((k+1+q)%n)*5,dx=p[j]-p[m],dy=p[j+1]-p[m+1],e=dx*dx+dy*dy;if(e<14&&m!==j){ax+=dx*0.14;ay+=dy*0.14}else{ax+=p[m+2]*0.3;ay+=p[m+3]*0.3}
    if(s.sc>70){const fx=p[j]-s.scx,fy=p[j+1]-s.scy,fd=Math.hypot(fx,fy)||1;if(fd<34){ax+=fx/fd*0.9;ay+=fy/fd*0.7}}
    p[j+2]+=(ax+Math.sin(frame*0.02+k*2.1)*0.06-p[j+2])*0.05;p[j+3]+=(ay+Math.cos(frame*0.017+k*1.7)*0.05-p[j+3])*0.05;const x=p[j]+p[j+2],y=p[j+1]+p[j+3];
    if(swIs(x,y)){p[j]=x;p[j+1]=y}else if(swIs(p[j],p[j+1])){p[j+2]*=-0.5;p[j+3]=swIs(p[j],p[j+1]+2)?0.12:-0.1}
    else{p[j+3]=Math.min(2.4,p[j+3]+0.09);if(!blocks(Math.round(p[j]+p[j+2]),Math.round(p[j+1]+p[j+3]))){p[j]+=p[j+2];p[j+1]+=p[j+3]}else if(rnd()<0.03){p[j+3]=-0.7;p[j+2]=(rnd()-0.5)*0.6}else p[j+3]=p[j+2]=0;if(rnd()<0.0006){swLose(s,k);return}}
    if((k+frame)%n===0){const i=Math.round(p[j+1])*W+Math.round(p[j]);if(temp[i]>62||temp[i]<-25||mAcid[type[i]]){swLose(s,k);return}}
    p[j+4]+=0.1+Math.abs(p[j+2])*0.5}}
function swLose(s,k){const e=(s.n-1)*5;fxDust(s.p[k*5],s.p[k*5+1],2,'#c9d6d9',0.2);for(let q=0;q<5;q++)s.p[k*5+q]=s.p[e+q];s.n--}
on('boom',(x,y,pw)=>{for(const s of swSch){if(Math.abs(s.x-x)>90+pw*16||Math.abs(s.y-y)>90+pw*16)continue;s.sc=160;s.scx=x;s.scy=y;for(let k=s.n-1;k>=0;k--)if(Math.hypot(s.p[k*5]-x,s.p[k*5+1]-y)<pw*2.6)swLose(s,k)}});
on('back',g=>{if(!swSch.length)return;const x0=VX-20,x1=VX+viewW()+20,y0=VY-20,y1=VY+viewH()+20;
  for(const s of swSch){if(s.x<x0-60||s.x>x1+60||s.y<y0-60||s.y>y1+60)continue;const c=SCHC[s.c],p=s.p,a=s.age<90?lfE(s.age/90):1,L=1.5*s.k;g.globalAlpha=0.92*a;
    for(let q=0;q<2;q++){g.fillStyle=c[q];g.beginPath();for(let k=0;k<s.n;k++){const j=k*5,x=p[j]-p[j+2]*(1-RA),y=p[j+1]-p[j+3]*(1-RA),d=p[j+2]>=0?1:-1,t=lfCl(p[j+3]*0.6,-0.7,0.7),w=0.45+0.55*Math.abs(Math.cos(p[j+4]*2)),cx=Math.cos(t)*d,cy=Math.sin(t),X=(u,v)=>x+cx*u-cy*v*d,Y=(u,v)=>y+cy*u+Math.cos(t)*v;
        if(!q){g.moveTo(X(L,0),Y(L,0));g.quadraticCurveTo(X(L*0.3,-L*0.62),Y(L*0.3,-L*0.62),X(-L*0.7,-0.08),Y(-L*0.7,-0.08));g.lineTo(X(-L*0.7-L*0.7*w,-L*0.45),Y(-L*0.7-L*0.7*w,-L*0.45));g.lineTo(X(-L*0.7-L*0.4*w,0),Y(-L*0.7-L*0.4*w,0));g.lineTo(X(-L*0.7-L*0.7*w,L*0.45),Y(-L*0.7-L*0.7*w,L*0.45));g.lineTo(X(-L*0.7,0.08),Y(-L*0.7,0.08));g.quadraticCurveTo(X(L*0.3,L*0.62),Y(L*0.3,L*0.62),X(L,0),Y(L,0))}
        else{g.moveTo(X(L*0.8,0.08),Y(L*0.8,0.08));g.quadraticCurveTo(X(L*0.25,L*0.5),Y(L*0.25,L*0.5),X(-L*0.5,0.12),Y(-L*0.5,0.12));g.closePath()}}g.fill()}
    g.fillStyle='#101418';g.beginPath();for(let k=0;k<s.n;k++){const j=k*5,d=p[j+2]>=0?1:-1;g.rect(p[j]-p[j+2]*(1-RA)+d*L*0.55-0.12,p[j+1]-p[j+3]*(1-RA)-0.25,0.24,0.24)}g.fill()}g.globalAlpha=1});
on('wipe',()=>{swSch.length=0});

/* ---- filling the water around the view ---- */
const SEAK={fish:{max:6,w:(d,salt)=>salt?1.5:0.7},jelly:{max:5,w:(d,salt)=>salt?1.1:0},turtle:{max:2,w:(d,salt)=>salt&&d<130?0.5:0},ray:{max:2,w:(d,salt)=>salt&&d>25?0.6:0},shark:{max:2,bad:1,w:(d,salt)=>salt&&d>30?0.45:0},giant:{max:1,w:(d,salt)=>salt&&d>60?0.03:0}},SEAN=Object.keys(SEAK);
let swBurst=0,swCnt=null,swLast=[],swN=0;
on('step',()=>{if(swSch.length)for(const s of swSch)if(s.x>VX-160&&s.x<VX+viewW()+160&&s.y>VY-160&&s.y<VY+viewH()+160)swSchStep(s);
  if(war.on||genBusy())return;const slot=(frame+13)%30;if(slot&&!(swBurst>0&&swCnt))return;const L=slot?swLast:wildSpots(),hw=viewW()/2+300,hh=viewH()/2+240,near=(x,y,m)=>{for(const p of L)if(Math.abs(x-p[0])<hw+m&&Math.abs(y-p[1])<hh+m)return true;return false};
  if(!slot){swLast=L;for(let k=swSch.length-1;k>=0;k--){const s=swSch[k];if(s.n<2||!G.wild||!near(s.x,s.y,40))swSch.splice(k,1)}}const cnt=slot?swCnt:swCnt={};let n=slot?swN:0;
  if(!slot)for(let k=units.length-1;k>=0;k--){const u=units[k];if(!u.sea||!u.wild)continue;if(!G.wild||!near(u.x,u.y,u.kind==='giant'?260:0)||(G.mode!=='play'&&u.kind==='shark'&&!wildSeen(u.x,u.y,20))){wildDrop(u);continue}cnt[u.kind]=(cnt[u.kind]||0)+1;n++}
  if(!G.wild||!L.length||units.length>155)return;const p=L[(frame/30|0)%L.length],jump=slot>0;if(!slot&&Math.hypot(p[0]-swJumpX,p[1]-swJumpY)>viewW()*0.45)swBurst=40;if(!slot&&(L.length<2||swBurst===40)){swJumpX=p[0];swJumpY=p[1]}swN=n;if(slot)swBurst-=2;
  for(let q=0,m=jump?2:4;q<m;q++){const x=(p[0]+(rnd()-0.5)*(hw*2-60))|0,y=(p[1]+(rnd()-0.5)*(hh*2-60))|0;if(!swIs(x,y)||!swIs(x,y-5)||!swIs(x-8,y)||!swIs(x+8,y)||!swIs(x,y+3))continue;const see=wildSeen(x,y,16);if(see&&!jump)continue;const salt=type[y*W+x]!==WATER,d=y-surfTop(x);
    if(swSch.length<5&&rnd()<(salt?0.4:0.6)){let c=0;for(const s of swSch)if(Math.abs(s.x-x)<70)c++;if(c<(salt?2:1))swSchool(x,y,!salt,true);continue}
    let sum=0;const w=SEAN.map(k=>{const o=SEAK[k];let v=(cnt[k]||0)>=o.max||(see&&o.bad)?0:o.w(d,salt);if(o.bad&&G.mode!=='play')v=0;sum+=v;return v});if(!sum||n>=15||rnd()<0.35)continue;let r=rnd()*sum,k=0;while(k<w.length-1&&(r-=w[k])>0)k++;const K=SEAN[k];if(K==='giant'&&!(swIs(x-34,y)&&swIs(x+34,y)&&swIs(x,y-20)&&swIs(x,y+20)))continue;if(!salt&&cnt.fish>=2)continue;
    const u=addUnit(K,x,y);if(u){cnt[K]=(cnt[K]||0)+1;swN=++n}}});
