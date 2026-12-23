/* ================= Sound and music =================
   Everything is made with WebAudio, there are no sound files. It starts at the first click or key.
   sfx(name,x,y,loudness)                  one sound at a place in the world. Leave x out, or pass 0,0, for the interface
   sfxLoop(id,name,x,y,loudness,pitch)     a running sound. Call it every step or frame: it fades when the calls stop
                                           (sfxLoop(name,x,y,loudness,pitch,id) works too)
   MUSIC.boss                              0 to 1, set it while a big fight is on
   Names nobody defined fall back to the nearest one, so a new system can ask for anything.
   The synth code (AUD) only knows the context it is given, so the tests can render it to a file. */
const MUSIC={boss:0},SND={s:0.8,m:0.5,mute:false,A:null,on:false,loops:new Map(),last:new Map(),t:0,amb:{},hear:[0,0,1,1]};
try{const o=JSON.parse(localStorage.getItem('crucible.sound')||'null');if(o){SND.s=Math.max(0,Math.min(1,+o.s));SND.m=Math.max(0,Math.min(1,+o.m));SND.mute=!!o.mute;if(!(SND.s>=0))SND.s=0.8;if(!(SND.m>=0))SND.m=0.5}}catch(e){}
const snR=(a,b)=>a+Math.random()*(b-a),snPick=a=>a[(Math.random()*a.length)|0],snHz=m=>440*Math.pow(2,(m-69)/12),snC=(v,a,b)=>v<a?a:v>b?b:v;

/* ---- the desk: effects, ambience and music each have a bus, then one limiter ---- */
function AUD(ctx){
  const A={ctx,voices:[],max:24};
  const buf=(sec,f)=>{const b=ctx.createBuffer(1,Math.ceil(sec*ctx.sampleRate),ctx.sampleRate),d=b.getChannelData(0);f(d);return b};
  A.white=buf(2,d=>{for(let k=0;k<d.length;k++)d[k]=Math.random()*2-1});
  A.brown=buf(4,d=>{let v=0;for(let k=0;k<d.length;k++){v=(v+0.02*(Math.random()*2-1))/1.02;d[k]=v*3.5}const n=(ctx.sampleRate*0.1)|0;for(let k=0;k<n;k++){const f=k/n;d[k]=d[k]*f+d[d.length-n+k]*(1-f)}});
  A.crack=buf(3,d=>{for(let q=0;q<90;q++){const p=(Math.random()*d.length)|0,a=Math.pow(Math.random(),3)*0.9+0.05,n=(ctx.sampleRate*snR(0.0006,0.004))|0;for(let k=0;k<n&&p+k<d.length;k++)d[p+k]+=a*(Math.random()*2-1)*(1-k/n)}});
  const G=(v,to)=>{const g=ctx.createGain();g.gain.value=v;if(to)g.connect(to);return g};A.G=G;
  const lim=ctx.createDynamicsCompressor();lim.threshold.value=-10;lim.knee.value=8;lim.ratio.value=14;lim.attack.value=0.002;lim.release.value=0.18;
  // a last soft ceiling: nothing leaves above 0.97 whatever happens
  const cap=ctx.createWaveShaper(),n=2049,cv=new Float32Array(n);for(let k=0;k<n;k++){const x=k/(n-1)*2-1,a=Math.abs(x);cv[k]=Math.sign(x)*(a<0.7?a:0.7+0.27*Math.tanh((a-0.7)/0.27))}cap.curve=cv;
  A.master=G(1,lim);lim.connect(cap);cap.connect(ctx.destination);
  A.sfx=G(1,A.master);A.amb=G(1,A.master);A.mus=G(1,A.master);
  // one shared room: short and dark for effects under ground, long for music
  const room=(sec,dark)=>{const c=ctx.createConvolver(),N=(sec*ctx.sampleRate)|0,b=ctx.createBuffer(2,N,ctx.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let v=0;for(let k=0;k<N;k++){const e=Math.pow(1-k/N,2.6),f=dark*(1-0.75*k/N);v+=(Math.random()*2-1-v)*f;d[k]=v*e*Math.min(1,k/220)}}c.buffer=b;return c};
  A.hall=G(0.5);A.cave=G(0);A.sfx.connect(A.cave);
  // the rooms take a moment to work out, so in the game they come one after the other, once the first sounds are out
  const later=(f,ms)=>ctx.startRendering?f():setTimeout(()=>{try{f()}catch(e){}},ms);
  later(()=>{const c=room(1.6,0.32);A.cave.connect(c);c.connect(G(1.1,A.master))},350);later(()=>{const h=room(2.6,0.5);A.hall.connect(h);h.connect(G(0.8,A.mus))},900);
  /* ---- building blocks. o is where the sound goes, t when it starts ---- */
  A.tone=(o,t,type,f0,f1,dur,g,at)=>{const s=ctx.createOscillator(),e=G(0,o);s.type=type;s.frequency.setValueAtTime(Math.max(1,f0),t);if(f1&&f1!==f0)s.frequency.exponentialRampToValueAtTime(Math.max(1,f1),t+dur);
    e.gain.setValueAtTime(0.0001,t);e.gain.exponentialRampToValueAtTime(Math.max(0.0002,g),t+(at||0.003));e.gain.exponentialRampToValueAtTime(0.0001,t+Math.max(dur,(at||0.003)+0.01));s.connect(e);s.start(t);s.stop(t+dur+0.03);return s};
  A.hiss=(o,t,ft,f0,f1,q,dur,g,at,src)=>{const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),e=G(0,o);s.buffer=src||A.white;s.loop=true;f.type=ft;f.Q.value=q;f.frequency.setValueAtTime(Math.max(20,f0),t);if(f1&&f1!==f0)f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
    e.gain.setValueAtTime(0.0001,t);e.gain.exponentialRampToValueAtTime(Math.max(0.0002,g),t+(at||0.002));e.gain.exponentialRampToValueAtTime(0.0001,t+Math.max(dur,(at||0.002)+0.01));s.connect(f);f.connect(e);s.start(t,Math.random()*(s.buffer.duration-0.2));s.stop(t+dur+0.03);return s};
  A.bend=(()=>{const c=new Float32Array(257);for(let k=0;k<257;k++){const x=k/128-1;c[k]=Math.tanh(x*3)}return c})();
  A.drive=o=>{const w=ctx.createWaveShaper();w.curve=A.bend;w.connect(o);return w};
  A.band=(o,type,f,q)=>{const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q||0.7;b.connect(o);return b};
  /* one voice: a gain and a place between the ears. Quiet old voices make room */
  A.voice=(t,v,pan,len,bus)=>{const L=A.voices;for(let k=L.length-1;k>=0;k--)if(L[k].end<t)L.splice(k,1);
    if(L.length>=A.max){let q=0;for(let k=1;k<L.length;k++)if(L[k].v<L[q].v)q=k;if(L[q].v>=v)return null;L[q].g.gain.setTargetAtTime(0,t,0.015);L.splice(q,1)}
    const g=G(v,null);let o=g;if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);o=p}o.connect(bus||A.sfx);L.push({end:t+len,v,g});return g};
  return A}

/* ---- the effects: (A, where, when, size 0..1, pitch) -> length in seconds. Every call is a little different ---- */
const SNFX={
  'dig-soft':(A,o,t,v,p)=>{A.hiss(o,t,'bandpass',snR(420,760)*p,snR(220,340),0.9,snR(0.06,0.1),0.75);A.tone(o,t,'sine',snR(120,150)*p,70,0.07,0.45);if(Math.random()<0.4)A.hiss(o,t+0.03,'highpass',2600,0,0.5,0.05,0.09);return 0.14},
  'dig-rock':(A,o,t,v,p)=>{const f=snR(0.88,1.16)*p;A.hiss(o,t,'highpass',3200*f,0,0.6,0.018,0.4);A.hiss(o,t,'bandpass',snR(900,1500)*f,520,2.4,snR(0.05,0.09),0.8);A.tone(o,t,'triangle',390*f,190*f,0.045,0.5);for(let k=0;k<2;k++)if(Math.random()<0.6)A.hiss(o,t+snR(0.04,0.13),'bandpass',snR(1700,3200),0,5,0.02,snR(0.1,0.24));return 0.18},
  'dig-metal':(A,o,t,v,p)=>{const f=snR(760,1080)*p;[1,2.76,5.4,8.9].forEach((m,k)=>A.tone(o,t,'sine',f*m*snR(0.995,1.005),0,[0.24,0.16,0.09,0.05][k],[0.34,0.2,0.13,0.06][k]));A.hiss(o,t,'highpass',4200,0,0.7,0.02,0.35);return 0.28},
  place:(A,o,t,v,p)=>{A.tone(o,t,'sine',snR(200,240)*p,120,0.08,0.7);A.hiss(o,t,'lowpass',1300*p,400,0.7,0.05,0.5);return 0.12},
  boom:(A,o,t,v,p)=>{const s=snC(v,0.15,1),d=0.5+s*1.5,f=snR(0.85,1.15)*p;A.hiss(o,t,'highpass',1500,0,0.5,0.035,0.55);
    A.hiss(o,t,'lowpass',(1400+1600*s)*f,70,0.8,d*0.75,1.15,0.004);A.tone(o,t,'sine',(120-40*s)*f,30,d*0.55,1.05,0.004);A.hiss(o,t+0.05,'lowpass',420*f,60,0.6,d,1.3,0.06,A.brown);
    if(s>0.5)for(let k=0;k<4;k++)A.hiss(o,t+snR(0.18,d*0.8),'bandpass',snR(500,1900),200,1.4,snR(0.04,0.12),snR(0.05,0.16));return d+0.1},
  shot:(A,o,t,v,p)=>{const f=snR(0.9,1.12)*p;A.hiss(o,t,'bandpass',2300*f,500,0.8,0.11,1);A.tone(o,t,'square',320*f,80,0.05,0.28);A.hiss(o,t+0.02,'lowpass',900,160,0.6,0.22,0.35);return 0.26},
  heavy:(A,o,t,v,p)=>{const f=snR(0.9,1.1)*p;A.hiss(o,t,'bandpass',1500*f,260,0.7,0.18,1);A.tone(o,t,'sine',190*f,48,0.16,0.9);A.hiss(o,t+0.02,'lowpass',700,110,0.6,0.35,0.5);return 0.4},
  cannon:(A,o,t,v,p)=>{const f=snR(0.9,1.1)*p;A.hiss(o,t,'highpass',1200,0,0.5,0.03,0.6);A.hiss(o,t,'lowpass',1700*f,90,0.8,0.42,1.1);A.tone(o,t,'sine',150*f,34,0.32,1.1);return 0.5},
  mini:(A,o,t,v,p)=>{const f=snR(0.9,1.15)*p;A.hiss(o,t,'bandpass',2700*f,900,0.9,0.045,0.8);A.tone(o,t,'square',230*f,110,0.028,0.22);return 0.07},
  auto:(A,o,t,v,p)=>{const f=snR(0.92,1.08)*p;A.hiss(o,t,'bandpass',1700*f,380,0.8,0.09,0.95);A.tone(o,t,'sine',210*f,62,0.09,0.7);return 0.14},
  mortar:(A,o,t,v,p)=>{A.tone(o,t,'sine',210*p,62,0.2,1);A.hiss(o,t,'lowpass',620,160,1.6,0.16,0.7);return 0.26},
  rocket:(A,o,t,v,p)=>{const f=snR(0.9,1.1)*p;A.hiss(o,t,'bandpass',420*f,1500*f,0.9,snR(0.5,0.7),0.8,0.03);A.hiss(o,t,'lowpass',500,140,0.7,0.5,0.7,0.01,A.brown);return 0.75},
  rail:(A,o,t,v,p)=>{const d=A.band(o,'bandpass',1500,0.6);A.tone(d,t,'sawtooth',3400*p,150,0.26,0.8);A.tone(o,t,'sine',130,36,0.24,0.9);A.hiss(o,t,'highpass',3500,900,0.7,0.3,0.35);A.tone(o,t+0.02,'sine',5200*p,2600,0.4,0.05);return 0.46},
  splash:(A,o,t,v,p)=>{const s=0.4+v;A.hiss(o,t,'bandpass',snR(1000,1500)*p,360,0.7,0.16+0.22*s,0.7,0.008);A.hiss(o,t+0.03,'highpass',2800,1500,0.5,0.12+0.2*s,0.18,0.02);for(let k=0,n=2+3*s;k<n;k++){const f=snR(280,720)*p;A.tone(o,t+snR(0.04,0.3*s),'sine',f,f*snR(1.5,2.1),snR(0.03,0.07),snR(0.08,0.2))}return 0.55},
  zap:(A,o,t,v,p)=>{const d=snR(0.1,0.24),g=A.G(0,o),b=A.band(g,'bandpass',snR(2200,3600)*p,1.2);for(let x=0;x<d;x+=snR(0.006,0.02))g.gain.setValueAtTime(Math.random()<0.6?snR(0.4,1):0.02,t+x);g.gain.setValueAtTime(0,t+d);A.hiss(b,t,'highpass',1200,0,0.5,d,0.9);A.tone(b,t,'sawtooth',snR(90,130)*p,snR(60,240),d,0.7);return d+0.05},
  thunder:(A,o,t,v,p)=>{if(v>0.55){A.hiss(o,t,'highpass',1800,500,0.5,0.12,0.7);A.hiss(o,t+0.05,'bandpass',900,250,0.7,0.35,0.8)}const n=4+(Math.random()*4|0);for(let k=0;k<n;k++){const a=t+(k?snR(0.1,2.3):0.02);A.hiss(o,a,'lowpass',snR(260,760)*p,60,0.8,snR(0.7,1.7),snR(0.6,1.4)*(1-0.12*k),0.03+0.03*k,A.brown)}A.tone(o,t,'sine',62,28,1.4,0.6,0.02);return 4.2},
  hurt:(A,o,t,v,p)=>{A.tone(o,t,'triangle',snR(300,360)*p,170*p,0.13,0.55);A.hiss(o,t,'bandpass',700,320,1.2,0.07,0.6);return 0.17},
  die:(A,o,t,v,p)=>{[0,0.14,0.3].forEach((d,k)=>A.tone(o,t+d,'triangle',snHz(62-k*4)*p,snHz(60-k*5)*p,0.3,0.45-0.08*k,0.008));A.hiss(o,t,'lowpass',600,140,0.8,0.4,0.4);return 0.7},
  jump:(A,o,t,v,p)=>{A.tone(o,t,'triangle',snR(230,270)*p,snR(400,450)*p,0.09,0.32,0.006);A.hiss(o,t,'bandpass',900,1700,0.8,0.07,0.2,0.01);return 0.12},
  land:(A,o,t,v,p)=>{A.tone(o,t,'sine',snR(105,130)*p,50,0.1,0.8);A.hiss(o,t,'lowpass',snR(700,1000),240,0.7,0.08,0.7);return 0.13},
  step:(A,o,t,v,p)=>{A.hiss(o,t,'lowpass',snR(600,1300)*p,300,0.8,snR(0.03,0.05),0.8);A.tone(o,t,'sine',snR(85,110),60,0.04,0.35);return 0.07},
  thud:(A,o,t,v,p)=>{A.tone(o,t,'sine',95*p,38,0.17,1);A.hiss(o,t,'lowpass',520,130,0.8,0.14,0.8);return 0.2},
  crash:(A,o,t,v,p)=>{A.hiss(o,t,'bandpass',1300,320,0.6,0.3,0.9);for(let k=0;k<5;k++)A.tone(o,t+snR(0,0.12),'square',snR(180,1100)*p,snR(120,600),snR(0.05,0.18),0.1);A.tone(o,t,'sine',110,36,0.24,0.9);SNFX['dig-metal'](A,o,t+0.03,v,0.6);return 0.5},
  clang:(A,o,t,v,p)=>{const f=snR(300,420)*p;[1,2.32,4.25,6.63].forEach((m,k)=>A.tone(o,t,'sine',f*m,0,[0.6,0.4,0.22,0.12][k],[0.4,0.26,0.16,0.09][k]));A.hiss(o,t,'highpass',2600,0,0.7,0.03,0.4);return 0.65},
  clink:(A,o,t,v,p)=>{const f=snR(1500,2100)*p;A.tone(o,t,'sine',f,0,0.12,0.35);A.tone(o,t,'sine',f*2.6,0,0.06,0.16);A.hiss(o,t,'highpass',5000,0,0.7,0.012,0.3);return 0.15},
  creak:(A,o,t,v,p)=>{const b=A.band(o,'bandpass',snR(500,800),4),g=A.G(0,b);let x=0;const d=snR(0.5,1.1);while(x<d){g.gain.setValueAtTime(snR(0.4,1),t+x);g.gain.setValueAtTime(0.05,t+x+0.008);x+=snR(0.018,0.05)}A.tone(g,t,'sawtooth',snR(65,95)*p,snR(80,140)*p,d,0.9,0.03);return d+0.1},
  drop:(A,o,t,v,p)=>{A.tone(o,t,'square',170*p,90,0.03,0.3);A.tone(o,t+0.03,'sine',900*p,260*p,0.5,0.12,0.03);return 0.55},
  torpedo:(A,o,t,v,p)=>{A.hiss(o,t,'lowpass',900,240,1.4,0.5,0.9,0.02);A.tone(o,t,'sine',150*p,70,0.2,0.8);for(let k=0;k<6;k++){const f=snR(200,520);A.tone(o,t+snR(0.05,0.5),'sine',f,f*1.7,0.05,0.14)}return 0.65},
  sonar:(A,o,t,v,p)=>{const f=1180*p;A.tone(o,t,'sine',f,f*0.985,1.1,0.5,0.006);A.tone(o,t,'sine',f*2,0,0.2,0.1);A.tone(o,t+0.55,'sine',f*0.99,0,0.8,0.09,0.05);return 1.5},
  pickup:(A,o,t,v,p)=>{const r=snPick([72,74,77,79]);A.tone(o,t,'sine',snHz(r)*p,0,0.09,0.32);A.tone(o,t+0.055,'sine',snHz(r+snPick([5,7,9]))*p,0,0.14,0.3);return 0.22},
  craft:(A,o,t,v,p)=>{for(let k=0;k<3;k++)A.hiss(o,t+k*0.085,'bandpass',snR(1300,2100),700,4,0.045,0.75);A.tone(o,t+0.17,'triangle',snHz(67)*p,0,0.2,0.24);A.tone(o,t+0.24,'triangle',snHz(74)*p,0,0.28,0.24);return 0.55},
  done:(A,o,t,v,p)=>{[60,67,72,76,79].forEach((m,k)=>{A.tone(o,t+k*0.085,'triangle',snHz(m)*p,0,0.55,0.26,0.006);A.tone(o,t+k*0.085,'sine',snHz(m+12)*p,0,0.3,0.1,0.006)});return 1.1},
  heal:(A,o,t,v,p)=>{[64,69,71,76].forEach((m,k)=>A.tone(o,t+k*0.07,'sine',snHz(m)*p,0,0.4,0.25,0.03));return 0.65},
  click:(A,o,t,v,p)=>{A.tone(o,t,'sine',snR(1050,1150)*p,820*p,0.022,0.32,0.001);A.hiss(o,t,'highpass',3500,0,0.7,0.008,0.18);return 0.04},
  tick:(A,o,t,v,p)=>{A.tone(o,t,'sine',1900*p,1500*p,0.014,0.4,0.001);return 0.03},
  tap:(A,o,t,v,p)=>{A.hiss(o,t,'bandpass',snR(1500,2100)*p,900,2.5,0.03,0.7);return 0.05},
  equip:(A,o,t,v,p)=>{A.hiss(o,t,'bandpass',900*p,2600*p,1.1,0.1,0.4,0.03);A.tone(o,t+0.09,'square',420*p,300*p,0.025,0.2);return 0.15},
  throw:(A,o,t,v,p)=>{A.hiss(o,t,'bandpass',500*p,1800*p,1.4,0.17,0.6,0.05);return 0.2},
  eat:(A,o,t,v,p)=>{for(let k=0;k<3;k++)A.hiss(o,t+k*0.11,'bandpass',snR(700,1300)*p,500,1.6,0.05,0.7);return 0.36},
  flap:(A,o,t,v,p)=>{A.hiss(o,t,'lowpass',snR(500,800)*p,220,0.7,0.09,0.7,0.03);A.hiss(o,t+0.12,'lowpass',snR(500,800)*p,220,0.7,0.09,0.5,0.03);return 0.24},
  sizzle:(A,o,t,v,p)=>{A.hiss(o,t,'highpass',snR(2600,4200)*p,5200,0.7,snR(0.3,0.7),0.42,0.02);A.hiss(o,t,'bandpass',1500,3000,0.9,0.25,0.2,0.02);return 0.75},
  quake:(A,o,t,v,p)=>{A.hiss(o,t,'lowpass',150*p,70,0.9,3,1.8,0.5,A.brown);A.tone(o,t,'sine',44*p,31,2.6,0.7,0.4);for(let k=0;k<6;k++)A.hiss(o,t+snR(0.2,2.3),'lowpass',snR(200,460),90,1,snR(0.12,0.4),snR(0.4,0.9),0.02);return 3.1},
  alarm:(A,o,t,v,p)=>{const b=A.band(o,'lowpass',1500,0.7);for(let k=0;k<3;k++){A.tone(b,t+k*0.36,'square',620*p,0,0.17,0.3,0.01);A.tone(b,t+k*0.36+0.18,'square',480*p,0,0.17,0.3,0.01)}return 1.15},
  door:(A,o,t,v,p)=>{const b=A.band(o,'bandpass',620*p,3);A.tone(b,t,'sawtooth',snR(80,100)*p,snR(120,150)*p,0.16,0.7,0.02);A.tone(o,t+0.17,'sine',130*p,64,0.1,0.8);A.hiss(o,t+0.17,'lowpass',900,300,0.7,0.06,0.6);return 0.32},
  hatch:(A,o,t,v,p)=>{A.hiss(o,t,'highpass',2100*p,3800,0.7,0.2,0.3,0.03);A.tone(o,t+0.16,'sine',150*p,62,0.12,0.9);A.tone(o,t+0.16,'square',520*p,320,0.04,0.15);return 0.32},
  roar:(A,o,t,v,p)=>{const d=snR(1.3,2.1),f=snR(58,78)*p,m=A.G(1,o),a=A.band(m,'bandpass',snR(380,520),1.3),b=A.band(m,'bandpass',snR(900,1300),1.6),w=A.drive(a);w.connect(b);
    for(const k of[1,1.503,2.02]){const s=A.tone(w,t,'sawtooth',f*k,0,d,0.5,0.12),q=s.frequency;q.cancelScheduledValues(t);q.setValueAtTime(f*k*0.8,t);q.linearRampToValueAtTime(f*k*1.55,t+d*0.28);q.linearRampToValueAtTime(f*k*0.7,t+d)}
    A.hiss(w,t,'bandpass',700,300,0.7,d,0.5,0.1);A.tone(o,t,'sine',f*0.75,f*0.5,d,0.7,0.1);return d+0.1},
  chirp:(A,o,t,v,p)=>{const n=1+(Math.random()*4|0),f=snR(2100,3900)*p,up=snR(0.78,1.35);let x=t;for(let k=0;k<n;k++){const d=snR(0.045,0.11);A.tone(o,x,'sine',f*snR(0.95,1.05),f*up*snR(0.95,1.05),d,0.3,0.012);x+=d+snR(0.02,0.07)}return x-t+0.1},
  whale:(A,o,t,v,p)=>{let x=t;for(let k=0,n=2+(Math.random()*2|0);k<n;k++){const f=snR(130,240)*p,d=snR(1,1.8),s=A.tone(o,x,'sine',f,0,d,0.55,0.3),h=A.tone(o,x,'triangle',f*2,0,d,0.1,0.35),b=f*snR(1.3,2.1),e=f*snR(0.6,0.95);for(const[q,m]of[[s,1],[h,2]]){q.frequency.cancelScheduledValues(x);q.frequency.setValueAtTime(f*m,x);q.frequency.linearRampToValueAtTime(b*m,x+d*0.4);q.frequency.linearRampToValueAtTime(e*m,x+d)}x+=d*0.8}return x-t+0.5},
  drip:(A,o,t,v,p)=>{const f=snR(700,1500)*p;A.tone(o,t,'sine',f,f*snR(1.4,1.9),0.05,0.5,0.002);if(Math.random()<0.4)A.tone(o,t+snR(0.09,0.2),'sine',f*0.8,f*1.3,0.04,0.2,0.002);return 0.26},
  cricket:(A,o,t,v,p)=>{const f=snR(3900,4700)*p,n=3+(Math.random()*3|0);for(let k=0;k<n;k++)A.tone(o,t+k*0.034,'sine',f,0,0.022,0.3,0.006);return n*0.034+0.05},
  frog:(A,o,t,v,p)=>{const f=snR(260,420)*p;for(let k=0;k<2;k++){const b=A.band(o,'bandpass',f*3,2);A.tone(b,t+k*0.17,'sawtooth',f*0.4,f*0.62,0.11,0.8,0.02)}return 0.35},
  bubble:(A,o,t,v,p)=>{for(let k=0,n=2+(Math.random()*4|0);k<n;k++){const f=snR(220,620)*p;A.tone(o,t+k*snR(0.04,0.09),'sine',f,f*snR(1.4,1.9),snR(0.03,0.06),0.3)}return 0.5},
};
/* other names people ask for, then what to listen for in names nobody planned */
const FXALIAS={bow:'flap',chop:'dig-soft',gust:'flap',pick:'dig-rock',wave:'splash',squelch:'eat',slam:'crash',stomp:'thud',warn:'alarm',dig:'dig-soft',enter:'hatch',exit:'hatch',tank:'cannon',bite:'eat',coin:'pickup',trade:'pickup',explode:'boom',laser:'rail',spark:'zap',hit:'thud',swim:'splash',build:'place',build2:'craft',open:'door',close:'door',complete:'done'};
const FXGUESS=[[/dig|scrape|scratch/,'dig-soft'],[/boom|blast|expl|burst/,'boom'],[/mini|smg/,'mini'],[/shot|fire|gun|shoot/,'shot'],[/cannon|artil/,'cannon'],[/missile|launch/,'rocket'],[/splash|water|swim|dive/,'splash'],[/bubble/,'bubble'],[/growl|howl|roar|scream|screech/,'roar'],[/beam|laser|ray/,'rail'],[/zap|spark|elec|shock|arc/,'zap'],[/thunder/,'thunder'],[/quake|rumble|collapse|cave/,'quake'],[/crash|smash|break|shatter/,'crash'],[/clang|metal|armou?r/,'clang'],[/bell|chime|coin|trade|gem|get|gain/,'pickup'],[/open|close|door|gate/,'door'],[/hatch|dock/,'hatch'],[/alarm|warn|siren/,'alarm'],[/win|level|unlock|done|good/,'done'],[/craft|forge|build|anvil/,'craft'],[/hiss|steam|acid|burn/,'sizzle'],[/chirp|bird|squeak|tweet/,'chirp'],[/whale|song/,'whale'],[/wing|flap/,'flap'],[/bite|chomp|eat|munch/,'eat'],[/hurt|ouch|pain/,'hurt'],[/die|death|dead/,'die'],[/stomp|thump|slam|thud|hit|land|punch/,'thud'],[/step|walk/,'step'],[/jump|hop|leap/,'jump'],[/place|put|set/,'place'],[/tap|tick|beep/,'tick']];
const fxKnown=new Map();
function fxName(n){let k=fxKnown.get(n);if(k)return k;k=SNFX[n]?n:FXALIAS[n]||null;if(!k){const g=FXGUESS.find(g=>g[0].test(n));k=g?g[1]:'click'}fxKnown.set(n,k);return k}
/* least time between two of the same kind in seconds, and how loud the kind is */
const FXGAP={dig:0.07,mini:0.045,auto:0.05,shot:0.04,boom:0.05,step:0.09,chirp:0.1,splash:0.07,sizzle:0.12,zap:0.06,clink:0.05,click:0.03,tick:0.04,thud:0.06,roar:0.6,thunder:0.4,quake:0.8,alarm:1,whale:1.5,sonar:0.5,flap:0.08,pickup:0.07,creak:0.4,hurt:0.12,place:0.05,land:0.07};
const FXLOUD={'dig-soft':1.33,'dig-rock':1.17,'dig-metal':0.92,place:0.96,boom:0.95,shot:1.36,heavy:1.25,cannon:1.27,mini:1.32,auto:0.99,mortar:1.03,rocket:1.02,rail:0.94,splash:1.07,zap:1.08,thunder:0.79,hurt:1.79,die:0.73,jump:1.36,land:0.88,step:0.79,thud:1.03,crash:0.77,clang:0.93,clink:0.77,creak:2.62,drop:1.79,torpedo:1.02,sonar:0.66,pickup:0.6,craft:0.74,done:0.64,heal:0.55,click:0.77,tick:0.58,tap:1.57,equip:0.68,throw:0.99,eat:0.71,flap:1.09,sizzle:0.36,quake:0.65,alarm:0.52,door:0.27,hatch:0.24,roar:0.5,chirp:0.22,whale:0.39,drip:0.56,cricket:0.09,frog:0.14,bubble:0.22};
/* far is how far a kind carries */
const FXFAR={boom:3,thunder:40,quake:6,roar:3.5,cannon:2.5,rocket:1.6,rail:2.5,whale:3,alarm:3,crash:1.6};
/* loudness and side of a place for someone at the middle of the picture */
function snHear(x,y,far){const[cx,cy,hw,z]=SND.hear,R=Math.max(150,hw*0.9)*(far||1),dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy)/R;return[z/(1+d*d*1.6+d*d*d*d*0.5),snC(dx/Math.max(120,hw)*0.75,-0.9,0.9)]}
function sfxPlay(name,x,y,vol){const A=SND.A;if(!A||!SND.on||SND.mute||SND.s<=0)return;if(name==='jet'){sfxLoop('jet:','jet',x,y,vol===undefined?0.5:vol,1);return}
  const n=fxName(name),t=A.ctx.currentTime,k=n.startsWith('dig-')?'dig':n,gap=FXGAP[k]||0.03,l=SND.last.get(k);if(l!==undefined&&t-l<gap)return;
  let v=vol===undefined?0.7:snC(vol,0,1.5),pan=0;if(x!==undefined&&!(x===0&&y===0)){const h=snHear(x,y,FXFAR[n]);v*=h[0];pan=h[1]}else v*=0.8;
  v*=FXLOUD[n]===undefined?0.5:FXLOUD[n];if(!(v>0.006))return;SND.last.set(k,t);
  const o=A.voice(t,v,pan,1,A.sfx);if(!o)return;const V=A.voices[A.voices.length-1];try{V.end=t+SNFX[n](A,o,t+0.002,vol===undefined?0.6:snC(vol,0,1),snR(0.94,1.06))}catch(e){console.error('sfx '+n,e)}}
setSfx(sfxPlay);

/* ---- running sounds: each makes its parts once and then only changes loudness and pitch ---- */
const SNLOOP={
  engine(A,o){const f=A.band(o,'lowpass',420,1.2),w=A.drive(f),a=snOsc(A,'sawtooth',46,w,0.5),b=snOsc(A,'sawtooth',69.4,w,0.35),c=snOsc(A,'square',23,w,0.25);const n=snNoise(A,A.brown,'lowpass',300,0.7,o,0.7);return{hz:[a,b,c],f:[[f,420]],all:[a,b,c,n]}},
  motor(A,o){const f=A.band(o,'lowpass',1300,0.8),a=snOsc(A,'triangle',112,f,0.6),b=snOsc(A,'sawtooth',224.6,f,0.13),c=snOsc(A,'sine',448,f,0.08);return{hz:[a,b,c],f:[[f,1300]],all:[a,b,c]}},
  rotor(A,o){const g=A.G(0.5,o),l=snOsc(A,'sine',11,null,0),m=A.G(0.5,g.gain);l.connect(m);const n=snNoise(A,A.white,'lowpass',520,0.8,g,1),b=snOsc(A,'triangle',62,g,0.5),e=snOsc(A,'sawtooth',98,A.band(o,'lowpass',500,0.7),0.12);return{hz:[l,b,e],f:[],all:[l,n,b,e]}},
  prop(A,o){const f=A.band(o,'lowpass',760,1),w=A.drive(f),a=snOsc(A,'sawtooth',84,w,0.42),b=snOsc(A,'sawtooth',85.3,w,0.42),n=snNoise(A,A.white,'bandpass',900,0.6,o,0.14);return{hz:[a,b],f:[[f,760]],all:[a,b,n]}},
  water(A,o){const n=snNoise(A,A.white,'bandpass',620,0.7,o,0.5),m=snNoise(A,A.brown,'lowpass',420,0.7,o,0.7);return{hz:[],f:[[n.fl,620]],all:[n,m]}},
  screw(A,o){const g=A.G(0.5,o),l=snOsc(A,'sine',7,null,0),m=A.G(0.4,g.gain);l.connect(m);const n=snNoise(A,A.brown,'lowpass',340,0.8,g,1.1),b=snOsc(A,'sine',74,o,0.4);return{hz:[l,b],f:[],all:[l,n,b]}},
  drill(A,o){const g=A.G(0.6,o),l=snOsc(A,'square',24,null,0),m=A.G(0.4,g.gain);l.connect(m);const n=snNoise(A,A.white,'bandpass',1500,0.9,g,0.7),w=A.drive(A.band(g,'lowpass',900,1)),a=snOsc(A,'sawtooth',71,w,0.5);return{hz:[l,a],f:[[n.fl,1500]],all:[l,n,a]}},
  jet(A,o){const n=snNoise(A,A.white,'bandpass',760,0.6,o,0.8),m=snNoise(A,A.brown,'lowpass',260,0.7,o,0.9);return{hz:[],f:[[n.fl,760]],all:[n,m]}},
  hum(A,o){const a=snOsc(A,'sine',60,o,0.6),b=snOsc(A,'sine',120.4,o,0.35),c=snOsc(A,'triangle',240,A.band(o,'lowpass',700,0.7),0.16);return{hz:[a,b,c],f:[],all:[a,b,c]}},
  beam(A,o){const f=A.band(o,'bandpass',1100,0.8),w=A.drive(f),a=snOsc(A,'sawtooth',122,w,0.5),b=snOsc(A,'sawtooth',183.5,w,0.4),n=snNoise(A,A.white,'highpass',2400,0.6,o,0.16);return{hz:[a,b],f:[[f,1100]],all:[a,b,n]}},
  breath(A,o){const n=snNoise(A,A.white,'bandpass',900,0.5,o,0.7),m=snNoise(A,A.brown,'lowpass',380,0.8,o,1.1);return{hz:[],f:[[n.fl,900]],all:[n,m]}},
  fire(A,o){const c=snNoise(A,A.crack,'highpass',900,0.6,o,1.2),m=snNoise(A,A.brown,'lowpass',330,0.7,o,0.5);return{hz:[],f:[],all:[c,m]}},
  wind(A,o){const n=snNoise(A,A.white,'bandpass',430,1.4,o,0.55),m=snNoise(A,A.brown,'lowpass',300,0.7,o,0.7);return{hz:[],f:[[n.fl,430]],all:[n,m]}},
  rain(A,o){const n=snNoise(A,A.white,'highpass',2600,0.4,o,0.26),m=snNoise(A,A.white,'bandpass',900,0.5,o,0.16),c=snNoise(A,A.crack,'bandpass',2600,0.6,o,0.7);return{hz:[],f:[],all:[n,m,c]}},
  sea(A,o){const g=A.G(0.55,o),l=snOsc(A,'sine',0.11,null,0),m=A.G(0.35,g.gain);l.connect(m);const n=snNoise(A,A.white,'lowpass',780,0.6,g,0.5),b=snNoise(A,A.brown,'lowpass',240,0.7,g,0.8);return{hz:[],f:[],all:[l,n,b]}},
  rumble(A,o){const m=snNoise(A,A.brown,'lowpass',120,0.9,o,1.4),a=snOsc(A,'sine',41,o,0.22),b=snOsc(A,'sine',43.6,o,0.18);return{hz:[],f:[],all:[m,a,b]}},
  deepsea(A,o){const m=snNoise(A,A.brown,'lowpass',210,1.4,o,1.5),a=snOsc(A,'sine',58,o,0.16);return{hz:[],f:[],all:[m,a]}},
  lava(A,o){const n=snNoise(A,A.white,'bandpass',2100,0.5,o,0.13),m=snNoise(A,A.brown,'lowpass',190,1.2,o,1.2),c=snNoise(A,A.crack,'lowpass',480,1.5,o,1.6);return{hz:[],f:[],all:[n,m,c]}},
};
const LPALIAS={car:'engine',truck:'engine',heli:'rotor',helicopter:'rotor',plane:'prop',propeller:'prop',sub:'screw',submarine:'screw',mole:'drill',bore:'drill',reactor:'hum',generator:'hum',power:'hum',laser:'beam',ray:'beam',flame:'breath',thruster:'jet',river:'water',ambient:'rumble'},LPGUESS=[[/eng|tread|track|diesel/,'engine'],[/rot|blade|heli/,'rotor'],[/prop|plane|fly/,'prop'],[/screw|sub/,'screw'],[/drill|bore|saw|grind/,'drill'],[/jet|thrust|rocket/,'jet'],[/hum|react|gener|elec|power/,'hum'],[/beam|laser|ray/,'beam'],[/breath|flame/,'breath'],[/fire|burn/,'fire'],[/water|flow|stream|wave/,'water'],[/wind|air/,'wind'],[/lava|magma/,'lava']];
const lpKnown=new Map();
function lpName(n){let k=lpKnown.get(n);if(k)return k;k=SNLOOP[n]?n:LPALIAS[n]||(LPGUESS.find(g=>g[0].test(n))||[0,'motor'])[1];lpKnown.set(n,k);return k}
function snOsc(A,type,f,to,g){const s=A.ctx.createOscillator();s.type=type;s.frequency.value=f;s.f0=f;if(to){const e=A.G(g,to);s.connect(e)}s.start();return s}
function snNoise(A,b,ft,f,q,to,g){const s=A.ctx.createBufferSource(),e=A.G(g,to);s.buffer=b;s.loop=true;s.fl=A.band(e,ft,f,q);s.connect(s.fl);s.start(0,Math.random()*b.duration*0.9);return s}
const LPLOUD={engine:0.3,motor:0.2,rotor:0.42,prop:0.34,drill:0.42,jet:0.4,hum:0.22,beam:0.45,breath:0.7,water:0.3,screw:0.4,fire:0.5,wind:0.5,rain:0.6,sea:0.45,rumble:0.4,deepsea:0.5,lava:0.45};
function loopStart(A,id,name,bus){const g=A.G(0,null);let o=g,p=null;if(A.ctx.createStereoPanner){p=A.ctx.createStereoPanner();g.connect(p);o=p}o.connect(bus);const L=SNLOOP[name](A,g);return Object.assign(L,{id,name,g,p,out:o,v:0,t:0,rate:1})}
function loopSet(A,L,v,pan,rate){const t=A.ctx.currentTime;L.t=t;if(Math.abs(v-L.v)>0.002){L.v=v;L.g.gain.setTargetAtTime(v,t,0.06)}if(L.p&&Math.abs((L.pn||0)-pan)>0.02){L.pn=pan;L.p.pan.setTargetAtTime(pan,t,0.08)}
  if(Math.abs(rate-L.rate)>0.008){L.rate=rate;for(const s of L.hz)s.frequency.setTargetAtTime(s.f0*rate,t,0.07);for(const[f,b]of L.f)f.frequency.setTargetAtTime(snC(b*(0.4+0.6*rate),40,9000),t,0.07)}}
function loopEnd(A,L,s){const t=A.ctx.currentTime;L.g.gain.cancelScheduledValues(t);L.g.gain.setTargetAtTime(0,t,s||0.09);for(const n of L.all)try{n.stop(t+(s||0.09)*6)}catch(e){}setTimeout(()=>{try{L.out.disconnect()}catch(e){}},(s||0.09)*7000)}
function sfxLoop(id,name,x,y,vol,pitch){if(typeof name!=='string'){const n=id,i=pitch;pitch=vol;vol=y;y=x;x=name;name=n;id=i===undefined?n:i}
  const A=SND.A;if(!A||!SND.on||SND.mute)return;const n=lpName(name),h=x===undefined?[1,0]:snHear(x,y,n==='breath'||n==='rotor'||n==='prop'?2:1.3),v=snC(vol===undefined?0.7:vol,0,1.5)*h[0]*(LPLOUD[n]||0.3);let L=SND.loops.get(id);
  if(!L){if(v<0.004||SND.loops.size>=9)return;L=loopStart(A,id,n,A.sfx);SND.loops.set(id,L)}
  loopSet(A,L,v,h[1],snC(pitch===undefined?1:pitch,0.25,4))}

/* ---- music: made up as it goes. Slow chords, plucked figures that come back changed, soft drums. Long pauses between pieces.
   A mood says where: root note, scale, speed, which voice plucks, how much of everything ---- */
const snScales={lyd:[0,2,4,6,7,9,11],maj:[0,2,4,5,7,9,11],mix:[0,2,4,5,7,9,10],dor:[0,2,3,5,7,9,10],aeo:[0,2,3,5,7,8,10],phr:[0,1,3,5,7,8,10],hij:[0,1,4,5,7,8,10],pen:[0,2,3,5,7,7,10],whl:[0,2,4,6,8,9,11]};
const MOODS={
  plains:{root:50,sc:'maj',bpm:66,lead:'pluck',den:0.55,perc:0.2,open:1500,pad:0.8},
  forest:{root:45,sc:'dor',bpm:62,lead:'harp',den:0.5,perc:0.15,open:1200,pad:0.9},
  snow:{root:52,sc:'lyd',bpm:52,lead:'bell',den:0.42,perc:0,open:2300,pad:0.9},
  ocean:{root:49,sc:'mix',bpm:54,lead:'harp',den:0.42,perc:0.05,open:1000,pad:1},
  jungle:{root:43,sc:'dor',bpm:84,lead:'wood',den:0.7,perc:0.65,open:1500,pad:0.6},
  mushroom:{root:46,sc:'whl',bpm:58,lead:'bell',den:0.5,perc:0.1,open:1700,pad:0.95},
  canyon:{root:45,sc:'pen',bpm:70,lead:'pluck',den:0.5,perc:0.3,open:1250,pad:0.65},
  desert:{root:50,sc:'hij',bpm:64,lead:'pluck',den:0.5,perc:0.35,open:1200,pad:0.7},
  volcano:{root:41,sc:'phr',bpm:60,lead:'wood',den:0.32,perc:0.4,open:650,pad:1},
  cave:{root:45,sc:'aeo',bpm:48,lead:'bell',den:0.3,perc:0.05,open:620,pad:0.85},
  deep:{root:38,sc:'phr',bpm:42,lead:'bell',den:0.18,perc:0.04,open:420,pad:1},
};
function MUS(A){
  const S={mood:MOODS.plains,want:MOODS.plains,night:0,storm:0,boss:0,next:0,bar:0,deg:0,voic:null,motif:null,rep:0,rest:0,left:7,step:0,out:A.G(1,A.mus)};
  const note=(m,d)=>{const s=snScales[m.sc],n=s.length,o=Math.floor(d/n);return m.root+12*o+s[d-o*n]};
  /* a plucked note */
  const pluck=(t,midi,v,kind,pan)=>{const f=snHz(midi),o=A.G(v,null);let q=o;if(A.ctx.createStereoPanner){q=A.ctx.createStereoPanner();q.pan.value=pan;o.connect(q)}q.connect(S.out);const w=A.G(kind==='bell'?0.9:0.55,A.hall);q.connect(w);
    if(kind==='bell'){[[1,1.9,0.5],[2.003,1.2,0.2],[3.01,0.7,0.13],[5.43,0.35,0.06]].forEach(([m,d,g])=>A.tone(o,t,'sine',f*m,0,d,g,0.004))}
    else if(kind==='wood'){A.tone(o,t,'sine',f,0,0.42,0.6,0.003);A.tone(o,t,'sine',f*3.93,0,0.09,0.2,0.002);A.hiss(o,t,'bandpass',f*2.5,0,3,0.02,0.18)}
    else if(kind==='harp'){A.tone(o,t,'triangle',f,0,1.5,0.5,0.005);A.tone(o,t,'sine',f*2,0,0.7,0.14,0.004)}
    else{const l=A.band(o,'lowpass',f*5,0.6);l.frequency.setValueAtTime(f*6,t);l.frequency.exponentialRampToValueAtTime(f*1.4,t+0.5);A.tone(l,t,'sawtooth',f,0,1.05,0.32,0.004);A.tone(o,t,'sine',f,0,0.9,0.25,0.004)}
    setTimeoutOr(A,()=>{try{q.disconnect();w.disconnect()}catch(e){}},t+2.4)};
  /* a chord held for len seconds */
  const pad=(t,notes,len,v,open)=>{const l=A.band(S.out,'lowpass',open,0.5),h=A.G(0.5,A.hall),e=A.G(0,l);e.connect(h);l.frequency.setValueAtTime(open*0.55,t);l.frequency.linearRampToValueAtTime(open,t+len*0.5);l.frequency.linearRampToValueAtTime(open*0.6,t+len+2.5);
    e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(v,t+Math.min(2.6,len*0.45));e.gain.setValueAtTime(v,t+len*0.8);e.gain.linearRampToValueAtTime(0,t+len+2.4);
    notes.forEach((m,k)=>{for(const c of k<3?[-5,6]:[3]){const s=A.ctx.createOscillator();s.type=k===0?'triangle':'sawtooth';s.frequency.value=snHz(m);s.detune.value=c+snR(-2,2);const g=A.G(k===0?0.3:0.11,e);s.connect(g);s.start(t);s.stop(t+len+2.5)}});
    setTimeoutOr(A,()=>{try{l.disconnect();h.disconnect()}catch(x){}},t+len+3)};
  const drum=(t,k,v)=>{const o=A.G(v,S.out);if(k==='low'){A.tone(o,t,'sine',96,44,0.26,0.9,0.004);A.hiss(o,t,'lowpass',300,90,0.7,0.09,0.3)}else if(k==='tom'){const f=snR(120,150);A.tone(o,t,'sine',f,f*0.6,0.2,0.7,0.004);A.hiss(o,t,'bandpass',500,240,1,0.05,0.2)}else if(k==='shake')A.hiss(o,t,'highpass',5200,0,0.7,snR(0.03,0.06),0.22,0.012);else A.hiss(o,t,'bandpass',snR(1500,1900),0,7,0.03,0.6);setTimeoutOr(A,()=>{try{o.disconnect()}catch(e){}},t+0.6)};
  /* the notes of a chord close to the last one, so voices move by small steps */
  const voice=(m,deg)=>{const ex=S.boss>0.4?0:Math.random(),d=[deg,deg+2,deg+4];if(ex<0.45)d.push(deg+6);else if(ex<0.62)d.push(deg+8);else if(ex<0.72)d[1]=deg+3;
    const last=S.voic,up=d.slice(1).map((x,k)=>{let n=note(m,x)+12;const to=last&&last[k+1]||m.root+15+k*4;while(n-to>6)n-=12;while(to-n>6)n+=12;return n});let b=note(m,deg);while(b>m.root+7)b-=12;return[b,...up]};
  const snGo=[[3,4,5,1,3],[4,5,3,0],[5,3,0,1],[4,0,5,3],[0,5,1,3],[3,1,4,0],[0,2,3]];
  const newMotif=den=>{const L=[8,8,6][(Math.random()*3)|0],m=[];let d=(Math.random()*5|0)+4;for(let k=0;k<L;k++)if(Math.random()<den*(k%2?0.55:0.95)){m.push([k,d,snR(0.7,1)]);d+=snPick([-2,-1,-1,1,1,2,3,-3]);d=snC(d,2,12)}return{L,m}};
  S.bars=(t,secs)=>{// everything of one chord from time t. Returns its length
    const m=S.mood,b=S.boss,calm=1-0.45*S.night,bpm=(b>0.3?m.bpm+(108-m.bpm)*Math.min(1,b*1.2):m.bpm*(1-0.12*S.night)),e=30/bpm,len=16*e;
    S.deg=S.voic?snPick(snGo[S.deg]):0;const deg=b>0.4?snPick([0,0,1,5]):S.deg,N=voice(b>0.4?Object.assign({},m,{sc:'phr'}):m,deg);S.voic=N;
    pad(t,N,len,(0.17+0.05*b)*m.pad*(1-0.25*b),m.open*(1-0.35*S.night)*(1+0.5*b)*(1-0.3*S.storm));
    // figure: said, said again a little changed, then a new one
    if(!S.motif||S.rep<=0){S.motif=newMotif(m.den*calm*(1+0.3*b));S.rep=2+(Math.random()*3|0)}S.rep--;
    if(Math.random()<0.8-0.25*S.night)for(let r=0;r<2;r++){if(r&&Math.random()<0.3)continue;for(const[k,d,v]of S.motif.m){if(Math.random()<0.12)continue;const w=d+(Math.random()<0.14?snPick([-1,1,2]):0),at=t+(r*8+k)*e+snR(0,0.014);let n=note(m,deg+w-4)+12;while(n>m.root+38)n-=12;pluck(at,n,v*0.2*(m.lead==='bell'?0.75:1),m.lead,snR(-0.45,0.45));if(Math.random()<0.1)pluck(at+e*0.5,n+snPick([7,12]),v*0.08,m.lead,snR(-0.6,0.6))}}
    // drums
    const p=Math.max(m.perc*calm,S.storm*0.35,b);if(p>0.03)for(let k=0;k<16;k++){const at=t+k*e+snR(0,0.008);
      if(b>0.3){if(k%4===0||(k%8===3&&Math.random()<0.7))drum(at,'low',0.42*b);if(k%4===2&&Math.random()<0.75)drum(at,'tom',0.3*b);if(k%2&&Math.random()<0.6)drum(at,'shake',0.4*b);if(k>=13&&Math.random()<0.6)drum(at+e*0.5,'tom',0.26*b);
        if(k%2===0){const f=note(m,0)-12;A.tone(A.band(S.out,'lowpass',420,2),at,'sawtooth',snHz(f+(k===6||k===14?1:0)),0,e*0.9,0.16*b,0.006)}}
      else{if(k===0||(k===10&&Math.random()<0.5))drum(at,'low',0.24*p+0.03);if(k%4===2&&Math.random()<p)drum(at,m.lead==='wood'?'tick':'shake',0.2+0.2*p);if(k%2&&Math.random()<p*0.5)drum(at,'shake',0.16);if(Math.random()<p*0.12)drum(at,'tom',0.14)}}
    return len};
  /* keep the next second and a half planned */
  S.tick=now=>{if(S.next<now)S.next=now+0.08;
    while(S.next<now+1.5){if(S.want!==S.mood||S.rest>0&&S.boss>0.3){if(S.want!==S.mood){S.mood=S.want;S.voic=null;S.motif=null;S.deg=0}if(S.rest>0&&S.boss>0.3){S.rest=0}}
      if(S.rest>0){S.rest-=1;S.next+=1;continue}
      S.next+=S.bars(S.next);if(--S.left<=0&&S.boss<0.3){S.left=6+(Math.random()*7|0);S.rest=snR(9,26)|0;S.voic=null;S.motif=null}}};
  return S}
/* tidy up a node once its time is over (not needed when rendering to a file) */
function setTimeoutOr(A,f,t){if(!A.ctx.startRendering)setTimeout(f,Math.max(50,(t-A.ctx.currentTime)*1000+100))}

/* ---- the world the ear is in ---- */
const snEar={d:0,out:1,wet:false,lava:0,fire:0,lx:0,fx:0,eng:0,ex:0,ey:0,bird:2,cri:1,drip:3,roar:4,t:0};
const BIRDY={plains:1,forest:1.1,jungle:1.4,ocean:0.25,mushroom:0.5,canyon:0.25,desert:0.12},BUGGY={plains:1,forest:0.8,jungle:1.3,desert:0.5,mushroom:0.8,canyon:0.4};
function earLook(){const vw=viewW(),vh=viewH(),cx=snC(VX+vw/2,1,W-2),cy=snC(VY+vh/2,1,H-2);SND.hear=[cx,cy,vw/2,snC(0.45+PX/6,0.45,1)];
  const x=cx|0,y=cy|0,sf=surfY[x],m=(y-sf)*0.5;snEar.d=m;snEar.out=snC(1-(m-6)/34,0,1);const tc=type[y*W+x];snEar.wet=tc!==0&&mState[tc]===LIQUID&&(tc===WATER||tc===SALTW);
  let l=0,f=0,lx=0,fx=0;const n=160;for(let k=0;k<n;k++){const a=(VX+Math.random()*vw)|0,b=(VY+Math.random()*vh)|0;if(a<0||b<0||a>=W||b>=H)continue;const t=type[b*W+a];if(!t)continue;if(t===LAVA){l++;lx+=a}else if(mState[t]===FIRE){f++;fx+=a}}
  snEar.lava+=(Math.min(1,l/n*7)-snEar.lava)*0.3;snEar.fire+=(Math.min(1,f/n*22)-snEar.fire)*0.3;if(l)snEar.lx=lx/l;if(f)snEar.fx=fx/f;
  // machines and cars made of cells
  let e=0,ex=0,ey=0,q=0;for(let c1=nvY0;c1<=nvY1&&q<6;c1++)for(let c0=nvX0;c0<=nvX1&&q<6;c0++){const c=c1*CW+c0;if(!cVeh[c]||!cT[c])continue;q++;const x0=c0<<CB,y0=c1<<CB;for(let yy=0;yy<CS;yy+=2)for(let xx=yy&2?1:0;xx<CS;xx+=2){const i=(y0+yy)*W+x0+xx,t=type[i];if((t===ENGINE||t===MOTOR||t===STEAMENG)&&life[i]>0){e++;ex+=x0+xx;ey+=y0+yy}}}
  snEar.eng=e;if(e){snEar.ex=ex/e;snEar.ey=ey/e}}
function ambSet(name,v,pan,rate){const A=SND.A;let L=SND.amb[name];if(!L){if(v<0.02)return;L=SND.amb[name]=loopStart(A,name,name,A.amb)}
  const t=A.ctx.currentTime;loopSet(A,L,v<0.01?0:v*(LPLOUD[name]||0.4),pan||0,rate||1);if(v>=0.01)L.seen=t;else if(t-(L.seen||0)>6){loopEnd(A,L,0.3);delete SND.amb[name]}}
function ambOne(name,v,pan){const A=SND.A,t=A.ctx.currentTime,o=A.voice(t,v*(FXLOUD[name]||0.3),pan===undefined?snR(-0.8,0.8):pan,1.5,A.amb);if(o)SNFX[name](A,o,t+0.01,0.5,snR(0.9,1.1))}
/* four times a second */
function ambTick(dt){const A=SND.A,t=A.ctx.currentTime;earLook();const b=BIOMES.length?BIOMES[biomeAt(SND.hear[0])]:null,bid=b?b.id:'plains',o=snEar.out,w=snEar.wet,muf=w?0.25:1,night=isNight(),bad=Math.max(WX.rain,WX.snow*0.7,WX.sand,WX.storm);
  const above=snC(-snEar.d/120,0,1),gust=0.75+0.25*Math.sin(t*0.37)+0.2*Math.sin(t*1.13+2);
  ambSet('wind',snC((0.16+WX.wind*0.8+above*0.35+WX.sand*0.4+WX.snow*0.25)*o*gust*muf,0,1.2),0,0.75+WX.wind*0.7+0.15*gust);
  ambSet('rain',WX.rain*(0.12+0.88*o)*(snEar.d>45?0:1)*muf);
  const sea=bid==='ocean'?snC(1-Math.abs(snEar.d)/160,0,1):0;ambSet('sea',w?0:Math.max(sea,0)*(0.6+0.4*WX.wind));ambSet('deepsea',w?0.8:0);
  ambSet('rumble',w?0:snC((snEar.d-30)/260,0,1)*0.8);
  const side=x=>snC((x-SND.hear[0])/Math.max(80,SND.hear[2])*0.7,-0.8,0.8);
  ambSet('lava',snEar.lava,side(snEar.lx));ambSet('fire',snEar.fire,side(snEar.fx));
  if(snEar.eng)sfxLoop('cells:engine','engine',snEar.ex,snEar.ey,0.35+Math.min(0.4,snEar.eng*0.02),1.05);
  A.cave.gain.setTargetAtTime(w?0.1:snC((snEar.d-12)/70,0,0.55),t,0.4);
  snEar.bird-=dt;snEar.cri-=dt;snEar.drip-=dt;
  if(snEar.bird<=0){const k=(BIRDY[bid]||0)*(night?0:1)*o*(1-bad);snEar.bird=k>0.05?snR(0.7,5)/k:2;if(k>0.05&&!w){const p=snR(-0.8,0.8),v=snR(0.35,1);ambOne('chirp',v,p);if(Math.random()<0.35)setTimeout(()=>{if(SND.on)ambOne('chirp',v*0.7,-p)},snR(300,900))}}
  if(snEar.cri<=0){const k=(BUGGY[bid]||0)*(night?1:0)*o*(1-bad);snEar.cri=k>0.05?snR(0.22,0.8)/k:1.5;if(k>0.05&&!w){ambOne('cricket',snR(0.4,1));if((bid==='jungle'||bid==='mushroom')&&Math.random()<0.12)ambOne('frog',snR(0.4,0.9))}}
  if(snEar.drip<=0){snEar.drip=snR(0.8,6);if(w)ambOne('bubble',snR(0.4,0.9));else if(snEar.d>18&&bid!=='volcano'&&bid!=='desert')ambOne('drip',snR(0.4,1)*snC(snEar.d/60,0.3,1))}
  // the big ones roar now and then, and a fight near you drives the music
  let boss=snC(+MUSIC.boss||0,0,1);snEar.roar-=dt;for(const u of units){if(u.dead||uTeam(u)!==1||!(u.max>=2000))continue;const d=Math.hypot(u.x-SND.hear[0],u.y-SND.hear[1]);if(d<700+SND.hear[2])boss=Math.max(boss,0.75);if(snEar.roar<=0&&d<1400){snEar.roar=snR(7,18);if(u.kind==='kaiju')sfx('roar',u.x,u.y-uH(u)*0.8,0.9)}}
  // music
  const M=SND.M;if(M){const D=snEar.d;M.want=D>330?MOODS.deep:D>45?MOODS.cave:MOODS[bid]||MOODS.plains;M.night=night&&D<45?1:0;M.storm=D<45?snC(WX.storm,0,1):0;M.boss+=(boss-M.boss)*0.4;if(M.boss<0.02)M.boss=0;if(SND.m>0)M.tick(t)}
  // running sounds nobody asked for any more
  for(const[id,L]of SND.loops)if(t-L.t>0.22){SND.loops.delete(id);loopEnd(A,L,0.09)}}

/* ---- switching on, loudness ---- */
function sndLevels(){const A=SND.A;if(!A)return;const t=A.ctx.currentTime,s=SND.mute?0:SND.s*SND.s*1.1,m=SND.mute?0:SND.m*SND.m*1.7;A.sfx.gain.setTargetAtTime(s,t,0.05);A.amb.gain.setTargetAtTime(s*0.8,t,0.05);A.mus.gain.setTargetAtTime(m,t,0.12)}
function sndStart(){if(SND.A){if(SND.A.ctx.state==='suspended'&&!document.hidden)SND.A.ctx.resume().catch(()=>{});return}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  try{const A=SND.A=AUD(new C({latencyHint:'interactive'}));A.sfx.gain.value=A.amb.gain.value=A.mus.gain.value=0;SND.M=MUS(A);SND.M.next=A.ctx.currentTime+1.5;SND.on=true;sndLevels();if(A.ctx.state==='suspended')A.ctx.resume().catch(()=>{})}catch(e){SND.A=null;SND.on=false}}
for(const e of['pointerdown','keydown'])document.addEventListener(e,sndStart,true);
document.addEventListener('visibilitychange',()=>{const A=SND.A;if(!A)return;if(document.hidden)A.ctx.suspend().catch(()=>{});else A.ctx.resume().catch(()=>{})});
on('frame',dt=>{if(!SND.on||SND.mute)return;SND.t+=dt;if(SND.t>=250){const d=Math.min(1,SND.t/1000);SND.t=0;try{ambTick(d)}catch(e){if(!SND.err){SND.err=1;console.error('sound',e)}}}
  for(const u of units)if(u.breath>0)sfxLoop('br'+u.uid,'breath',u.x,u.y-uH(u)*0.7,0.8,1)});
on('wipe',()=>{if(SND.A)for(const[id,L]of SND.loops){SND.loops.delete(id);loopEnd(SND.A,L)}MUSIC.boss=0});
function sndSave(){try{localStorage.setItem('crucible.sound',JSON.stringify({s:SND.s,m:SND.m,mute:SND.mute}))}catch(e){}}
function sndUi(){el('sndS').value=Math.round(SND.s*100);el('sndM').value=Math.round(SND.m*100);el('sndSv').textContent=Math.round(SND.s*100)+'%';el('sndMv').textContent=Math.round(SND.m*100)+'%';const b=el('tMute');b.classList.toggle('on',SND.mute);b.setAttribute('aria-checked',SND.mute?'true':'false')}
function setMute(v){SND.mute=v;if(v&&SND.A)for(const[id,L]of SND.loops){SND.loops.delete(id);loopEnd(SND.A,L)}sndLevels();sndSave();sndUi()}
el('sndS').addEventListener('input',e=>{SND.s=+e.target.value/100;sndLevels();sndSave();sndUi()});
el('sndS').addEventListener('change',()=>sfx('pickup'));
el('sndM').addEventListener('input',e=>{SND.m=+e.target.value/100;sndLevels();sndSave();sndUi()});
el('tMute').addEventListener('click',()=>setMute(!SND.mute));
document.addEventListener('keydown',e=>{if((e.key!=='n'&&e.key!=='N')||e.repeat||e.ctrlKey||e.metaKey||e.altKey||(e.target.matches&&e.target.matches('input:not([type=range]),textarea,select')))return;setMute(!SND.mute);say(SND.mute?'Sound is off. N turns it back on':'Sound is on')});
sndUi();

/* ---- what already happens in the game ---- */
on('mined',(name,n,x,y)=>{if(!SND.on)return;const t=id(name),h=t>0?mHard[t]:1;sfx(t>0&&(M[t].el&&mK[t]>0.3&&mState[t]===SOLID&&h>12||mVeh[t])?'dig-metal':h>3.5?'dig-rock':'dig-soft',x,y,0.45+Math.min(0.4,n*0.01))});
const snShots={mortar:['mortar',0.8],rocket:['rocket',0.7],auto:['auto',0.7],mini:['mini',0.6],rail:['rail',0.9]};
const fireShot0=fireShot;
fireShot=function(x0,y0,vx0,vy0,k){if(SND.on){const s=snShots[PROJ[k][3]]||(k===6?['cannon',0.8]:k===2?['heavy',0.75]:['shot',0.4+0.15*k]);sfx(s[0],x0,y0,s[1])}return fireShot0(x0,y0,vx0,vy0,k)};
document.addEventListener('click',e=>{if(SND.on&&e.target.closest&&e.target.closest('button,.mat,[role=switch]'))sfx('click')});
/* for the tests */
on('ready',()=>{const c=window.__crucible;if(c&&!c.snd)c.snd={SND,MUSIC,AUD,MUS,MOODS,SNFX,FXLOUD,SNLOOP,loopStart,loopSet,snEar,play:sfxPlay,loop:sfxLoop,start:sndStart,ambTick}});
