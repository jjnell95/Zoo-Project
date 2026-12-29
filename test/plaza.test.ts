import assert from 'node:assert/strict';
import test from 'node:test';
import { frontTile, idx } from '../src/core/grid.ts';
import { BUILDINGS } from '../src/content/buildings.ts';
import { STYLES } from '../src/content/architecture.ts';
import { PATH_IDS } from '../src/content/ids.ts';
import { CENTERS, SHOPS, TREES, ARCHES, newPlaza,newWaterside, plazaPrint, stationPlaza } from '../src/sim/plaza.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { soundPrint } from '../src/sim/blueprint.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { land, ok } from './core-util.ts';

test('plazas keep all doors on one walk, including after turning and mirroring',()=>{
  const s=land(), p=newPlaza(s);
  let i=0;
  for(const side of [9,11,13,15] as const) for(const avenue of [1,3] as const) for(const center of CENTERS)
    for(const turn of [0,1,2,3] as const) for(const flip of [true,false]){
      i++;
      const b=plazaPrint({...p,side,center,turn,avenue,flip,
        tree:TREES[i%TREES.length],shops:Array.from({length:4},(_,j)=>SHOPS[(i+j)%SHOPS.length]),
        drink:true,lamps:true,arch:ARCHES[i%ARCHES.length],style:STYLES[i%STYLES.length]});
      const what=side+' '+avenue+' '+center+' '+turn+' '+flip;
      assert.ok(soundPrint(b),what);
      const c=side>>1, seen=new Set([c]);
      for(const tile of seen){
        const x=tile%side, y=Math.floor(tile/side);
        for(const [tx,ty] of [[x,y+1],[x,y-1],[x-1,y],[x+1,y]]) if(tx>=0 && ty>=0 && tx<side && ty<side && b.path[ty*side+tx]) seen.add(ty*side+tx);
      }
      assert.equal(b.path.filter(Boolean).length,seen.size,what);
      for(const stand of b.stands){
        const d=BUILDINGS[stand.def];
        if(!d.needsPath)continue;
        const {x,y}=frontTile(d,stand.x,stand.y,stand.rot);
        assert.ok(seen.has(y*side+x),what+' '+d.id);
      }
      if(center==='station') assert.ok(seen.has(c*side+c));
      if(i%13===0) {
        const again=readPrintCode(printCode(b));
        if(typeof again==='string')assert.fail(again);
        assert.equal(printCode(again),printCode(b));
      }
    }
});
test('stamp around a live station, pay once, undo and reload without disturbing the line',()=>{
  const s=land(), w=s.state.world, at=idx(w,16,20);
  ok(s,{type:'transport',plan:{kind:'monorail',name:'Sunrise',open:true,color:'teal',stops:[{tile:at,name:'East'}, {tile:idx(w,32,28),name:'West'}]}});
  const p=newPlaza(s);
  p.signs[0]='Red Panda Bites';p.style=STYLES[3];p.lamps=true;
  const b=plazaPrint(p);
  assert.equal(p.center,'station');
  const price=s.state.money, before=saveSim(s),cmd=stationPlaza(s,b,at);
  const quote=s.preview(cmd);assert.ok(quote.ok,quote.reason);
  ok(s,cmd);
  assert.equal(s.state.money,price-quote.cost);
  assert.equal(PATH_IDS[w.path[at]-1],p.base);
  assert.equal(s.state.transport?.[0].stops[0].tile,at);
  assert.equal(s.state.buildings.find(b=>b.def==='snack_kiosk')?.facade?.sign,p.signs[0]);
  assert.ok(s.undo().ok);
  assert.ok(before===saveSim(s));
  assert.ok(s.redo().ok);
  const restored=loadSim(saveSim(s));
  assert.equal(restored.state.transport?.[0].name,'Sunrise');
  assert.equal(restored.state.buildings.find(b=>b.def==='snack_kiosk')?.facade?.sign,p.signs[0]);
  assert.ok(!s.preview(stationPlaza(s,plazaPrint({...p,center:'fountain'}),at)).ok);
});

import {field,pave,must} from './fixture-people.ts';
import {frontAccess} from '../src/sim/paths.ts';
import {printCost} from '../src/sim/blueprint.ts';
test('the waterside drawing can be carried, reflected, built and undone in every direction with live doors',()=>{
  for(const turn of [0,1,2,3] as const)for(const flip of [false,true]){
    const s=field(),z=s.state;
    const q=newWaterside(s);
    const b=plazaPrint({...q,turn,flip}),seen=new Set([b.path.findIndex(Boolean)]);
    assert(b.w!==b.h);
    assert.ok(soundPrint(b));
    const code=printCode(b),c=readPrintCode(code);
    if(typeof c==='string')throw Error(c);
    assert.equal(printCode(c),code);
    assert.deepEqual(c.stands.map(o=>o.def),b.stands.map(o=>o.def));
    for(const t of seen){
      const x=t%c.w,y=Math.floor(t/c.w);
      for(const [i,j] of [[x,y-1],[x+1,y],[x-1,y],[x,y+1]]){
        if(i>=0&&i<c.w&&j>=0&&j<c.h&&c.path[j*c.w+i])seen.add(j*c.w+i);
      }
    }
    assert.equal(seen.size,c.path.filter(Boolean).length);
    const x=21,y=24;
    pave(s,x-1,y-1,c.w+2,1);pave(s,x-1,y+c.h,c.w+2,1);
    pave(s,x-1,y,1,c.h);pave(s,x+c.w,y,1,c.h);
    pave(s,28,y+c.h,1,54-y-c.h);
    const old=saveSim(s),o=must(s,{type:'stamp',print:c,x,y,rot:0});
    assert.equal(o.cost,printCost(b));
    for(const id of o.created!){
      const item=s.d.byId.building(id)!;
      if(BUILDINGS[item.def].needsPath||BUILDINGS[item.def].onPath)assert(frontAccess(s,item).open,item.def);
    }
    const done=saveSim(s);assert(saveSim(loadSim(done))===done);
    assert(s.undo().ok);assert(saveSim(s)===old);
    assert(s.redo().ok);assert(saveSim(s)===done);
  }
});
