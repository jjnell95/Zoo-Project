import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { VISITING } from '../src/core/visiting.ts';
import { people } from '../src/sim/admissions.ts';
import { takeArea, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { readPrintCode, printCode } from '../src/sim/blueprint-code.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { makePlan } from '../src/sim/remix.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { viewOutcome, viewingReport, viewingSide } from '../src/sim/visiting.ts';
import { field, must, rim, smallZoo, yard } from './fixture-people.ts';

test('featured exhibits draw new parties toward the chosen side, quiet visits reserve a single stop including travelers',()=>{
  let normal=0;
  for(const pace of VISITING){
    const s=smallZoo({opts:{seed:1}}),st=s.state,e=st.exhibits[2];
    st.rating=75;
    const side=pace==='featured'?2:undefined;
    must(s,{type:'viewPlan',exhibit:e.id,plan:{pace,side}});
    const to=viewingSide(st.world,e);
    let peak=0,south=0,other=0;
    for(let i=0;i<TICKS_PER_MONTH-1;i++){
      s.step();
      let n=0;
      for(const g of st.guests)if(g.goal.type==='exhibit'&&g.goal.id===e.id){
        ++n;
        if(to(g.goal.tile)===2)south++;else other++;
      }
      peak=Math.max(peak,n);
    }
    const row=viewingReport(s).find(r=>r.e===e)!;
    if(pace==='regular'){normal=e.viewers;assert.ok(peak>1);}
    if(pace==='featured'){assert.ok(e.viewers>normal*1.3);assert.ok(south>other*3);}
    if(pace==='quiet'){assert.equal(peak,1);assert.ok(e.viewers>0&&e.viewers<normal);}
    if(pace==='pause'){assert.equal(peak,0);assert.equal(e.viewers,0);assert.equal(row.rate,null);}
    else assert.ok(row.stops>0);
    const total=e.viewers,previous=e.watching;
    // The ledger turns over before guests move. A visit that ends on
    // the first tick belongs to the new month, even if it began earlier.
    const leaving=st.guests.filter(g=>g.state==='view'&&g.goal.type==='exhibit'&&g.goal.id===e.id);
    s.step();
    assert.equal(e.viewersLast,total);
    if(previous)assert.notEqual(e.watching,previous);
    const finished=leaving.filter(g=>g.state!=='view'||g.goal.type!=='exhibit'||g.goal.id!==e.id);
    const next=viewingReport(s).find(r=>r.e===e)!;
    assert.equal(next.stops,finished.reduce((n,g)=>n+people(g),0));
    if(!next.stops&&!e.viewers)assert.equal(e.watching,undefined);
  }
});

test('the report counts people at and on the way to a shared spot, and records one reason per missed stop',()=>{
  const s=smallZoo(),[e,other]=s.state.exhibits;
  const tile=viewingReport(s)[0].seats[0].tile;
  const a=spawnGroup(s)!,b=spawnGroup(s)!,c=spawnGroup(s)!;
  a.state='view';b.state='walk';c.state='view';
  for(const g of [a,b,c])g.goal={type:'exhibit',id:g===c?other.id:e.id,tile};
  a.visit!.parties=4;
  viewOutcome(e,a,'plants');viewOutcome(e,b,'saw');viewOutcome(e,a,'packed');
  const r=viewingReport(s)[0],spot=r.seats.find(p=>p.tile===tile)!;
  assert.deepEqual([r.onWay,r.watching,r.groups],[people(b),people(a),2]);
  assert.deepEqual([spot.groups,spot.guests],[3,people(a)+people(b)+people(c)]);
  assert.equal(r.missed,people(a));
  assert.equal(r.stops,people(a)+people(b));
  assert.equal(r.main,'plants');
  assert.equal(r.rate,Math.round(100*people(b)/r.stops));
});

test('policy and side survive saving and scenario creation, while old crowds stay in the original zoo',()=>{
  const s=smallZoo(),e=s.state.exhibits[0],g=spawnGroup(s)!;
  const plan={pace:'quiet',side:1} as const;
  const cmd={type:'viewPlan',exhibit:e.id,plan} as const;
  assert.ok(s.preview(cmd).ok);
  assert.equal(e.viewPlan,undefined);
  must(s,cmd);
  viewOutcome(e,g,'hiding');
  const saved=loadSim(saveSim(s)).state.exhibits.find(q=>q.id===e.id)!;
  assert.deepEqual(saved.viewPlan,plan);
  assert.deepEqual(saved.watching,e.watching);
  const copy=makePlan(s,{name:'Lanes',staff:true,animals:true}).state.exhibits.find(q=>q.id===e.id)!;
  assert.deepEqual(copy.viewPlan,plan);
  assert.equal(copy.watching,undefined);
  assert.equal(s.preview({...cmd,plan:{...plan,side:7 as 1}}).ok,false);
  must(s,{...cmd,plan:{pace:'regular'}});
  assert.equal(e.viewPlan,undefined);
});

test('a shared blueprint rotates the visitor side with the fence and carries no visit history',()=>{
  const s=field(),e=yard(s,13,14,9,10,'steel_mesh');
  must(s,{type:'viewPlan',exhibit:e.id,plan:{pace:'featured',side:1}});
  const take=takeArea(s,{x:13,y:14,w:9,h:10,exhibit:e.id},'exhibit');
  assert.ok(typeof take==='object');
  const moved=turnPrint(take.print,1,true);
  assert.deepEqual(moved.rooms[0].viewPlan,{pace:'featured',side:0});
  const shared=readPrintCode(printCode(moved));
  assert.ok(typeof shared==='object');
  assert.deepEqual(shared.rooms[0].viewPlan,moved.rooms[0].viewPlan);
  must(s,{type:'stamp',print:shared,rot:0,x:27,y:20});
  assert.deepEqual(s.state.exhibits.find(q=>q.id!==e.id)!.viewPlan,moved.rooms[0].viewPlan);
  // An incoming design has its own identity. Validated prints are cached for repeat stamps.
  const broken=structuredClone(shared);
  broken.rooms[0].viewPlan!.side=8 as 0;
  assert.equal(soundPrint(broken),false);
});

test('removing a shared fence pools completed visits once, even after undo',()=>{
  const s=field(),e=yard(s,13,14,9,10,'steel_mesh'),q=yard(s,22,14,6,10,'steel_mesh');
  const g=spawnGroup(s)!,n=people(g);
  e.viewers=q.viewers=n;
  viewOutcome(e,g,'saw');viewOutcome(q,g,'plants');
  const wall=rim(s,13,14,9,10).filter(t=>rim(s,22,14,6,10).includes(t));
  must(s,{type:'barrier',edges:wall,barrier:null});
  const [together]=viewingReport(s);
  assert.equal(s.state.exhibits.length,1);
  assert.equal(together.stops,n*2);
  assert.equal(together.rate,50);
  assert.ok(s.undo().ok);
  const rows=viewingReport(s);
  assert.equal(rows.length,2);
  assert.equal(rows[0].stops+rows[1].stops,n*2);
});
