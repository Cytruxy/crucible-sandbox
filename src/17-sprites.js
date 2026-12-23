/* ---- walkers: small people drawn smoothly, with jointed legs and arms ---- */
const cssC=new Map();
function css(c){let v=cssC.get(c);if(v===undefined){if(cssC.size>4000)cssC.clear();v='rgb('+(c&255)+','+((c>>>8)&255)+','+((c>>>16)&255)+')';cssC.set(c,v)}return v}
/* a limb of two parts from (x0,y0) to (x1,y1), bending towards side b */
function limb(g,x0,y0,x1,y1,len,b,w,c){
  const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy)||.001,h=Math.sqrt(Math.max(0,len*len/4-d*d/4)),mx=(x0+x1)/2-dy/d*h*b,my=(y0+y1)/2+dx/d*h*b;
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.lineTo(mx,my);g.lineTo(x1,y1);g.stroke()}
function drawWalker(g,n){
  const h=n.h,dead=n.state==='dead',ch=Math.min(1,n.char),pale=Math.max(0,(100-n.hp)/260);
  const tone=c=>{if(dead)c=mix(c,NPC_GRAY,0.4);if(ch>0)c=mix(c,NPC_CHAR,ch*0.85);return c};
  let skin=tone(mix(n.skin,NPC_GRAY,pale)),hair=tone(n.hair),shirt=tone(n.shirt),pants=tone(n.pants),shoe=tone(n.shoe);
  if(n.rad>0)skin=mix(skin,NPC_GREEN,0.45);
  if(n.shock>0&&!safeMode&&(frame&4)){skin=SPARK;shirt=SPARK;fxGlow(n.x,n.y-h/2,5,'#9fd8ff',0.4)}
  const dk=c=>css(mix(c,NPC_BLACK,0.34)),swim=n.wet===2&&!dead&&n.state!=='air',walking=(n.state==='walk'||n.state==='flee')&&n.grounded&&Math.abs(n.vx)>0.03;
  const up=!dead&&(n.state==='flee'||n.burn>0||n.state==='air'),ph=n.anim*0.55*1.5708,sw=walking?Math.sin(ph):0,t=frame*0.05+n.h*3.1;
  const L=h*0.43,S=-h*0.735,hip=-L,bob=walking?Math.abs(Math.cos(ph))*0.28:Math.sin(t*0.5)*0.05;
  g.save();g.translate(n.x+(n.cold>0&&!dead?Math.sin(frame*0.9)*0.12:0),n.y+1);
  if(n.ang){g.translate(0,-h*0.5+(h*0.5-1.1)*Math.abs(Math.sin(n.ang)));g.rotate(n.ang);g.translate(0,h*0.5)}
  g.scale(n.dir||1,1);g.lineCap='round';g.lineJoin='round';
  const foot=(p,far)=>{let fx,fy;if(swim){fx=-1.2+Math.sin(t*2+p)*0.8;fy=-0.5-Math.abs(Math.sin(t*2+p))}else if(walking){fx=Math.sin(ph+p)*L*0.62;fy=-Math.max(0,Math.cos(ph+p))*L*0.30}else{fx=p?-0.5:0.55;fy=0}
    limb(g,0,hip-bob,fx-0.15,fy-0.45,L*1.02,-1,1.25,far?dk(pants):css(pants));
    g.fillStyle=far?dk(shoe):css(shoe);g.beginPath();g.ellipse(fx+0.22,fy-0.36,0.92,0.42,0,0,6.2832);g.fill()};
  const arm=(s,far)=>{let ax,ay;const sy=S+0.35-bob;if(swim){ax=1.9*Math.cos(t*2+s*1.5);ay=S+0.6+1.4*Math.sin(t*2+s*1.5)}else if(up){ax=(far?-1.5:1.6)+Math.sin(t*5+s)*0.4;ay=S-2.0+Math.cos(t*5+s)*0.3}
    else if(n.cold>0){ax=0.8;ay=S+1.7}else{ax=-sw*s*L*0.55+0.25;ay=hip-0.1-bob-Math.abs(sw)*0.25}
    limb(g,0.05,sy,ax,ay,h*0.33,far?0.9:1,0.95,far?dk(shirt):css(mix(shirt,NPC_BLACK,0.10)));g.fillStyle=far?dk(skin):css(skin);g.beginPath();g.arc(ax,ay,0.52,0,6.2832);g.fill()};
  arm(-1,true);foot(Math.PI,true);foot(0,false);
  // body
  const w0=h*0.125,w1=h*0.105;g.fillStyle=css(shirt);g.beginPath();g.moveTo(-w0,S+0.15-bob);g.quadraticCurveTo(0,S-0.55-bob,w0,S+0.15-bob);g.lineTo(w1,hip+0.35-bob);g.quadraticCurveTo(0,hip+0.75-bob,-w1,hip+0.35-bob);g.closePath();g.fill();
  g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.moveTo(-w0,S+0.15-bob);g.lineTo(-w0*0.25,S-0.2-bob);g.lineTo(-w1*0.35,hip+0.5-bob);g.lineTo(-w1,hip+0.35-bob);g.closePath();g.fill();
  g.strokeStyle=css(mix(pants,NPC_BLACK,0.45));g.lineWidth=0.34;g.beginPath();g.moveTo(-w1,hip-0.05-bob);g.lineTo(w1,hip-0.05-bob);g.stroke();
  // head
  const hy=S-h*0.135-bob,r=h*0.125;g.strokeStyle=css(mix(skin,NPC_BLACK,0.2));g.lineWidth=0.7;g.beginPath();g.moveTo(0,S-bob);g.lineTo(0,hy+r*0.5);g.stroke();
  g.fillStyle=css(hair);if(n.longHair){g.beginPath();g.ellipse(-r*0.55,hy+r*0.55,r*0.75,r*1.35,0.15,0,6.2832);g.fill()}
  g.fillStyle=css(skin);g.beginPath();g.ellipse(0.08,hy,r*0.94,r*1.06,0,0,6.2832);g.fill();g.beginPath();g.arc(r*0.98,hy+r*0.12,r*0.18,0,6.2832);g.fill();
  g.fillStyle=css(hair);g.beginPath();g.arc(-0.06,hy-r*0.12,r*1.08,Math.PI*0.80,Math.PI*1.86);g.quadraticCurveTo(r*0.35,hy-r*0.42,-r*0.15,hy-r*0.30);g.quadraticCurveTo(-r*0.45,hy+r*0.1,-r*0.62,hy+r*0.42);g.closePath();g.fill();
  if(dead){g.strokeStyle=css(NPC_BLACK);g.lineWidth=0.14;g.beginPath();g.moveTo(r*0.35,hy-0.15);g.lineTo(r*0.7,hy+0.15);g.moveTo(r*0.7,hy-0.15);g.lineTo(r*0.35,hy+0.15);g.stroke()}
  else{const bl=((frame+n.h*137+(n.anim*7|0))%430)<12;g.fillStyle='#fff';if(!bl){g.beginPath();g.ellipse(r*0.52,hy-r*0.02,r*0.20,r*0.24,0,0,6.2832);g.fill()}g.fillStyle=css(NPC_BLACK);g.beginPath();g.ellipse(r*0.58,hy,r*0.12,bl?r*0.04:r*0.17,0,0,6.2832);g.fill();
    if(up){g.beginPath();g.ellipse(r*0.55,hy+r*0.52,r*0.18,r*0.22,0,0,6.2832);g.fill()}}
  arm(1,false);
  g.restore();
  if(n.burn>0){for(let k=0;k<2;k++)fxP(n.x+(rnd()-0.5)*3,n.y-rnd()*h,0,-0.12-rnd()*0.12,18+rnd()*16,1.1+rnd(),rnd()<0.5?'#ff9a30':'#ff5a18',{add:true,a:0.8,grow:-0.03});fxLight(n.x,n.y-h/2,1.2,0.7,0.3)}
  if(!dead&&n.breath<300&&n.wet===2&&rnd()<0.05)fxP(n.x+(n.dir||1)*1.4,n.y-h+1,(rnd()-0.5)*0.02,-0.06,60,0.5+rnd()*0.5,'#c8e6ff',{a:0.7});
  if(n.cough>0&&!dead&&(frame&31)===0)fxP(n.x+(n.dir||1)*1.8,n.y-h+1.4,(n.dir||1)*0.05,-0.01,50,0.8,'#b8b8a8',{a:0.4,grow:0.02});
}
