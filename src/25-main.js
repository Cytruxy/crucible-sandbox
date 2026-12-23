loadCustoms();
renderPane();setBrush(4);setRunning(true);uiReady=true;clampView();
let last=performance.now(),fpsAcc=0,fpsN=0,fps=60,statT=0,simAcc=0,genShown=false;
newWorld();
/* the simulation runs at a steady HZ steps a second whatever the screen does; RA is how far the picture is between two steps */
function loop(now){
  const dt=Math.min(250,now-last);last=now;fpsAcc+=dt;fpsN++;if(fpsAcc>500){fps=Math.round(1000*fpsN/fpsAcc);fpsAcc=0;fpsN=0;paceTick()}
  if(genBusy()){genUi(genProgress());requestAnimationFrame(loop);return}
  if(!genShown){genShown=true;genUi(1);hook('ready')}
  const d=Math.min(50,dt);let did=0;
  camTick(d);applyBrush();autoFire();warTick(dt);
  if(running){let k=d*HZ/1000*speed;const r=Math.round(k);if(r>0&&Math.abs(k-r)<0.16)k=r;simAcc=Math.min(simAcc+k,8);const t0=performance.now(),ms=Math.max(2,Math.min(7,7.4-cpuMs)); // what drawing leaves of a 120 Hz frame
    
    while(simAcc>=0.999){simAcc-=1;step();did++;if(performance.now()-t0>ms){simAcc=0;break}}RA=Math.max(0,Math.min(1,simAcc))}else RA=1;
  pilotFollow();uFollow();hook('frame',dt);
  fxTick(did);render();
  if(++statT%30===0){updStats();if(mouse.in&&!ctrlU)readout()}
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__crucible={fxTick:n=>fxTick(n),SKY,goalInfo:()=>typeof GOALS!=="undefined"?GOALS:0,pace:()=>({drs,gpuMs,cpuMs}),G,WX,UK,UNAME,ITEMS,RECIPES,hook,on,PANELS,openPanel,fxP,fxGlow,fxLight,uDie,uHurt,SAVES,invAdd:(k,n)=>invAdd(k,n),invCount:k=>invCount(k),invTake:(k,n)=>invTake(k,n),pushUndo,BIOMES,ckOf,digAt,setProj,wakeRect,undoBytes:()=>undoBytes,fps:()=>fps,setQuality,genProgress,lookAt,flyTo,view:()=>[PX,VX,VY,viewW(),viewH()],cT,cBusy,cVeh,cUsed,cAmb,surfY,wake,newWorld,genBusy,undoStack,awake:()=>awakeN,CW,CH,setMode:m=>setMode(m),selectTool,selectMat,cellFromEvent,applyBrush,ACC,ANTI,STEM,LEAF,ROOT,FLOWER,get realPhysics(){return realPhysics},set realPhysics(v){realPhysics=v},quality:()=>quality,SCX:()=>SCX,undo,clearAll,step,type,temp,M,id,W,H,setCell,emit,npcs,addNPC,render,ELS,flags,LOOSE,registerCustom,sparkFrom,elec,life,aux,frame:()=>frame,pn:()=>pn,explode,get PW(){return PW},get PS(){return PS},shade,mPlant,plLight,DIRX,px,py,pvx,pvy,pk,pl,pnn:()=>pn,WALL,units,addUnit,uClaim,uRelease,placeTank,mouse,setBrush,get ctrlU(){return ctrlU},pil,vHole};
window.__rigid={set:v=>realPhysics=v,rigidStep,ms:()=>rgLastMs};
