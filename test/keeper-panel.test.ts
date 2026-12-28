import test from 'node:test';
import assert from 'node:assert/strict';
import { careProgress, mealsLeft } from '../src/ui/parts.ts';
import { taskWord } from '../src/ui/text.ts';
import { Inspector } from '../src/ui/inspect.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { field, herd, hire, must, yard } from './fixture-people.ts';
import { tickStaff } from '../src/sim/staff.ts';

test('exhibit stock stays separate from hiring, staffing and the current delivery',()=>withPage(()=>{
  const s=field(),other=yard(s,24,8,8,7),e=yard(s,8,8,8,7);
  herd(s,'zebra',10,11,2);
  const panel=new Inspector(desk(s).app),el=panel.el as unknown as Fake;
  panel.open({type:'exhibit',id:e.id});
  const read=()=>{panel.update();return el.all('care-stock')[0]?.textContent??'';};
  const alarm=()=>el.all('alarm')[0].textContent;
  e.food=6;
  assert.match(read(),/6\.0 meals left/);
  assert.match(alarm(),/Hire a zookeeper/);
  const p=hire(s,'keeper',13,16);
  must(s,{type:'assign',staff:p.id,exhibits:[other.id]});
  assert.doesNotMatch(read(),/waiting|on the way|feeding now/i);
  assert.match(alarm(),/Nobody is assigned/);
  must(s,{type:'assign',staff:p.id,exhibits:[e.id]});
  assert.match(read(),/6\.0 meals left/);
  assert.ok(el.all('alarm')[0].hidden);
  e.food=0;
  const seen=new Set<string>();
  for(let i=0;i<180&&!p.done;i++){
    s.state.tick++;tickStaff(s);
    if(p.task.type!=='feed')continue;
    seen.add(p.state);
    const text=read();
    assert.match(text,/Empty/);
    assert.ok(text.includes(p.name.split(' ')[0]));
    assert.equal(taskWord(p),p.state==='walk'?'Bringing food':'Putting out food');
    assert.match(text,p.state==='walk'?/on the way/:/feeding now/);
  }
  assert.ok(seen.has('walk')&&seen.has('work'));
  assert.ok(e.food>0);
  assert.doesNotMatch(read(),/Empty|on the way|feeding now/);
}));

test('tank cleaning is visible even though the floor has no droppings',()=>withPage(()=>{
  const s=field(),e=yard(s,8,8,9,7,'tank_glass');
  herd(s,'clownfish',12,12,3);
  const p=hire(s,'aquarist',12,5);
  e.dirt=30;e.food=30;e.waterQuality=100;
  const panel=new Inspector(desk(s).app),el=panel.el as unknown as Fake;
  panel.open({type:'exhibit',id:e.id});
  const seen=new Set<string>();
  for(let i=0;i<260&&!p.done;i++){
    s.state.tick++;tickStaff(s);
    if(p.task.type!=='clean')continue;
    panel.update();
    const text=el.all('care-stock')[0]?.textContent??'';
    if(p.dive?.served){
      assert.doesNotMatch(text,/cleaning now/);
      assert.equal(taskWord(p),'Returning to the ladder');
    }
    else{
      seen.add(p.state);
      assert.match(text,/70%/);
      assert.match(text,p.state==='walk'?/on the way/:/cleaning now/);
    }
  }
  assert.ok(seen.has('walk')&&seen.has('work'));
  assert.ok(p.dive?.served);
  assert.equal(p.done,1);
}));

test('feeding spot distinguishes missing, assigned elsewhere and adequately stocked',()=>{
  const s=field(),other=yard(s,26,8,9,8,'tank_glass'),e=yard(s,8,8,9,8,'tank_glass');
  herd(s,'clownfish',11,11,3);
  e.food=12;
  assert.match(careProgress(s,e,'feed'),/Hire a marine biologist/);
  const p=hire(s,'aquarist',12,6);
  must(s,{type:'assign',staff:p.id,exhibits:[other.id]});
  assert.match(careProgress(s,e,'feed'),/Assign a marine biologist/);
  must(s,{type:'assign',staff:p.id,exhibits:[e.id]});
  assert.equal(careProgress(s,e,'feed'),'');
  e.food=1;
  assert.equal(mealsLeft(e),'1.0 meal left');
  e.food=.05;
  assert.equal(mealsLeft(e),'No meals left');
});
