import test from 'node:test';
import assert from 'node:assert/strict';
import { isViewingRecord, copyVisits } from '../src/core/visiting.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { idx } from '../src/core/grid.ts';
import { people } from '../src/sim/admissions.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { makePlan } from '../src/sim/remix.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { compareSides, viewArrival, viewOutcome, viewingReport } from '../src/sim/visiting.ts';
import { field, herd, must, pave, rim, smallZoo, yard } from './fixture-people.ts';

test('a visit straddling the monthly close contributes to the right month and survives saving',()=>{
  const s=field(),e=yard(s,13,14,9,10,'steel_mesh'),st=s.state;
  const g=spawnGroup(s)!,n=people(g);
  g.goal={type:'exhibit',tile:idx(st.world,22,18),id:e.id};
  viewArrival(st.world,e,g,true);
  st.guests.splice(0);
  st.tick=TICKS_PER_MONTH-1;
  s.step();
  assert.equal(e.viewersLast,n);
  assert.equal(e.watchingLast?.sides?.[1]?.arrived,n);
  assert.equal(e.watchingLast?.sides?.[1]?.packed,n);
  assert.equal(e.viewers,0);
  viewOutcome(e,g,'saw',st.world);
  const [row]=viewingReport(s);
  const now=compareSides(row),past=compareSides(row,true);
  assert.equal(past.total.rate,null);
  assert.equal(past.total.packed,n);
  assert.equal(now.total.rate,100);
  assert.equal(now.views[1].saw,n);
  assert.equal(now.views[1].arrived,0);
  assert.equal(now.views[1].reports,1);
  const again=loadSim(saveSim(s)).state.exhibits[0];
  assert.deepEqual(again.watchingLast,e.watchingLast);
  assert.deepEqual(again.watching,e.watching);
  const copy=makePlan(s,{name:'Banks',staff:true,animals:true}).state.exhibits[0];
  assert.equal(copy.watching,undefined);
  assert.equal(copy.watchingLast,undefined);
  st.tick=2*TICKS_PER_MONTH-1;
  s.step();
  assert.equal(e.watchingLast?.packed,0);
  assert.equal(e.watchingLast?.saw,n);
});

test('all real visits in a running park are attributed to one side and one outcome',()=>{
  const s=smallZoo({opts:{seed:4}}),st=s.state;
  st.rating=82;
  for(let i=0;i<TICKS_PER_MONTH+300;i++)s.step();
  let bySide=0;
  for(const row of viewingReport(s))for(const previous of [true,false]){
    const {views,total,unassigned}=compareSides(row,previous);
    assert.equal(unassigned,0);
    assert.equal(views.reduce((n,p)=>n+p.arrived,0),previous?row.e.viewersLast:row.e.viewers);
    assert.equal(views.reduce((n,p)=>n+p.packed,0),total.packed);
    assert.equal(views.reduce((n,p)=>n+p.saw,0),total.saw);
    bySide+=total.stops;
  }
  assert.ok(bySide>100);
  assert.doesNotThrow(()=>loadSim(saveSim(s)));
});

test('only compare connected sides with room and several separate reports, even for a very large party',()=>{
  const s=smallZoo(),e=s.state.exhibits[0],g=spawnGroup(s)!,w=s.state.world;
  const row=viewingReport(s)[0];
  const sides=[...new Set(row.seats.map(p=>p.side))];
  assert.ok(sides.length>1);
  const first=sides[0],second=sides[1];
  function watch(i:number,seen:boolean){
    g.goal={type:'exhibit',id:e.id,tile:row.seats.find(p=>p.side===i)!.tile};
    viewArrival(w,e,g,false);viewOutcome(e,g,seen?'saw':'far',w);
  }
  watch(first,true);watch(first,true);watch(first,false);
  g.visit!.parties=8;
  watch(second,true);
  assert.equal(compareSides(row).best,undefined);
  watch(second,true);watch(second,true);
  const {views,best}=compareSides(row);
  assert.equal(best?.side,second);
  assert.equal(views[first].rate,67);
  assert.equal(views[first].main,'far');
  for(const q of row.seats)if(q.side===second)q.groups=4;
  assert.equal(compareSides(row).best,undefined);
  row.seats=row.seats.filter(t=>t.side!==second);
  assert.equal(compareSides(row).best,undefined);
  assert.equal(compareSides(row).views[second].rate,100);
});

test('a side where nobody sees the animals is named, though two others tie for the best',()=>{
  const s=field(),e=yard(s,13,14,9,10,'steel_mesh');herd(s,'zebra',17,18,1);
  pave(s,11,12,13,1);pave(s,11,25,13,1);pave(s,11,12,1,14);pave(s,23,12,1,14);
  const {x,y}=s.state.entrance;pave(s,Math.min(x,11),25,Math.abs(x-11)+1,1);pave(s,x,25,1,y-24);
  const g=spawnGroup(s)!,w=s.state.world,row=viewingReport(s).find(q=>q.e===e)!;
  const sides=[...new Set(row.seats.map(p=>p.side))];assert.ok(sides.length>2,'sides '+sides);
  const watch=(i:number,seen:boolean)=>{
    g.goal={type:'exhibit',id:e.id,tile:row.seats.find(p=>p.side===i)!.tile};
    viewArrival(w,e,g,false);viewOutcome(e,g,seen?'saw':'far',w);
  };
  for(let n=0;n<4;n++){watch(sides[0],true);watch(sides[1],true);}
  assert.deepEqual(compareSides(row).trailing,[]);
  for(let n=0;n<4;n++)watch(sides[2],false);
  const {best,trailing}=compareSides(row);
  assert.equal(best,undefined);
  assert.deepEqual(trailing.map(p=>p.side),[sides[2]]);
});

test('mirroring and moving a habitat turns both reports, an undo restores the old compass',()=>{
  const s=field(),e=yard(s,13,14,9,10,'steel_mesh'),g=spawnGroup(s)!,n=people(g);
  const w=s.state.world;
  g.goal={type:'exhibit',tile:idx(w,22,18),id:e.id};
  viewArrival(w,e,g,true);
  viewOutcome(e,g,'plants',w);
  e.watchingLast=copyVisits(e.watching!);
  const before=saveSim(s);
  must(s,{type:'shift',from:{x:13,y:14,w:9,h:10,exhibit:e.id},part:'exhibit',x:28,y:14,rot:1,flip:true});
  const moved=s.state.exhibits[0];
  assert.equal(moved.watching?.sides?.[0]?.plants,n);
  assert.equal(moved.watchingLast?.sides?.[0]?.packed,n);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});

test('a removed shared wall pools side history once and validates both older and directional records',()=>{
  const s=field(),e=yard(s,13,14,9,10,'steel_mesh'),q=yard(s,22,14,6,10,'steel_mesh');
  const g=spawnGroup(s)!,w=s.state.world,n=people(g);
  for(const room of [e,q]){
    g.goal={type:'exhibit',tile:idx(w,room===e?17:25,13),id:room.id};
    viewArrival(w,room,g,true);viewOutcome(room,g,room===e?'saw':'building',w);
    room.watchingLast=copyVisits(room.watching!);
  }
  const wall=rim(s,13,14,9,10).filter(t=>rim(s,22,14,6,10).includes(t));
  must(s,{type:'barrier',edges:wall,barrier:null});
  for(const record of [s.state.exhibits[0].watching!,s.state.exhibits[0].watchingLast!]){
    assert.ok(isViewingRecord(record));
    const {sides,...legacy}=record;
    assert.ok(isViewingRecord(legacy));
    assert.equal(sides?.[0]?.reports,2);assert.equal(sides?.[0]?.packed,n*2);
    assert.equal(sides?.[0]?.saw,n);assert.equal(sides?.[0]?.building,n);
    assert.ok(!isViewingRecord({...record,sides:{5:sides![0]}}));
    assert.ok(!isViewingRecord({...record,sides:{0:{...sides![0],packed:3*n}}}));
    assert.ok(!isViewingRecord({...record,sides:{0:{...sides![0],arrived:-1}}}));
  }
  assert.ok(s.undo().ok);
  assert.equal(viewingReport(s).reduce((n,row)=>n+compareSides(row,true).views[0].stops,0),2*n);
});

test('equal views do not funnel guests to the busiest side, and sustained crowding breaks a tie',()=>{
  const s=smallZoo(),e=s.state.exhibits[0],g=spawnGroup(s)!,w=s.state.world;
  const row=viewingReport(s)[0];
  const [first,second]=[...new Set(row.seats.map(p=>p.side))];
  for(const where of [first,second]){
    g.goal={type:'exhibit',id:e.id,tile:row.seats.find(p=>p.side===where)!.tile};
    for(let i=0;i<(where===first?8:4);i++){
      viewArrival(w,e,g,false);viewOutcome(e,g,'saw',w);
    }
  }
  assert.equal(compareSides(row).best,undefined);
  assert.ok(compareSides(row).comparable);
  g.goal={type:'exhibit',id:e.id,tile:row.seats.find(p=>p.side===first)!.tile};
  for(let j=0;j<2;j++){viewArrival(w,e,g,true);viewOutcome(e,g,'saw',w);}
  assert.equal(compareSides(row).best?.side,second);
  assert.ok(compareSides(row).quieter);
});
