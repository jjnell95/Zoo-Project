import { CLAM_TICKS } from '../src/core/clams.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TERRAIN_IDS } from '../src/content/index.ts';
import type { Animal, Sim, SpeciesId, World } from '../src/core/types.ts';
import { PINNIPEDS } from '../src/sim/coastal.ts';
import { AnimalRenderer, rigOf, drawnLength } from '../src/render/animals.ts';
import { animate, settle, newPose, type Cue } from '../src/render/animals-motion.ts';
import { BedSamples, soilY, type Relief } from '../src/render/view-relief.ts';

function coast(){
  const w=32,h=32,n=w*h;
  const world={w,h,heights:new Uint8Array((w+1)*(h+1)),terrain:new Uint8Array(n).fill(TERRAIN_IDS.indexOf('sand')),
    path:new Uint8Array(n)} as World;
  return {world,built:new Int32Array(n),tank:new Uint8Array(n),exhibitAt:new Int32Array(n)} as Relief;
}

test('the moving patch of shoreline has the same triangles as the terrain, including after edits',()=>{
  const r=coast(),w=r.world,bed=new BedSamples();
  for(let change=0;change<4;change++){
    for(let i=0;i<w.terrain.length;i++)if(i%w.w<8+change)
      w.terrain[i]=TERRAIN_IDS.indexOf(change%2?'salt':'fresh_ford');
    w.heights.fill(change);
    bed.clear();
    for(let n=0;n<3000;n++){
      const x=7.07+(n*37%613)/103,y=(n*97%1739)/61;
      assert.equal(soilY(w,x,y,r,Infinity,bed),soilY(w,x,y,r));
    }
  }
});

function beach(species:SpeciesId) {
  const r=coast(),scene=new THREE.Scene();
  const a={id:1,species,x:8.5,y:9.5,px:8.5,py:9.5,z:0,pz:0,heading:0,sex:'m',sedated:0,act:'walk',actUntil:900} as Animal;
  const s={state:{tick:0,world:r.world,animals:[a],guests:[]},d:{byId:{exhibit:()=>({tank:false})}}} as unknown as Sim;
  const render=new AnimalRenderer(scene,r);
  render.age=()=>30;
  const step=(dx=.036)=>{
    a.px=a.x;a.x+=dx;s.state.tick++;
    render.sync(s,1,s.state.tick*.05,.05,276);
  };
  const tracks=()=>scene.getObjectByName('Animal tracks') as THREE.InstancedMesh|undefined;
  return {r,a,s,scene,step,tracks,render};
}

test('slope and bank contact keep flippers, tusks and bellies clear on approach and departure',()=>{
  for(const id of PINNIPEDS)for(const wet of ['before','after','side']){
    const {r,scene,step,render}=beach(id);
    const w=r.world;
    if(wet==='side')for(let i=0;i<w.heights.length;i++)
      w.heights[i]=Math.min(8,Math.max(0,Math.floor(i/(w.w+1))-7));
    else for(let t=0;t<w.terrain.length;t++)
      if((t%w.w<10)===(wet==='before'))w.terrain[t]=TERRAIN_IDS.indexOf('salt');
    const point=new THREE.Vector3(),matrix=new THREE.Matrix4();
    let low=Infinity,near=0,minimum=Infinity;
    for(let j=0;j<76;j++){
      step();
      if(j<9||j%3)continue;
      let gap=Infinity;
      for(const mesh of scene.children){
        if(!(mesh instanceof THREE.InstancedMesh)||mesh.name)continue;
        const p=mesh.geometry.attributes.position;
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,matrix);
          for(let k=0;k<p.count;k+=6){
            point.fromBufferAttribute(p,k).applyMatrix4(matrix);
            gap=Math.min(gap,point.y-soilY(w,point.x,point.z,r));
          }
        }
      }
      low=Math.min(low,gap);
      if(gap<.037)near++;
      minimum=Math.min(minimum,gap/drawnLength(id));
    }
    render.dispose();
    assert.ok(minimum>-.038,id+' '+wet+' buried '+low);
    assert.ok(near>3,id+' '+wet+' floated above the bank');
  }
});

test('sea lions and fur seals turn their hind flippers out on land and lower their heads to sleep',()=>{
  for(const id of ['sea_lion','south_american_sea_lion','fur_seal'] as const)for(const young of [false,true]){
    const r=rigOf(id,true,young);
    let upright=0;
    for(const act of ['sit','sleep','walk'] as const)for(let i=0;i<24;i++){
      const mv=act==='walk'?1:0;
      const c:Cue={act,t:4,dt:Infinity,phase:i/24,mv,seed:.31,style:.61,speed:mv,run:0,reach:1,
        turn:0,climb:0,air:0,dry:1,over:0,leaps:0,spin:0,look:0,grown:young?0:1,male:true,
        slope:0,bank:0,droop:0,p:newPose()};
      settle(r,c);
      const j=animate(r,c),m=j.m;
      if(act==='sit')upright=m[r.head*12+7];
      if(act==='sleep')assert.ok(m[r.head*12+7]<upright-.39);
      for(const right of [true,false]){
        const foot=j.at(right?'footR':'footL'),o=foot*12;
        // A vector pointing down the long edge of the foot must
        // extend out on its own side, never cross the centre line.
        const extent=m[o+11]-.29*m[o+8]+(right?.04:-.04)*m[o+10];
        if(act!=='sleep')assert.ok((right?1:-1)*extent>.16,id+' '+i+' '+extent);
      }
    }
  }
});

test('paired flipper marks differ from a sliding belly and fade when the ground changes',()=>{
  for(const id of PINNIPEDS){
    const {r,step,tracks,render}=beach(id);
    for(let i=0;i<73;i++)step();
    const m=tracks();
    assert.ok(m&&m.count>2&&m.count<100,id);
    const marks=new Set<number>();
    for(let i=0;i<m.count;i++)marks.add(m.instanceColor!.getX(i));
    assert.equal(marks.size,id==='fur_seal'||id==='sea_lion'||id==='south_american_sea_lion'?1:2,id);
    r.world.terrain.fill(TERRAIN_IDS.indexOf('lawn'));
    step(0);
    assert.equal(tracks(),undefined);
    render.dispose();
  }
});

test('walrus tusks clear the lip of a deep pool while the whiskers find a buried clam',()=>{
  for(const male of [true,false])for(const age of [12,0])for(const id of ['tank','edge','in']){
    const relief=coast(),world=relief.world,tank=id==='tank';
    relief.exhibitAt.fill(1);
    if(tank)relief.tank.fill(2);
    else for(let i=0;i<world.terrain.length;i++){
      const x=i%world.w;
      world.terrain[i]=TERRAIN_IDS.indexOf((id==='edge'?x>12:x<13)?'salt_pool':'salt');
    }
    const rig=rigOf('walrus',male,!age),scene=new THREE.Scene(),render=new AnimalRenderer(scene,relief);
    render.age=()=>age;
    const scale=drawnLength('walrus')/rig.spec.len*(age?1:.45)*(male?1:.84);
    const tx=12.75,x=tx-.598*scale,z=tank?.47*scale+.033:0;
    const a={id:1,x,y:10.25,z,px:x,py:10.25,pz:z,species:'walrus',heading:0,sex:male?'m':'f',sedated:0,
      plan:'forage',tx,ty:10.25,biteHeading:0,act:'enrich',exhibit:1,actUntil:CLAM_TICKS} as Animal;
    const s={state:{tick:0,world,animals:[a],guests:[]},d:{byId:{exhibit:()=>({tank})},propsAt:new Map()}} as unknown as Sim;
    const v=new THREE.Vector3(),m=new THREE.Matrix4();let low=0,hi=0,miss=0;
    for(let i=0;i<CLAM_TICKS;i+=3){
      s.state.tick=i;
      render.sync(s,1,i*.1,.3,307);
      for(const mesh of scene.children){
        if(!(mesh instanceof THREE.InstancedMesh)||!mesh.count)continue;
        const idx=rig.geo.indexOf(mesh.geometry);
        if(idx<0)continue;
        const key=rig.parts[idx].name;
        const points=mesh.geometry.attributes.position;
        mesh.getMatrixAt(0,m);
        if(idx===rig.head){
          const at=rig.parts[idx].at;
          v.set(.998-at[0],-.042-at[1],0).applyMatrix4(m);
          if(i>21&&i<65){hi=Math.max(hi,v.y-soilY(world,a.tx,a.ty,relief));miss=Math.max(miss,Math.abs(v.x-a.tx));}
        }
        for(let k=0;k<points.count;k+=key==='head'?6:17){
          v.fromBufferAttribute(points,k).applyMatrix4(m);
          const floor=soilY(world,v.x,v.z,relief);
          low=Math.min(low,v.y-floor);
        }
      }
    }
    render.dispose();
    assert.ok(low>-.012,id+' dipped '+low);
    assert.ok(hi>.012&&hi<.092,id+' too far from the bed '+hi);
    assert.ok(miss<.007,id+' missed by '+miss);
  }
});
