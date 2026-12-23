#!/usr/bin/env python3
"""Opens index.html in headless Chrome and checks the basics. Needs: pip install playwright, and Chrome.
Run: python3 build.py && python3 tests/smoke.py [path to chrome]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = r'''async()=>{const C=window.__crucible,W=C.W,out={},X=2300%W,Y=200,N=n=>C.id(n);document.getElementById('play').click();
const fill=(n,x0,y0,x1,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)C.setCell(y*W+x,N(n))};
const count=(n,x0,y0,x1,y1)=>{const t=N(n);let c=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(C.type[y*W+x]===t)c++;return c};
const run=n=>{for(let k=0;k<n;k++)C.step()},awake=()=>C.cT.reduce((a,b)=>a+(b?1:0),0),box=()=>[X-100,Y-60,X+100,Y];
run(300);out['fresh world sleeps']=awake()<20;
let a=performance.now();run(100);out.idleStepMs=+((performance.now()-a)/100).toFixed(3);
fill('Wall',X-100,Y,X+100,Y+3);fill('Wall',X-100,Y-60,X-97,Y);fill('Wall',X+97,Y-60,X+100,Y);
fill('Sand',X-60,Y-50,X-40,Y-30);run(200);out['no sand lost']=count('Sand',...box())===400;
fill('Water',X,Y-50,X+30,Y-20);run(900);out['no water lost']=count('Water',...box())===900;out['level water sleeps']=awake()<20;
const before=C.type.slice();C.pushUndo();fill('Wall',X-20,Y-90,X+20,Y-80);C.explode(X,Y-20,6,false);run(60);C.undo();let d=0;for(let i=0;i<before.length;i++)if(before[i]!==C.type[i])d++;out['undo restores every cell']=d===0;
const ux=C.BIOMES[Math.min(2,C.BIOMES.length-1)].home[0]+180;let bad=[];for(const k of Object.keys(C.UK)){if(k==='bpart')continue;const u=C.addUnit(k,ux,C.surfY[ux]-30);if(!u)continue;run(40);C.render();if(!isFinite(u.x+u.y+u.hp))bad.push(k);u.dead=true;run(2)}out['every unit runs and draws']=bad.length===0&&!Object.values(C.UK).some(K=>K.err);
document.dispatchEvent(new KeyboardEvent('keydown',{key:'x',code:'KeyX',bubbles:true}));run(120);out['explore mode starts']=C.G.mode==='play'&&!!C.G.p1&&!C.G.p1.dead;
C.invAdd('Iron',5);out['inventory counts']=C.invCount('Iron')===5&&C.invTake('Iron',5)!==false&&C.invCount('Iron')===0;
return out}'''
async def main():
    async with async_playwright() as p:
        kw = {'executable_path': sys.argv[1]} if len(sys.argv) > 1 else {'channel': 'chrome'}
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], **kw)
        pg = await b.new_page(viewport={'width': 1280, 'height': 760}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.*/**', lambda r: r.abort())
        await pg.goto('file://' + os.path.join(HERE, 'index.html'), wait_until='commit')
        await pg.wait_for_function('()=>window.__crucible&&window.__crucible.genProgress()>=1', timeout=60000)
        r = await pg.evaluate(JS); await b.close()
    r['no page errors'] = not errs
    print(json.dumps(r, indent=1)); print('\n'.join(errs[:5]))
    sys.exit(0 if all(v for k, v in r.items() if isinstance(v, bool)) else 1)
asyncio.run(main())
