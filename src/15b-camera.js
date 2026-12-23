/* ================= Camera =================
   PX is how many screen pixels (CSS pixels) one cell covers. VX, VY is the cell at the top left of the view.
   VB is the part of the world the camera may show (the whole world, or the arena in Warzone). */
let uiReady=false,CSSW=1280,CSSH=720,PX=4,VX=0,VY=0;const VB={x0:0,y0:0,x1:W,y1:H},PXMAX=40;
const viewW=()=>CSSW/PX,viewH=()=>CSSH/PX;
const pxMin=()=>Math.min(CSSW/(VB.x1-VB.x0),CSSH/(VB.y1-VB.y0));
function clampView(){
  PX=Math.max(pxMin(),Math.min(PXMAX,PX));const vw=viewW(),vh=viewH(),bw=VB.x1-VB.x0,bh=VB.y1-VB.y0;
  VX=vw>=bw?VB.x0+(bw-vw)/2:Math.max(VB.x0,Math.min(VB.x1-vw,VX));VY=vh>=bh?VB.y0+(bh-vh)/2:Math.max(VB.y0,Math.min(VB.y1-vh,VY));
  nvX0=Math.max(0,(VX>>CB)-1);nvY0=Math.max(0,(VY>>CB)-1);nvX1=Math.min(CW-1,((VX+vw)>>CB)+1);nvY1=Math.min(CH-1,((VY+vh)>>CB)+1);
  if(uiReady)updZoomUI();
}
function zoomAt(f,cx,cy){const o=PX;PX=Math.max(pxMin(),Math.min(PXMAX,PX*f));VX=cx-(cx-VX)*o/PX;VY=cy-(cy-VY)*o/PX;camGo=null;clampView()}
function lookAt(x,y,px){if(px)PX=px;VX=x-viewW()/2;VY=y-viewH()/2;clampView()}
function follow(x,y){camGo=null;VX+=(x-viewW()/2-VX)*0.12;VY+=(y-viewH()/2-VY)*0.12;clampView()}
/* glide to a place: zooms out on the way when it is far */
let camGo=null;
function flyTo(x,y,px){camGo={x0:VX+viewW()/2,y0:VY+viewH()/2,p0:PX,x,y,p:px||PX,t:0,d:Math.hypot(x-VX-viewW()/2,y-VY-viewH()/2)};if(safeMode){camGo=null;lookAt(x,y,px)}}
const camKeys={l:false,r:false,u:false,d:false};
function camTick(dt){
  G.shake*=Math.pow(0.92,dt/8);if(G.shake<0.03)G.shake=0;
  if(camGo){const g=camGo;g.t=Math.min(1,g.t+dt/(500+Math.min(900,g.d*0.35)));const e=g.t<0.5?4*g.t**3:1-(-2*g.t+2)**3/2,dip=1-Math.min(0.75,g.d/3200)*Math.sin(Math.PI*e);
    const keep=camGo;lookAt(g.x0+(g.x-g.x0)*e,g.y0+(g.y-g.y0)*e,(g.p0+(g.p-g.p0)*e)*dip);camGo=keep.t<1?keep:null;return}
  const kx=(camKeys.r?1:0)-(camKeys.l?1:0),ky=(camKeys.d?1:0)-(camKeys.u?1:0);
  if(kx||ky){const v=dt*1.1/PX;VX+=kx*v;VY+=ky*v;clampView()}
}
{const map={ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r',ArrowUp:'u',w:'u',W:'u',ArrowDown:'d',s:'d',S:'d'};
 document.addEventListener('keydown',e=>{if((e.target.matches&&e.target.matches('input,textarea,select'))||e.ctrlKey||e.metaKey||e.altKey)return;const k=map[e.key];if(!k||(e.key.startsWith('Arrow')&&e.target.closest&&e.target.closest('.menu,[role=menu]')))return;camKeys[k]=true;camGo=null;e.preventDefault()});
 document.addEventListener('keyup',e=>{const k=map[e.key];if(k)camKeys[k]=false});
 window.addEventListener('blur',()=>{camKeys.l=camKeys.r=camKeys.u=camKeys.d=false})}
