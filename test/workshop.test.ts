import test from 'node:test';
import assert from 'node:assert/strict';
import { land, ok } from './core-util.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { STYLES, WORKSHOP, canDesign, facadeKey, isFacade } from '../src/content/architecture.ts';
import { paintable } from '../src/content/paints.ts';
import { takeArea, turnPrint, soundPrint } from '../src/sim/blueprint.ts';
import { readPrintCode, printCode } from '../src/sim/blueprint-code.ts';
import { BUILDINGS } from '../src/content/buildings.ts';
import { buildingShape } from '../src/render/view-objects.ts';
import { roleOf } from '../src/render/surface-tag.ts';
import { Stage } from '../src/render/view.ts';

const cafe = { ...STYLES[4].facade, sign:'Bamboo café' };
test('every workshop style fits a working building and has two distinct paint masks',()=>{
  assert.equal(WORKSHOP.length,new Set(WORKSHOP).size);
  const ids = [...WORKSHOP, ...WORKSHOP];
  ids.forEach((id,i)=>{
    const f=STYLES[(i+Math.floor(i/WORKSHOP.length))%STYLES.length].facade;
    assert.ok(canDesign(id) && paintable(id) && isFacade(f));
    const shape=buildingShape(id,f), body=shape.body, {w,d}=BUILDINGS[id];
    assert.equal(shape,buildingShape(id,{...f,sign:'Park'}));
    const p=body.attributes.position, tags=body.attributes.aGlow;
    assert.ok(tags.count===p.count && p.count>100);
    const roles=new Set<number>();
    for(let j=0;j<p.count;j+=3) roles.add(roleOf(tags.getX(j)));
    assert.ok(roles.has(1) && roles.has(2),id+' '+f.roof+' can be painted');
    for(let j=0;j<p.count;j++){
      if (!(Math.abs(p.getX(j))<w/2+.16 && Math.abs(p.getZ(j))<d/2+.195 && p.getY(j)>=-.013 && p.getY(j)<3.1))
        assert.fail([id,f.roof,p.getX(j),p.getY(j),p.getZ(j)].join(' '));
    }
    assert.equal(!!shape.glow,f.lights);
  });
});
test('remodeling leaves guests, price, accounts, doors and condition in place and updates the standing model',()=>{
  const s=land();
  const id=ok(s,{type:'building',def:'gift_shop',x:17,y:18,rot:1}).created![0];
  const b=s.d.byId.building(id)!;
  const stage=new Stage(s,true); stage.frame(.016,1,null,null);
  try {
    b.used=51; b.price=3; b.condition=86; const before={...b};
    const order={type:'renovate' as const,building:id,facade:{...cafe},coat:STYLES[1].paint};
    assert.ok(s.preview(order).ok); assert.equal(b.facade,undefined);
    assert.equal(ok(s,order).cost,0);
    assert.deepEqual(b,{...before,facade:cafe,paint:STYLES[1].paint});
    assert.notEqual(b.facade,order.facade);
    stage.frame(.016,1,null,null);
    assert.equal(stage.houses.get(id)?.style,facadeKey(cafe));
    assert.ok(s.undo().ok); assert.deepEqual(b,before);
    stage.frame(.016,1,null,null);
    assert.equal(stage.houses.get(id)?.style,'');
    assert.ok(s.redo().ok); assert.deepEqual(b.facade,cafe);
    const text=saveSim(s), back=loadSim(text);
    assert.equal(saveSim(back),text); assert.deepEqual(back.d.byId.building(id)?.facade,cafe);
    ok(s,{...order,facade:null,coat:null}); assert.deepEqual(b,before);
    const gate=s.state.buildings.find(b=>b.def==='entrance')!;
    ok(s,{...order,building:gate.id});
    assert.equal(gate.facade?.sign,cafe.sign);
    assert.equal(s.state.buildings.filter(b=>b.def==='entrance').length,1);
  } finally { stage.dispose(); }
});
test('a custom facility can be copied, turned, exchanged, built again and remodeled with a stamp',()=>{
  const s=land(), b={type:'building' as const,def:'pizza_stand' as const,x:10,y:12,rot:1 as const};
  const id=ok(s,{...b,facade:{...cafe},paint:STYLES[2].paint}).created![0];
  const take=takeArea(s,{x:10,y:12,w:1,h:1});
  if(typeof take==='string') assert.fail(take);
  const p=turnPrint(take.print,1,true), back=readPrintCode(printCode(p));
  if(typeof back==='string') assert.fail(back);
  assert.ok(soundPrint(back)); assert.deepEqual(back.stands[0].facade,cafe);
  assert.notEqual(take.print.stands[0].facade,s.d.byId.building(id)!.facade);
  ok(s,{type:'stamp',x:15,y:12,print:back,rot:0});
  const next=s.state.buildings.find(x=>x.x===15)!;
  assert.deepEqual(next.facade,cafe);
  const changed={...p,stands:p.stands.map(b=>({...b,facade:STYLES[3].facade}))};
  ok(s,{type:'stamp',x:15,y:12,print:changed,rot:0});
  assert.deepEqual(next.facade,STYLES[3].facade);
  assert.ok(s.undo().ok);assert.deepEqual(next.facade,cafe);
  assert.ok(s.redo().ok);assert.deepEqual(next.facade,STYLES[3].facade);
});
test('malformed designs and incompatible buildings are refused before construction',()=>{
  const s=land();
  for(const f of [{...cafe,roof:'constructor'},{...cafe,top:'unknown'},{...cafe,sign:'A\nB'},{...cafe,sign:'x'.repeat(33)},{...cafe,lights:0},{...cafe,extra:1}])
    assert.equal(isFacade(f),false);
  assert.ok(!s.preview({type:'building',def:'hot_spring',x:20,y:20,rot:0,facade:cafe}).ok);
  assert.ok(!s.preview({type:'renovate',building:-1,facade:cafe,coat:null}).ok);
});
