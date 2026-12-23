/* ================= Pressure =================
   PR[i] is pressure above the surrounding air (1 unit is about 1 atmosphere), kept in open cells
   (air, gas, fire and liquid). It spreads through open space but not through solids or powders,
   so a closed box holds it. Compressors, boiling and blasts add it; it pushes loose material,
   cars and boulders from high to low pressure. Only chunks that hold pressure, and the ones next to them, are worked on. */
const PR=new Float32Array(N),cP=new Uint8Array(NC);let pressView=false; // cP[c]: chunk c holds pressure
function burstValve(s,p){const st=[s],seen=new Set([s]);let n=0;while(st.length&&n<400){const i=st.pop(),x=i%W,y=(i/W)|0;n++;wake(i);type[i]=0;flags[i]=0;life[i]=0;aux[i]=0;temp[i]=ambAt(i);PR[i]=p;cP[ckOf(i)]=1;if(rnd()<0.3)spawnNear(i,x,y,DUST,AMB,false);
  for(let d=0;d<4;d++){const nx=x+DIRX[d],ny=y+DIRY[d];if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=ny*W+nx;if(type[j]===VALVE&&!seen.has(j)){seen.add(j);st.push(j)}}}}
function pPass(t){return t===0||mState[t]===GAS||mState[t]===FIRE||mState[t]===LIQUID}
function addP(i,v){PR[i]+=v;cP[ckOf(i)]=1}
const pcL=new Int32Array(N),pcC=new Int32Array(4100),pcS=new Int32Array(16500),pL=new Int32Array(NC),pNext=new Uint8Array(NC);let pcId=0,pcMax=9;const pSky=new Int16Array(W).fill(-1); // pSky[x]: how far down the open sky reaches, for columns near pressure
function pRow(r,xa,xe){for(let i=r+xa,e=r+xe;i<=e;i++){if(!pPass(type[i])){PR[i]=0;continue}
  const p=PR[i],j=i+1,k=i+W;if(p===0&&PR[j]===0&&PR[k]===0)continue;
  if(pPass(type[j])){const f=(PR[j]-PR[i])*0.22;PR[i]+=f;PR[j]-=f}
  if(pPass(type[k])){const f=(PR[k]-PR[i])*0.22;PR[i]+=f;PR[k]-=f}}}
function pPush(r,x0,xe){let has=0;for(let i=r+x0,e=r+xe;i<=e;i++){const p=PR[i];
  if(p>0.02||p<-0.02){PR[i]=p*(p<0.06&&p>-0.06?0.8:0.9995);has=1;if(p>pcMx)pcMx=p;else if(-p>pcMx)pcMx=-p}else if(p!==0)PR[i]=0;
  const t=type[i];if(t===0)continue;const st=mState[t];
  if(!(st===GAS||st===LIQUID||st===POWDER||(st===SOLID&&(flags[i]&LOOSE))))continue;
  const own=pPass(t)?PR[i]:0;
  const pl=pPass(type[i-1])?PR[i-1]:own,pr=pPass(type[i+1])?PR[i+1]:own,pu=pPass(type[i-W])?PR[i-W]:own,pd=pPass(type[i+W])?PR[i+W]:own;
  const gx=(pl-pr)*0.5,gy=(pu-pd)*0.5;if(gx<0.03&&gx>-0.03&&gy<0.03&&gy>-0.03)continue;
  const k=st===GAS?0.8:st===LIQUID?0.3:0.25/Math.sqrt(mDen[t]);wake(i);
  vx[i]=Math.max(-8,Math.min(8,vx[i]+gx*k));vy[i]=Math.max(-8,Math.min(8,vy[i]+gy*k))}return has}
let pcMx=0;
function pressureStep(){
  // a faint rest of pressure can wait every other step
  if(pcMax<0.8&&(frame&1))return;
  // chunks with pressure plus their neighbours
  let n=0;pNext.fill(0);let any=false;
  for(let c=0;c<NC;c++){if(!cP[c])continue;any=true;const cx=c&(CW-1),cy=c>>CWB;pNext[c]=1;if(cx>0)pNext[c-1]=1;if(cx<CW-1)pNext[c+1]=1;if(cy>0)pNext[c-CW]=1;if(cy<CH-1)pNext[c+CW]=1}
  if(!any){pcMax=0;return}
  for(let c=0;c<NC;c++)if(pNext[c])pL[n++]=c;
  for(let q=0;q<n;q++){const cx=pL[q]&(CW-1),x0=cx<<CB;if(pSky[x0]>=0&&((frame+cx)&7)!==0)continue;
    for(let x=x0,e=x0+CS;x<e;x++){let y=Math.max(1,surfY[x]-460),i=(y<<WB)+x;const m=Math.min(H-1,surfY[x]+8);while(y<m&&pPass(type[i])&&mState[type[i]]!==LIQUID){y++;i+=W}pSky[x]=y}}
  const nIt=Math.max(2,Math.min(12,Math.round(60000/(n*CS*CS))));
  for(let it=0;it<nIt;it++)for(let q=0;q<n;q++){const c=pL[q];if(it>0&&(it&3)&&!cP[c])continue;const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB,ye=Math.min(H-2,y0+CM);for(let y=Math.max(1,y0);y<=ye;y++)pRow(y<<WB,Math.max(1,x0),Math.min(W-2,x0+CM))}
  // sealed chambers equalise quickly (pressure acts like a fast wave, not slow seepage); open air lets it fade
  pcId++;
  for(let q=0;q<n;q++){const c=pL[q],x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;
    for(let y=y0;y<y0+CS;y++){const r=y<<WB;for(let x=x0;x<x0+CS;x++){const s=r+x;if(PR[s]<0.05||pcL[s]===pcId||!pPass(type[s]))continue;
      if(y<pSky[x]){PR[s]*=0.93;continue} // under the open sky nothing holds it in
      let sp=0,m=0,sum=0,big=false;pcS[sp++]=s;pcL[s]=pcId;
      while(sp){const a=pcS[--sp];pcC[m++]=a;sum+=PR[a];if(m>=4000){big=true;break}const ax=a&WM,ay=a>>WB;
        if(ax<=1||ay<=1||ax>=W-2||ay>=H-2)continue;
        for(let d=0;d<4;d++){const b=a+(d===0?1:d===1?-1:d===2?W:-W);if(pcL[b]!==pcId&&pPass(type[b])){pcL[b]=pcId;pcS[sp++]=b}}}
      if(big){for(let k=0;k<m;k++)PR[pcC[k]]*=0.93;while(sp){pcL[pcS[--sp]]=0}continue}
      const avg=sum/m;for(let k=0;k<m;k++){const a=pcC[k];PR[a]+=(avg-PR[a])*0.6;cP[ckOf(a)]=1}}}}
  pcMx=0;
  for(let q=0;q<n;q++){const c=pL[q],x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB,xe=Math.min(W-2,x0+CM),ye=Math.min(H-2,y0+CM);let has=0;for(let y=Math.max(1,y0);y<=ye;y++)has|=pPush(y<<WB,Math.max(1,x0),xe);cP[c]=has}
  pcMax=pcMx;
}
