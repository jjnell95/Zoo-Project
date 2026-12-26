import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_MONTH, type Sim } from '../src/core/types.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { tickEconomy } from '../src/sim/economy.ts';
import { jobsFor } from '../src/sim/staff-jobs.ts';
import { published } from '../src/sim/paleontology.ts';
import { build,field,herd,hire,must,pave,yard } from './fixture-people.ts';

function work(s:Sim,ticks:number){
  for(let i=0;i<ticks;i++){s.state.tick++;tickStaff(s);}
}
function lab(){
  const s=field();s.state.fossils={};
  const b=build(s,'paleo_lab',19,20);
  pave(s,18,22,8,1);
  const p=hire(s,'paleontologist',25,22);
  must(s,{type:'expedition',site:'berezovka'});
  return {s,b,p};
}
test('one scientist per dig prepares samples at the lab, also across saves',()=>{
  const {s,p}=lab(),other=hire(s,'paleontologist',24,22);
  work(s,48);
  const active=s.state.staff.filter(q=>q.task.type==='prepare');
  assert.equal(active.length,1);
  assert.ok(!jobsFor(s,active[0]===p?other:p).some(j=>j.type==='prepare'));
  const a=loadSim(saveSim(s));work(a,130);
  const d=a.state.expeditions[0];
  assert.equal(d.preparedBy,active[0].name);
  assert.equal(a.state.staff.reduce((n,q)=>n+q.done,0),1);
  // Identical day, dig and RNG, including the preparation bonus only in b.
  const b=loadSim(saveSim(a));
  delete d.preparedBy;
  for(const z of [a,b]){z.state.tick=d.endsAt;tickEconomy(z);}
  assert.ok(a.state.fossils.mammoth!>0);
  assert.ok(Math.abs(b.state.fossils.mammoth!-1.25*a.state.fossils.mammoth!)<1.2);
  assert.equal(b.state.expeditions.length,0);
});
test('a closed lab stops preparation without canceling an ordinary expedition',()=>{
  const {s,b}=lab();
  work(s,50);b.open=false;
  work(s,140);
  assert.equal(s.state.expeditions[0].preparedBy,undefined);
  s.state.tick=s.state.expeditions[0].endsAt;tickEconomy(s);
  assert.ok(s.state.fossils.mammoth!>0);
});
test('field notes require a real line of sight and record the animal, author and action',()=>{
  const s=field(),{x,y}=s.state.entrance;
  const e=yard(s,x-6,y-16,12,10,'moat','prairie');
  const [a]=herd(s,'mammoth',x,y-9,1);
  const p=hire(s,'paleontologist',x,y-5);
  const modern=yard(s,x+8,y-14,6,8,'moat','lawn');
  herd(s,'zebra',x+10,y-11,1);
  assert.equal(s.preview({type:'assign',staff:p.id,exhibits:[modern.id]}).ok,false);
  must(s,{type:'assign',staff:p.id,exhibits:[e.id,modern.id]});
  assert.deepEqual(p.assigned,[e.id]);
  assert.ok(!jobsFor(s,p).some(j=>j.type==='observe'));
  pave(s,x,y-5,1,5);
  assert.ok(jobsFor(s,p).some(j=>j.type==='observe'));
  work(s,140);
  const note=e.fieldNote;
  assert.ok(note);
  assert.deepEqual([note.author,note.name,note.species,note.act],[p.name,a.name,a.species,a.act]);
  assert.ok(published(s,e));
  const d=loadSim(saveSim(s)),park=d.d.byId.exhibit(e.id)!;
  assert.deepEqual(park.fieldNote,e.fieldNote);
  d.state.tick=note.tick+TICKS_PER_MONTH;
  assert.ok(!published(d,park));
  assert.ok(jobsFor(d,d.state.staff[0]).some(j=>j.type==='observe'));
});
