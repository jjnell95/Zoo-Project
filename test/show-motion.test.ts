import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAIRS, ACT_IDS, ACTS, LEAD_IN, debut, type ShowRun } from '../src/core/marine.ts';
import { displayPose, swimCircuit } from '../src/sim/acts.ts';
import { Splashes } from '../src/render/animals-splash.ts';
import { audiencePose } from '../src/render/people-show.ts';
import { STANDS, POOL, seatApproach } from '../src/render/models-shows.ts';
import { P, rest, sit } from '../src/render/people-pose.ts';
import { findSeats, SHOW_SEATS } from '../src/core/stands.ts';
import { cove } from './show-ground.ts';

test('swimmers turn below water and hold a straight line from takeoff to re-entry',()=>{
  const bill=debut();
  for(const act of ACT_IDS)for(const rate of [.036,.069,.086])for(let i=0;i<3;i++){
    bill.acts=[act];
    const lap=(t:number)=>{
      const p=displayPose(bill,'spinner_dolphin',LEAD_IN+t,i,3);
      return {...swimCircuit(p.travel*rate+p.place*2*Math.PI,rate,p.flight),phase:p.flight?.phase};
    };
    let checked=0;
    for(let t=.01;t<ACTS[act].ticks;t+=.1){
      const a=lap(t-.001),b=lap(t),c=lap(t+.001);
      assert.ok(Math.hypot(b.x,b.z)<=1.000001);
      const speed=Math.hypot(b.dx,b.dz);
      assert.ok(speed>.8&&speed<1.2);
      if(b.phase===undefined||b.phase<.005||b.phase>.995)continue;
      assert.ok(Math.hypot(c.x+a.x-2*b.x,c.z+a.z-2*b.z)<1e-12);
      assert.ok(Math.hypot((c.x-a.x)/.002-rate*b.dx,(c.z-a.z)/.002-rate*b.dz)<1e-9);
      checked++;
    }
    assert.equal(checked>0,['wave','skim','twist','bow'].includes(act));
  }
});

test('spectators track a moving dolphin, respond to the finale, and keep their seats',()=>{
  const {s,pod}=cove();
  const bill=debut(); bill.acts=['bow'];
  const run:ShowRun={tank:pod[0].exhibit,next:100,until:166,bill,performers:[pod[0].id]};
  const body={x:0,y:0,z:0,key:88,heading:0};
  const pose=(tick:number,z:number,y:number)=>{
    s.state.tick=tick;rest();sit();
    audiencePose(s,run,body,.41,true,1,()=>({x:2,z,y}));
    return {look:P.look+P.twist,nod:P.nod,wave:P.L.swing,knee:P.kneeL};
  };
  const base=pose(100,1,.25),low=pose(130,1,.25),high=pose(146,-1,1.2),after=pose(166,-1,.25);
  assert.ok(low.look<0&&high.look>0&&low.nod<0&&high.nod>0);
  assert.ok(high.wave>base.wave+.5&&high.knee===base.knee);
  assert.deepEqual(base,after);
});

test('spray follows the same ballistic path at two frame rates and its foam clears',()=>{
  const spray=(steps:number)=>{
    const scene=new THREE.Scene(),water=new Splashes(scene);
    water.burst(5,1,2,.95);
    for(let i=0;i<steps;i++)water.step(.2/steps);
    const beads=scene.children.find(o=>o.name!=='Surface ripples') as THREE.InstancedMesh;
    const ring=scene.getObjectByName('Surface ripples') as THREE.InstancedMesh;
    assert.equal(scene.children.length,2);
    assert.ok(ring.count===1&&beads.count>=15);
    const state=Array.from(beads.instanceMatrix.array.slice(0,beads.count*16));
    water.step(0);
    assert.deepEqual(Array.from(beads.instanceMatrix.array.slice(0,beads.count*16)),state);
    for(let i=0;i<45;i++)water.step(.04);
    assert.equal(scene.children.length,0);
    water.dispose();
    return state;
  };
  assert.deepEqual(spray(4),spray(12));
});

test('the walk in and out of every seat goes round the rim and up the steps',()=>{
  for(const [i,seat] of STANDS.show_stadium.entries()){
    let prior=seatApproach(i,0,0,false)!;
    for(let t=0;t<STAIRS*4;t++){
      const a=seatApproach(i,t/4,0,false)!,b=seatApproach(i,t/4,0,true)!;
      assert.ok(Math.hypot((a.x-POOL.x)/POOL.rx,(a.z-POOL.z)/POOL.rz)>1.055);
      assert.ok(Math.hypot(a.x-prior.x,a.y-prior.y,a.z-prior.z)<.07);
      assert.deepEqual([a.x,a.y,a.z],[b.x,b.y,b.z]);
      assert.ok(Math.abs(Math.cos(b.heading-a.heading)+1)<1e-8);
      prior=a;
    }
    assert.ok(Math.hypot(prior.x-seat.x,prior.z-seat.z)<.03);
    assert.equal(seatApproach(i,STAIRS,0,false),undefined);
  }
});

test('stadium seats stay together between aisles until only separate seats remain',()=>{
  for(let start=0;start<SHOW_SEATS.length;start++)for(let n=1;n<=5;n++){
    const seats=findSeats(new Set(),n,start);
    assert.equal(seats.length,n);
    assert.equal(new Set(seats.map(i=>SHOW_SEATS[i].section)).size,1);
    assert.equal(seats.at(-1)!-seats[0],n-1);
  }
  const taken=new Set<number>();
  while(taken.size<SHOW_SEATS.length){
    const n=Math.min(4,SHOW_SEATS.length-taken.size);
    const seats=findSeats(taken,n,26);
    assert.equal(seats.length,n);
    for(const i of seats){assert.ok(!taken.has(i));taken.add(i);}
  }
  assert.deepEqual(findSeats(taken,1,12),[]);
});
