import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Animal, Sim, SpeciesId, TerrainId, World } from '../src/core/types.ts';
import { TERRAIN_IDS, waterDepth } from '../src/content/index.ts';
import { WATER_DROP, type Relief } from '../src/render/view-relief.ts';
import { AnimalRenderer, drawnLength, rigOf } from '../src/render/animals.ts';
import { BENDS, PlantMotion } from '../src/render/view-plant-motion.ts';
import { crossing, CROSSING_TICKS } from '../src/core/hippos.ts';
import { Bank } from '../src/render/animals-bank.ts';

function land(id:TerrainId): Relief {
  const w=40,h=32,n=w*h;
  return {world:{w,h,terrain:new Uint8Array(n).fill(TERRAIN_IDS.indexOf(id)),path:new Uint8Array(n),
    heights:new Uint8Array((w+1)*(h+1))} as World,
    built:new Int32Array(n),tank:new Uint8Array(n),exhibitAt:new Int32Array(n)};
}
function sample(r: Relief, x:number, species:SpeciesId, growth=1) {
  const b=new Bank(),rig=rigOf(species,true,growth<.6);
  b.sample(r.world,r,x,9.5,0,rig,drawnLength(species)*growth/rig.spec.len,species==='walrus');
  return b;
}
test('shallow steps follow the bed, smaller animals float first, and flippers find the bottom',()=>{
  const r=land('fresh_ford'), floor=WATER_DROP+waterDepth('fresh_ford');
  for(const species of ['tiger','flamingo','capybara','elephant'] as const) {
    const k=sample(r,9,species);
    assert.ok(Math.abs(k.sink-floor)<1e-6,species);
    assert.equal(k.stroke,0);
  }
  r.world.terrain.fill(TERRAIN_IDS.indexOf('fresh'));
  assert.equal(sample(r,9,'elephant').stroke,0);
  assert.ok(sample(r,9,'capybara').stroke>.6);
  assert.ok(sample(r,9,'tiger',.47).stroke>sample(r,9,'tiger').stroke);
  r.world.terrain.fill(TERRAIN_IDS.indexOf('salt_shelf'));
  const walrus=sample(r,9,'walrus');
  assert.ok(walrus.stroke<.27);
  r.world.terrain.fill(TERRAIN_IDS.indexOf('salt_pool'));
  const swimming=sample(r,9,'walrus');
  assert.ok(swimming.sink>walrus.sink && swimming.stroke===1);
});

test('the forefeet and hind feet cross the actual shore independently, without a vertical jump at tile boundaries',()=>{
  const r=land('lawn'), w=r.world;
  for(let i=0;i<w.terrain.length;i++) {
    const x=i%w.w;
    if(x>=8)w.terrain[i]=TERRAIN_IDS.indexOf(x<10?'fresh_ford':'fresh_pool');
  }
  let last=sample(r,7,'tiger'), grip=0;
  for(let x=7.005;x<=11;x+=.005){
    const next=sample(r,x,'tiger');
    assert.ok(Math.abs(next.sink-last.sink)<.008,x+' '+next.sink);
    assert.ok(Math.abs(next.pitch-last.pitch)<.019);
    if(next.fore>.75 && next.hind<.12)grip++;
    last=next;
  }
  assert.ok(grip>5 && last.stroke===1);
});

function walking(species:SpeciesId,id:TerrainId) {
  const r=land(id), scene=new THREE.Scene();
  const a={id:1,species,x:8,y:9,px:8,py:9,z:0,pz:0,heading:0,sex:'m',sedated:0,act:'walk',actUntil:170} as Animal;
  const s={state:{tick:0,world:r.world,animals:[a],guests:[]}} as unknown as Sim;
  const render=new AnimalRenderer(scene,r);
  render.age=()=>30;
  const step=(n:number,dx=.046)=>{
    for(let i=0;i<n;i++) {
      a.px=a.x;a.x+=dx; s.state.tick++;
      render.sync(s,1,s.state.tick*.05,.05,280);
    }
  };
  const get=(name='Animal tracks')=>scene.getObjectByName(name) as THREE.InstancedMesh|undefined;
  return {r,a,s,step,get,render};
}
test('tracks distinguish paws, hooves and toes, pause with the clock and lift when the ground changes',()=>{
  const shapes=new Set<number>();
  for(const [species,id] of [['tiger','sand'],['moose','game_trail'],['zebra','wallow'],['polar_bear','snow'],['flamingo','mud'],['hippo','game_trail'],['black_rhino','sand']] as const){
    const {step,get,r,s,render}=walking(species,id);
    step(72);
    const marks=get();
    assert.ok(marks&&marks.count>=4&&marks.count<48,species);
    const stamp=marks.instanceColor!.array.slice();
    shapes.add(stamp[0]);
    render.sync(s,1,10,.112,280);
    assert.deepEqual(marks.instanceColor!.array,stamp);
    r.world.terrain.fill(TERRAIN_IDS.indexOf('lawn'));
    render.sync(s,1,10,.1,280);
    assert.equal(get(),undefined);
    render.dispose();
  }
  assert.equal(shapes.size,7);
});
test('a wet paw leaves ripples in the ford, a temporary print on dry turf and no lasting simulation edits',()=>{
  const {step,get,r,s,render}=walking('tiger','pasture');
  const w=r.world;
  step(47);
  assert.equal(get(),undefined);
  for(let i=0;i<w.terrain.length;i++) if(i%w.w>=11&&i%w.w<15)w.terrain[i]=TERRAIN_IDS.indexOf('fresh_ford');
  step(65);
  assert.ok(get('Surface ripples')?.count);
  const tiles=w.terrain.slice();
  step(62);
  assert.ok(get()?.count);
  step(155,0);
  assert.equal(get(),undefined);
  assert.equal(get('Surface ripples'),undefined);
  assert.deepEqual(s.state.world.terrain,tiles);
  render.dispose();
});

test('grass bends at planted feet, rises after a pause in travel and leaves distant parks alone',()=>{
  const {render,step,a}=walking('tiger','tall_grass');
  const motion=new PlantMotion(),u=motion.u;
  for(let i=0;i<22;i++){
    step(1);
    render.brushPlants(motion,a.x,a.y,.05,a.id);
    assert.ok(u.uTouchCount.value>=5&&u.uTouchCount.value<=BENDS);
    const b=u.uTouchArea.value;
    assert.ok(b.x<a.x&&b.z>a.x&&b.y<a.y&&b.w>a.y);
    for(const group of [u.uTouch,u.uPress])
      for(const p of group.value)assert.ok(p.toArray().every(Number.isFinite));
  }
  assert.ok(u.uTouch.value[1].x<u.uTouch.value[0].x);
  const n=u.uTouchCount.value;
  render.brushPlants(motion,a.x,a.y,0,a.id);
  assert.equal(u.uTouchCount.value,n);
  render.brushPlants(motion,a.x,a.y,.72,a.id);
  assert.equal(u.uTouchCount.value,n-1);
  render.brushPlants(motion,a.x+8,a.y,0);
  assert.equal(u.uTouchCount.value,0);
  assert.equal(motion.begin(35),false);
  for(let i=0;i<64;i++)motion.push(7,1,7,.5,.5,.5,.5,1);
  assert.equal(u.uTouchCount.value,0);
  assert.ok(motion.begin(110));
  for(let i=0;i<64;i++)motion.push(7,1,7,.5,.5,.5,.5,1);
  assert.equal(u.uTouchCount.value,BENDS);
  render.dispose();
});

test('hippos plant on the bottom, tuck on the bound and blow spray at the surface only once',()=>{
  for(const species of ['hippo','pygmy_hippo'] as const){
    const {r,a,s,step,get,render}=walking(species,'fresh_pool');
    const rig=rigOf(species,true,false),k=drawnLength(species)/rig.spec.len;
    const b=new Bank();
    const support=(t:number)=>{
      b.sample(r.world,r,10,9,0,rig,k,false,crossing(t));
      return b.sink;
    };
    const air=support(0),bottom=support(32);
    assert.equal(b.fore,0);
    assert.equal(b.hind,0);
    assert.ok(Math.abs(bottom-WATER_DROP-waterDepth('fresh_pool'))<1e-6);
    assert.ok(bottom>air+.1&&support(52)<bottom-.05&&support(52)>air);
    assert.ok(support(100)<air);
    a.act='swim';a.plan='riverbed';a.actUntil=CROSSING_TICKS;
    step(39,.031);
    assert.equal(render.framing(s,a).dive,1);
    assert.equal(get(),undefined);
    assert.equal(get('Surface ripples')?.count??0,0);
    step(58,.031);
    const rings=get('Surface ripples');
    assert.ok(rings&&rings.count>=2,species);
    const mat=new THREE.Matrix4();
    const origins=[];
    for(let i=rings.count-2;i<rings.count;i++){
      rings.getMatrixAt(i,mat);
      const p=new THREE.Vector3().setFromMatrixPosition(mat);
      assert.ok(p.x>a.x+.32&&p.x<a.x+1);
      assert.ok(Math.abs(p.y+WATER_DROP)<.026);
      origins.push(p.z);
    }
    assert.ok(origins[0]<a.y&&origins[1]>a.y);
    const before=rings.instanceMatrix.array.slice();
    render.sync(s,1,10,.15,280);
    assert.deepEqual(rings.instanceMatrix.array,before);
    render.dispose();
  }
});
