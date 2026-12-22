# Crucible

A falling-sand physics sandbox that runs in your web browser. Explore and dig through a world 8,192 cells wide and 2,176 deep with nine biomes, pour powders, liquids and gases, pick any of the 118 elements from a full periodic table, and watch heat, melting, boiling, burning, corrosion, explosions, radioactive decay and chain reactions play out.

## Download and play

1. On this page, click the green **Code** button, then **Download ZIP**.
2. Unzip it anywhere.
3. Double-click `index.html`. It opens in your browser. Chrome, Edge or Firefox work best.

No install is needed. It works offline. With an internet connection it also loads its nicer fonts.

## What's in it

- **All 118 elements** in solid, liquid and gas forms, with real melting and boiling points.
- **Everyday materials:** sand, water, lava, wood, oil, acid, explosives, plants and trees that grow.
- **Electronics:** wires, batteries, clocks, repeaters, NOT gates, lamps and particle accelerators.
- **Machines and cars:** chassis, wheels, combustion and steam engines, electric motors, fuel and water tanks, gears, conveyor belts, fans, pumps, drills and generators.
- **Walkers:** little people who walk, swim, flee danger and get hurt.
- **Real physics mode:** solid blocks fall, float, sink and smash.
- **Custom materials:** describe a made-up material in your own words and the game builds it.
- **Seizure safe mode:** turns off flashes and flicker. Find it in the top bar.
- **A planet to dig up:** frozen peaks, pine forest, plains, ocean, jungle, mushroom vale, red canyon, desert and a volcano. Below them are caves, underground lakes, oil and gas pockets, crystal caverns, magma and veins of real elements. Every world comes from a seed you can share.
- **UHD picture:** drawn at up to 4K with WebGL2: smooth outlines, light that reaches into caves, glowing lava and moving water.
- **World sizes:** Classic, Big or Planet, with a mini map and a Travel menu.

## Building a car

The quickest way: pick **Ready-made car** or **Sports car** in the Machines tab (or **Race track** for a whole toy track with a car on it), set the arrow left or right, and click where it should sit. It comes fuelled and drives off. Settings has a **Car top speed** slider.

To build one by hand, draw a **Chassis**, put **Wheels** under it, and add an **Engine** and a **Fuel tank** touching the frame. Set the engine's arrow left or right before you draw it, and leave one side of the engine open to air. Then pour **Oil** or **Methane** onto the fuel tank. Hover over any car part to see why it is or isn't moving.

## Ballistics

Pick **Launcher** in the Tools tab, press where the shot starts and drag toward the target. The dashed line shows the path. Choose light, medium or heavy rounds, mortar shells, rocket salvos, a 20 mm autocannon, a minigun or a railgun in the top bar. Shots feel gravity and air drag, slow down in water and sand, punch through soft materials, are stopped by hard metals, glance off at shallow angles and throw fragments out the back of hard plates. The **Battle tank** and **Fast tank** in the Machines tab drive and fire on their own.

## Controls

| Action | How |
|---|---|
| Draw | Left drag |
| Erase | Right drag |
| Straight line | Hold Shift and drag |
| Dig | Press G, then left drag. Hard rock takes longer |
| Zoom | Mouse wheel |
| Move around | WASD, arrow keys or middle drag |
| Whole world | 0 |
| Brush size | Shift + wheel, or `[` and `]` |
| Pause | Space |
| Undo | Ctrl + Z |
| Heat view | H |
| Pressure view | B |
| Hide the top bar | M |
| Turn repeaters, gates and engines | R |

## Note

Looking up real substances by name in the Custom tab only works inside Claude. In the downloaded version, use **Add as described** instead.

## Pressure and the air cannon
Place an **Air cannon** (Machines or Weapons tab). The **Compressor** pumps air into the chamber, the **Burst valve** pops open at about 7 atm, and the trapped air fires the **Boulder** out of the barrel. Press **B** for the pressure view.

## Warzone
Switch **Sandbox / Warzone** in the top bar for a ready-made battlefield: rolling terrain, bunkers, crates and two armies (Red and Blue, four soldiers and one tank each). Take turns: **A / D** walk, **W** jump, hold the mouse to aim at the cursor (farther is stronger) and release to fire, **Enter** ends the turn. Pick a weapon in the panel, or press **Drive tank** to use your tank for the turn. Blue can be the computer or a second player.

## Driving a tank
Place a **Battle tank** or **Fast tank**, or use **Drive vehicle** and click any vehicle. **← →** drive, **↑ ↓** raise or lower the gun, **F** fires, **Esc** lets go. Zoom in and the view follows you.

## Sentries, mechs and the kaiju
Find these in the **Weapons** tab.
- **Sentry turret:** click to set one down. It aims at the nearest kaiju or walker by itself and fires whichever projectile is picked in the top bar. Click a sentry with the tool to take it over: it aims at the pointer and fires while you hold the button. **Esc** or right-click lets go.
- **Mech:** a walking robot with a minigun arm, rocket pod and jump jets that hunts kaijus. Click one to pilot it: **A / D** walk, **W** jets, aim with the mouse and hold to shoot, **F** fires rockets.
- **Kaiju:** a giant original monster that smashes through everything but walls, stomps and breathes fire. The brush size sets how big it is. Click it to control it: **A / D** stomp, hold the mouse to breathe fire.

Tanks no longer leave pieces hanging in mid-air when parts are shot off, and a damaged gun no longer fires into its own wreckage.

## Changing the game
The game is one file, `index.html`, built from small modules in `src/`. Edit those, then run `python3 build.py`. `python3 tests/smoke.py` opens the result in headless Chrome and checks that nothing broke.

How it stays fast: the world is split into 64 x 64 chunks and only chunks where something is happening are simulated. **Any code that writes to a cell must call `wake(i)` first.** That also lets undo keep a copy of only what changed.
