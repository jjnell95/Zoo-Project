import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hEdge,idx } from '../src/core/grid.ts';
import { saveSim } from '../src/sim/sim.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { dispatchCheck,workerPath } from '../src/sim/care-route.ts';
import { build, field, herd, hire, must, rim, yard } from './fixture-people.ts';

for(const ladder of [false,true])test('dispatch preview and real walker use '+(ladder?'a ladder out of a path enclosure':'open ground without a public path'),()=>{
  const s=field(),w=s.state.world;
  const e=yard(s,16,11,10,8,'glass_wall','savanna');
  herd(s,'zebra',18,14,3);
  const p=hire(s,'keeper',6,12);
  if(ladder){
    must(s,{type:'path',path:'gravel',tiles:[idx(w,6,13)]});
    must(s,{type:'barrier',edges:rim(s,4,10,5,5),barrier:'stone_wall'});
  }
  const job={type:'feed',id:e.id} as const;
  const before=saveSim(s),check=dispatchCheck(s,e,job);
  assert.equal(saveSim(s),before);
  assert('route' in check&&check.route);
  assert.equal(check.route.ladder,ladder);
  assert(check.route.offPath>0);
  assert.equal(check.route.obstructed,undefined);
  assert.equal(check.person.id,p.id);
  for(let t=0;t<24&&p.task.type!=='feed';t++){s.state.tick++;tickStaff(s);}
  assert.equal(p.task.type,'feed');
  assert.deepEqual(p.path,check.route.tiles);
  assert.deepEqual(workerPath(s,p).tiles,p.path);
  for(let i=0;i<300&&!e.food;i++){s.state.tick++;tickStaff(s);}
  assert(e.food>0&&p.done>0);
});

test('a blocked service ladder stops diving but the map shows the vet and aquarist reaching the rim',()=>{
  const s=field(),w=s.state.world,e=yard(s,8,8,9,7,'tank_glass');
  const [fish]=herd(s,'clownfish',12,12,1);
  fish.sick='a cold';
  must(s,{type:'moveGate',exhibit:e.id,edge:hEdge(w,11,8)});
  build(s,'snack_kiosk',11,7);
  const med={type:'heal',id:fish.id} as const;
  assert.equal(dispatchCheck(s,e,med).state,'none');
  const p=hire(s,'vet',6,11),q=hire(s,'aquarist',5,11);
  const vet=dispatchCheck(s,e,med),meal=dispatchCheck(s,e,{type:'feed',id:e.id});
  assert('route' in vet&&'route' in meal);
  assert.equal(vet.route?.mode,'Rim');assert.equal(meal.route?.mode,'Rim');
  assert.match(meal.route?.diveNote??'',/ladder/);
  assert.notEqual(meal.route?.target,idx(w,11,7));
  for(let t=0;t<200&&(fish.sick||!e.food);t++){s.state.tick++;tickStaff(s);}
  assert(!fish.sick&&p.done>0&&q.done>0&&e.food>0);
});
test('a dive plots the saved swim lane, with no visitor path requirement',()=>{
  const s=field(),w=s.state.world,e=yard(s,8,8,9,7,'tank_glass');
  const p=hire(s,'aquarist',15,6);
  must(s,{type:'moveGate',exhibit:e.id,edge:hEdge(w,11,8)});
  must(s,{type:'dive',exhibit:e.id});
  for(let t=0;t<110&&!p.dive;t++){s.state.tick++;tickStaff(s);}
  assert(p.dive);
  const before=saveSim(s),q=dispatchCheck(s,e,{type:'dive',id:e.id});
  assert.equal(saveSim(s),before);
  assert('route' in q);
  assert.equal(q.route?.mode,'Dive');
  assert.deepEqual(q.route?.tiles,p.dive.tiles);
  assert.equal(q.route?.from,p.dive.outside);
});
