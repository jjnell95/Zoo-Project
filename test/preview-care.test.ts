import test from 'node:test';
import assert from 'node:assert/strict';
import type { Command, Sim } from '../src/core/types.ts';
import { forecast, groupForecast, scores, FELT } from '../src/sim/suitability.ts';
import { starterGroup } from '../src/sim/community.ts';
import { SPECIES } from '../src/content/index.ts';
import { saveSim } from '../src/sim/sim.ts';
import { previewCare } from '../src/sim/preview-care.ts';
import { field, yard } from './fixture-people.ts';
import { box, ok } from './core-util.ts';
import { spawnAnimal } from '../src/sim/animals.ts';

function compare(s:Sim,cmd:Command){
  const snapshot=saveSim(s),quote=s.preview(cmd),edits=s.edits;
  const read=()=>s.state.exhibits.map(e=>{
    if(s.d.animalsIn(e.id).length)return scores(s,e);
    const groups=e.community??(e.intended?[e.intended]:[]);
    const fits=groupForecast(s,e,new Map(groups.map(id=>[id,starterGroup(SPECIES[id])])));
    return new Map([...fits].map(([id,f])=>[id,f.score]));
  });
  const before=read(),view=previewCare(s,cmd,quote);
  assert.deepEqual(previewCare(s,cmd,quote),view);
  assert.equal(saveSim(s),snapshot);
  assert.equal(s.edits,edits);
  assert.deepEqual(read(),before);
  if(!quote.ok){assert.deepEqual(view,[]);return [];}
  ok(s,cmd);
  const after=read();
  for(const [i,ex] of s.state.exhibits.entries())for(const [species,score] of after[i]){
    const was=before[i].get(species)!,row=view.find(x=>x.exhibit===ex.id)?.rows.find(q=>q.species===species);
    if(!row){assert.ok(Math.abs(score-was)<=FELT,cmd.type+' '+species+' '+was+' → '+score);continue;}
    assert.equal(row.before,was);
    assert.equal(row.after,score,cmd.type+' '+species);
  }
  return view;
}

test('the suitability tag predicts both species, including drowned plants, partial strokes and actual landscaping',()=>{
  const s=field();
  const e=yard(s,10,10,12,12,'rampart','lawn');
  const zebra=spawnAnimal(s,'zebra','f',13,12),wolf=spawnAnimal(s,'gray_wolf','f',14,12);
  const both=compare(s,{type:'terrain',terrain:'savanna',tiles:box(s,10,10,8,12)});
  assert.equal(both[0].rows.length,2);
  assert.ok(both[0].rows.some(r=>r.after>r.before));
  assert.ok(both[0].rows.some(r=>r.after<r.before));
  const tree={def:'acacia',x:13,y:16} as const;
  assert.ok(compare(s,{type:'prop',items:[tree,tree]}).length);
  const tiles=box(s,13,16,2,2);
  compare(s,{type:'terrain',terrain:'savanna',tiles:[...tiles,...tiles],soils:['snow','snow','snow','snow','fresh','fresh','savanna','clay']});
  assert.ok(!s.d.propsAt.get(tiles[0])?.length);
  compare(s,{type:'sculpt',op:'raise',tiles:box(s,16,12,2,2)});
  compare(s,{type:'building',def:'heated_house',x:15,y:12,rot:0});
  compare(s,{type:'terrain',terrain:'fresh',tiles:box(s,14,12,5,4)});
  compare(s,{type:'building',def:'salt_lick',x:11,y:14,rot:0});
  compare(s,{type:'prop',items:[{def:'spruce',x:11,y:17},{def:'acacia',x:18,y:17}]});
  compare(s,{type:'bulldoze',what:'all',tiles:box(s,10,10,12,12)});
  assert.equal(e.id,zebra.exhibit);
  assert.equal(wolf.exhibit,e.id);
});

test('a brush can cross exhibit boundaries or reach a planned exhibit before adoption',()=>{
  const s=field();
  const filled=yard(s,10,10,9,10,'rampart','lawn');
  const empty=yard(s,21,10,10,10,'rampart','lawn');
  spawnAnimal(s,'giraffe','m',13,14);
  empty.intended='zebra';empty.community=['zebra','gazelle','giraffe'];
  const effects=compare(s,{type:'terrain',terrain:'savanna',tiles:box(s,11,10,18,9)});
  assert.equal(effects.length,2);
  assert.ok(effects[1].plan);
  assert.equal(effects[1].rows.length,3);
  assert.equal(effects[0].rows[0].after,forecast(s,filled.id,'giraffe',0).score);
  assert.ok(compare(s,{type:'building',def:'browse_rack',x:13,y:15,rot:0}).length);
  compare(s,{type:'removeBuilding',id:s.state.buildings.find(b=>b.def==='browse_rack')!.id});
  assert.deepEqual(compare(s,{type:'terrain',terrain:'savanna',tiles:[-1]}),[]);
});

test('a mountain preview accounts for both the new relief and the complete rock and meadow footprint',()=>{
  const s=field();
  yard(s,10,10,17,14,'rampart','lawn');
  spawnAnimal(s,'bighorn','f',13,12);
  const view=compare(s,{type:'sculpt',op:'mountain',tiles:box(s,17,14,4,1),
    shape:{profile:'ridge',rise:9,finish:'alpine'}});
  assert.ok(view.some(e=>e.rows.some(q=>q.species==='bighorn')));
});
