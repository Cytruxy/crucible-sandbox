loadCustoms();
renderPane();setBrush(4);setRunning(true);uiReady=true;clampView();
let last=performance.now(),fpsAcc=0,fpsN=0,fps=60,statT=0,slowN=0,autoQDone=false,genShown=false;
newWorld();
function loop(now){
  const dt=now-last;last=now;fpsAcc+=dt;fpsN++;if(fpsAcc>500){fps=Math.round(1000*fpsN/fpsAcc);fpsAcc=0;fpsN=0;
    // too slow for three seconds: step the graphics down one level
    if(quality!=='fast'&&!autoQDone&&statT>120&&!document.hidden){if(fps<34){if(++slowN>=6){slowN=0;statT=0;const q=quality==='uhd'?'high':'fast';autoQDone=q==='fast';setQuality(q);const ro=document.getElementById('readout');if(ro)ro.textContent=`Switched to ${q==='high'?'Native':'Fast'} graphics to keep it smooth. Settings can switch it back.`}}else slowN=0}}
  if(genBusy()){genUi(genProgress());requestAnimationFrame(loop);return}
  if(!genShown){genShown=true;genUi(1)}
  camTick(Math.min(50,dt));applyBrush();autoFire();warTick(dt);pilotFollow();uFollow();
  if(running){if(speed<1){acc+=speed;if(acc>=1){acc-=1;step()}}else{const t0=performance.now();for(let k=0;k<speed;k++){step();if(performance.now()-t0>24)break}}}
  render();
  if(++statT%30===0){updStats();if(mouse.in)readout()}
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__crucible={pushUndo,BIOMES,ckOf,digAt,setProj,wakeRect,undoBytes:()=>undoBytes,fps:()=>fps,setQuality,genProgress,lookAt,flyTo,view:()=>[PX,VX,VY,viewW(),viewH()],cT,cBusy,cVeh,cUsed,cAmb,surfY,wake,newWorld,genBusy,undoStack,awake:()=>awakeN,CW,CH,setMode:m=>setMode(m),selectTool,selectMat,cellFromEvent,applyBrush,ACC,ANTI,STEM,LEAF,ROOT,FLOWER,get realPhysics(){return realPhysics},set realPhysics(v){realPhysics=v},quality:()=>quality,SCX:()=>SCX,undo,clearAll,step,type,temp,M,id,W,H,setCell,emit,npcs,addNPC,render,ELS,flags,LOOSE,registerCustom,sparkFrom,elec,life,aux,frame:()=>frame,pn:()=>pn,explode,get PW(){return PW},get PS(){return PS},shade,mPlant,plLight,DIRX,px,py,pvx,pvy,pk,pl,pnn:()=>pn,WALL,units,addUnit,uClaim,uRelease,placeTank,mouse,uKeys,setBrush,get ctrlU(){return ctrlU},pil,vHole};
window.__rigid={set:v=>realPhysics=v,rigidStep,ms:()=>rgLastMs};
