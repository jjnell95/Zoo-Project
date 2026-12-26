import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import type { LinePlan } from '../src/core/types.ts';
import { along, traceTrack, track } from '../src/core/track.ts';
import { carAt, fleetSize, lengthOf, lineCost, planError, planOfLine, sameRoute, timetable } from '../src/core/transport.ts';
import { layout, position } from '../src/render/transit-layout.ts';
import { guideway } from '../src/render/models-guideway.ts';
import { LANE } from '../src/render/models-transit.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,a+' should equal '+b);
function sample(bend:number,y=25) {
  const s=field(),w=s.state.world;
  const plan:LinePlan={kind:'monorail',name:'River rail',color:'navy',open:true,
    stops:[{tile:idx(w,12,y),name:'East',bend},{tile:idx(w,44,y),name:'West'}]};
  return {s,w,plan};
}

test('every bend uses one arc in the map, the cost estimate and both directions of the ride',()=>{
  for(let k=-3;k<=3;k++){
    const {s,w,plan}=sample(k), segment=track(w,plan,0);
    const midpoint=along(segment,.5);
    close(midpoint.x,28.5);close(midpoint.y,25.5+8*k/3);
    const amount=lengthOf(w,plan);
    assert.equal(amount,segment.length);assert.equal(amount>32,!!k);
    const line=planOfLine(plan);delete line.stops[0].bend;
    assert.equal(lineCost(w,plan)>lineCost(w,line),!!k);
    assert.equal(sameRoute(plan,line),!k);
    const points:number[][]=[];
    traceTrack(w,plan,(x,y)=>points.push([x,y]));
    assert.deepEqual(points[0],[12.5,25.5]);assert.deepEqual(points.at(-1),[44.5,25.5]);
    assert.equal(points.length>2,!!k);
    const cmd=ok(s,{type:'transport',plan});
    assert.equal(cmd.cost,lineCost(w,plan)+6);
    const text=saveSim(s), sim=loadSim(text);
    assert.equal(saveSim(sim),text);
    const l=sim.state.transport![0], route=layout(sim,l,new Map());
    assert.equal(l.stops[0].bend??0,k);
    const t=timetable(w,l);
    assert.equal(t.period,fleetSize(w,plan).period);
    for(const run of t.runs){
      const now=(run.leave+run.end)/2;
      const car=carAt(w,l,0,now), ride=position(w,route,0,now);
      close(car.x,midpoint.x);close(car.y,midpoint.y);
      close(ride.x,midpoint.x);close(ride.z,midpoint.y+(run.from?-LANE:LANE));
      close(ride.angle,0);
    }
    const fixed=guideway(route,'#315691');
    assert.ok(Array.from(fixed.attributes.position.array).every(Number.isFinite));
    assert.ok(fixed.attributes.normal.count===fixed.attributes.position.count);
    fixed.dispose();
  }
});

test('the last curve of a loop is included in the schedule, tower placement and smooth turns through stops',()=>{
  const {s,w,plan}=sample(-2);
  plan.stops.push({name:'Grove',tile:idx(w,26,45),bend:-1});plan.loop=true;
  ok(s,{type:'transport',plan});
  const l=s.state.transport![0], time=timetable(w,l), route=layout(s,l,new Map());
  assert.equal(time.period,fleetSize(w,plan).period);
  assert.equal(route.legs.length,3);
  for(const leg of route.legs)for(const tower of leg.towers){
    const p=along(leg.track,tower.t);close(p.x,tower.x);close(p.y,tower.z);
  }
  for(const car of [0,1]){
    let old=position(w,route,car,0);
    for(let step=.1;step<time.period+.1;step+=.1){
      const next=position(w,route,car,step);
      assert.ok(Math.hypot(next.x-old.x,next.z-old.z,next.up-old.up)<.08);
      assert.ok(Math.cos(next.angle-old.angle)>.98);old=next;
    }
  }
  const original=saveSim(s);
  const changed=planOfLine(l);changed.stops[0].bend=-1;
  ok(s,{type:'transport',id:l.id,plan:changed});
  assert.ok(s.undo().ok);assert.equal(saveSim(s),original);
});

test('plans reject curves which leave the map, turn too sharply or refer to an impossible setting',()=>{
  const {w,plan}=sample(-3,3);
  assert.match(planError(w,plan)!,/map/);
  for(const bend of [-4,1.5,NaN,Infinity]) {
    plan.stops[0].bend=bend;
    assert.match(planError(w,plan)!,/valid monorail/);
  }
  plan.stops[0].bend=2;plan.kind='gondola';
  assert.match(planError(w,plan)!,/valid monorail/);
  const join=sample(3).plan;
  join.stops.push({tile:idx(w,44,40),name:'South'});
  join.stops[1].bend=2;
  assert.match(planError(w,join)!,/hairpin/);
});
