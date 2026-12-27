import test from 'node:test';
import assert from 'node:assert/strict';
import type { Prop, Command } from '../src/core/types.ts';
import { field, must, yard } from './fixture-people.ts';
import { matchingPlants } from '../src/sim/garden-style.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { exhibitScene } from '../src/sim/blueprint.ts';
import { spawnAnimal } from '../src/sim/animals.ts';

function reefs(){
  const s=field();
  const a=yard(s,9,10,8,7,'tank_glass','sand');
  const b=yard(s,17,10,8,7,'tank_glass','sand');
  const spots=[[16,12],[16.7,12.25],[15,13],[14,14],[12,10],[17,12]];
  const planted=must(s,{type:'prop',items:spots.map(([x,y])=>({def:'sea_fan',form:0,rot:0,scale:1,x,y}))});
  const fans=()=>s.state.props.filter(p=>p.def==='sea_fan');
  assert.equal(planted.created?.length,6);
  return {s,a,b,fans};
}
const style=(exhibit:number,plants:Prop[]):Extract<Command,{type:'stylePlants'}>=>({
  type:'stylePlants',exhibit,items:plants.map(({def,x,y})=>({def,x,y,form:2,rot:4.77,scale:1.13}))
});

test('match a single fan, tile, connected patch or whole exhibit without touching the reef next door',()=>{
  const {s,a,b,fans}=reefs();
  const [one]=fans();
  for(const [i,reach] of (['one','tile','patch','all'] as const).entries()){
    const matching=matchingPlants(s,one,reach);
    assert.deepEqual(matching.map(p=>p.id).sort(),fans().slice(0,[1,2,4,5][i]).map(p=>p.id).sort());
  }
  const original=saveSim(s),before=fans(),cmd=style(a.id,matchingPlants(s,one,'patch'));
  assert.equal(s.preview(cmd).cost,0);assert.equal(saveSim(s),original);
  const funds=s.state.money,version=s.d.versions.props;
  must(s,cmd);
  const after=saveSim(s);
  assert.ok(after!==original&&s.d.versions.props>version);assert.equal(s.state.money,funds);
  assert.deepEqual(fans().map(p=>p.id),before.map(p=>p.id));
  assert.deepEqual(fans(),before.map((p,i)=>i<4?{...p,form:2,rot:4.77,scale:1.13}:p));
  assert.deepEqual(matchingPlants(s,fans()[0],'patch'),fans().slice(0,4));
  for(const sim of [s,loadSim(after)]){
    const read=(id:number)=>{
      const plan=exhibitScene(sim,sim.d.byId.exhibit(id)!);
      if(typeof plan==='string')return assert.fail(plan);
      return plan.plants.filter(p=>sim.d.exhibitAt[Math.floor(p.y)*sim.state.world.w+Math.floor(p.x)]===id).map(p=>p.form);
    };
    assert.deepEqual(read(a.id).sort(),[0,2,2,2,2]);
    assert.deepEqual(read(b.id),[0]);
  }
  assert.ok(!s.preview(cmd).ok);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),original);
  cmd.items[0].form=1;
  assert.ok(s.redo().ok);assert.equal(saveSim(s),after);
});

test('unwinding a planting stroke as well as a change of shape preserves the next redo',()=>{
  const {s,a,fans}=reefs(),start=fans();
  must(s,style(a.id,start.slice(0,3)));
  const after=fans();
  assert.ok(s.undo().ok&&s.undo().ok);assert.equal(fans().length,0);
  assert.ok(s.redo().ok&&s.redo().ok);
  const poses=(p:Prop[])=>p.map(({id,...pose})=>pose);
  assert.deepEqual(poses(fans()),poses(after));
  assert.ok(s.undo().ok);
  assert.deepEqual(poses(fans()),poses(start));
});

test('one bad item cancels the whole order. Choosing a form alone preserves the exact angle and size',()=>{
  const {s,a,b,fans}=reefs();
  const {items}=style(a.id,fans().slice(0,2)),before=saveSim(s);
  const apply=(patch:object)=>s.apply({type:'stylePlants',exhibit:a.id,items:[items[0],{...items[1],...patch}]});
  for(const bad of [items[0],{x:0},fans()[5],{scale:1.16},{scale:.84},{scale:NaN},{form:3},{rot:-1},{rot:Infinity},{def:'oak'}]){
    assert.ok(!apply(bad).ok);assert.equal(saveSim(s),before);
  }
  assert.ok(!s.apply(style(b.id,fans())).ok);
  const {x,y,def}=fans()[2];
  must(s,{type:'stylePlants',exhibit:a.id,items:[{def,x,y,form:1}]});
  assert.deepEqual([fans()[2].scale,fans()[2].rot,fans()[2].form],[1,0,1]);
});

test('a primate on its tree has priority over resizing, even on delayed undo',()=>{
  const s=field(),e=yard(s,9,10,8,7,'glass_wall','woodland');
  const q=must(s,{type:'prop',items:[{def:'oak',x:13.5,y:14.5,form:0,scale:1}]});
  const tree=s.state.props.find(p=>p.id===q.created![0])!;
  const a=spawnAnimal(s,'siamang','f',13,14),cmd=style(e.id,[tree]);
  a.aloft={at:tree.id,to:0,way:'deck',turn:0,d:0,goal:0,halt:0};
  assert.match(s.preview(cmd).reason??'',/finish using/);
  delete a.aloft;must(s,cmd);
  s.step();
  a.aloft={at:tree.id,to:0,way:'deck',turn:0,d:0,goal:0,halt:0};
  assert.match(s.undo().reason??'',/finish using/);
  delete a.aloft;
  assert.ok(s.undo().ok);
});
