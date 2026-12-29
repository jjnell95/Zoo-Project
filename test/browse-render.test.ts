import test from 'node:test';
import assert from 'node:assert/strict';
import { animate,newPose,settle,type Cue } from '../src/render/animals-motion.ts';
import { rigOf } from '../src/render/animals.ts';
import { LEAF_Y } from '../src/core/browse-deck.ts';

test('adult giraffes of different sizes reach the actual end of a twig without moving the torso',()=>{
  for(const male of [false,true]){
    const r=rigOf('giraffe',male,false);
    for(const t of [1,6,13])for(const dist of [-.1,-.045,.045,.092])for(const side of [-.095,.045])for(const size of [.96,1,1.04]){
      const scale=.42*(male?1:.88)*size;
      const twigAim={x:((male?1.255:1.088)+dist)/scale,y:LEAF_Y/scale,z:side/scale,weight:1};
      const cue:Cue={act:'idle',t,dt:1e6,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,
        climb:0,air:0,dry:0,over:0,leaps:0,spin:0,look:0,grown:1,male,slope:0,bank:0,droop:0,p:newPose()};
      settle(r,cue);
      const base=animate(r,cue).m.slice(0,12);
      cue.twigAim=twigAim;
      const J=animate(r,cue),h=r.head,M=J.m,o=h*12,a=r.parts[h].at,u=r.muzzle[0]-a[0],v=r.muzzle[1]-a[1];
      assert.deepEqual(M.slice(0,12),base);
      const point=(i:number)=>M[o+i]*u+M[o+i+1]*v+M[o+i+3];
      const d=Math.hypot(twigAim.x-point(0),twigAim.y-point(4),twigAim.z-point(8))*scale;
      assert(d<.006,'Muzzle missed by '+d+' tiles');
    }
  }
});
