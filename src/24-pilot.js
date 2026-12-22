/* ================= Tank pilot (arrow keys) ================= */
const pilot={id:0,next:3,elev:8,cool:0,info:[]};
function pilotOn(){return pilot.id&&(!war.on||(war.unit==='tank'&&!war.over&&war.phase==='aim'&&warHuman()))}
function pilotDrive(){if(!pilotOn())return 0;const k=war.keys;return k.l&&!k.r?-1:k.r&&!k.l?1:0}
function pilotScan(pid,len){let sx=0,sy=0,face=0,mx=-1,my=0,best=-1e9,k=6;
  for(let q=0;q<len;q++){const i=vBuf[q],x=i%W,y=(i/W)|0;sx+=x;sy+=y;const t=type[i];
    if(mWeap[t]){const f=(aux[i]&3)===2?-1:1;if(!face){face=f;k=mWeap[t]-1}const sc=x*face*4-y;if(sc>best){best=sc;mx=x;my=y}}}
  pilot.info[pid]={alive:true,cx:sx/len,cy:sy/len,mx,my,face:face||1,k,f:frame}}
function pilotInfo(){const inf=pilot.info[pilot.id];return inf&&inf.alive&&frame-inf.f<5?inf:null}
function pilotAng(inf){const e=pilot.elev*Math.PI/180;return inf.face>0?-e:Math.PI+e}
function pilotSpeed(k){const md=PROJ[k][3];return md==='rail'?14:md==='mortar'?9:md==='rocket'?3:12}
function pilotFire(){const inf=pilotInfo();if(!inf||inf.mx<0||performance.now()<pilot.cool)return;
  const an=pilotAng(inf),sp=pilotSpeed(inf.k),cx=Math.cos(an),cy=Math.sin(an);
  fireShot(Math.round(inf.mx+cx*3),Math.round(inf.my+cy*3),cx*sp,cy*sp,inf.k);
  for(let q=0;q<4;q++){const x=Math.round(inf.mx+cx*2),y=Math.round(inf.my+cy*2);if(x>0&&y>0&&x<W&&y<H&&!type[y*W+x])setCell(y*W+x,SMOKE)}
  pilot.cool=performance.now()+900;if(war.on)warFired()}
function pilotClaim(x0,y0){let s=-1;for(let r=0;r<=4&&s<0;r++)for(let dy=-r;dy<=r&&s<0;dy++)for(let dx=-r;dx<=r;dx++){const x=x0+dx,y=y0+dy;if(x<0||y<0||x>=W||y>=H)continue;const i=y*W+x;if(mVeh[type[i]]){s=i;break}}
  if(s<0)return false;const id=pil[s]>2&&pil[s]<251?pil[s]:pilot.next++;if(pilot.next>250)pilot.next=3;
  const st=[s],seen=new Set([s]);while(st.length){const i=st.pop();pil[i]=id;const x=i%W;
    for(const j of [x<W-1?i+1:-1,x>0?i-1:-1,i+W,i-W]){if(j<0||j>=N||seen.has(j))continue;const t=type[j];if(mVeh[t]||(vAtt[j]&&t)){seen.add(j);st.push(j)}}}
  pilot.id=id;pilot.elev=8;return true}
function pilotRelease(){if(!pilot.id||pilot.id<3){pilot.id=0;return}const id=pilot.id;for(let c=0;c<NC;c++){if(!cVeh[c]&&!cT[c])continue;const x0=(c&(CW-1))<<CB,y0=(c>>CWB)<<CB;for(let y=y0;y<y0+CS;y++)for(let i=(y<<WB)+x0,e=i+CS;i<e;i++)if(pil[i]===id)pil[i]=0}pilot.id=0}
function drawPilot(ctx){const inf=pilotOn()?pilotInfo():null;if(!inf||inf.mx<0)return;
  const an=pilotAng(inf),sp=pilotSpeed(inf.k),rl=PROJ[inf.k][3]==='rail',m=PROJ[inf.k][0];let x=inf.mx+Math.cos(an)*3,y=inf.my+Math.sin(an)*3,vx0=Math.cos(an)*sp,vy0=Math.sin(an)*sp;
  ctx.save();ctx.strokeStyle='rgba(255,226,160,.8)';ctx.lineWidth=Math.max(1,SCX*0.5);ctx.setLineDash([SCX*2,SCX*2]);ctx.beginPath();ctx.moveTo(x*SCX,y*SCY);
  for(let s=0;s<45;s++){if(!rl)vy0+=0.06;const v=Math.hypot(vx0,vy0),dr=rl?1:1-0.0012*v/Math.sqrt(m);vx0*=dr;vy0*=dr;x+=vx0;y+=vy0;ctx.lineTo(x*SCX,y*SCY);if(x<0||x>W||y>H)break;const xi=x|0,yi=y|0;if(yi>0&&yi<H&&xi>0&&xi<W){const t=type[yi*W+xi];if(t&&mState[t]!==GAS&&mState[t]!==FIRE)break}}
  ctx.stroke();ctx.restore();
  const lx=inf.cx*SCX,ly=(inf.cy-14)*SCY;ctx.save();ctx.font=`600 ${Math.max(10,SCX*3.4)}px -apple-system,system-ui,sans-serif`;ctx.textAlign='center';ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillText('YOU · '+pilot.elev+'°',lx+1,ly+1);ctx.fillStyle='#fff';ctx.fillText('YOU · '+pilot.elev+'°',lx,ly);ctx.restore()}
function pilotFollow(){const inf=pilotOn()?pilotInfo():null;if(inf&&!war.on)follow(inf.cx,inf.cy)}
document.addEventListener('keydown',e=>{if(!pilotOn()||(e.target.matches&&e.target.matches('input,textarea,select'))||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;let used=true;
  if(k==='ArrowLeft'||k==='a'||k==='A')war.keys.l=true;else if(k==='ArrowRight'||k==='d'||k==='D')war.keys.r=true;
  else if(k==='ArrowUp'||k==='w'||k==='W')pilot.elev=Math.min(80,pilot.elev+2);else if(k==='ArrowDown'||k==='s'||k==='S')pilot.elev=Math.max(-10,pilot.elev-2);
  else if(k==='f'||k==='F'||(k==='Enter'&&!war.on))pilotFire();else if(k==='Escape'&&!war.on)pilotRelease();else used=false;
  if(used){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('keyup',e=>{const k=e.key;if(k==='ArrowLeft'||k==='a'||k==='A')war.keys.l=false;if(k==='ArrowRight'||k==='d'||k==='D')war.keys.r=false},true);
