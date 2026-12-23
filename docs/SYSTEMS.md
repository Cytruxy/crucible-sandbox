# How the game systems fit together

`src/00-core.js` is the shared base: hooks, time of day, weather values, items, recipes, saved state, panels, messages.
Modules are joined in file-name order inside one strict block, so a `const` from a later file can be used inside functions, never at load time. `$` exists from 19-ui.js on; use `el(id)` before that.

**Rules**
- Call `wake(i)` before writing to a cell yourself. `setCell`, `changeType` and `swap` do it for you.
- `step` code runs 120 times a second. Skip units with `uFar(u)` where you can. Never scan the whole world in a step.
- Game state that must survive goes in `SAVES.name={get,set}`. Clear it on `on('wipe',...)`.
- Do nothing in Warzone (`war.on`) and while `genBusy()`.
- Drawing is smooth, not cells: `draw(g,u)` gets a 2D canvas where 1 unit = 1 cell. The picture lights it with the world's light. Use `fxGlow`, `fxLight` and `fxP(...{add:true})` for things that shine.
- `safeMode` (seizure safe) means no flashes, flicker or shake.
- Interface follows Carbon: black surfaces, #2e2e2e lines, #ededed text, #8a8a8a secondary text, 4 px corners, 200 ms ease. Put CSS in your own `src/name.css`.
- Everything is original: own names, shapes, colours, sounds and tunes.

**Units** (`src/10-units.js`): `defUnit('kind',{name,team,hp,h,box(u),make(u,opts),step(u),draw(g,u),seat,tool,die(u,by),boom,debris,range,armor,help})`, then `addUnit('kind',x,y,opts)`. Feet are at `u.y`. `uGround(u,halfWidth)` handles gravity and slopes, `uHurt(u,damage,by)`, `uTarget(u)`, `uFoe(a,b)`, `uShoot(u,x,y,angle,projectile)`. A held unit has `u.ctl` and `u.in`. `info(u)` and `warn(u)` return the text for the instrument line above a driven unit.

**Tools**: push `['id','Name']` to `TOOLS` and text to `TOOLINFO` (files after 18), or give a unit `tool:true`. `TOOLFN.id=(x,y,first)=>{}` handles clicks. `addTo('mach','@id','Material name')` puts it in a menu group.

**Cell behaviours**: `def({...,beh:40+,busy:0|1|2})` and `BEHX[40]=(i,x,y,t)=>done`. busy 2 always runs, 1 runs near the view, 0 lets the chunk sleep.
