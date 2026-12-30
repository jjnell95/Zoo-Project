import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/core/types.ts';
import { monthFloat, plantSeason } from '../src/render/view-shade.ts';
import { Stage } from '../src/render/view.ts';
import { field, build } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('contact shade follows construction, clearing, preview, direction and graphics quality',()=>{
  const sim=field(),w=sim.state.world,scene=new Stage(sim,true);
  const frame=()=>scene.frame(.016,1,null,null);
  const light=scene.ground.canopy,tex=light.texture;
  const at=(x:number,z:number,channel:number)=>{
    const {width,height,data}=tex.image;
    const u=Math.floor((x*light.uv.x+light.uv.z)*width);
    const v=Math.floor((z*light.uv.y+light.uv.w)*height);
    return data![(v*width+u)*2+channel];
  };
  let disposed=false;
  tex.addEventListener('dispose',()=>disposed=true);
  try{
    scene.afford({dots:1,plain:95,shadows:false},1024);frame();
    const start=tex.version;frame();
    assert.equal(tex.version,start,'unchanged frames reuse both channels');
    assert.equal(at(22.5,20.5,0),0);
    ok(sim,{type:'prop',items:[{def:'oak',x:22.5,y:20.5,scale:1,rot:0}]});
    frame();
    assert.ok(at(22.5,20.5,0)>40);
    assert.ok(at(23.55,21.1,1)>100,'daylight casts to the southeast');
    const day=tex.version;
    scene.mood.set('golden',true);frame();
    assert.ok(tex.version>day,'follow the change in key direction');
    scene.afford({dots:1,plain:62,shadows:true},1024);frame();
    assert.ok(at(22.5,20.5,0)>40);
    assert.ok(tex.image.data!.every((v,i)=>i%2===0||v===0),'no double cast when using full shadow maps');
    ok(sim,{type:'bulldoze',tiles:[idx(w,22,20)],what:'props'});frame();
    assert.equal(at(22.5,20.5,0),0);
    build(sim,'gift_shop',22,20);frame();
    assert.ok(at(22.5,20.5,0)>0);
    scene.transit.preview({kind:'monorail',color:'grape',name:'Crown',open:true,
      stops:[{tile:idx(w,14,10),name:'Falls'},{tile:idx(w,14,21),name:'Valley'}]});
    frame();assert.ok(at(14.5,10.5,0)>0);
    scene.transit.preview(null);
    frame();assert.equal(at(14.5,10.5,0),0,'no shade left after cancelling a draft');
  }finally{scene.dispose();}
  assert.equal(disposed,true);
});

test('Crowds updates the land and every loaded tree together when winter arrives',()=>{
  const sim=field(),s=sim.state;
  s.startMonth=10;
  s.tick=TICKS_PER_MONTH-2*TICKS_PER_DAY;
  ok(sim,{type:'prop',items:Array.from({length:120},(_,i)=>({
    def:'oak' as const,x:12.5+i%12,y:12.5+Math.floor(i/12),scale:1,rot:0 as const,
  }))});
  const stage=new Stage(sim,true);
  stage.rig.resize(1100,750);
  stage.rig.place(18,17,36);
  stage.quick=true;
  const frame=()=>stage.frame(.016,1,null,null);
  const match=()=>{
    const m=monthFloat(s,stage.quick);
    const plants=stage.plants['list'];
    assert.ok(plants.length>90);
    for (const p of plants) assert.equal(p.season,plantSeason(m,s.climate,p.lag));
  };
  try{
    frame();match();
    const before=stage.shade.stamp;
    s.tick=TICKS_PER_MONTH-1;
    assert.ok(monthFloat(s)>monthFloat(s,true));
    frame();match();assert.equal(stage.shade.stamp,before);
    s.tick++;
    frame();match();assert.ok(stage.shade.stamp>before);
    s.tick+=TICKS_PER_DAY;
    stage.quick=false;
    frame();match();
    stage.quick=true;
    s.tick=2*TICKS_PER_MONTH;
    assert.equal(monthFloat(s,true),0);
    frame();match();
  }finally{stage.dispose();}
});
