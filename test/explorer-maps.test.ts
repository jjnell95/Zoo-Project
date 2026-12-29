import test from 'node:test';
import assert from 'node:assert/strict';
import { smallZoo, must, yard, herd } from './fixture-people.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { emptyVisits } from '../src/core/visiting.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { entranceTile, pathDistance } from '../src/sim/paths.ts';

test('explorer maps opt in at the gate, favor overlooked stops, respect policies and carry real parties to the rail',()=>{
  const s=smallZoo(), st=s.state, [busy,paused,quiet,...others]=st.exhibits;
  const blind=yard(s,4,5,8,6,'moat','lawn');
  herd(s,'capybara',7,8,3);
  busy.watchingLast={...emptyVisits(),saw:2000};
  must(s,{type:'viewPlan',exhibit:paused.id,plan:{pace:'pause'}});
  must(s,{type:'viewPlan',exhibit:quiet.id,plan:{pace:'quiet'}});
  const before=saveSim(s), opt={type:'explorerMaps',offer:'many'} as const;
  assert.ok(!s.apply({...opt,offer:'extra' as 'some'}).ok);
  assert.ok(s.preview(opt).ok);assert.equal(saveSim(s),before);
  must(s,opt);
  assert.equal(loadSim(saveSim(s)).state.explorerMaps,'many');
  must(s,{type:'explorerMaps',offer:'off'});assert.equal(saveSim(s),before);
  must(s,opt);
  const guests=Array.from({length:17},()=>spawnGroup(s)!);
  for(let k=0;k<10;k++)s.step();
  const mapped=guests.filter(g=>g.visit?.mapStop);
  assert.ok(mapped.length>=4 && mapped.length<guests.length);
  const stops=new Set(mapped.map(g=>g.visit!.mapStop));
  assert.ok(!stops.has(blind.id) && !stops.has(paused.id) && !stops.has(quiet.id));
  assert.ok(others.every(e=>stops.has(e.id)));
  for(const g of mapped){
    assert.equal(g.goal.id,g.visit!.mapStop);
    assert.ok(!g.visited.length && !g.seen.length);
    assert.ok(pathDistance(s,entranceTile(s),g.goal.tile)<Infinity);
  }
  const trip=mapped[0], target=trip.goal.id;
  assert.notEqual(target,busy.id);
  must(s,{type:'explorerMaps',offer:'off'});
  const resume=loadSim(saveSim(s));
  assert.equal(resume.state.guests.find(g=>g.id===trip.id)!.visit!.mapStop,target);
  for(let k=0;k<350;k++){s.step();resume.step();}
  assert.ok(trip.visited.includes(target));
  assert.ok((s.d.byId.exhibit(target)?.watching?.saw??0)>0);
  assert.equal(saveSim(s),saveSim(resume));
});

test('a named Discovery trail takes precedence over the general gate map',()=>{
  const s=smallZoo();
  must(s,{type:'trail',plan:{name:'Birds and beasts',color:'lagoon',offer:'featured',stops:s.state.exhibits.slice(0,2).map(e=>e.id)}});
  must(s,{type:'explorerMaps',offer:'many'});
  for(let i=0;i<34;i++)spawnGroup(s);
  for(let i=0;i<10;i++)s.step();
  assert.ok(s.state.guests.some(g=>g.trail));
  assert.ok(s.state.guests.some(g=>g.visit?.mapStop));
  assert.ok(!s.state.guests.some(g=>g.trail && g.visit?.mapStop));
});

import { visitorReport } from '../src/sim/guest-report.ts';
import { fromGate, tripTo } from '../src/sim/guest-reach.ts';
import { stepOpen } from '../src/sim/paths.ts';

test('the route map distinguishes missed views, intentional quiet, foot journeys and completed sightings by month',()=>{
  const s=smallZoo(),st=s.state,[busy,quiet,rare]=st.exhibits;
  const blind=yard(s,4,5,8,6,'moat','lawn');
  herd(s,'capybara',7,8,3);
  busy.watchingLast={...emptyVisits(),saw:800,hiding:20};
  busy.watching={...emptyVisits(),saw:41,far:10};
  rare.watching={...emptyVisits(),saw:2};
  quiet.watching={...emptyVisits(),saw:0,plants:25};
  must(s,{type:'viewPlan',exhibit:quiet.id,plan:{pace:'quiet'}});
  const before=saveSim(s);
  const report=fromGate(s,visitorReport(s).gate);
  assert.deepEqual([report(1).reached,report(2).reached,report().reached,report().total],[2,1,2,843]);
  const rows=report().rows;
  const q=rows.find(q=>q.e.id===busy.id)!;
  assert.deepEqual([q.failed,q.saw,q.level],[30,841,'busy']);
  assert.equal(rows.find(q=>q.e.id===quiet.id)?.level,'limited');
  const off=rows.find(q=>q.e.id===blind.id)!;
  assert.equal(off.level,'cut');
  assert.deepEqual(tripTo(s,off.rail).points,[]);
  const trip=tripTo(s,q.rail);
  assert.ok(trip.steps>0&&!trip.hops);
  assert.equal(trip.points[0],entranceTile(s));
  assert.equal(trip.points.at(-1),q.rail);
  for(let i=1;i<trip.points.length;i++)assert.ok(stepOpen(s,trip.points[i-1],trip.points[i]));
  assert.equal(saveSim(s),before);
});
