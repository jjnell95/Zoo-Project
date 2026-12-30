// CHROMIUM_PATH=/usr/bin/chromium node tools/point-check.mjs HTML OUT PARK
// Compare the same grid of real picks on a fixed tick. The first pass is
// the warm-up. Timing excludes camera turns, drawing and digest calculation.
import { launch,harness } from './release-browser.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const {page,finish,out}=await harness({browser});
  const results=await page.evaluate(async code=>{
    const game=window.menagerie,v=game.view,draw=v.frame.bind(v);
    v.frame=()=>{};
    const ok=await game.importCode(code);
    if(!ok.ok)throw Error(ok.reason);
    game.setSpeed(0);
    const measure=()=>{
      const grid=[],begin=performance.now();
      for(let y=27;y<720;y+=39)for(let x=17;x<1280;x+=41)grid.push(v.pick(x,y));
      return {grid,ms:performance.now()-begin};
    };
    const rows=[];
    for(let i=0;i<4;i++){
      if(i)v.rotate(1);
      for(let j=0;j<4;j++)draw(.1,1,false);
      measure();
      const {grid,ms}=measure();
      const dt=[ms,measure().ms,measure().ms].sort((a,b)=>a-b);
      rows.push({tick:game.sim.state.tick,camera:v.center(),ms:dt[1],grid});
    }
    return rows;
  },readFileSync(process.argv[4],'utf8'));
  const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
  const counts=results.map(({tick,camera,ms,grid})=>({
    tick,camera,usPerPick:Math.round(1000*ms/grid.length),picks:grid.length,hash:digest(grid),
    selected:grid.filter(p=>p.ref).length,buildings:grid.filter(p=>p.ref?.type==='building').length,
  }));
  assert.equal(new Set(counts.map(r=>r.camera.rot)).size,4);
  assert.ok(counts.some(r=>r.buildings>0));
  writeFileSync(join(out,'picks.json'),JSON.stringify(counts,null,2));
  console.table(counts.map(({camera,usPerPick,buildings,hash})=>[camera.rot,usPerPick,buildings,hash.slice(0,8)]));
  await finish();
}finally{await browser.close();}
