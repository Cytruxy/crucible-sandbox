/* ================= Small life in the air =================
   Pollen, falling leaves, fireflies, spores, embers, bubbles: a few drifting specks near the view, by biome, depth and hour.
   Only light effects, they never touch the world. */
let ambN=0;
const AMBK={ // colour(s), size, life, drift x, drift y, glows, opacity
  pollen:{c:['#fff3c0','#ffffff'],s:.32,l:420,x:.018,y:-.006,add:true,a:.35},leaf:{c:['#d98a2b','#b85c22','#c9a23a','#7da23a'],s:.95,l:620,x:.05,y:.055,a:.95},fly:{c:['#c8ff6a','#a8ff58'],s:1.0,l:260,x:.03,y:-.004,add:true,a:.95,w:1},
  spore:{c:['#7ff0e0','#d9a0ff','#ff9ad8'],s:.62,l:700,x:.012,y:-.022,add:true,a:.75,w:1},ember:{c:['#ff8a2a','#ffb347','#ff5a1e'],s:.6,l:360,x:.03,y:-.07,add:true,a:.95},ash:{c:['#8d8684','#6b6463'],s:.6,l:700,x:.02,y:.022,a:.6},
  dust:{c:['#d8c8a8','#b8b0a0'],s:.34,l:520,x:.006,y:.002,add:true,a:.22},sand:{c:['#e9c98a','#d9b06a'],s:.42,l:150,x:.36,y:.008,a:.5},flake:{c:['#ffffff'],s:.5,l:800,x:.02,y:.04,a:.7},bubble:{c:['#bfe8ff'],s:.6,l:420,x:.004,y:-.045,a:.45},plank:{c:['#58d8ff','#7dffd0'],s:.5,l:420,x:.012,y:.002,add:true,a:.6,w:1}};
function ambSpawn(k,x,y){const K=AMBK[k],r=rnd();fxP(x,y,(rnd()*1.4-.4)*K.x*(1+WX.wind*4)*(k==='sand'?(WX.wind<0?-1:1):rnd()<.25?-1:1),K.y*(.6+rnd()*.8),K.l*(.6+rnd()*.7),K.s*(.7+r*.7)*Math.max(1,2.4/PX),K.c[(rnd()*K.c.length)|0],{add:K.add,a:K.a,hit:k!=='bubble'})}
on('frame',dt=>{
  if(PX<1.3||safeMode&&PX<2)return;
  ambN=Math.min(14,ambN+dt*0.045*Math.min(1.6,CSSW/1400));const nt=SKY.night;
  while(ambN>1){ambN-=1;const x=VX+rnd()*viewW(),y=VY+rnd()*viewH();if(x<2||y<2||x>=W-2||y>=H-2)continue;const xi=x|0,i=(y|0)*W+xi,t=type[i],d=y-surfY[xi],b=biomeAt(xi),id=b?b.id:'plains',r=rnd();
    if(t){if(mState[t]===LIQUID){if(t===LAVA){if(type[i-W]===0||r<.03)ambSpawn('ember',x,y-1)}else if(!mGlow[t]&&(t===WATER||t===SALTW)){if(r<.05)ambSpawn('bubble',x,y);else if(r<.05+.16*nt)ambSpawn('plank',x,y)}}continue}
    if(d<0){
      if(id==='volcano'){ambSpawn(r<.55?'ember':'ash',x,y);continue}
      if(id==='mushroom'){if(r<.5)ambSpawn('spore',x,y);continue}
      if(id==='snow'){if(r<.30)ambSpawn('flake',x,y);continue}
      if(id==='desert'||id==='canyon'){if(d>-26&&r<.6)ambSpawn('sand',x,y);continue}
      if(id==='ocean')continue;
      if(nt>.5){if(d>-46&&r<.34)ambSpawn('fly',x,y)}
      else if(id==='forest'&&r<.16&&d>-120)ambSpawn('leaf',x,y);else if(r<.42&&d>-90)ambSpawn('pollen',x,y)}
    else if(d<900){if(r<.28)ambSpawn(id==='mushroom'?'spore':'dust',x,y)}else if(r<.3)ambSpawn(y>H*.8?'ember':'dust',x,y)}
});
