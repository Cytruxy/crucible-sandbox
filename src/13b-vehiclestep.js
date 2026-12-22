function vehicleStep(){
  // cells next to a part that was just knocked out of a moving vehicle: pieces cut off from the wheels become loose wreckage
  let cand=null;if(vHoles.length){cand=[];for(const h of vHoles){const x=h%W;for(const j of [x<W-1?h+1:-1,x>0?h-1:-1,h+W<N?h+W:-1,h-W])if(j>=0&&mVeh[type[j]]&&!(flags[j]&LOOSE))cand.push(j)}vHoles.length=0}
  for(let k=0;k<vTN;k++)vLab[vTouched[k]]=0;vTN=0;
  let nc=0;
  for(let vc=0;vc<NC;vc++){if(!cVeh[vc])continue;let keep=0;const bx=(vc&(CW-1))<<CB,by=(vc>>CWB)<<CB;
  for(let y=by;y<by+CS;y++)for(let s=(y<<WB)+bx,e=s+CS;s<e;s++){const ts=type[s];
    if(ts!==WHEEL&&ts!==BOULDER){if(pil[s]!==255)continue;if(!mVeh[ts]){pil[s]=0;continue}}
    keep=1;if(vLab[s]||(flags[s]&LOOSE))continue;
    const c=++nc;let sp=0,len=0,big=false;
    vStk[sp++]=s;vLab[s]=c;if(vTN<VTM)vTouched[vTN++]=s;
    while(sp){const i=vStk[--sp];vBuf[len++]=i;const x=i%W;
      for(let d=0;d<4;d++){if(d===0&&x===W-1)continue;if(d===1&&x===0)continue;
        const j=i+(d===0?1:d===1?-1:d===2?W:-W);if(j<0||j>=N||vLab[j])continue;const tj=type[j];
        if(!mVeh[tj]||(flags[j]&LOOSE))continue;
        if(len+sp>=VCAP){big=true;continue}
        vLab[j]=c;if(vTN<VTM)vTouched[vTN++]=j;vStk[sp++]=j}}
    if(big)continue;
    // carry ordinary solid blocks built onto the car (above its lowest row), unless they rest on outside ground
    const pl=len;let maxY=0,hw=false;for(let k=0;k<len;k++){const y=(vBuf[k]/W)|0;if(y>maxY)maxY=y;if(type[vBuf[k]]===WHEEL)hw=true}
    for(let k=0;k<len&&!big&&hw;k++){const i=vBuf[k],x=i%W;
      for(let d=0;d<3;d++){if(d===0&&x===W-1)continue;if(d===1&&x===0)continue;const j=d===0?i+1:d===1?i-1:i-W;if(j<0||vLab[j])continue;const tj=type[j];
        if(!tj||mState[tj]!==SOLID||mBeh[tj]||mVeh[tj]||tj===WALL||tj===TRACK||tj===BOOST||(flags[j]&LOOSE)||((j/W)|0)>=maxY)continue;
        if(len>=VCAP){big=true;break}
        vLab[j]=c;if(vTN<VTM)vTouched[vTN++]=j;vBuf[len++]=j}}
    if(big){for(let k=pl;k<len;k++)vLab[vBuf[k]]=0;len=pl}
    else{let ext=false;for(let k=pl;k<len;k++){const i=vBuf[k];if(vAtt[i])continue;const b=i+W;if(b<N&&vLab[b]!==c&&!vPass(type[b])){ext=true;break}}
      if(ext){let n=pl;for(let k=pl;k<len;k++){const i=vBuf[k];if(vAtt[i])vBuf[n++]=i;else vLab[i]=0}len=n}}
    vRun(c,len);
    for(let k=pl;k<len;k++)vAtt[vBuf[k]]=1;
  }
  if(!keep)cVeh[vc]=0}
  if(cand){const seen=new Set();for(const j0 of cand){if(vLab[j0]||seen.has(j0)||!mVeh[type[j0]]||(flags[j0]&LOOSE))continue;
    const st=[j0],part=[];seen.add(j0);let big=false;
    while(st.length){const i=st.pop();part.push(i);if(part.length>VCAP){big=true;break}const x=i%W;
      for(const j of [x<W-1?i+1:-1,x>0?i-1:-1,i+W<N?i+W:-1,i-W]){if(j<0||seen.has(j)||vLab[j])continue;const tj=type[j];if(!mVeh[tj]||(flags[j]&LOOSE))continue;seen.add(j);st.push(j)}}
    if(big)continue;for(const i of part)pil[i]=0;pil[j0]=255;cVeh[ckOf(j0)]=1}}
}
