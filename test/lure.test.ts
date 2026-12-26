import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS } from '../src/content/index.ts';
import { vEdge } from '../src/core/grid.ts';
import { lanes, clearLane, chaseStage, turnCourse, type Course } from '../src/core/lure.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { courseFor, liveLanes, sketchLanes } from '../src/sim/lure-lane.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, build, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('a lane must be dry and clear at the shoulders and at both edges of a corner',()=>{
  const blocked=new Set<number>(),walls=new Set<number>();
  const m={w:24,h:12,rise:new Uint8Array(25*13),dry:(t:number)=>!blocked.has(t),wall:(e:number)=>walls.has(e)};
  const b={x:2,y:2},map=lanes(m,b),path=new Set<number>();
  assert.ok(clearLane(m,b,[4,4],path));
  assert.ok(path.has(2*24+3));
  assert.ok(path.has(3*24+2));
  walls.add(vEdge(m,3,2));
  assert.ok(!map.valid([4,4]));
  assert.ok(!map.valid([6,0]));
  walls.clear();
  blocked.add(24*3+2);
  assert.ok(!map.valid([4,4]));
  assert.ok(map.valid([6,0]));
  m.rise[2*25+5]=3;
  assert.ok(!map.valid([6,0]));
  m.rise.fill(0);
  assert.ok(map.valid([18,0]));
  for(const d of [[0,3],[4.5,0],[19,0],[18,1],[-4,2],[5,-3],[2,10]] as Course[])assert.ok(!map.valid(d));
});

test('the exhibit designer leaves a working lane for each species that chases a lure',()=>{
  const z=field({freeBuild:true}),likes=BUILDINGS.lure_reel.likes!;
  assert.ok(likes!=='all'&&likes.length>=17);
  for(const species of likes){
    const p=newEnclosure(z,species);
    p.toys=['lure_reel','scent_log'];
    const layout=habitatPrint(z,p)!.print,unit=layout.stands.find(b=>b.def==='lure_reel')!;
    assert.ok(unit,species);
    const lane=sketchLanes(layout,unit).automatic();
    assert.ok(lane,species);
    const trial=tryExhibit(z,layout);
    if(typeof trial==='string')assert.fail(trial);
    const s=trial.sim,b=s.state.buildings.find(q=>q.def==='lure_reel')!,a=s.state.animals[0];
    assert.deepEqual(courseFor(s,b),lane,species);
    ok(s,{type:'invite',id:a.id,building:b.id});
    const stages=new Set<string>();
    let peak=0;
    for(let i=0;i<500&&a.lure;i++){
      stages.add(chaseStage(a.lure,s.state.tick));
      s.step();
      peak=Math.max(peak,Math.hypot(a.px-a.x,a.py-a.y));
    }
    assert.equal(a.lure,undefined,species);
    assert.deepEqual([...stages],['walk','watch','run','catch'],species);
    assert.ok(peak>.19&&peak<.6,species+' '+peak);
  }
});

test('a selected start survives turning, reflecting, encoding and moving into a built exhibit',()=>{
  const z=field({freeBuild:true}),p=newEnclosure(z,'cheetah');
  const plan=habitatPrint(z,p)!.print,reel=plan.stands.find(b=>b.def==='lure_reel')!;
  const choices=sketchLanes(plan,reel).choices();
  assert.ok(choices.length>1);
  p.course=choices[1];
  const print=habitatPrint(z,p)!.print;
  for(const turn of [0,1,2,3] as const)for(const flip of [false,true]){
    const copy=readPrintCode(printCode(turnPrint(print,turn,flip)));
    if(typeof copy==='string')assert.fail(copy);
    const stand=copy.stands.find(b=>b.def==='lure_reel')!,d=turnCourse(p.course,turn,flip);
    assert.deepEqual(stand.course,d);
    assert.ok(sketchLanes(copy,stand).valid(d));
    const trial=tryExhibit(z,copy);
    if(typeof trial==='string')assert.fail(trial);
    const {sim:s}=trial,b=s.state.buildings.find(b=>b.def==='lure_reel')!;
    assert.deepEqual(b.course,d);
    assert.deepEqual(courseFor(s,b),d);
  }
});

function pen(){
  const s=field();
  yard(s,10,10,14,11,'rampart','savanna');
  const b=build(s,'lure_reel',19,14),a=spawnAnimal(s,'cheetah','f',17.5,15.5);
  const set={type:'lureCourse' as const,building:b.id,course:[-8,0] as Course};
  const invite={type:'invite',id:a.id,building:b.id} as const;
  return {s,b,a,set,invite};
}

test('a chase can be directed, undone and resumed after saving at full sprint',()=>{
  const {s,a,b,set,invite}=pen(),before=saveSim(s);
  assert.ok(!s.preview({...set,course:[-3,0]}).ok);
  assert.ok(!s.preview({...set,course:[-11,1]}).ok);
  assert.ok(s.preview(set).ok);
  assert.equal(saveSim(s),before);
  ok(s,set);
  assert.deepEqual(courseFor(s,b),[-8,0]);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  assert.deepEqual(courseFor(s,b),[-8,0]);
  const other=spawnAnimal(s,'cheetah','m',21.5,18.5);
  ok(s,invite);
  assert.match(s.preview({...set,course:null}).reason!,/finish/);
  assert.match(s.preview({...invite,id:other.id}).reason!,/turn/);
  for(let i=0;i<250&&a.act!=='run';i++)s.step();
  assert.equal(a.act,'run');
  assert.match(habitWord(s,a)!,/Sprinting/);
  const copy=loadSim(saveSim(s));
  for(let i=0;i<36;i++){s.step();copy.step();}
  assert.match(habitWord(s,a)!,/lure|tassel/);
  assert.deepEqual(copy.d.byId.animal(a.id),a);
});

test('a new obstacle stops a run and the player can choose a different start',()=>{
  const {s,a,b,set,invite}=pen();
  ok(s,set);ok(s,invite);
  build(s,'toy_ball',15,14);
  s.step();
  assert.equal(a.invitedTo,undefined);
  assert.equal(a.lure,undefined);
  assert.equal(courseFor(s,b),undefined);
  const next=spawnAnimal(s,'cheetah','m',21.5,18.5);
  assert.match(s.preview({...invite,id:next.id}).reason!,/blocked/);
  ok(s,{...set,course:null});
  assert.deepEqual(courseFor(s,b),liveLanes(s,b).automatic());
  assert.ok(courseFor(s,b));
});
