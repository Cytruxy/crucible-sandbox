/* ---- walker drawing (uses put, mix, FLPK and SPARK from the renderer) ---- */
const NPX=new Int8Array(64),NPR=new Int8Array(64),NPCOL=new Uint32Array(64);let npn=0;
function npP(dx,r,c){NPX[npn]=dx;NPR[npn]=r;NPCOL[npn]=c;npn++}
function drawNPC(n){
  const h=n.h,dir=n.dir||1,dead=n.state==='dead';
  const ch=Math.min(1,n.char),pale=Math.max(0,(100-n.hp)/260);
  const tone=c=>{if(dead)c=mix(c,NPC_GRAY,0.4);if(ch>0)c=mix(c,NPC_CHAR,ch*0.85);return c};
  let skin=tone(mix(n.skin,NPC_GRAY,pale)),hair=tone(n.hair),shirt=tone(n.shirt),pants=tone(n.pants),shoe=tone(n.shoe);
  if(n.rad>0)skin=mix(skin,NPC_GREEN,0.45);
  if(n.shock>0&&!safeMode&&(frame&2)){skin=SPARK;shirt=SPARK}
  const eye=mix(skin,NPC_BLACK,0.6);
  const L=Math.round(h*0.38),sh=h-3,walking=(n.state==='walk'||n.state==='flee')&&n.grounded&&Math.abs(n.vx)>0.03;
  const ph=walking?((n.anim*0.55)|0)&3:0,a=[0,1,0,-1][ph];
  const swim=n.wet===2&&!dead&&n.state!=='air';
  const armsUp=!dead&&(n.state==='flee'||n.burn>0||n.state==='air');
  npn=0;
  // shoes and legs (stride splits the lower leg)
  if(a){npP(a,0,shoe);npP(-a,0,shoe);npP(a,1,pants);npP(-a,1,pants)}else{npP(0,0,shoe);npP(dir,0,shoe);npP(0,1,pants)}
  for(let r=2;r<=L;r++)npP(0,r,pants);
  // torso and shoulders
  for(let r=L+1;r<=sh;r++)npP(0,r,shirt);
  npP(-1,sh,shirt);npP(1,sh,shirt);
  // arms: sleeve then hand; they swing opposite to the legs
  if(swim){const s=((n.anim*0.35)|0)&1;npP(2*dir,sh+s,skin);npP(dir,sh+1-s,skin);npP(-2*dir,sh-1+s,skin)}
  else if(armsUp){const w=(frame>>3)&1;npP(-2*dir,sh+1-w,skin);npP(-2*dir,sh+2-w,skin);npP(2*dir,sh+w,skin);npP(2*dir,sh+1+w,skin)}
  else if(n.cold>0){npP(-1,sh-1,shirt);npP(1,sh-1,shirt);npP(0,sh-1,skin)}
  else{npP(-1,sh-1,shirt);npP(1,sh-1,shirt);npP(-1+Math.min(0,-a),sh-2,skin);npP(1+Math.max(0,-a),sh-2,skin)}
  // head: face with an eye on the facing side, hair on top and at the back
  npP(0,h-2,skin);npP(dir,h-2,dead?skin:eye);
  npP(0,h-1,hair);npP(dir,h-1,hair);npP(-dir,h-1,hair);npP(-dir,h-2,hair);
  if(n.longHair)npP(-dir,h-3,hair);
  if(n.cough>0&&!dead&&(frame&8))npP(2*dir,h-2,mix(skin,NPC_GRAY,0.5));
  // place the figure
  let jit=0;if(n.cold>0&&!dead&&(frame&1))jit=(rnd()<0.5?-1:1)*0.4;
  const x0=n.x+jit,y0=Math.round(n.y),ang=n.ang;
  if(Math.abs(ang)<0.02){const xi=Math.floor(x0);for(let p=0;p<npn;p++)put(xi+NPX[p],y0-NPR[p],NPCOL[p])}
  else{const c=Math.cos(ang),s=Math.sin(ang),hh=h*0.5,lift=(hh-1.2)*Math.abs(s);
    for(let p=0;p<npn;p++){const px=NPX[p],py=-NPR[p]+hh;put(Math.round(x0-0.5+px*c-py*s),Math.round(y0-hh+px*s+py*c+lift),NPCOL[p])}}
  // flames on a burning body
  if(n.burn>0){for(let f=0;f<3;f++){const p=(rnd()*npn)|0;const fl=FLPK[0];
    if(Math.abs(ang)<0.02)put(Math.floor(x0)+NPX[p]+((rnd()*3)|0)-1,y0-NPR[p]-1,fl,1);
    else put(Math.round(x0)+((rnd()*h)|0)-(h>>1),y0-1-((rnd()*2)|0),fl,1)}}
  // bubbles from someone holding their breath
  if(!dead&&n.breath<300&&n.wet===2&&rnd()<0.12)put(Math.floor(x0)+dir,y0-h-1-((frame>>2)&3),NPC_BUBBLE);
}
