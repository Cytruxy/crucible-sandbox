/* ================= Taking control of a unit =================
   ctrlU is the unit player 1 holds. Its keys are in ctrlU.in. The follow camera looks at camOn(). */
const UHELP={sentry:'You are aiming the sentry: point and hold the mouse button to fire. Pick its projectile in the top bar. Esc or right-click lets go.',
  mech:'You are piloting the mech: A and D walk, W fires the jump jets, aim with the mouse and hold the button for the minigun, F fires rockets. Esc lets go.',
  kaiju:'You are the kaiju: A and D stomp along, hold the mouse button to breathe fire at the pointer. Esc lets go.'};
function uClaim(u){if(ctrlU===u){uRelease();return}if(ctrlU)uRelease();ctrlU=u;u.ctl=true;u.in=makeIn();if(typeof pilotRelease==='function')pilotRelease();mouse.down=false;
  if(u.kind==='sentry'&&sel.kind==='tool'&&sel.tool==='sentry')u.k=projKind;
  say(UK[u.kind].help||UHELP[u.kind]||'');hook('claim',u)}
function uRelease(u){u=u||ctrlU;if(!u)return;u.ctl=false;u.in=makeIn();if(ctrlU===u)ctrlU=null;mouse.fire=false;hook('release',u)}
function uFollow(){const u=ctrlU;if(!u)return;u.in.ax=mouse.x+0.5;u.in.ay=mouse.y+0.5;u.in.fire=!!mouse.fire;u.in.alt=!!mouse.alt;follow(u.ox+(u.x-u.ox)*RA,u.oy+(u.y-u.oy)*RA-uH(u)*0.5)}
const UKEY={a:'l',A:'l',ArrowLeft:'l',d:'r',D:'r',ArrowRight:'r',w:'u',W:'u',ArrowUp:'u',s:'d',S:'d',ArrowDown:'d',f:'f',F:'f',e:'e',E:'e'};
document.addEventListener('keydown',e=>{if(!ctrlU||(e.target.matches&&e.target.matches('input,textarea,select'))||e.ctrlKey||e.metaKey||e.altKey)return;const k=UKEY[e.key];
  if(k)ctrlU.in[k]=true;else if(e.key==='Escape')uRelease();else return;e.preventDefault();e.stopImmediatePropagation()},true);
document.addEventListener('keyup',e=>{const k=UKEY[e.key];if(k&&ctrlU)ctrlU.in[k]=false},true);
