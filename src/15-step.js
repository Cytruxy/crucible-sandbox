/* ================= One step of the simulation ================= */
const AL=new Int16Array(CW);let awakeN=0;
/* view rectangle in chunks (set by the camera): gas, plants and ore only stay busy near it */
let nvX0=0,nvY0=0,nvX1=0,nvY1=0;
/* the part of it that is kept running: all of the view, but no more than 40 x 24 chunks when zoomed far out */
let svX0=0,svY0=0,svX1=0,svY1=0;
/* when much is awake, chunks outside the view take turns, so the picture keeps its frame rate. Zoomed far out all of them do: cells are too small to see it */
let lod=0,lodAll=false;
const rests=(cx,cy)=>lod!==0&&((cx+cy*3+frame)&lod)!==0&&(lodAll||cx<nvX0||cx>nvX1||cy<nvY0||cy>nvY1)&&!(cBusy[(cy<<CWB)+cx]&2)&&!cVeh[(cy<<CWB)+cx];
const nearView=c=>{const cx=c&(CW-1),cy=c>>CWB;return cx>=svX0&&cx<=svX1&&cy>=svY0&&cy<=svY1};
/* Small functions on purpose: when the browser has to rethink how it runs one, only a row or a chunk is slow for a moment, not the whole world. */
function rowStep(row,x0,ltr){let bz=0;for(let k=0;k<CS;k++){const x=x0+(ltr?k:CM-k),i=row+x,t=type[i];if(t===0)continue;bz|=mBusy[t]|(flags[i]&BURN);if(stamp[i]===fs)continue;updateCell(i,x,row>>WB,t)}return bz}
function step(){
  frame++;fs=(frame&255)||1;
  rigidStep();
  vehicleStep();
  boomBudget=24;
  svX0=nvX0;svX1=nvX1;svY0=nvY0;svY1=nvY1;if(svX1-svX0>40){svX0=((nvX0+nvX1)>>1)-20;svX1=svX0+40}if(svY1-svY0>24){svY0=((nvY0+nvY1)>>1)-12;svY1=svY0+24}
  lodAll=PX<1.2;lod=lodAll?(awakeN>200?7:awakeN>90?3:awakeN>40?1:0):awakeN>110?7:awakeN>50?3:0;
  for(let cy=svY0;cy<=svY1;cy++)for(let cx=svX0;cx<=svX1;cx++){const c=cy*CW+cx;if(!cT[c]&&(cBusy[c]&1))cT[c]=2}
  const ltr=frame&1;awakeN=0;
  for(let cy=CH-1;cy>=0;cy--){const cr=cy<<CWB;let n=0;
    for(let k=0;k<CW;k++){const cx=ltr?k:CW-1-k,c=cr+cx;if(cT[c]){awakeN++;if(lod&&rests(cx,cy))continue;if(cGen[c]!==uGen)saveChunk(c);cUsed[c]=1;AL[n++]=cx;cBusy[c]=0}}
    if(!n)continue;
    for(let y=(cy<<CB)+CM,y0=cy<<CB;y>=y0;y--){const row=y<<WB;
      for(let a=0;a<n;a++){const cx=AL[a],bz=rowStep(row,cx<<CB,ltr);if(bz)cBusy[cr+cx]|=bz}}
    for(let a=0;a<n;a++){const cx=AL[a],c=cr+cx,b=cBusy[c];if(cF[c])cF[c]--;
      if((b&2)||((b&1)&&cx>=svX0&&cx<=svX1&&cy>=svY0&&cy<=svY1)){if(cT[c]<3)cT[c]=3}
      else if(--cT[c]===0)cDirty[c]=1}
  }
  electricity();
  pressureStep();
  if(frame&1)heatPass();
  updParticles();
  updNPCs();
  updUnits();
  if(G.dayOn)G.day=(G.day+1/(G.dayLen*HZ))%1;
  hook('step');
}
