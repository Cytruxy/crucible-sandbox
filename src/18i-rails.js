/* ================= Rails and mine carts =================
   A track is one line of rail cells. A cart looks at the rail cells close to it, takes their middle and their direction, and rides that line,
   so any smooth line works: slopes, hills, even loops.
   aux of a rail cell: bits 0-1 lane (0 = every cart, 1 or 2 = only carts in that lane, used where a loop crosses itself), bit 2 laid towards the left.
   A cart keeps its lane while that lane goes on ahead, and changes when it ends. */
const RAIL=def({name:'Rail',state:'solid',color:'#4d4038',den:3,hard:6,cond:0.4,busy:0,desc:'Track for mine carts. Lay it with the Rail tool, which keeps the bends smooth and builds scaffold over gaps.'});
const RAILP=def({name:'Powered rail',state:'solid',color:'#8a6a24',den:3,hard:6,cond:0.6,elec:1,busy:0,desc:'Pulls carts along gently, uphill too. With current from a battery or generator it shoots them forward.'});
const RAILS=def({name:'Rail stop',state:'solid',color:'#8d3128',den:3,hard:6,cond:0.6,elec:1,busy:0,desc:'Brakes a cart, tips out its load and holds it. Current sends the cart on its way.'});
const RPOST=def({name:'Rail scaffold',state:'solid',color:'#8a623a',den:0.7,hard:2.5,cond:0.1,busy:0,flam:0.004,ign:300,burnT:700,burnTo:'Ash',desc:'Timber legs under a track. Miners, craft and carts pass in front of it.'});
const isRail=new Uint8Array(MAXM);isRail[RAIL]=isRail[RAILP]=isRail[RAILS]=1;vThru[RPOST]=1;
if(typeof passT!=='undefined'){passT[RPOST]=1;passT[RAIL]=passT[RAILP]=passT[RAILS]=2}
/* ---- the line through the rail cells near a point ---- */
const rF={x:0,y:0,tx:1,ty:0,n:0,ah:0,pw:0,el:0,st:0,left:0};
function railFit(px,py,tx,ty,lane,R,sg){const x0=Math.floor(px-R),x1=Math.floor(px+R),y0=Math.floor(py-R),y1=Math.floor(py+R),R2=R*R;let n=0,sx=0,sy=0,xx=0,yy=0,xy=0,ah=0,pw=0,el=0,st=0,lf=0,c=0;
  for(let y=y0;y<=y1;y++){if(y<1||y>=H-1)continue;for(let x=x0;x<=x1;x++){if(x<1||x>=W-1)continue;const i=(y<<WB)+x,t=type[i];if(!isRail[t]||(flags[i]&LOOSE))continue;const a=aux[i]&3;if(a&&lane&&a!==lane)continue;
    const dx=x+0.5-px,dy=y+0.5-py,d2=dx*dx+dy*dy;if(d2>R2)continue;const al=dx*tx+dy*ty,cr=dy*tx-dx*ty;if(Math.abs(cr)>Math.abs(al)*0.7+1.75)continue;
    const w=1.05-d2/R2;n+=w;c++;sx+=dx*w;sy+=dy*w;xx+=dx*dx*w;yy+=dy*dy*w;xy+=dx*dy*w;if(al*sg>0.7)ah++;if(d2<9){if(t===RAILP){pw++;if(elec[i]>0)el++}else if(t===RAILS){st++;if(elec[i]>0)el++}if(aux[i]&4)lf++}}}
  rF.n=c;rF.ah=ah;rF.pw=pw;rF.el=el;rF.st=st;rF.left=lf>1?1:0;if(c<2)return false;const mx=sx/n,my=sy/n,th=0.5*Math.atan2(2*(xy/n-mx*my),(xx/n-mx*mx)-(yy/n-my*my));let dx=Math.cos(th),dy=Math.sin(th);if(dx*tx+dy*ty<0){dx=-dx;dy=-dy}
  rF.x=px+mx;rF.y=py+my;rF.tx=dx;rF.ty=dy;return true}
/* ================= Laying track ================= */
const rCh=new Set(); // chunks that hold rail or scaffold
function railCell(x,y,t,lane,left){x=Math.floor(x);y=Math.floor(y);if(x<2||y<2||x>=W-2||y>=H-2)return 0;const i=(y<<WB)+x,o=type[i];if(o===WALL||(mHard[o]>=1e5&&mState[o]!==GAS))return 0;let ln=lane;if(isRail[o]){const a=aux[i]&3;ln=a===lane?lane:0;if(o===t&&ln===a)return 0;if(t===RAIL&&o!==RAIL)t=o}
  if(mVeh[o])vHole(i);setCell(i,t);aux[i]=ln|(left?4:0);stamp[i]=fs;rCh.add(ckOf(i));return isRail[o]?0:1}
/* cuts the room a cart and its miner need above the track */
function railRoom(x,y,ux,uy,n){for(let h=1.5;h<=n;h+=0.7){const X=Math.floor(x+ux*h),Y=Math.floor(y+uy*h);for(let q=0;q<2;q++){const xx=X+q;if(xx<2||Y<2||xx>=W-2||Y>=H-2)continue;const i=(Y<<WB)+xx,t=type[i];if(!t||isRail[t]||t===RPOST||mVeh[t])continue;const s=mState[t];if((s===SOLID||s===POWDER)&&digChance(t)>0)setCell(i,0)}}}
/* legs down to the ground */
function railLeg(x,y){x=Math.floor(x);y=Math.floor(y)+1;let d=0;while(d<230&&y+d<H-2){const i=((y+d)<<WB)+x,t=type[i];if(isRail[t]||t===RPOST||(t&&blocks(x,y+d)&&!(typeof passT!=='undefined'&&passT[t])))break;d++}
  if(d<3||d>=230||isRail[type[((y+d)<<WB)+x]])return;for(let k=0;k<d;k++){const i=((y+k)<<WB)+x;setCell(i,RPOST);stamp[i]=fs;rCh.add(ckOf(i))}
  for(const s of [-1,1])for(let k=1;k<=3&&k<d-1;k++){const i=((y+3-k)<<WB)+x+s*k;if(!type[i]){setCell(i,RPOST);stamp[i]=fs}}}
/* a pen that walks forward and bends: turn is the change of direction for each cell */
function railPen(x,y,a){return{x,y,a,up:Math.cos(a)>=0?1:-1,n:0,made:0,left:Math.cos(a)<0,h:[],m:new Map(),ln:0}}
/* the pen has come back to its own track: a loop. Its first half goes to lane 1, its second half to lane 2 */
function railLoop(p,j){const n=p.n,mid=(j+n)/2;for(let s=Math.max(0,j-26);s<n;s++){const i=p.h[s];if(i===undefined||!isRail[type[i]])continue;const ln=Math.abs(s-j)<4||s>n-4||Math.abs(s-mid)<4?0:s<mid?1:2;aux[i]=(aux[i]&4)|ln;rCh.add(ckOf(i))}p.ln=28}
function railStep(p,turn,t,lane,cut){p.a+=turn;const c=Math.cos(p.a),s=Math.sin(p.a);p.x+=c;p.y+=s;p.n++;{const i=(Math.floor(p.y)<<WB)+Math.floor(p.x);if(p.h&&!lane){const j=p.m.get(i);if(j!==undefined&&p.n-j>60&&p.ln<=0)railLoop(p,j);else if(j===undefined)p.m.set(i,p.n);if(p.ln>0&&--p.ln<25)lane=2}if(p.h)p.h[p.n]=i}p.made+=railCell(p.x,p.y,t,lane,p.left);const ux=s*p.up,uy=-c*p.up;railRoom(p.x,p.y,ux,uy,cut);if(p.n%14===7&&uy<-0.6)railLeg(p.x,p.y)}
/* the open end of a track near (x,y), or null */
function railEnd(x,y,R){let best=null,bd=R;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const X=Math.floor(x+dx),Y=Math.floor(y+dy);if(X<2||Y<2||X>=W-2||Y>=H-2||!isRail[type[(Y<<WB)+X]])continue;const d=Math.hypot(dx,dy);if(d>=bd)continue;
    if(!railFit(X+0.5,Y+0.5,0,0,1,4.2,1))continue;let f=0,b=0;const tx=rF.tx,ty=rF.ty;for(let q=-4;q<=4;q++)for(let r=-4;r<=4;r++){const xx=X+r,yy=Y+q;if(xx<1||yy<1||xx>=W-1||yy>=H-1||!isRail[type[(yy<<WB)+xx]])continue;const al=r*tx+q*ty;if(al>0.7)f++;else if(al<-0.7)b++}
    if(f&&b)continue;bd=d;best={x:X+0.5,y:Y+0.5,a:f?Math.atan2(-ty,-tx):Math.atan2(ty,tx)}}return best}
let rPen=null;
const railPay=(key,u)=>{if(!u)return true;if(invCount(key)>=1){invTake(key,1);return true}return false};
/* follows the pointer in smooth bends of 18 cells radius. u is the miner who pays for it, if any */
function railDraw(cx,cy,first,t,u){const x=cx+0.5,y=cy+0.5,key=M[t].name;
  if(first){const e=railEnd(x,y,8);if(e)rPen=railPen(e.x,e.y,e.a);else{let g=0;while(g<9&&!blocks(cx,Math.floor(y)+g+1))g++;rPen={x,y:g<9?Math.floor(y)+g+0.5:y,a:null,n:0,made:0,h:[],m:new Map(),ln:0}}return 0}
  const p=rPen;if(!p)return 0;let made=0;for(let k=0;k<90;k++){const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<(p.a===null?7:3))break;let w=Math.atan2(dy,dx);if(Math.abs(Math.sin(w))<0.1)w=Math.cos(w)>0?0:Math.PI;
    if(p.a===null){p.a=w;p.up=Math.cos(w)>=0?1:-1;p.left=Math.cos(w)<0;railCell(p.x,p.y,t,0,p.left)}const df=vNorm(w-p.a);if(Math.abs(df)>1.6&&d<37)break;if(!railPay(key,u)){if(u)say('No rails left');rPen=null;break}
    railStep(p,vClamp(df,-1/18,1/18),t,0,14);made++}
  return made}
TOOLFN.rail=(x,y,first)=>{if(railDraw(x,y,first,RAIL))vSndAt('clang',x,y,0.3)};
/* powered rail: changes track you draw over, or lays new powered track */
function railMark(cx,cy,first,t,R,u){let n=0;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const x=cx+dx,y=cy+dy;if(x<1||y<1||x>=W-1||y>=H-1)continue;const i=(y<<WB)+x;if(isRail[type[i]]&&type[i]!==t){if(!railPay(M[t].name,u))return n;const a=aux[i];setCell(i,t);aux[i]=a;stamp[i]=fs;rCh.add(ckOf(i));n++}}return n}
TOOLFN.railp=(x,y,first)=>{if(first)rPen=null;if(railMark(x,y,first,RAILP,3))return;if(first&&!railNear(x,y,3))railDraw(x,y,true,RAILP);else if(rPen)railDraw(x,y,false,RAILP)};
const railNear=(x,y,R)=>{for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const X=x+dx,Y=y+dy;if(X>0&&Y>0&&X<W&&Y<H&&isRail[type[(Y<<WB)+X]])return true}return false};
TOOLFN.railx=(x,y,first)=>{if(!railMark(x,y,first,RAILS,7)&&first)say('Click on a track to turn a piece of it into a stop')};
function vSndAt(n,x,y,v){sfx(n,x,y,v)}
/* ---- a whole ride: station, powered climb, drop, loop, hill, stop ---- */
TOOLFN.railset=(cx,cy,first)=>{if(!first)return;const L=repDir===2||repDir===3,m=L?-1:1;let y0=cy;for(let k=0;k<60&&!blocks(cx,y0+1);k++)y0++;if(!blocks(cx,y0+1))y0=cy;
  const p=railPen(cx+0.5,y0-1.5,L?Math.PI:0),go=(n,k,t,ln)=>{for(let q=0;q<n;q++)railStep(p,(k||0)*m,t||RAIL,ln||0,15)},bend=(ang,r,t)=>{const n=Math.round(Math.abs(ang)*r);go(n,ang/n,t)};const by=p.y;
  go(30,0,RAILS);go(10,0,RAILP);bend(-0.72,30,RAILP);while(p.y>by-92&&p.n<400)go(1,0,RAILP);bend(0.72,26,RAILP);go(8);bend(0.9,30);while(p.y<by-13.6&&p.n<600)go(1);bend(-0.9,36);p.y=by;p.a=L?Math.PI:0;
  go(26,0,RAILP);const r=21,q=Math.round(6.2832*r),k=-1/r;go(22,0,RAIL,1);go(3);const bx=p.x;
  for(let s=0;s<q;s++){const ln=s<3||s>q-4||Math.abs(s-q/2)<4?0:s<q/2?1:2;railStep(p,k*m,RAIL,ln,15)}p.x=bx;p.y=by;p.a=L?Math.PI:0;go(3);go(22,0,RAIL,2);
  go(20,0,RAILP);bend(-0.5,36);bend(1,40);bend(-0.5,36);p.y=by;p.a=L?Math.PI:0;go(24);bend(-0.32,40);bend(0.64,44);bend(-0.32,40);p.y=by;p.a=L?Math.PI:0;go(16);go(34,0,RAILS);bend(-1.1,13);
  const rd=repDir;repDir=0;const cs=[9,24].map(d=>addUnit('cart',Math.floor(cx+m*d),Math.floor(by),{}));if(cs[0]&&cs[1])rLinks.set(rKey(cs[0],cs[1]),1);repDir=rd;vSndAt('clang',cx,cy,0.8);say('The ride is ready. Click a cart with this tool and hold '+(L?'A':'D')+' to set off.')};
/* ================= Smooth picture of the track ================= */
const rPic=new Map();let rScan=0;
function railPicture(c){const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;let n=0,sig=0;const cells=[];for(let y=y0;y<y0+CS;y++)for(let i=(y<<WB)+x0,e=i+CS;i<e;i++){const t=type[i];if(isRail[t]||t===RPOST){if(flags[i]&LOOSE)continue;n++;sig=(sig*31+(i&4095)*7+t+aux[i]*3)|0;cells.push(i)}}
  if(!n){rCh.delete(c);rPic.delete(c);return}rCh.add(c);const old=rPic.get(c);if(old&&old.sig===sig)return;const o={sig,rail:new Path2D(),pow:new Path2D(),stop:new Path2D(),tie:new Path2D(),post:new Path2D(),pts:[]};
  for(const i of cells){const x=i&WM,y=i>>WB,t=type[i];if(t===RPOST){if(type[i-W]!==RPOST){let k=0;while(k<CS&&type[i+k*W]===RPOST)k++;if(k>2){o.post.moveTo(x+0.5,y);o.post.lineTo(x+0.5,y+k)}}const s=type[i+W-1]===RPOST&&type[i-1]!==RPOST?-1:type[i+W+1]===RPOST&&type[i+1]!==RPOST?1:0;if(s){o.post.moveTo(x+0.5,y+0.5);o.post.lineTo(x+0.5+s,y+1.5)}continue}
    if(!railFit(x+0.5,y+0.5,0,0,aux[i]&3,4.2,1))continue;const al=(x+0.5-rF.x)*rF.tx+(y+0.5-rF.y)*rF.ty,qx=rF.x+rF.tx*al,qy=rF.y+rF.ty*al,P=t===RAILP?o.pow:t===RAILS?o.stop:o.rail;P.moveTo(qx-rF.tx*0.95,qy-rF.ty*0.95);P.lineTo(qx+rF.tx*0.95,qy+rF.ty*0.95);
    if((Math.abs(rF.tx)>Math.abs(rF.ty)?x:y)%3===0){o.tie.moveTo(qx-rF.ty*1.3,qy+rF.tx*1.3);o.tie.lineTo(qx+rF.ty*0.2,qy-rF.tx*0.2)}if(t!==RAIL&&(x+y)%5===0)o.pts.push(qx,qy,i)}
  rPic.set(c,o)}
on('wipe',()=>{rCh.clear();rPic.clear();rPen=null});on('ready',()=>{rCh.clear();rPic.clear()});
on('back',g=>{const w=viewW(),h=viewH(),x0=Math.max(0,Math.floor(CX0)>>CB),x1=Math.min(CW-1,Math.floor(CX0+w)>>CB),y0=Math.max(0,Math.floor(CY0)>>CB),y1=Math.min(CH-1,Math.floor(CY0+h)>>CB),nx=x1-x0+1,ny=y1-y0+1,N=nx*ny;if(N<1)return;
  for(let k=0;k<3;k++){rScan=(rScan+1)%N;railPicture((y0+((rScan/nx)|0))*CW+x0+rScan%nx)}if(!rCh.size)return;
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){const c=cy*CW+cx;if(!rCh.has(c))continue;if(!rPic.has(c))railPicture(c);const o=rPic.get(c);if(!o)continue;
    g.lineCap='butt';g.strokeStyle='#3d2813';g.lineWidth=1.5;g.stroke(o.post);g.strokeStyle='#a87a48';g.lineWidth=0.95;g.stroke(o.post);g.lineCap='round';g.strokeStyle='#5b3a1d';g.lineWidth=1.05;g.stroke(o.tie);
    g.strokeStyle='#1d2125';g.lineWidth=1.25;g.stroke(o.rail);g.stroke(o.pow);g.stroke(o.stop);g.lineWidth=0.62;g.strokeStyle='#b9c4cd';g.stroke(o.rail);g.strokeStyle='#ffc247';g.stroke(o.pow);g.strokeStyle='#ff6a55';g.stroke(o.stop);
    for(let k=0;k<o.pts.length;k+=3)if(elec[o.pts[k+2]]>0)fxGlow(o.pts[k],o.pts[k+1],3.2,type[o.pts[k+2]]===RAILS?'#ff7a5a':'#6fd0ff',0.45)}});

/* ================= Mine cart ================= */
const rLinks=new Map(),CARTL=15.6,CARTMAX=170;on('wipe',()=>rLinks.clear());
const rKey=(a,b)=>a.uid<b.uid?a.uid+'|'+b.uid:b.uid+'|'+a.uid;
/* puts the cart on the rail near its wheels, if it lies the right way */
function cartRail(u,R){const oc=UK.cart.oc,sa=Math.sin(u.a),ca=Math.cos(u.a),mx=u.x,my=vMid(u),px=mx-sa*oc,py=my+ca*oc;for(const ln of [u.lane||1,3-(u.lane||1)]){if(!railFit(px,py,ca,sa,ln,R,1)||rF.n<3)continue;const off=(rF.x-px)*-rF.ty+(rF.y-py)*rF.tx;if(Math.abs(off)>R*0.72)continue;if(Math.abs(rF.tx*sa-rF.ty*ca)>0.62)continue;
    u.on=1;u.lane=ln;u.px=px-rF.ty*off;u.py=py+rF.tx*off;u.tx=rF.tx;u.ty=rF.ty;u.s=u.vx*rF.tx+u.vy*rF.ty;u.cv=0;u.w=0;u.off=0;cartPlace(u);return true}return false}
function cartPlace(u){const oc=UK.cart.oc;u.x=u.px+u.ty*oc;u.y=u.py-u.tx*oc+oc;u.a=Math.atan2(u.ty,u.tx)}
function cartOff(u,why){u.on=0;u.wait=30;u.vx=u.tx*u.s;u.vy=u.ty*u.s;u.w=vClamp(u.cv*u.s,-0.08,0.08);u.mu=0.6;if(why)vSnd('clang',u,0.6)}
/* what is in the way of the tub: 0 nothing, 1 loose, 2 solid */
function cartBlock(u,sg){const x=u.x+u.tx*sg*5.6,y=vMid(u)+u.ty*sg*5.6;let r=0;for(let dy=-3;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=Math.floor(x+dx),Y=Math.floor(y+dy);if(!vSolid(X,Y))continue;if(X<1||Y<1||X>=W-1||Y>=H-1)return 2;const i=(Y<<WB)+X,t=type[i];if(isRail[t])continue;if(mState[t]===POWDER||(flags[i]&LOOSE)){r=Math.max(r,1);wake(i);flags[i]|=LOOSE;vx[i]=vClamp(u.tx*u.s*1.3+(rnd()-0.5)*0.6,-5,5);vy[i]=vClamp(u.ty*u.s-0.5-rnd()*0.8,-5,5)}else return 2}return r}
/* loose stuff that falls into the tub */
function cartCatch(u){if(u.n>=CARTMAX||u.tp>0||Math.cos(u.a)<0.55)return;for(let q=0;q<4;q++)for(let lx=-5.4;lx<=5.4;lx+=0.9){const p=vPt(u,lx,-5.2+q),x=Math.floor(p[0]),y=Math.floor(p[1]);if(x<1||y<1||x>=W-1||y>=H-1)continue;const i=(y<<WB)+x,t=type[i];if(!t)continue;const s=mState[t];if(!(s===POWDER||(s===SOLID&&(flags[i]&LOOSE)))||isRail[t]||mVeh[t]||digChance(t)<0)continue;
    u.load[t]=(u.load[t]||0)+1;u.n++;if(temp[i]>300)uHurt(u,0.2);wake(i);type[i]=0;flags[i]=0;life[i]=0;aux[i]=0;store[i]=0;vx[i]=0;vy[i]=0;elec[i]=0;if(rnd()<0.2)vSnd('tap',u,0.2);if(u.n>=CARTMAX)return}}
/* where the load goes: under the track when it is open below, else over the side with no track */
function cartTip(u){if(u.tp>0||!u.n)return;u.tp=170;const sg=u.s<0?-1:u.s>0?1:u.fc||1;u.td=sg;u.bot=0;if(u.on){const free=s=>!railNear(Math.floor(u.px+u.tx*s*12),Math.floor(u.py+u.ty*s*12),3);if(free(sg))u.td=sg;else if(free(-sg))u.td=-sg;else{let d=1;const x=Math.floor(u.px);while(d<9&&!blocks(x,Math.floor(u.py)+d))d++;u.bot=d>=8?1:0}}vSnd('clang',u,0.6)}
function cartPour(u){if(u.tp<=0)return;u.tp--;if(u.tp<130&&u.tp>40&&u.n){for(let k=0;k<3&&u.n;k++){let t=0;for(const q in u.load)if(u.load[q]>0){t=+q;if(rnd()<0.5)break}if(!t){u.n=0;break}
    let p;if(u.bot)p=[u.px+(rnd()*2-1)*4,u.py+1.6+rnd()*2];else{const a=cartTub(u);p=vPt(u,u.td*(5+rnd()*4.5),-6.5*Math.sin(a)*0.6-1+rnd()*2.5);}const x=Math.floor(p[0]),y=Math.floor(p[1]);if(x<2||y<2||x>=W-2||y>=H-2)continue;let j=-1;for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,-1],[1,-1],[-1,-1],[2,0],[-2,0]]){const i=((y+dy)<<WB)+x+dx,o=type[i];if(!o||mState[o]===GAS||mState[o]===LIQUID){j=i;break}}if(j<0)continue;
    setCell(j,t);stamp[j]=fs;if(mState[t]===SOLID)flags[j]|=LOOSE;vx[j]=u.bot?(rnd()-0.5)*0.6:u.td*u.tx*(0.6+rnd()*0.7);vy[j]=u.bot?0.6:-0.2;u.load[t]--;u.n--;if(u.load[t]<=0)delete u.load[t]}if(u.n&&u.tp<44)u.tp=44}if(!u.n&&u.tp>45)u.tp=45}
const cartTub=u=>{if(u.tp<=0||u.bot)return 0;const q=u.tp>130?(170-u.tp)/40:u.tp<40?u.tp/40:1;return q*q*(3-2*q)*2};
defUnit('cart',{name:'Mine cart',team:0,seat:true,tool:true,hp:260,h:11,oc:5.7,hl:8,hh:6,ii:0.035,hard:1.6,dmg:40,boom:2,knock:1,hull:[[-4.3,-1,3.4,0.6],[4.3,-1,3.4,0.6],[0,-0.6,3.4,0.6]],wet:[[0,0],[0,3]],
  help:'You are riding the mine cart: A and D push it along, S brakes, F tips out the load. Powered rails pull it uphill, a rail stop holds and empties it, and other carts couple on when they touch. Too slow at the top of a loop and it falls. Esc gets out.',
  box:vBox,make(u){u.dir=1;u.a=0;u.w=0;u.on=0;u.s=0;u.tx=1;u.ty=0;u.px=u.x;u.py=u.y;u.lane=1;u.load={};u.n=0;u.tp=0;u.td=1;u.bot=0;u.wh=0;u.cv=0;u.off=0;u.wait=0;u.fc=repDir===2||repDir===3?-1:1;u.bias=0;u.fl=1;
    let b=null,bd=12;for(let dy=-11;dy<=11;dy++)for(let dx=-6;dx<=6;dx++){const x=Math.floor(u.x)+dx,y=Math.floor(u.y)+dy;if(x<1||y<1||x>=W-1||y>=H-1||!isRail[type[(y<<WB)+x]])continue;const d=Math.hypot(dx,dy);if(d<bd){bd=d;b=[x+0.5,y+0.5]}}
    if(b&&railFit(b[0],b[1],0,0,1,4.2,1)){if(rF.tx<0){rF.tx=-rF.tx;rF.ty=-rF.ty}u.a=Math.atan2(rF.ty,rF.tx);u.x=b[0]+rF.ty*5.7;u.y=b[1]-rF.tx*5.7+5.7;cartRail(u,4.2)}u.ox=u.x;u.oy=u.y},
  info:u=>`${vKmh(Math.abs(u.on?u.s:Math.hypot(u.vx,u.vy)))} km/h · load ${Math.round(u.n/CARTMAX*100)}%`,warn:u=>u.on?'':'Off the rails',
  step(u){const I=u.in,ctl=u.ctl,g=0.03,kx=ctl?(I.r?1:0)-(I.l?1:0):0;if(ctl&&vEdge(u,'f'))cartTip(u);if(!u.load)u.load={};if(((frame+u.uid)&1)===0)cartCatch(u);cartPour(u);if(u.wait>0)u.wait--;if(kx)u.free=12;else if(u.free>0)u.free--;
    if(!u.on){const l=vLeg(u,-4.2,2.2,3.5,0.035,0.15)+vLeg(u,4.2,2.2,3.5,0.035,0.15);u.vy+=g;if(l>0){u.vx+=kx*0.006*Math.cos(u.a);u.vx*=ctl&&I.d?0.95:0.997;u.wh+=u.vx*0.6}const wet=vWet(u);if(wet){u.vx*=0.97;u.vy=u.vy*0.95}u.mu=0.6;vRoll(u);if(u.dead)return;if(u.n&&u.tp<=0&&Math.cos(u.a)<0){u.tp=128;u.td=1;u.bot=0}
      if(ctl&&!l&&u.gnd&&Math.cos(u.a)<0.5&&(kx||I.u)){u.w+=(kx||1)*0.012;u.vy-=0.045}if(u.wait<=0)cartRail(u,4.2);vHeat(u,700);return}
    // on the rail
    const m=1+u.n/CARTMAX*1.2;u.s+=g*u.ty;u.s*=0.9994;const sx=Math.abs(u.tx)>0.12?Math.sign(u.tx):Math.sign(u.s)||1;if(kx&&Math.abs(u.s)<1.6)u.s+=kx*sx*0.0065;if(ctl&&I.d){u.s*=0.955;if(Math.abs(u.s)>0.4&&(frame&1))fxSparks(u.px+(rnd()-0.5)*8,u.py-0.5,1,'#ffc65a',0.6)}
    if(u.pw){const d0=u.lf?-1:1,d1=(u.tx*d0>=0||Math.abs(u.tx)<0.1)?1:-1,v=Math.abs(u.s)<0.3?(kx?kx*sx:d1):Math.sign(u.s),a=Math.abs(u.s)*(Math.sign(u.s)===v?1:-1);if(!(ctl&&I.d)){if(u.el){if(a<3)u.s+=v*0.034}else if(a<0.72)u.s+=v*0.03;else if(a<2.1&&u.ty*v>-0.2)u.s+=v*0.0045}}
    if(u.st){if(u.el){if(Math.abs(u.s)<1.4)u.s+=(u.lf?-1:1)*Math.sign(u.tx||1)*0.03}else if(!(u.free>0)){const v=Math.abs(u.s);u.s-=Math.sign(u.s)*Math.min(v,v*0.1+0.17);if(v>0.3&&(frame&1))fxSparks(u.px,u.py-0.5,2,'#ffc65a',0.6);if(Math.abs(u.s)<0.05){u.s=0;if(!u.stq){u.stq=1;if(u.n)cartTip(u)}}}}else u.stq=0;
    u.s=vClamp(u.s,-4.5,4.5);if(Math.abs(u.s)>0.04)u.fc=u.s<0?-1:1;
    let d=u.s+u.bias;u.bias=0;if(Math.abs(d)>1e-4){const sg=d<0?-1:1,b=Math.abs(u.s)>0.02?cartBlock(u,sg):0;if(b===2){const v=Math.abs(u.s);if(v>0.25){vCrash(u,v,u.x+u.tx*sg*7,vMid(u)+u.ty*sg*7);if(u.dead)return}u.s*=-0.22;d=0}else if(b===1)u.s*=0.93;
      const n=Math.max(1,Math.ceil(Math.abs(d))),e=d/n;for(let k=0;k<n;k++){const qx=u.px+u.tx*e,qy=u.py+u.ty*e;let ok=railFit(qx,qy,u.tx,u.ty,u.lane,4.2,sg);if(!ok||!rF.ah){const o=railFit(qx,qy,u.tx,u.ty,3-u.lane,4.2,sg);if(o&&rF.ah){u.lane=3-u.lane;ok=true}else ok=false}
        if(!ok){u.px=qx;u.py=qy;cartPlace(u);cartOff(u);u.wait=12;break}
        const off=(rF.x-qx)*-rF.ty+(rF.y-qy)*rF.tx,ox=u.tx,oy=u.ty;let tx=ox+(rF.tx-ox)*0.45,ty=oy+(rF.ty-oy)*0.45;const l=Math.hypot(tx,ty);tx/=l;ty/=l;u.px=qx-rF.ty*off*0.45;u.py=qy+rF.tx*off*0.45;u.tx=tx;u.ty=ty;const dT=(ox*ty-oy*tx)/e;u.cv+=(vClamp(dT,-0.2,0.2)-u.cv)*0.12;
        // pressed onto the rail, or thrown off it? positive bend of the line is away from the wheels
        const press=-u.cv*u.s*u.s+g*tx;if(press<(tx>0.2?-0.15:-0.012)){if(++u.off>4){cartPlace(u);cartOff(u,1);break}}else u.off=0}
      u.pw=rF.pw>1;u.el=rF.el>0;u.st=rF.st>1;u.lf=rF.left}else if((frame&7)===0){if(railFit(u.px,u.py,u.tx,u.ty,u.lane,4.2,1)||railFit(u.px,u.py,u.tx,u.ty,3-u.lane,4.2,1)){u.pw=rF.pw>1;u.el=rF.el>0;u.st=rF.st>1;u.lf=rF.left}else{cartOff(u);u.wait=0}}
    if(u.on)cartPlace(u);u.wh+=u.s*0.6;u.vx=u.tx*u.s;u.vy=u.ty*u.s;
    // other carts: bump, push and couple
    if(u.on)for(const o of units){if(o.kind!=='cart'||o.uid<=u.uid||!o.on||o.dead)continue;const dx=o.px-u.px,dy=o.py-u.py;if(Math.abs(dx)>26||Math.abs(dy)>26)continue;const D=Math.hypot(dx,dy);if(rLinks.has(rKey(u,o))){const f=Math.max(u.free||0,o.free||0)-1;if(f>(u.free||0))u.free=f;if(f>(o.free||0))o.free=f}const dr=dx*u.tx+dy*u.ty<0?-1:1,sn=u.tx*o.tx+u.ty*o.ty<0?-1:1,vo=o.s*sn,mo=1+o.n/CARTMAX*1.2,key=rKey(u,o),lk=rLinks.has(key),v=(m*u.s+mo*vo)/(m+mo),rel=(u.s-vo)*dr;
      if(D<CARTL&&rel>=-0.02){if(rel>0.5){vSnd('clang',u,Math.min(1,rel*0.5));fxSparks((u.px+o.px)/2,(u.py+o.py)/2-4,5,'#ffcf7a',0.7)}u.s=v;o.s=v*sn;if(!lk&&rel<1.3){rLinks.set(key,1);if(rel>0.05)vSnd('tap',u,0.6)}}
      if(D<CARTL){const q=(CARTL-D)*0.4;u.bias-=dr*q;o.bias+=dr*q*sn}else if(lk){if(D>24)rLinks.delete(key);else{if(rel<0){u.s=v;o.s=v*sn}const q=Math.min(0.6,(D-CARTL)*0.35);u.bias+=dr*q;o.bias-=dr*q*sn}}}
    const sp=Math.abs(u.s);if(sp>0.15){vHum(u,'rail',Math.min(1,sp*0.35),0.6+sp*0.25);if(sp>1.8&&rnd()<sp*0.08)fxSparks(u.px-u.tx*u.fc*4,u.py-0.6,1,'#ffb84a',0.5)}if((frame&3)===0)vHeat(u,700)},
  die(u){rLinks.forEach((v,k)=>{if(k.split('|').includes(''+u.uid))rLinks.delete(k)});for(const t in u.load)uDebris(u,+t,u.load[t]);uDebris(u,WRECK,60);explode(Math.round(u.x),Math.round(vMid(u)),2,false);say('The mine cart was wrecked')},
  draw(g,u){const on=u.ctl;g.save();g.translate(u.x,vMid(u));g.rotate(u.a);
    // coupling
    for(const o of units){if(o.kind!=='cart'||o.uid===u.uid||!rLinks.has(rKey(u,o)))continue;const s=(o.x-u.x)*Math.cos(u.a)+(vMid(o)-vMid(u))*Math.sin(u.a)<0?-1:1;g.strokeStyle='#20252a';g.lineWidth=0.9;vPoly(g,s*5,2.7,s*8.1,2.7);g.stroke();g.strokeStyle='#8b959d';g.lineWidth=0.35;g.stroke()}
    // frame and wheels
    vRR(g,-6.6,2.1,13.2,1.5,0.5);vInk(g,vGrad(g,'cFr',0,2,0,3.6,0,'#59636c',1,'#22282d'),'#101316',0.25);for(const x of [-6.9,6.9]){vRR(g,x-0.6,1.9,1.2,1.7,0.3);vInk(g,'#7a848c','#14181b',0.25)}
    const a=cartTub(u);g.save();if(a){g.translate(u.td*4.6,1.8);g.rotate(a*u.td);g.translate(-u.td*4.6,-1.8)}
    if(on)vCrew(g,-0.4*u.fc,-6.3,1.25);
    // load
    if(u.n>0&&!(u.bot&&u.tp>0&&u.tp<60)){const h=u.n/CARTMAX;g.save();g.beginPath();g.moveTo(-6.3,-3.6);g.quadraticCurveTo(-3,-3.8-h*3.4,0,-3.9-h*3.6);g.quadraticCurveTo(3,-3.8-h*3.4,6.3,-3.6);g.lineTo(5.6,0);g.lineTo(-5.6,0);g.closePath();g.clip();const T=Object.keys(u.load);if(T.length){g.fillStyle=vHex(M[T[0]].rgb);g.fillRect(-7,-9,14,10);for(let k=0;k<46;k++){const r=((k*7919+13)%97)/97,q=((k*104729+7)%89)/89,t=T[Math.min(T.length-1,Math.floor(((k*31)%23)/23*T.length))];g.fillStyle=vHex(M[t].rgb);vCi(g,-6.4+r*12.8,-7.6+q*7,0.55+((k*3)%4)*0.17);g.fill();g.fillStyle=k&1?'rgba(0,0,0,.18)':'rgba(255,255,255,.14)';g.fill()}}g.restore()}
    g.beginPath();g.moveTo(-7.3,-3.9);g.lineTo(7.3,-3.9);g.lineTo(5.7,2.2);g.lineTo(-5.7,2.2);g.closePath();vInk(g,vGrad(g,'cTub',0,-4,0,2.2,0,'#a8683d',0.18,'#8d4f2b',0.6,'#6a371c',1,'#371a0c'),'#1f0e06',0.4);
    g.strokeStyle='#c9d1d7';g.lineWidth=0.95;vPoly(g,-7.5,-3.9,7.5,-3.9);g.stroke();g.strokeStyle='#59636c';g.lineWidth=0.35;vPoly(g,-7.5,-3.5,7.5,-3.5);g.stroke();g.strokeStyle='#3a4148';g.lineWidth=0.8;for(const x of [-4.2,0,4.2]){vPoly(g,x*1.12,-3.4,x*0.92,2);g.stroke()}g.fillStyle='#aab4bb';for(const x of [-4.2,0,4.2])for(const y of [-2.5,1]){vCi(g,x*(1.04-(y+2.5)*0.03),y,0.27);g.fill()}
    g.strokeStyle='rgba(255,214,170,.35)';g.lineWidth=0.4;vPoly(g,-6.8,-2.9,-5.5,1.7);g.stroke();g.restore();
    for(const x of [-4,4]){vCi(g,x,3.7,1.75);vInk(g,'#2b3238','#0c0e10',0.3);vCi(g,x,3.7,1.15);vInk(g,'#87929b');g.strokeStyle='#2b3238';g.lineWidth=0.32;for(let k=0;k<3;k++){const q=u.wh+k*1.0472;vPoly(g,x-Math.cos(q)*1.1,3.7-Math.sin(q)*1.1,x+Math.cos(q)*1.1,3.7+Math.sin(q)*1.1);g.stroke()}vCi(g,x,3.7,0.4);vInk(g,'#d6dde2')}
    // lamp
    g.fillStyle='#39424a';g.fillRect(u.fc>0?6.6:-8,-3.2,1.4,1.7);g.fillStyle=on?'#fff0b8':'#8d8a78';g.fillRect(u.fc>0?7.9:-8.3,-3,0.4,1.3);g.restore();
    const dk=vDark(u.x,vMid(u));if(on||(Math.abs(u.s)>0.2&&dk>0.5)){const p=vPt(u,8.2*u.fc,-2.4);vLamp(p[0],p[1],u.a+(u.fc<0?Math.PI:0),on?95:55,'#ffe3a0',(on?1:0.6)*dk);if(dk>0.4)fxLight(u.x,vMid(u)-3,0.4,0.34,0.22)}}});

/* ---- tools, items, recipes ---- */
TOOLS.push(['rail','Rail'],['railp','Powered rail'],['railx','Rail stop'],['cart','Mine cart'],['railset','Ready-made ride']);
Object.assign(TOOLINFO,{
  rail:'Hold and drag to lay track. It follows the pointer in smooth bends, starts from the end of a track when you begin near one, cuts its way through rock and stands on timber legs over gaps. Draw a circle for a loop.',
  railp:'Drag over a track to make it pull carts along, uphill too. On its own it is gentle. Give it current from a battery or a generator and it launches them.',
  railx:'Click a track to put a stop there. It brakes a cart, tips out what it carries and holds it. Current sends the cart on.',
  cart:'Click on or near a track to set down a mine cart, then click it to ride. A and D push, S brakes, F tips it out. Ore and sand that fall into it are carried along. Carts push each other and couple when they touch.',
  railset:'Click on open ground to build a whole ride: station, powered climb, drop, loop, hills and a stop, with two carts. Click a cart, then hold D to set off.'});
addTo('mach','@rail','@railp','@railx','@cart','@railset');
{const ic=typeof svg==='function'?svg:p=>'',lay=t=>({keep:true,hold:true,cd:1,use(x,y,u,first){if(t!==RAIL&&railMark(Math.floor(x),Math.floor(y),first,t,t===RAILS?4:3,u))return true;return railDraw(Math.floor(x),Math.floor(y),first,t===RAILS?RAIL:t,u)>0}}),
  body='stroke-width="1.4"',veh=(k,o)=>defItem(k,Object.assign(ITEMS[k]||{},o));
  defItem('Rail',Object.assign({desc:'Hold the button and drag to lay track for mine carts.',icon:ic('<path d="M4 9v7M9 9v7M15 9v7M20 9v7" stroke="#8a5a2e" stroke-width="2.4"/><path d="M2 10.5h20M2 14.5h20" stroke="#c3ccd4" stroke-width="1.8"/>')},lay(RAIL)));
  defItem('Powered rail',Object.assign({desc:'Drag over a track to make it pull carts along.',icon:ic('<path d="M4 9v7M9 9v7M15 9v7M20 9v7" stroke="#8a5a2e" stroke-width="2.4"/><path d="M2 10.5h20M2 14.5h20" stroke="#ffc247" stroke-width="1.8"/>')},lay(RAILP)));
  defItem('Rail stop',Object.assign({desc:'Use it on a track. Carts stop there and tip out their load.',icon:ic('<path d="M4 9v7M9 9v7M15 9v7M20 9v7" stroke="#8a5a2e" stroke-width="2.4"/><path d="M2 10.5h20M2 14.5h20" stroke="#ff6a55" stroke-width="1.8"/>')},lay(RAILS)));
  defItem('Mine cart',{unit:'cart',desc:'Rides on rails, carries you and your ore.',icon:ic('<path d="M3 7h18l-2.4 9H5.4Z" fill="#8d4f2b" stroke="#c9d1d7" stroke-width="1.3"/><circle cx="8" cy="18.5" r="2.1" fill="#59636c" stroke="#c9d1d7"/><circle cx="16" cy="18.5" r="2.1" fill="#59636c" stroke="#c9d1d7"/>')});
  veh('Submarine',{desc:'Dives in deep water. Torpedoes, searchlight and sonar.',icon:ic('<ellipse cx="12" cy="14" rx="9.5" ry="4.6" fill="#c3ccd4" stroke="#7b8a95"/><path d="M8.5 9.5 9.5 6h4l1.2 3.5" fill="#97a5ae"/><path d="M3.5 15.5h17" stroke="#a63f2b" stroke-width="2"/><circle cx="17.5" cy="13" r="2.2" fill="#6cc1c0"/>')});
  veh('Mole machine',{desc:'Drills tunnels in any direction and keeps what it digs.',icon:ic('<rect x="2.5" y="7" width="12" height="9" rx="2" fill="#f0ae2c" stroke="#7d4a0a"/><path d="M15 6.5 22 11.5 15 16.5Z" fill="#c3ccd4" stroke="#59636c"/><path d="M3 17.5h12" stroke="#59636c" stroke-width="2.6"/>')});
  veh('Helicopter',{desc:'Hovers, carries a minigun and rockets.',icon:ic('<path d="M2 5h20" stroke="#c3ccd4" stroke-width="1.6"/><path d="M13 5v3" stroke="#8b959d"/><path d="M3 10h7a7 7 0 0 1 11 5H9L7.500 12H3Z" fill="#4f7b97" stroke="#8fb2c9"/><path d="M8 19h12" stroke="#8b959d" stroke-width="1.6"/>')});
  veh('Plane',{desc:'Fast. Loops, guns and bombs.',icon:ic('<path d="M3 7l3 5h13a3 2.600 0 0 1 0 4H8L3 13Z" fill="#cf4631" stroke="#f27a5c"/><path d="M8 14.500h8" stroke="#f6ecd4" stroke-width="2"/><path d="M22 9v9" stroke="#c3ccd4" stroke-width="1.6"/>')});
  const B='Workbench';RECIPES.push({out:'Rail',n:30,need:{Iron:10,Planks:10},at:B},{out:'Powered rail',n:10,need:{Rail:10,Copper:10},at:B},{out:'Rail stop',n:10,need:{Rail:10,Iron:10},at:B},{out:'Mine cart',n:1,need:{Iron:60,Planks:20},at:B},
    {out:'Mole machine',n:1,need:{Steel:160,Diamond:20,Copper:60},at:B},{out:'Submarine',n:1,need:{Steel:140,Glass:60,Copper:60},at:B},{out:'Helicopter',n:1,need:{Steel:140,Glass:40,Copper:80,Aluminium:40},at:B},{out:'Plane',n:1,need:{Aluminium:120,Steel:60,Glass:20,Copper:30},at:B})}
