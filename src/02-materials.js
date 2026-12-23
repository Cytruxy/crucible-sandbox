/* ================= Materials ================= */
const M=[],byName=new Map();
const F32=()=>new Float32Array(MAXM),I16=()=>new Int16Array(MAXM).fill(-1),U8=()=>new Uint8Array(MAXM);
const mState=U8(),mDen=F32(),mK=F32(),mCap=F32(),mFlam=F32(),mIgn=F32(),mBurnT=F32(),mBurnTo=I16(),mLooseFlam=U8(),
 mHard=F32(),mElec=U8(),mVisc=F32(),mDisp=U8(),mRad=F32(),mDecay=F32(),mDecayTo=I16(),mFiss=F32(),mNabs=F32(),mMod=U8(),mNeut=F32(),
 mBoom=F32(),mBoomT=F32(),mShock=F32(),mSparkBoom=U8(),mBurnSafe=U8(),mBeh=U8(),mReact=U8(),mSpawnT=F32(),mLife=new Int16Array(MAXM),
 mTint=U8(),mGlow=F32(),mToxic=F32(),mQuench=U8(),mNoQuench=U8(),mUpT=F32(),mUp=I16(),mDnT=F32(),mDn=I16(),mFixT=F32(),mOx=U8(),
 mBusy=U8(),mAlpha=F32(),mRadHeat=F32(),mAcid=U8(),mHeal=F32(),mGlowCol=new Uint32Array(MAXM),mCol=new Uint32Array(MAXM*4),mStatic=U8();
const BGR=14,BGG=15,BGB=19;
const pack=(r,g,b)=>(255<<24)|((b&255)<<16)|((g&255)<<8)|(r&255);
const hexRGB=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return[(n>>16)&255,(n>>8)&255,n&255]};
const cl=v=>v<0?0:v>255?255:v|0;
function def(o){
  const id=M.length; if(id>=MAXM) return -1;
  o.id=id; M.push(o); byName.set(o.name.toLowerCase(),id);
  const st={empty:0,solid:1,powder:2,liquid:3,gas:4,fire:5,special:6}[o.state];
  mState[id]=st;
  mDen[id]=o.den??(st===GAS?0.0012:st===LIQUID?1:st===POWDER?1.5:2);
  mK[id]=Math.sqrt(o.cond??(st===GAS?0.06:st===SOLID?0.35:0.25))*0.5;
  mCap[id]=o.cap??1;
  mFlam[id]=o.flam||0; mIgn[id]=o.ign??9999; mBurnT[id]=o.burnT??800; mLooseFlam[id]=o.looseFlam?1:0;
  mHard[id]=o.hard??(st===SOLID?5:st===POWDER?1:0.5);
  mElec[id]=o.elec||0; mVisc[id]=o.visc||0; mDisp[id]=o.disp??(st===LIQUID?4:0);
  mRad[id]=o.rad||0; mDecay[id]=o.decay||0; mFiss[id]=o.fiss||0; mNabs[id]=o.nabs??0; mMod[id]=o.mod?1:0; mNeut[id]=o.neut||0;
  mBoom[id]=o.boom||0; mBoomT[id]=o.boomT??9999; mShock[id]=o.shock||0; mSparkBoom[id]=o.sparkBoom?1:0; mBurnSafe[id]=o.burnSafe?1:0;
  mBeh[id]=o.beh||0; mSpawnT[id]=o.spawnT??AMB; mLife[id]=o.life||0; mTint[id]=o.tint||0; mGlow[id]=o.glow||0;
  mToxic[id]=o.toxic||0; mQuench[id]=o.quench?1:0; mNoQuench[id]=o.noQuench?1:0; mFixT[id]=o.fixT??NaN; mOx[id]=o.ox?1:0;
  mAlpha[id]=o.alpha??(st===GAS?0.4:1); mRadHeat[id]=o.radHeat??2; mAcid[id]=o.acid||0; mHeal[id]=o.heal||0;
  mBusy[id]=o.busy!==undefined?o.busy:(st===FIRE||(o.beh&&o.beh!==B_LAMP&&o.beh!==B_COIL))?2:(st===GAS||o.rad>0)?1:0;
  mStatic[id]=(st===SOLID||st===SPECIAL)?1:0;mUpT[id]=1e9;mDnT[id]=-1e9;mBurnTo[id]=0;
  const c=hexRGB(o.color||'#888'); o.rgb=c;
  mGlowCol[id]=o.glowCol?pack(...hexRGB(o.glowCol)):0;
  const vary=o.vary??(st===POWDER?0.13:st===SOLID?0.05:st===LIQUID?0.035:0.06);
  for(let s=0;s<4;s++){
    const f=1+([-1.3,-0.4,0.45,1.25][s])*vary;
    let r=c[0]*f,g=c[1]*f,b=c[2]*f; const a=mAlpha[id];
    if(a<1){r=r*a+BGR*(1-a);g=g*a+BGG*(1-a);b=b*a+BGB*(1-a)}
    mCol[id*4+s]=pack(cl(r),cl(g),cl(b));
  }
  return id;
}
const FLAMES=['#ff8a1f','#e8243a','#ffc02a','#c48cff','#d23a86','#8e7bff','#ff6a2a','#ff2f2f','#9dff4a','#33e0b0','#52ff7a','#ffffff','#4d86ff','#a8c8ff','#5bff5b','#ffe6a0'];
const FLAMEP=FLAMES.map(h=>hexRGB(h));
const T_LI=1,T_NA=2,T_K=3,T_RB=4,T_CS=5,T_CA=6,T_SR=7,T_BA=8,T_CU=9,T_B=10,T_MG=11,T_S=12,T_H=13,T_TL=14,T_P=15;

def({name:'Air',state:'empty',color:'#0e0f13',cond:0.05,cap:1});
const WALL=def({name:'Wall',state:'solid',color:'#545a66',hard:1e6,cond:0.04,cap:3,desc:'Indestructible container wall.'});
const SAND=def({name:'Sand',state:'powder',color:'#dcbc6e',den:1.6,up:[1700,'Molten glass'],hard:2,cond:0.25,cap:0.8,desc:'Silica grains. Melts into glass around 1700 °C. Hydrofluoric acid eats it.'});
const DIRT=def({name:'Dirt',state:'powder',color:'#6b4a2e',den:1.3,hard:2,cond:0.2,desc:'Soil. Seeds sprout on it.'});
const STONE=def({name:'Stone',state:'solid',color:'#7f7c78',den:2.6,up:[1200,'Lava'],hard:6,cond:0.35,cap:0.9,desc:'Rock. Melts to lava at 1200 °C, fizzes in acid. Explosions break it into rubble.'});
const WATER=def({name:'Water',state:'liquid',color:'#2a6ae0',den:1,cap:4.2,cond:0.55,dn:[0,'Ice'],up:[100,'Steam'],elec:2,disp:6,quench:1,mod:1,nabs:0.06,desc:'Freezes at 0 °C, boils at 100 °C, conducts a little and splits into hydrogen and oxygen under current. Slows neutrons.'});
const SALTW=def({name:'Salt water',state:'liquid',color:'#3c82d8',den:1.03,cap:4,cond:0.55,dn:[-2,'Ice'],up:[101,'Steam'],elec:1,disp:6,quench:1,mod:1,nabs:0.08,desc:'Brine. Conducts electricity well and rusts iron faster.'});
const ICE=def({name:'Ice',state:'solid',color:'#a7d6f3',den:0.92,up:[0,'Water'],cond:0.7,cap:2,hard:3,spawnT:-12,quench:1,desc:'Melts above 0 °C.'});
const SNOW=def({name:'Snow',state:'powder',color:'#eef4fb',den:0.4,up:[0,'Water'],cond:0.15,cap:2,spawnT:-6,quench:1});
const STEAM=def({name:'Steam',state:'gas',color:'#d3dbe6',den:0.0006,dn:[97,'Water'],spawnT:130,cap:2,alpha:0.42,cond:0.1,desc:'Water vapour. Rises while hot, condenses back to rain as it cools.'});
const SALT=def({name:'Salt',state:'powder',color:'#f2f0ea',den:2.16,up:[801,'Molten salt'],hard:2,desc:'Sodium chloride. Dissolves in water and melts ice.'});
def({name:'Molten salt',state:'liquid',color:'#ffcf96',den:1.55,dn:[800,'Salt'],spawnT:850,elec:1,visc:0.2});
const OIL=def({name:'Oil',state:'liquid',color:'#5c3d12',den:0.85,flam:0.006,ign:250,burnT:850,burnTo:'Smoke',visc:0.35,disp:3,desc:'Floats on water and burns.'});
const LAVA=def({name:'Lava',state:'liquid',color:'#ff5a1a',den:2.8,spawnT:1300,dn:[1100,'Stone'],visc:0.75,disp:2,cond:0.4,cap:1,desc:'Molten rock. Cools into stone, flashes water into steam.'});
def({name:'Molten glass',state:'liquid',color:'#ffb066',den:2.4,spawnT:1800,dn:[1500,'Glass'],visc:0.88,disp:2});
const GLASS=def({name:'Glass',state:'solid',color:'#9fd6dc',den:2.5,up:[1600,'Molten glass'],hard:2,alpha:0.75,desc:'Resists most acids, but not hydrofluoric acid. Shatters in blasts.'});
const WOOD=def({name:'Wood',state:'solid',color:'#8a5a2b',den:0.7,flam:0.004,ign:300,burnT:700,burnTo:'Ash',hard:3,cond:0.12,cap:1.7,desc:'Burns slowly and leaves ash.'});
const PLANT=def({name:'Plant',state:'solid',color:'#3dab43',den:0.9,flam:0.012,ign:180,burnT:650,burnTo:'Ash',hard:1,cap:3,desc:'Grows by drinking water next to it. Burns.'});
const SEED=def({name:'Seed',state:'powder',color:'#b98d4c',den:1.1,flam:0.03,ign:200,burnTo:'Ash',desc:'Sprouts into plant when it touches water or dirt.'});
const ASH=def({name:'Ash',state:'powder',color:'#8b8683',den:0.6,cond:0.1});
const SMOKE=def({name:'Smoke',state:'gas',color:'#3d3a3a',den:0.00105,life:320,alpha:0.62,cond:0.05,toxic:0.05});
const FIREM=def({name:'Fire',state:'fire',color:'#ff8a1f',den:0.0003,life:38,spawnT:900,cond:0.5,cap:0.25,desc:'Rising flame. Ignites flammable things and needs air.'});
const CO2=def({name:'Carbon dioxide',state:'gas',color:'#c9ccd1',den:0.00198,alpha:0.14,quench:1,toxic:0.02,desc:'Heavier than air, so it pools low and smothers flames.'});
const DRYICE=def({name:'Dry ice',state:'solid',color:'#e6eef4',den:1.56,spawnT:-80,up:[-78,'Carbon dioxide'],cap:1,cond:0.3,desc:'Frozen CO2. Sublimes straight to gas above −78 °C.'});
const METHANE=def({name:'Methane',state:'gas',color:'#b5d6a3',den:0.00066,flam:0.45,ign:540,burnT:1100,burnTo:'Carbon dioxide',alpha:0.22,tint:13,desc:'Natural gas. Lighter than air, burns hot.'});
const SO2=def({name:'Sulfur dioxide',state:'gas',color:'#d8d29a',den:0.0026,alpha:0.3,toxic:0.35,desc:'Choking gas from burning sulfur. Makes acid rain with water.'});
const ACID=def({name:'Acid',state:'liquid',color:'#9fe23a',den:1.2,elec:1,acid:1,disp:5,desc:'Strong acid. Dissolves reactive metals into hydrogen, fizzes stone, eats wood and plants. Neutralised by lye.'});
const HF=def({name:'Hydrofluoric acid',state:'liquid',color:'#dff27a',den:1.15,elec:1,acid:2,disp:5,toxic:0.6,desc:'Dissolves glass, sand and stone as well as metals.'});
const LYE=def({name:'Lye',state:'liquid',color:'#e8e2f6',den:1.1,elec:1,disp:5,desc:'Alkaline solution from alkali metals and water. Attacks aluminium.'});
const RUST=def({name:'Rust',state:'powder',color:'#8d3e1c',den:5.2,desc:'Iron oxide. Mixed with aluminium grains and heated it becomes thermite.'});
const OXIDE=def({name:'Oxide dust',state:'powder',color:'#e6e3dc',den:3.9});
const HALIDE=def({name:'Halide salt',state:'powder',color:'#f4efe0',den:3,desc:'Salt formed when a halogen meets a metal.'});
const GUNP=def({name:'Gunpowder',state:'powder',color:'#3a3a3f',den:1.7,flam:0.5,ign:260,boom:3,boomT:420,desc:'Goes off with fire, heat or sparks.'});
const NITRO=def({name:'Nitroglycerin',state:'liquid',color:'#e9e2bb',den:1.6,boom:8,boomT:200,shock:2.4,visc:0.4,desc:'Shock sensitive. Explodes when it lands hard or gets hot.'});
const C4=def({name:'C-4',state:'solid',color:'#e8e1cc',den:1.7,flam:0.002,ign:300,burnT:600,burnTo:'Smoke',boom:11,boomT:1300,sparkBoom:1,burnSafe:1,hard:3,desc:'Plastic explosive. Only burns in fire; a spark or another blast sets it off.'});
const THERM=def({name:'Thermite',state:'powder',color:'#8a6656',den:4,flam:0.025,ign:1100,burnT:2700,burnTo:'Molten Iron',noQuench:1,tint:11,desc:'Aluminium and rust. Needs a very hot start, then burns at 2700 °C into molten iron. Water will not stop it.'});
const FUSE=def({name:'Fuse',state:'solid',color:'#c9a46a',flam:0.035,ign:200,burnT:600,burnTo:'Smoke',hard:1,desc:'Burns along steadily to light things.'});
const WASTE=def({name:'Nuclear waste',state:'liquid',color:'#6dff4a',den:1.3,rad:0.03,radHeat:2,glow:0.6,toxic:0.5,visc:0.6,disp:3,desc:'Glowing radioactive sludge.'});
const CLONE=def({name:'Clone',state:'special',color:'#c9b52a',beh:B_CLONE,hard:1e6,desc:'Copies the first material that touches it.'});
const VOID=def({name:'Void',state:'special',color:'#24122f',beh:B_VOID,hard:1e6,desc:'Deletes anything that touches it.'});
const HEATER=def({name:'Heater',state:'solid',color:'#c0392b',beh:B_FIX,fixT:800,hard:20,cond:0.6,desc:'Holds 800 °C.'});
const COOLER=def({name:'Cooler',state:'solid',color:'#3798d8',beh:B_FIX,fixT:-150,hard:20,cond:0.6,desc:'Holds −150 °C.'});
const WIRE=def({name:'Wire',state:'solid',color:'#c66a2c',elec:1,cond:0.9,hard:8,desc:'Copper wire. Carries current instantly.'});
const BATT=def({name:'Battery',state:'solid',color:'#2c3e50',beh:B_BATT,hard:10,desc:'Pulses current into touching conductors.'});
const CLOCK=def({name:'Clock',state:'solid',color:'#8e44ad',beh:B_CLOCK,hard:10,desc:'Sends a pulse about once a second.'});
const REP=def({name:'Repeater',state:'solid',color:'#b23a30',beh:B_REP,hard:10,desc:'One way only. Takes a pulse from behind and re-sends it out the front after a delay.'});
const NOTG=def({name:'NOT gate',state:'solid',color:'#16a085',beh:B_NOT,hard:10,desc:'Pulses out the front unless powered from behind.'});
const LAMP=def({name:'Lamp',state:'solid',color:'#5d5a4c',beh:B_LAMP,elec:1,hard:4,glowCol:'#fff2b0',desc:'Lights up when powered.'});
const ACC=def({name:'Particle accelerator',state:'solid',color:'#3b7fc4',beh:B_ACC,hard:40,cond:0.5,cap:2,desc:'Power it with a battery, clock or wire and it fires a proton out of its arrow side. Protons flying through a line of accelerator cells speed up and follow the arrows, so a ring of them keeps a beam circling until it is too fast to bend and shoots out. Slow protons heat things, medium ones turn an element into the next one up the table, and fast ones smash atoms in a burst of radiation and can make antimatter.'});
const ANTI=def({name:'Antimatter',state:'gas',color:'#ff5ad8',den:0.0025,alpha:0.75,glow:0.6,cond:0.02,cap:0.5,desc:'Annihilates with any normal matter it touches in a flash of energy and gamma rays. Only walls can hold it.'});
const COIL=def({name:'Heat coil',state:'solid',color:'#8a3a1e',beh:B_COIL,elec:1,cond:0.8,hard:8,desc:'Heats up when current flows.'});
/* ---- machines and vehicle parts ---- */
const mVeh=U8(),mMech=U8(),mDirM=U8();
const CHASSIS=def({name:'Chassis',state:'solid',color:'#5b6470',den:3,hard:15,cond:0.4,cap:0.6,desc:'Steel frame for cars. Every car part has to touch another car part, and a car needs at least one wheel on the ground.'});
const WHEEL=def({name:'Wheel',state:'solid',color:'#1e1f22',den:1.2,hard:10,cond:0.1,desc:'Rubber wheel. Wheels touching the ground let the engines of the car they belong to drive it along. A car can climb one-cell bumps.'});
const ENGINE=def({name:'Engine',state:'solid',color:'#6b7a8a',beh:B_ENG,den:4,hard:20,cond:0.5,cap:1,desc:'Combustion engine. Burns oil, methane, hydrogen or any flammable liquid or gas that touches it, or fuel from a fuel tank on the same car. Needs air on at least one side and puffs out smoke. Drives a car the way its arrow points (left or right) and turns gears and machines touching it.'});
const STEAMENG=def({name:'Steam engine',state:'solid',color:'#a07a3a',beh:B_STEAM,den:4,hard:20,cond:0.5,cap:1,desc:'Runs on steam that touches it, turning it back into water. On a car it can also burn fuel from a fuel tank with water from a water tank. Drives a car the way its arrow points and turns gears and machines touching it.'});
const MOTOR=def({name:'Electric motor',state:'solid',color:'#3a6a8a',beh:B_MOTOR,elec:1,den:4,hard:20,cond:0.6,desc:'Runs while current flows into it from a battery, clock, wire or generator. Drives a car the way its arrow points and turns gears and machines touching it.'});
const FTANK=def({name:'Fuel tank',state:'solid',color:'#a83232',beh:B_TANK,den:2,hard:12,cond:0.3,desc:'Soaks up oil, methane, hydrogen and other flammable liquids and gases that touch it and feeds the engines on its car. Blows up if it gets too hot with fuel inside.'});
const WTANK=def({name:'Water tank',state:'solid',color:'#2f5fa8',beh:B_WTANK,den:2,hard:12,cond:0.3,desc:'Soaks up water that touches it, for steam engines.'});
const GEAR=def({name:'Gear',state:'solid',color:'#9a9a8a',beh:B_GEAR,den:7,hard:20,cond:0.5,desc:'Passes turning power from engines and motors along to other gears and machines it touches.'});
const CONV=def({name:'Conveyor belt',state:'solid',color:'#3b3f46',beh:B_CONV,den:3,hard:15,desc:'When powered, carries powders, liquids, loose blocks and walkers on top of it the way its arrow points (left or right).'});
const FAN=def({name:'Fan',state:'solid',color:'#7d8f9c',beh:B_FAN,den:3,hard:12,desc:'When powered, blows gases, powders, liquids and walkers the way its arrow points.'});
const PUMP=def({name:'Pump',state:'solid',color:'#2f7f8a',beh:B_PUMP,den:4,hard:15,desc:'When powered, moves liquid from its back side to the arrow side.'});
const DRILL=def({name:'Drill',state:'solid',color:'#b0a070',beh:B_DRILL,den:7,hard:30,cond:0.5,desc:'When powered, breaks up the block in front of its arrow into loose grains and pushes them away. Hard metals take longer.'});
const GEN=def({name:'Generator',state:'solid',color:'#d0a020',beh:B_GEN,den:6,hard:15,desc:'When turned hard by an engine or steam engine (through a few gears at most), sends current into wires and other conductors touching it.'});
const BODY=def({name:'Body panel',state:'solid',color:'#d4202a',den:1.5,hard:12,cond:0.2,desc:'Painted car bodywork. It counts as part of any car it touches.'});
const TRACK=def({name:'Track',state:'solid',color:'#ff7a1a',den:1.2,hard:10,cond:0.15,desc:'Orange toy race track. Cars drive along it, climb its slopes and fly off the ends of ramps. Hold Shift and drag to lay straight runs and 45° slopes.'});
const BOOST=def({name:'Booster',state:'solid',color:'#ffd21f',den:1.2,hard:10,cond:0.15,desc:'Track that launches any car rolling over it the way its arrow points, well past its normal top speed.'});
const ARMOR=def({name:'Armor plate',state:'solid',color:'#4b5a3a',den:7.8,hard:45,cond:0.4,desc:'Thick olive-green steel armour. Part of any car it touches, and very hard for projectiles to get through.'});
const CANNON=def({name:'Cannon',state:'solid',color:'#2f3530',beh:B_CANNON,den:7.8,hard:45,cond:0.4,desc:'Fires an explosive shell out of its arrow side about every second and a half while it is powered by an engine, gear or current. On a vehicle it fires whenever the engine runs.'});
const mWeap=U8(),mWRate=new Uint16Array(MAXM);
const wMount=(name,color,kind,rate,desc)=>{const t=def({name,state:'solid',color,beh:B_CANNON,den:7,hard:40,cond:0.4,desc:desc+' Fires out of its arrow side while powered by an engine, gear or current; on a vehicle it fires whenever the engine runs.'});mWeap[t]=kind+1;mWRate[t]=rate;return t};
mWeap[CANNON]=7;mWRate[CANNON]=90;
const MGUN=wMount('Minigun mount','#3a3f45',7,2,'Spins up a stream of light rounds.');
const ACAN=wMount('Autocannon mount','#4a4f3a',5,8,'Rapid 20 mm rounds that explode on impact.');
const RPOD=wMount('Rocket pod','#5a4a3a',4,45,'Launches a pair of rockets that burn, leave smoke and explode.');
const MTUBE=wMount('Mortar tube','#3f4a3a',3,70,'Lobs a mortar shell high in a steep arc.');
const RAILM=wMount('Railgun mount','#3a4a5a',8,120,'Fires a railgun slug dead straight through almost anything.');
const WMOUNTS=[CANNON,MGUN,ACAN,RPOD,MTUBE,RAILM];
const WRECK=def({name:'Wreckage',state:'solid',color:'#2b2724',den:6,hard:20,cond:0.4,desc:'Burnt, broken vehicle parts. Still holds the vehicle together, but a wrecked engine gives no power and a wrecked wheel gives no grip.'});
function damagePart(i){const t=type[i];if(!mVeh[t]||t===WRECK||t===BOULDER)return;if(t===ARMOR&&rnd()<0.65)return;
  if(t===FTANK&&store[i]>0){temp[i]=Math.max(temp[i],500);return}
  if(mWeap[t]&&rnd()<0.3){const x=i%W,y=(i/W)|0;vHole(i);setCell(i,FIREM,1200);explode(x,y,2,false);return}
  const T=temp[i];type[i]=WRECK;store[i]=0;life[i]=0;aux[i]=0;flags[i]&=~BURN;temp[i]=Math.max(T,180);wake(i)}
const BOULDER=def({name:'Boulder',state:'solid',color:'#8a8580',den:3,hard:25,cond:0.3,cap:0.9,desc:'A solid lump of rock that moves as one piece. It falls, rolls, and gets shoved by pressure, so a blast of compressed gas behind it fires it like a cannonball that smashes softer things it hits.'});
const COMP=def({name:'Compressor',state:'solid',color:'#5f7a8c',beh:B_COMP,den:5,hard:25,cond:0.4,desc:'Pumps air out of its arrow side while it is powered by current, a gear or an engine, building pressure in a closed space.'});
const VALVE=def({name:'Burst valve',state:'solid',color:'#c9c2a0',beh:B_VALVE,den:2,hard:8,desc:'Holds back pressure until it reaches about 7 atmospheres, then bursts open all at once.'});
for(const t of [BOULDER,WRECK,ARMOR,CANNON,MGUN,ACAN,RPOD,MTUBE,RAILM,BODY,CHASSIS,WHEEL,ENGINE,STEAMENG,MOTOR,FTANK,WTANK,BATT,LAMP,GEAR,CONV,FAN,PUMP,DRILL,GEN,COIL,HEATER,COOLER])mVeh[t]=1;
for(const t of [GEAR,CONV,FAN,PUMP,DRILL,GEN,COMP,...WMOUNTS])mMech[t]=1;
for(const t of [ENGINE,STEAMENG,MOTOR,CONV,FAN,PUMP,DRILL,BOOST,COMP,...WMOUNTS])mDirM[t]=1;
