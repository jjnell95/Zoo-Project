import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { idx } from '../src/core/grid.ts';
import { cleanPaths } from '../src/sim/clean-paths.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { Ground } from '../src/render/view-ground.ts';
import { Marks } from '../src/render/view-marks.ts';
import { Houses, Stuff } from '../src/render/view-objects.ts';
import { Shade } from '../src/render/view-shade.ts';
import { field, must, pave } from './fixture-people.ts';

function avenue(){
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  pave(s,x,y-8,1,9);
  const tile=idx(w,x,y-4);
  const scene=new THREE.Scene(),shade=new Shade(),stuff=new Stuff(shade),ground=new Ground(scene,shade,s);
  const houses=new Houses(scene,stuff,ground),stub={} as never;
  const marks=new Marks(scene,ground,stub,stub,stub),eye=new THREE.Vector3(1,1,1);
  marks.setOverlay('litter');
  function draw(running=false){
    houses.tick(s,1/60,running,[],eye);
    marks.frame(s,1,0,1/60,20,running);
  }
  const papers=()=>houses['litter']?.visible?houses['litter'].count:0;
  const lit=()=>Boolean(ground.over[tile*4+3]);
  const dispose=()=>{marks.dispose();houses.dispose();ground.dispose();stuff.dispose();shade.dispose();};
  return {s,w,tile,houses,draw,papers,lit,dispose};
}

test('every littered path on the cleanup desk has a scrap and appears on the Trash overlay',()=>{
  const {s,w,tile,draw,papers,lit,dispose}=avenue();
  try{
    w.litter[tile]=1;
    assert.deepEqual(cleanPaths(s,visitorReport(s)).dirty,[tile]);
    draw();
    assert.deepEqual([papers(),lit()],[1,true]);
  }finally{dispose();}
});

test('the Trash overlay clears when pausing just after a worker sweeps',()=>{
  const {s,w,tile,draw,papers,lit,dispose}=avenue();
  try{
    w.litter[tile]=21;
    draw(true);
    assert.deepEqual([papers(),lit()],[1,true]);
    s.state.tick++;
    w.litter[tile]=0;
    draw();
    assert.deepEqual([papers(),lit()],[0,false]);
  }finally{dispose();}
});

test('scraps stay on the path when raising the ground, clearing and undoing while paused',()=>{
  const {s,w,tile,houses,draw,papers,dispose}=avenue();
  try{
    w.litter[tile]=30;
    draw();
    const height=()=>houses['litter']!.instanceMatrix.array[13];
    const before=height();
    must(s,{type:'sculpt',tiles:[tile],op:'raise'});
    houses.reseat(s);draw();
    assert.ok(height()>before);
    must(s,{type:'path',tiles:[tile],path:null});
    houses.reseat(s);draw();
    assert.equal(papers(),0);
    assert.ok(s.undo().ok);
    houses.reseat(s);draw();
    assert.equal(papers(),1);
  }finally{dispose();}
});
