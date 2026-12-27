import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS } from '../src/content/index.ts';
import { visitorReport, NEARBY } from '../src/sim/guest-report.ts';
import { serviceField, serviceRange } from '../src/sim/paths.ts';
import { servicePlan, reviewServices } from '../src/sim/service-plan.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, pave, build } from './fixture-people.ts';
import { ok } from './core-util.ts';

function junction(){
  const s=field(),{x,y}=s.state.entrance;
  pave(s,x,y-45,1,46);
  for(const i of [10,25,40])pave(s,x-23,y-i,46,1);
  pave(s,x-23,y-44,9,1);
  return s;
}

test('a short walk uses the ordinary distance field and never keeps tiles from the last doorway',()=>{
  const s=junction(),range=serviceRange(s,NEARBY),r=visitorReport(s);
  for(let n=0;n<r.paths.length;n+=5){
    const t=r.paths[n],f=serviceField(s,[t]),area=range(t);
    assert.deepEqual([...area].sort((a,b)=>a-b),r.paths.filter(i=>f[i]<=NEARBY));
  }
});

test('compare several services, leave some out and build the rest for one price with one undo',()=>{
  for(const [need,id] of [['bladder','restroom'],['thirst','drinking_fountain'],['energy','bench'],['hunger','orchard_cart']] as const){
    const s=junction(),r=visitorReport(s),money=s.state.money,before=saveSim(s);
    const choices=servicePlan(s,r,need,id,{count:6});
    assert.ok(choices.length>=4);
    const whole=reviewServices(s,r,need,id,choices);
    assert.equal(whole.gain,choices.reduce((n,q)=>n+q.gain,0));
    const chosen=choices.filter((_,i)=>i%2===0);
    const {cmd,cost,covered}=reviewServices(s,r,need,id,chosen);
    assert.equal(s.preview(cmd).cost,cost);
    assert.equal(saveSim(s),before);
    assert.ok(covered<whole.covered);
    const out=ok(s,cmd);
    assert.equal(s.state.money,money-cost);
    assert.equal(out.created!.length,chosen.length);
    for(const park of [s,loadSim(saveSim(s))]){
      const updated=visitorReport(park).service[need];
      assert.equal(updated.covered,covered);
      assert.equal(updated.accessible.length,chosen.length);
    }
    assert.ok(s.undo().ok);
    assert.equal(s.state.money,money);
    assert.equal(visitorReport(s).service[need].covered,0);
    assert.ok(s.redo().ok);
    assert.equal(visitorReport(s).service[need].covered,covered);
  }
});

test('one bad location stops the entire order, including after a site was occupied or disconnected',()=>{
  const s=junction(),r=visitorReport(s);
  const choices=servicePlan(s,r,'bladder','restroom',{count:6,budget:BUILDINGS.restroom.cost*3});
  assert.equal(choices.length,3);
  const {cmd}=reviewServices(s,r,'bladder','restroom',choices);
  const wrong=cmd.spots.slice();wrong[1]=wrong[0];
  const before=saveSim(s);
  for(const q of [{...cmd,spots:wrong},{...cmd,spots:[]},{...cmd,spots:Array(18).fill(wrong[0])},
    {...cmd,need:'thirst' as const},{...cmd,spots:[...cmd.spots,{x:-1,y:1,rot:0 as const}]}])
    assert.ok(!s.apply(q).ok);
  assert.equal(saveSim(s),before);
  const p=choices[1].cmd;
  build(s,p.def,p.x,p.y,p.rot);
  const changed=saveSim(s);
  assert.ok(!s.apply(cmd).ok);
  assert.equal(saveSim(s),changed);
  assert.ok(s.undo().ok);
  ok(s,{type:'bulldoze',what:'paths',tiles:[choices[2].door]});
  assert.ok(!s.apply(cmd).ok);
  assert.equal(s.state.buildings.filter(b=>b.def==='restroom').length,0);
});

test('a planting added after the survey is safe until the player chooses to clear it',()=>{
  const s=junction(),r=visitorReport(s),choices=servicePlan(s,r,'hunger','snack_kiosk',{count:3});
  const {cmd}=reviewServices(s,r,'hunger','snack_kiosk',choices);
  const {x,y}=cmd.spots[1],start=s.state.props.length;
  ok(s,{type:'prop',items:[{x:x+.5,y:y+.5,def:'acacia'}]});
  assert.ok(!s.apply(cmd).ok);
  assert.equal(s.state.props.length,start+1);
  ok(s,{...cmd,clear:true});
  assert.equal(s.state.props.length,start);
  assert.ok(s.undo().ok);
  assert.equal(s.d.propsAt.get(y*s.state.world.w+x)![0].def,'acacia');
});
