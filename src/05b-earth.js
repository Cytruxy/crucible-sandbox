/* ================= Ground, trees and gems =================
   Solid ground that holds a tunnel open. Broken loose (a blast, a drill, a stomp) it falls as rubble like stone does.
   None of these are living plants: leaves, cacti and mushrooms here stand still and cost nothing while nobody touches them. */
function earthDef(name,color,hard,den,desc,o){
  const t=def(Object.assign({name,state:'solid',color,hard,den,cond:0.3,cap:0.9,vary:0.09,desc},o||{}));
  if(o&&o.up){mUpT[t]=o.up[0];mUp[t]=id(o.up[1])}
  mBurnTo[t]=o&&o.burnTo?id(o.burnTo):0;return t}
const LEAFY={flam:0.014,ign:190,burnT:640,burnTo:'Ash',cond:0.1,cap:2.4,vary:0.17},MELT={up:[1200,'Lava']};
const SOIL=earthDef('Soil','#6b4629',1.5,1.4,'Packed earth. It holds a tunnel open until something breaks it loose.',{vary:0.12});
const TURF=earthDef('Turf','#5aa53a',1.2,1.2,'Grass-topped earth from the plains and forest.',{vary:0.16,flam:0.002,ign:320,burnTo:'Soil'});
const JTURF=earthDef('Jungle turf','#2f8a35',1.2,1.2,'Thick, dark green jungle ground cover.',{vary:0.18,flam:0.0015,ign:340,burnTo:'Soil'});
const DTURF=earthDef('Dry grass','#b8a04c',1.2,1.1,'Sun-bleached grass. Catches fire easily.',{vary:0.15,flam:0.02,ign:220,burnTo:'Soil'});
const MYCEL=earthDef('Mycelium','#8d74b0',1.2,1.1,'The pale purple web that giant mushrooms grow from.',{vary:0.16,flam:0.002,ign:320,burnTo:'Soil'});
const CLAY=earthDef('Clay','#b0714f',2,1.9,'Dense and smooth. Often lies between soil and stone.',{vary:0.07});
const JMUD=earthDef('Jungle mud','#54402c',1.4,1.5,'Dark, rich earth from under the jungle.',{vary:0.12});
const PEAT=earthDef('Peat','#3d2d22',1.3,0.9,'Old, packed plant matter. Dries and smoulders in a fire.',{vary:0.14,flam:0.003,ign:260,burnT:600,burnTo:'Ash'});
const LIME=earthDef('Limestone','#cbc1a4',5,2.6,'Pale rock that fizzes away in acid.',{vary:0.07});
const SANDST=earthDef('Sandstone','#d6a868',4,2.3,'Sand pressed into rock. Lies under the desert.',{up:[1700,'Molten glass'],vary:0.08});
const REDROCK=earthDef('Red rock','#b85a34',5,2.4,'Iron-red canyon rock.',Object.assign({vary:0.09},MELT));
const GRANITE=earthDef('Granite','#93827d',10,2.7,'Hard, speckled rock. Slow to dig.',Object.assign({vary:0.16},MELT));
const SLATE=earthDef('Slate','#4d5767',7,2.8,'Dark blue-grey rock found below the stone.',Object.assign({vary:0.1},MELT));
const BASALT=earthDef('Basalt','#3f3e46',11,3,'Cooled lava rock from deep down and around the volcano.',Object.assign({vary:0.12},MELT));
const DEEPST=earthDef('Deepstone','#2b2833',13,3.1,'The black rock of the lowest layers.',Object.assign({vary:0.14},MELT));
const OBSID=earthDef('Obsidian','#231b33',9,2.4,'Volcanic glass, black with a violet sheen.',Object.assign({vary:0.2},MELT));
const MOSSY=earthDef('Mossy stone','#61804a',5.5,2.5,'Stone grown over with moss.',Object.assign({vary:0.15},MELT));
const PSNOW=earthDef('Packed snow','#e9f2fb',1.4,0.5,'Snow pressed hard enough to walk on and tunnel through. Melts above 0 °C.',{up:[1,'Water'],vary:0.03,cap:2,quench:1});
const PERMA=earthDef('Permafrost','#7f8f99',4,1.9,'Soil frozen hard all year.',{vary:0.09});
const COAL=earthDef('Coal','#1d1d22',3.5,1.4,'Burns long and hot, and leaves ash.',{vary:0.3,flam:0.0012,ign:420,burnT:1150,burnTo:'Ash'});
const BEDROCK=earthDef('Bedrock','#26262c',1e6,5,'The floor of the world. Nothing breaks it.',{vary:0.22,cond:0.05,cap:3});
const PLANK=earthDef('Planks','#a8773f',3,0.7,'Sawn boards. Burn like wood.',{vary:0.08,flam:0.005,ign:290,burnT:700,burnTo:'Ash',cond:0.12,cap:1.7});
const THATCH=earthDef('Thatch','#c7a552',1,0.4,'A dry straw roof. Keep fire away from it.',{vary:0.14,flam:0.03,ign:190,burnTo:'Ash',cond:0.08});
const BRICK=earthDef('Stone brick','#8f8b86',8,2.5,'Cut stone from an old building.',Object.assign({vary:0.13},MELT));
const LANTERN=earthDef('Lantern','#ffcb74',2,1.2,'Gives a steady warm light without power.',{glow:0.8,vary:0.04});
const LV_OAK=earthDef('Oak leaves','#4b9a38',0.5,0.3,'Tree leaves. Burn fast.',LEAFY);
const LV_PINE=earthDef('Pine needles','#2c6b4a',0.5,0.3,'Dark evergreen needles. Burn fast.',LEAFY);
const LV_AUT=earthDef('Autumn leaves','#d9822b',0.5,0.3,'Orange autumn leaves. Burn fast.',LEAFY);
const LV_JUN=earthDef('Jungle leaves','#23803a',0.5,0.3,'Broad jungle leaves and vines.',LEAFY);
const LV_BLOS=earthDef('Blossom','#f29ac0',0.5,0.3,'Pink tree blossom.',LEAFY);
const LV_PALM=earthDef('Palm leaves','#6fb044',0.5,0.3,'Long palm fronds.',LEAFY);
const CACTUS=earthDef('Cactus','#4f9a4b',1.2,0.9,'Holds a lot of water, so it is slow to burn.',{flam:0.002,ign:320,burnTo:'Ash',cap:3.4,vary:0.12});
const MSTEM=earthDef('Mushroom stem','#e6dcc6',0.9,0.6,'The pale trunk of a giant mushroom.',{flam:0.006,ign:240,burnTo:'Ash',cap:3,vary:0.05});
const MCAPR=earthDef('Red mushroom cap','#cf3b3a',0.8,0.5,'A giant red mushroom cap.',{flam:0.008,ign:230,burnTo:'Ash',cap:3,vary:0.08});
const MCAPV=earthDef('Violet mushroom cap','#7d4fc4',0.8,0.5,'A giant violet mushroom cap.',{flam:0.008,ign:230,burnTo:'Ash',cap:3,vary:0.08});
const GLOWCAP=earthDef('Glowcap','#4fe0c0',0.7,0.5,'A small cave mushroom that shines in the dark.',{glow:0.6,flam:0.006,ign:240,burnTo:'Ash',cap:3,vary:0.08});
const CORALR=earthDef('Red coral','#f0566a',2,1.4,'Coral from the sea floor.',{vary:0.12});
const CORALY=earthDef('Yellow coral','#f2b83c',2,1.4,'Coral from the sea floor.',{vary:0.12});
const WEED=earthDef('Seaweed','#2f8f5b',0.5,1.05,'Long strands that grow up from the sea floor.',{vary:0.16,cap:3.4});
const CRYB=earthDef('Blue crystal','#4aa8ff',6,2.6,'A glowing crystal from the deep caves.',{glow:0.6,vary:0.14,cond:0.6});
const CRYV=earthDef('Violet crystal','#b06bff',6,2.6,'A glowing crystal from the deep caves.',{glow:0.6,vary:0.14,cond:0.6});
const CRYG=earthDef('Green crystal','#4fe88a',6,2.6,'A glowing crystal from the deep caves.',{glow:0.6,vary:0.14,cond:0.6});
const DIAMOND=earthDef('Diamond','#cdf4ff',90,3.5,'The hardest thing in the ground. Forms very deep.',{vary:0.16,cond:3});
const RUBY=earthDef('Ruby','#e0224c',45,4,'A deep red gem.',{vary:0.18});
const EMERALD=earthDef('Emerald','#1fc46e',40,2.8,'A clear green gem.',{vary:0.18});
/* rock the generator may put ore into */
const isRock=new Uint8Array(MAXM);for(const t of [SOIL,CLAY,JMUD,PEAT,LIME,SANDST,REDROCK,GRANITE,SLATE,BASALT,DEEPST,OBSID,MOSSY,PERMA,STONE])isRock[t]=1;
for(const a of [ACID,HF]){
  for(const t of [LIME])rule(a,t,{a:CO2,b:0,p:.05,heat:8});
  for(const t of [REDROCK,GRANITE,SLATE,BASALT,DEEPST,MOSSY,BRICK])rule(a,t,{a:KEEP,b:0,p:.006,heat:5});
  for(const t of [SOIL,TURF,JTURF,DTURF,MYCEL,CLAY,JMUD,PEAT,PERMA])rule(a,t,{a:KEEP,b:0,p:.008});
  for(const t of [PLANK,THATCH,LV_OAK,LV_PINE,LV_AUT,LV_JUN,LV_BLOS,LV_PALM,CACTUS,MSTEM,MCAPR,MCAPV,GLOWCAP,WEED,CORALR,CORALY])rule(a,t,{a:KEEP,b:0,p:.03});
}
for(const t of [SANDST,OBSID])rule(HF,t,{a:0,b:0,p:.03,heat:10});
for(const w of waters)rule(w,PSNOW,{a:KEEP,b:w,p:.0005});
