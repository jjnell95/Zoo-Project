import test from 'node:test';
import assert from 'node:assert/strict';
import type { Sim } from '../src/core/types.ts';
import { TABLE_X,TERRACE_SEATS,PLACES,onTerrace,tableAt } from '../src/core/terrace.ts';
import { BUILDINGS } from '../src/content/index.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { desks } from '../src/sim/guest-report.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { dinnerViews,fromTable } from '../src/sim/terrace.ts';
import { field,build,herd,hire,must,pave,yard } from './fixture-people.ts';

function lunch(kind:'glass'|'opaque'|'paused'|'isolated'='glass'){
  const s=field({seed:54}),z=s.state;
  if(kind!=='isolated')pave(s,27,46,3,8);
  pave(s,21,46,15,1);
  const e=yard(s,20,33,16,10,kind==='opaque'?'stone_wall':'glass_wall','woodland');
  if(kind==='paused')e.viewPlan={pace:'pause'};
  herd(s,'elk',26,41,6);
  const b=build(s,'cedar_terrace',26,43);
  hire(s,'keeper',24.5,44.5);hire(s,'groundskeeper',28.5,48.5);
  for(let i=0;i<30;i++){
    const g=spawnGroup(s);if(g){g.hunger=24;g.money=55;g.thirst=80;}
  }
  return {s,z,b,e};
}
function run(s:Sim,n:number){for(let i=0;i<n;i++)s.step();}
test('four real tables turn with the floor plan and look through the correct rail',()=>{
  for(const rot of [0,1,2,3] as const){
    const s=field(),b=build(s,'cedar_terrace',25,25,rot);
    const [x,y,w,h]=[[24,18,6,7],[28,24,7,6],[24,28,6,7],[18,24,7,6]][rot];
    yard(s,x,y,w,h,'glass_wall','woodland');
    const a=onTerrace(b,0,-2.5);
    herd(s,'elk',a.x,a.y,1);
    for(const i of TABLE_X.keys()){
      const t=tableAt(b,i);
      const places=TERRACE_SEATS.slice(i*PLACES,(i+1)*PLACES);
      for(const q of places){
        const p=onTerrace(b,q.x,q.z);
        assert.equal(s.d.buildingAt[Math.floor(p.y)*56+Math.floor(p.x)],b.id);
        assert(Math.hypot(t.x-p.x,t.y-p.y)<.5);
      }
      assert.equal(fromTable(s,b,i).length,1);
    }
    assert.equal(dinnerViews(s,b).outlook[0]?.count,4);
  }
});
test('at lunch the queue owns no tables, meal or sighting. A mid-meal save continues exactly',()=>{
  const {s,z,e,b}=lunch();
  run(s,58);
  const d=desks(s).get(b.id)!,view=dinnerViews(s,b);
  assert.equal(view.door.open,true);
  assert.equal(d.parties,4);assert.equal(d.queue,6);
  assert.equal(view.seatedWithSight.length,4);
  const slots=new Set<number>();
  let used=0,sales=0;
  for(const g of view.seated){
    const v=g.visit!,slot=v.slot;
    assert(!slots.has(slot));slots.add(slot);
    assert.deepEqual(v.seen,['elk']);assert(g.seen.includes('elk'));
    assert(g.members.length<=PLACES);
    assert.equal(v.day?.filter(m=>m[0]==='saw'&&m[2]===e.id).length,1);
    const paid=Math.round((55-g.money-z.admission*g.members.length)*100)/100;
    assert(paid>0);
    const buyers=Math.round(paid/b.price);
    assert(buyers<=g.members.length);
    used+=buyers*v.parties;
    sales+=Math.round(paid*BUILDINGS.cedar_terrace.margin!*v.parties*100);
  }
  for(const g of z.guests.filter(g=>g.goal.id===b.id&&g.visit?.line)){
    assert.equal(g.money,55-z.admission*g.members.length);assert(!g.seen.includes('elk'));
  }
  assert.equal(b.used,used);
  assert.equal(b.income,sales/100);assert.equal(z.ledger.food,b.income);
  run(s,12);
  assert.equal(b.used,used);assert.equal(b.income,sales/100);
  const raw=saveSim(s),fork=loadSim(raw);
  assert(saveSim(fork)===raw);
  run(s,120);run(fork,120);assert(saveSim(s)===saveSim(fork));
  assert(b.used>used);
});
test('a wall or a paused exhibit leaves the restaurant useful but removes its wildlife sighting',()=>{
  for(const kind of ['opaque','paused'] as const){
    const {s,b}=lunch(kind);
    run(s,70);
    const info=dinnerViews(s,b);
    assert(info.seated.length&&b.income>0);
    assert(!info.outlook.length&&!info.present&&!info.tables);
    assert(info.seated.every(g=>!g.visit!.seen.length));
  }
});
test('an isolated path does not grant service, even with an active exhibit in sight',()=>{
  const {s,b}=lunch('isolated');
  const info=dinnerViews(s,b);
  assert(info.present>0);
  assert.equal(info.door.word,'Isolated path');
  run(s,200);assert.equal(b.used,0);assert.equal(b.income,0);
  assert.equal(desks(s).get(b.id)!.queue,0);
});
test('closing sends the line away. Paid guests use the aisle and leave with meal relief exactly once',()=>{
  const {s,b}=lunch();run(s,58);
  const view=dinnerViews(s,b),paid=b.income;
  must(s,{type:'setOpen',building:b.id,open:false});
  run(s,2);
  assert.equal(desks(s).get(b.id)!.queue,0);
  const exits=new Set<number>();
  for(let i=0;i<90;i++){
    s.step();
    for(const g of view.seated){
      if(g.state==='use'&&g.goal.id===b.id&&g.y>44.9&&g.y<46){
        assert(Math.abs(g.x-28)<.05);exits.add(g.id);
      }
    }
  }
  assert.equal(exits.size,4);
  assert.equal(desks(s).get(b.id)!.parties,0);
  assert.equal(b.income,paid);
  for(const g of view.seated){
    assert(g.hunger>90);
    assert.equal(g.visit?.day?.find(m=>m[0]==='food'&&m[3]===b.def)?.[4],1);
  }
  must(s,{type:'setOpen',building:b.id,open:true});
  run(s,40);assert.equal(b.income,paid);
});
test('duplicate or impossible dinner reservations cannot be imported',()=>{
  const {s,b}=lunch();run(s,58);
  const [a,c]=dinnerViews(s,b).seated;
  for(const slot of [c.visit!.slot,-1,4]){
    a.visit!.slot=slot;
    assert.throws(()=>loadSim(saveSim(s)),/terrace reservation/);
  }
});
