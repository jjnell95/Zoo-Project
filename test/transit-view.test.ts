import test from 'node:test';
import assert from 'node:assert/strict';
import { idx, groundY } from '../src/core/grid.ts';
import { station } from '../src/render/models-transit.ts';
import { STATION_ROOFS, timetable } from '../src/core/transport.ts';
import { Stage } from '../src/render/view.ts';
import { layout, deck, position } from '../src/render/transit-layout.ts';
import { field, build } from './fixture-people.ts';
import { ok } from './core-util.ts';
import type { LinePlan, TransportKind } from '../src/core/types.ts';

function fixture(){
  const s=field(), w=s.state.world;
  const service=(kind:TransportKind, stops:number[][]):LinePlan=>({name:'River',color:'teal',kind,open:true,
    stops:stops.map(([x,y],i)=>({name:'Stop '+i,tile:idx(w,x,y)}))});
  const first=service('monorail',[[18,46],[19,19],[25,9]]), second=service('gondola',[[8,33],[32,33],[44,41]]);
  ok(s,{type:'transport',plan:first});ok(s,{type:'transport',plan:second});
  return {s,w,first,second};
}
test('transport views follow the actual timetable, clear the ground and separate intersecting routes',()=>{
  const {s,w}=fixture(), map=new Map<number,number>();
  build(s,'gift_shop',19,26);
  const [a,b]=s.state.transport!.map(l=>layout(s,l,map));
  const bridge=a.legs[0], cable=b.legs[0];
  assert.ok(deck(cable,10.5/24)-deck(bridge,13/27)>.64);
  for(const scene of [a,b]){
    const schedule=timetable(w,scene.line);
    let old=position(w,scene,0,0);
    for(let t=.25;t<=schedule.period;t+=.25){
      const p=position(w,scene,0,t);
      assert.ok(p.up-groundY(w,p.x,p.z)>1.18);
      assert.ok(Math.hypot(p.x-old.x,p.up-old.up,p.z-old.z)<.17);
      old=p;
    }
  }
});
test('3D previews are transient, seats move with the cars, stations are pickable and sold fleets release their geometry',()=>{
  const {s,first}=fixture();
  const stage=new Stage(s,true), f=()=>stage.frame(.016,1,null,null);
  try {
    f();
    const tr=stage.transit,l=s.state.transport![0],fleet=tr.fleets.get(l.id)!;
    assert.ok(fleet.fixed.visible && fleet.cars.count && !fleet.riders.visible);
    for(const mesh of [fleet.fixed,fleet.cars,fleet.riders]){
      const a=mesh.geometry.attributes;
      assert.ok(a.position.count>100 && a.position.count===a.color.count);
      assert.ok(Array.from(a.position.array).every(Number.isFinite));
    }
    const p=fleet.layout.stations[1];
    assert.equal(tr.hit({ox:p.x,oy:p.up+3,oz:p.z,dx:0,dy:-1,dz:0},100),l.id);
    const a=tr.seat(l.id,0)!;tr.ride={id:l.id,car:0};
    for(let i=0;i<18;i++)s.step(); f();
    const b=tr.follow()!;
    assert.ok(Math.hypot(a.x-b.x,a.z-b.y)>3);
    tr.preview({...first,color:'sunflower'},l.id); f();
    assert.equal(tr.fleets.get(l.id)?.layout.line.color,'sunflower');
    assert.equal(s.state.transport![0].color,'teal');tr.preview(null);f();
    const back=tr.fleets.get(l.id)!;
    let gone=0;
    for(const m of [back.fixed,back.cars,back.riders])m.geometry.addEventListener('dispose',()=>gone++);
    ok(s,{type:'removeLine',id:l.id});f();
    assert.ok(!tr.fleets.has(l.id));assert.equal(gone,3);
    assert.ok(s.undo().ok);f();assert.ok(tr.fleets.has(l.id));
  }finally{stage.dispose();}
});

test('a two-way loop closes smoothly and only rebuilds when its geometry changes',()=>{
  for(const kind of ['gondola','monorail'] as const){
    const s=field(), w=s.state.world;
    ok(s,{type:'transport',plan:{kind,open:true,loop:true,name:'Lagoon',color:'poppy',
      stops:[[6,10],[22,7],[33,29],[15,36],[8,27]].map(([x,y],i)=>({name:'Stop '+i,tile:idx(w,x,y)}))}});
    const l=s.state.transport![0], t=timetable(w,l), scene=layout(s,l,new Map());
    assert.equal(scene.legs.length,5);
    assert.equal(scene.legs[4].b,scene.stations[0]);
    for(const car of [0,1]){
      let old=position(w,scene,car,0);
      for(let tick=.125;tick<=t.period;tick+=.125){
        const p=position(w,scene,car,tick);
        assert.ok(Math.hypot(p.x-old.x,p.up-old.up,p.z-old.z)<.093);
        assert.ok(Math.cos(p.angle-old.angle)>.98);
        old=p;
      }
    }
    const stage=new Stage(s,true);
    try{
      const tr=stage.transit;tr.frame(1,false);
      const model=tr.fleets.get(l.id)!.fixed;
      assert.equal([...tr.litStations()].length,5);
      build(s,'restroom',37,40);
      tr.frame(1,false);assert.ok(tr.fleets.get(l.id)!.fixed===model);
      tr.frame(1,true);assert.equal([...tr.litStations()].length,0);
      tr.frame(1,false);assert.equal([...tr.litStations()].length,5);
    } finally {stage.dispose();}
  }
});

test('test rides animate the fleet without advancing the opening plan or leaking into play',()=>{
  const {s}=fixture();
  s.state.planning=true;
  const stage=new Stage(s,true);
  try{
    const tr=stage.transit, id=s.state.transport![0].id;
    tr.frame(1,false); const start=tr.seat(id,0);
    tr.ride={id,car:0,previewTick:19};
    tr.frame(1,false); const moved=tr.seat(id,0);
    assert.notDeepEqual(moved,start);
    tr.frame(1,false);
    assert.deepEqual(tr.seat(id,0),moved);
    assert.equal(s.state.tick,0);assert.equal(s.state.transport![0].riders,0);
    delete s.state.planning;
    tr.frame(1,false);assert.deepEqual(tr.seat(id,0),start);
  } finally {stage.dispose();}
});

test('station canopies fit both types of platform and provide distinct models with normals and colors',()=>{
  for(const kind of ['monorail','gondola'] as const){
    const sizes=new Set<number>();
    for(const roof of [undefined,...Object.keys(STATION_ROOFS) as (keyof typeof STATION_ROOFS)[]]){
      const g=station(kind,'#dd5c27',true,roof),a=g.attributes;
      assert.equal(a.position.count,a.color.count);assert.equal(a.position.count,a.normal.count);
      for(const attr of [a.position,a.normal,a.color])assert.ok(attr.array.every(Number.isFinite));
      g.computeBoundingBox();const b=g.boundingBox!;
      assert.ok(b.min.y>-.33 && b.max.y<=(kind==='monorail'?1.75:1.98));
      assert.ok(b.max.x<1.25 && b.max.z<1.1);
      sizes.add(a.position.count);g.dispose();
    }
    assert.equal(sizes.size,5);
  }
});

test('an interchange clears the adjacent roof and leaves the lower line free of supports',()=>{
  const s=field(), w=s.state.world;
  for(const [kind,ends] of [['gondola',[[23,23],[23,37]]],['monorail',[[24,23],[13,31]]]] as const) {
    ok(s,{type:'transport',plan:{name:'Junction',color:'teal',kind,open:true,roof:'pavilion',
      stops:ends.map(([x,y],i)=>({name:'Stop '+i,tile:idx(w,x,y)}))}});
  }
  const [first,second]=s.state.transport!,skyline=new Map<number,number>();
  const low=layout(s,first,skyline), earlier=new Set(skyline.keys());
  const high=layout(s,second,skyline,[...low.stations]);
  assert.ok(high.stations[0].up>=low.stations[0].up+2.2);
  assert.ok(high.stations[0].lift!.x>high.stations[0].x);
  for(const t of high.legs[0].towers)assert.ok(!earlier.has(idx(w,Math.floor(t.x),Math.floor(t.z))));
});

test('distant vehicles leave the draw list without losing their seats or changing the follow camera',()=>{
  const {s,w}=fixture(),stage=new Stage(s,true);
  try{
    stage.rig.resize(1280,720);
    stage.afford({dots:.8,plain:96,shadows:false,bare:true},1024);
    const frame=()=>stage.frame(.1,1,null,null);
    stage.rig.place(w.w-3,3,9);frame();
    const line=s.state.transport![0],tr=stage.transit,fleet=tr.fleets.get(line.id)!;
    const count=timetable(w,line).cars;
    assert.equal(fleet.poses.length,count);
    assert.equal(fleet.cars.count,0);
    const last=tr.seat(line.id,count-1)!;
    assert.ok(last);
    for(const turn of [0,1,2,3] as const){
      stage.rig.place(last.x,last.z,10,turn);frame();
      assert.ok(fleet.cars.count>0);
      assert.deepEqual(tr.seat(line.id,count-1),last);
    }
    stage.rig.place(w.w-3,3,9);frame();
    assert.equal(fleet.cars.count,0);
    stage.afford({dots:1,plain:62,shadows:true},1024);frame();
    assert.equal(fleet.cars.count,count);
  }finally{stage.dispose();}
});
