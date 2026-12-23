/* ================= Taking control of a unit =================
   ctrlU is the unit player 1 holds. Its keys are in ctrlU.in: l r u d f e fire alt, and the aim point ax ay in cells.
   In Explore mode (G.mode==='play') the miner module moves both players: see 18c-player.js. */
const UHELP={sentry:'You are aiming the sentry: point and hold the mouse button to fire. Pick its projectile in the top bar. Esc or right-click lets go.',
  mech:'You are piloting the mech: A and D walk, W fires the jump jets, aim with the mouse and hold the button for the minigun, F fires rockets. Esc lets go.',
  kaiju:'You are the kaiju: A and D stomp along, hold the mouse button to breathe fire at the pointer. Esc lets go.'};
const inPlay=()=>G.mode==='play';
/* where the pointer is on the page and which buttons are down. The cell under it changes when the camera moves. */
const ptr={x:0,y:0,b:0,seen:false};
function ptrWorld(){const r=cv.getBoundingClientRect();return[VX+(ptr.x-r.left)/PX,VY+(ptr.y-r.top)/PX]}
for(const n of ['pointerdown','pointermove','pointerup'])document.addEventListener(n,e=>{ptr.x=e.clientX;ptr.y=e.clientY;ptr.b=e.buttons;ptr.seen=true},true);
function uClaim(u){if(inPlay()){playEnter(PL[0],u);return}
  if(ctrlU===u){uRelease();return}if(ctrlU)uRelease();ctrlU=u;u.ctl=true;u.in=makeIn();if(typeof pilotRelease==='function')pilotRelease();mouse.down=false;
  if(u.kind==='sentry'&&sel.kind==='tool'&&sel.tool==='sentry')u.k=projKind;
  say(UK[u.kind].help||UHELP[u.kind]||'');hook('claim',u)}
function uRelease(u){u=u||ctrlU;if(!u)return;if(u.riderN){playExit(PL[u.riderN-1],u.dead);return}
  if(inPlay()&&u.kind==='miner')return;
  u.ctl=false;u.in=makeIn();if(ctrlU===u)ctrlU=null;mouse.fire=false;hook('release',u)}
/* once a frame: hand the keys and the aim to the held unit and move the camera */
function uFollow(){if(inPlay()){playFrame();return}
  const u=ctrlU;if(!u)return;if(ptr.seen){const [x,y]=ptrWorld();mouse.x=Math.floor(x);mouse.y=Math.floor(y)}
  u.in.ax=mouse.x+0.5;u.in.ay=mouse.y+0.5;u.in.fire=!!mouse.fire;u.in.alt=!!mouse.alt;follow(u.ox+(u.x-u.ox)*RA,u.oy+(u.y-u.oy)*RA-uH(u)*0.5)}
const UKEY={a:'l',A:'l',ArrowLeft:'l',d:'r',D:'r',ArrowRight:'r',w:'u',W:'u',ArrowUp:'u',s:'d',S:'d',ArrowDown:'d',f:'f',F:'f',e:'e',E:'e'};
document.addEventListener('keydown',e=>{if((e.target.matches&&e.target.matches('input,textarea,select'))||e.ctrlKey||e.metaKey||e.altKey)return;
  if(playKey(e)){e.preventDefault();e.stopImmediatePropagation();return}
  if(!ctrlU||inPlay())return;const k=UKEY[e.key];
  if(k)ctrlU.in[k]=true;else if(e.key==='Escape')uRelease();else return;e.preventDefault();e.stopImmediatePropagation()},true);
document.addEventListener('keyup',e=>{if(inPlay()){playKeyUp(e);return}const k=UKEY[e.key];if(k&&ctrlU)ctrlU.in[k]=false},true);
