/* ================= Light effects =================
   Small things drawn smoothly by the graphics card, on top of the cells. They never touch the world.
     fxP(x,y,vx,vy,life,size,color,o)   a particle. life in steps (120 = 1 s), size in cells, speed in cells a step
                                        o: g gravity, drag 0-1, add (glows), a opacity, grow size change, streak length by speed, hit (ends on solid cells)
     fxBeam(x0,y0,x1,y1,w,color,a,add)  a line, for this frame only
     fxGlow(x,y,r,color,a)              a soft glow, for this frame only
     fxLight(x,y,r,g,b)                 lights up its surroundings this frame (0 to 2)
     shake(p)                           shakes the picture (cells) */
const FXN=9000,fxF=new Float32Array(FXN*16);let fxC=0; // x y vx vy life max size r g b a grav drag grow streak flags
const FXI=16000,FXS=9,fxA=new Float32Array(FXI*FXS),fxB=new Float32Array(FXI*FXS);let fxAn=0,fxBn=0;const fxL=[];
const fxCol={};const fxRGB=c=>fxCol[c]||(fxCol[c]=hexRGB(c).map(v=>v/255));
function fxP(x,y,vx,vy,life,size,color,o){
  if(x<VX-40||y<VY-40||x>VX+viewW()+40||y>VY+viewH()+40)return;
  let k=fxC;if(k>=FXN)k=(rnd()*FXN)|0;else fxC++;const F=fxF,j=k*16,c=fxRGB(color);o=o||FX0;
  F[j]=x;F[j+1]=y;F[j+2]=vx;F[j+3]=vy;F[j+4]=life;F[j+5]=life;F[j+6]=size;F[j+7]=c[0];F[j+8]=c[1];F[j+9]=c[2];F[j+10]=o.a===undefined?1:o.a;F[j+11]=o.g||0;F[j+12]=o.drag?1-o.drag:1;F[j+13]=o.grow||0;F[j+14]=o.streak||0;F[j+15]=(o.add?1:0)|(o.hit?2:0);
}
const FX0={};
function fxQ(add,x,y,dx,dy,w,r,g,b,a){const B=add?fxB:fxA,n=add?fxBn:fxAn;if(n>=FXI)return;const j=n*FXS;B[j]=x;B[j+1]=y;B[j+2]=dx;B[j+3]=dy;B[j+4]=w;B[j+5]=r;B[j+6]=g;B[j+7]=b;B[j+8]=a;if(add)fxBn++;else fxAn++}
function fxBeam(x0,y0,x1,y1,w,color,a,add){const c=fxRGB(color);fxQ(add!==false,x0,y0,x1-x0,y1-y0,w,c[0],c[1],c[2],a===undefined?1:a)}
function fxGlow(x,y,r,color,a){const c=fxRGB(color);fxQ(true,x,y,0,0,r*2,c[0],c[1],c[2],a===undefined?0.5:a)}
function fxLight(x,y,r,g,b){if(fxL.length<400)fxL.push(x,y,r,g,b)}
function shake(p){G.shake=Math.max(G.shake,safeMode?0:p)}
/* moves the particles by n steps and queues them for drawing */
function fxTick(n){
  const F=fxF;for(let k=0;k<fxC;k++){const j=k*16;
    if(n>0){F[j+4]-=n;let dead=F[j+4]<=0;if(!dead){F[j+3]+=F[j+11]*n;if(F[j+12]!==1){const d=Math.pow(F[j+12],n);F[j+2]*=d;F[j+3]*=d}F[j]+=F[j+2]*n;F[j+1]+=F[j+3]*n;F[j+6]=Math.max(0.05,F[j+6]+F[j+13]*n);
        if(F[j+15]&2){const xi=F[j]|0,yi=F[j+1]|0;if(xi<0||yi<0||xi>=W||yi>=H)dead=true;else{const t=type[yi*W+xi];if(t&&mState[t]!==GAS&&mState[t]!==FIRE)dead=true}}}
      if(dead){fxC--;const e=fxC*16;for(let q=0;q<16;q++)F[j+q]=F[e+q];k--;continue}}
    const q=F[j+4]/F[j+5],a=F[j+10]*Math.min(1,q*3)*Math.min(1,(1-q)*12+0.25),s=F[j+14];
    fxQ(F[j+15]&1,F[j],F[j+1],-F[j+2]*s,-F[j+3]*s,F[j+6],F[j+7],F[j+8],F[j+9],a)}
}
/* ready-made bursts */
function fxSparks(x,y,n,color,sp){for(let k=0;k<n;k++){const a=rnd()*6.283,v=(0.2+rnd()*0.8)*(sp||0.8);fxP(x,y,Math.cos(a)*v,Math.sin(a)*v-0.2,20+rnd()*50,0.35+rnd()*0.4,color,{g:0.012,add:true,streak:3,drag:0.015,hit:true})}}
function fxDust(x,y,n,color,sp){for(let k=0;k<n;k++){const a=rnd()*6.283,v=rnd()*(sp||0.25);fxP(x+(rnd()-0.5)*2,y+(rnd()-0.5)*2,Math.cos(a)*v,Math.sin(a)*v*0.6-0.03,50+rnd()*80,1+rnd()*2,color,{drag:0.03,a:0.28,grow:0.02})}}
