import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, SPECIES_IDS, TERRAIN } from '../src/content/index.ts';
import { starterGroup } from '../src/sim/community.ts';
import { habitatPrint,newEnclosure } from '../src/sim/habitat-print.ts';
import { turnPrint, roomTiles, standTiles } from '../src/sim/blueprint.ts';
import { previewResidents } from '../src/render/view-residents.ts';
import { field } from './fixture-people.ts';

test('every starter exhibit shows its residents without standing on a shelter or walking on a pond',()=>{
  const s=field({freeBuild:true});
  for(const id of SPECIES_IDS){
    const b=habitatPrint(s,newEnclosure(s,id))!.print;
    const room=b.rooms[0],tiles=new Set(roomTiles(b,room));
    const count=Math.min(starterGroup(SPECIES[id]),4);
    const occupants=previewResidents(b,room);
    assert.equal(occupants.length,count,id);
    for(const q of b.stands)for(const i of standTiles(b,q))tiles.delete(i);
    for(const a of occupants){
      const t=Math.floor(a.x)+Math.floor(a.z)*b.w;
      assert.equal(a.id,id);
      assert.ok(tiles.delete(t),id);
      if(TERRAIN[b.soil[t]!].water)assert.ok(a.wet&&SPECIES[id].water==='swim',id);
    }
  }
});

test('tiger previews have a swimmer and a dry bank, and new viewing walls never replace a tank',()=>{
  const s=field({freeBuild:true});
  const t=newEnclosure(s,'amur_tiger'),b=habitatPrint(s,t)!.print;
  assert.equal(t.window,'reinforced_glass');
  assert.equal(t.fence,'rock_bluff');
  assert.deepEqual(previewResidents(b,b.rooms[0]).map(a=>a.wet),[false,true]);
  for(const k of [0,1,2,3] as const){
    const print=turnPrint(b,k,true);
    assert.equal(previewResidents(print,print.rooms[0]).length,2);
    assert.ok(s.preview({type:'stamp',print,x:7,y:7,rot:0}).ok);
  }
  t.window='reinforced_glass';t.fence='rock_bluff';t.species='orca';
  assert.ok(habitatPrint(s,t)!.print.fence.every(([,id])=>id==='tank_glass'));
});
