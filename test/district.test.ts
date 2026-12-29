import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState } from '../src/core/types.ts';
import type { DistrictOrder,Plan } from '../src/core/district.ts';
import { REDWOOD_STYLE,STYLES } from '../src/content/architecture.ts';
import { PATH_IDS } from '../src/content/ids.ts';
import { doorTile } from '../src/sim/paths.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { seeDistrict,linkedTo,validDistricts } from '../src/sim/district.ts';
import { expandZoo,expansionOffset } from '../src/sim/expand.ts';
import { makePlan } from '../src/sim/remix.ts';
import { pavingMap } from '../src/render/district-paving.ts';
import { box,build,field,must,pave,smallZoo } from './fixture-people.ts';

const order=(plan:Plan|null,id=0):DistrictOrder=>({type:'district',id,plan});
function court(){
  const s=field(),z=s.state;
  pave(s,18,26,14,2);
  const cafe=build(s,'coffee',20,25),wc=build(s,'restroom',23,25),hide=build(s,'cedar_hide',27,25);
  const lamp=build(s,'lamp',21,27),bench=build(s,'bench',22,27),sign=build(s,'exhibit_sign',24,27);
  must(s,{type:'signWords',building:sign.id,words:'Listen for the elk'});
  must(s,{type:'renovate',building:cafe.id,coat:['grape','rose'],facade:{...STYLES[0].facade,sign:'The Bent Bough'}});
  const p:Plan={name:'Elk garden',buildings:[cafe,wc,hide,lamp,bench,sign].map(b=>b.id),held:[bench.id],style:REDWOOD_STYLE,
    paving:'mixed',paths:box(s,18,26,14,2),garden:{name:'Ferns',ids:['sword_fern','redwood'],width:5,density:'natural',layout:'layered',blend:{v:1,breadth:150,weights:{redwood:2}}}};
  return {s,z,cafe,wc,hide,lamp,bench,sign,p};
}
test('preview, link, retune and undo are exact. Sign lettering and local decisions stay put',()=>{
  const {s,z,cafe,bench,sign,lamp,p}=court();
  const before=saveSim(s),initial=z.money,rand=z.rng,door=doorTile(s,cafe);
  const q=seeDistrict(z,order(p));
  assert(q.ok);assert.equal(q.added.length,6);assert.equal(q.changes.length,5);
  assert(!q.changes.some(c=>c.id===bench.id));
  assert.equal(s.preview(order(p)).cost,0);
  assert(saveSim(s)===before);
  must(s,order(p));
  assert.equal(cafe.facade!.walls,'cedar');assert.equal(cafe.facade!.sign,'The Bent Bough');
  assert.equal(sign.words,'Listen for the elk');
  assert.deepEqual(lamp.paint,['fir','honey']);assert.equal(bench.paint,undefined);
  assert.equal(z.money,initial);assert.equal(z.rng,rand);assert.equal(doorTile(s,cafe),door);
  const after=saveSim(s);
  assert(s.undo().ok);assert(saveSim(s)===before);assert(s.redo().ok);
  assert(saveSim(s)===after);
  const id=linkedTo(z,cafe.id)!.id;
  must(s,{type:'paint',building:lamp.id,coat:['storm','snow']});
  let d=z.districts![0];assert(d.held.includes(lamp.id));
  // Only the lettering changes.
  must(s,{type:'renovate',building:cafe.id,facade:{...cafe.facade!,sign:'Terrace'},coat:cafe.paint!});
  d=z.districts![0];assert(!d.held.includes(cafe.id));
  must(s,order({...d,style:STYLES[1]},id));
  assert.deepEqual(lamp.paint,['storm','snow']);assert.deepEqual(cafe.paint,STYLES[1].paint);
  assert.equal(cafe.facade!.sign,'Terrace');assert.equal(cafe.facade!.roof,'hip');
  const reload=loadSim(saveSim(s));
  assert.deepEqual(reload.state.districts,z.districts);
  const copy=makePlan(reload,{name:'Holiday',staff:true,animals:false});
  assert.deepEqual(copy.state.districts,z.districts);
  assert(validDistricts(copy.state));
  must(s,order({...z.districts![0],held:[]},id));
  assert.deepEqual(lamp.paint,STYLES[1].paint);
  assert.deepEqual(bench.paint,STYLES[1].paint);
  must(s,order(null,id));
  assert(!z.districts);assert(!pavingMap(z));assert.deepEqual(cafe.paint,STYLES[1].paint);
  assert(s.undo().ok);assert(validDistricts(z));assert.equal(linkedTo(z,cafe.id)?.id,id);
});
test('a paving finish leaves the path network, path cost and simulation unchanged over two weeks',()=>{
  const s=smallZoo({staff:true}),z=s.state;
  const path=box(s,z.entrance.x-1,z.entrance.y-18,3,8);
  must(s,{type:'path',tiles:[path[0]],path:'boardwalk'});
  const base=loadSim(saveSim(s));
  const p:Plan={name:'Meadow',buildings:z.buildings.filter(b=>['bench','bin','snack_kiosk','restroom'].includes(b.def)).map(b=>b.id),
    held:[],style:REDWOOD_STYLE,paving:'mixed',paths:path};
  assert(p.buildings.length>4);must(s,order(p));
  const surfaces=pavingMap(z)!;
  assert.equal(PATH_IDS[surfaces[path[0]]-1],'hardwood');
  assert.equal(PATH_IDS[surfaces[path[1]]-1],'limestone');
  assert.deepEqual(z.world.path,base.state.world.path);
  const neutral=(z:GameState)=>{
    const {districts,buildings,...rest}=z;
    return {...rest,buildings:buildings.map(({paint,facade,...b})=>b)};
  };
  const loaded=loadSim(saveSim(s));
  for(let i=0;i<280;i++){s.step();base.step();loaded.step();}
  assert(saveSim(loaded)===saveSim(s));
  const plain=loadSim(saveSim(base));
  assert.deepEqual(neutral(loaded.state),neutral(plain.state));
});
test('shift carries membership, repainting a path removes its finish and demolition forgets old IDs',()=>{
  const {s,z,p,cafe}=court();must(s,order(p));
  const old=saveSim(s);
  must(s,{type:'shift',from:{x:18,y:24,w:14,h:4},x:11,y:7,part:'all',rot:1,flip:true});
  const d=linkedTo(z,z.buildings.find(b=>b.def==="coffee")!.id)!;
  assert.equal(d.paths.length,p.paths.length);assert(d.paths.every(t=>z.world.path[t]&&!p.paths.includes(t)));
  assert(validDistricts(z));assert.equal(loadSim(saveSim(s)).state.districts![0].paths.length,28);
  assert(s.undo().ok);assert(saveSim(s)===old);
  must(s,{type:'path',tiles:[p.paths[0]],path:'concrete'});
  assert(!z.districts![0].paths.includes(p.paths[0]));
  must(s,{type:'removeBuilding',id:cafe.id});
  assert(!linkedTo(z,cafe.id));assert(validDistricts(z));
  assert(s.undo().ok);assert(linkedTo(z,cafe.id));assert(s.undo().ok);assert(saveSim(s)===old);
});
test('expansion preserves every link at the translated coordinates and leaves the source untouched',()=>{
  const {s,z,p}=court();must(s,order(p));
  const before=saveSim(s),n=64,{dx,dy}=expansionOffset(56,n);
  const shifted=expandZoo(s,n,'redwoods');
  assert(saveSim(s)===before);
  const after=shifted.state.districts![0];
  assert.deepEqual(after.buildings,p.buildings);assert.deepEqual(after.held,p.held);
  assert.deepEqual(after.paths,p.paths.map(t=>(Math.floor(t/56)+dy)*n+t%56+dx));
  assert(validDistricts(shifted.state));
  assert.equal(pavingMap(shifted.state)?.filter(Boolean).length,p.paths.length);
});
test('reject overlapping districts, stale selections and malformed save links with no partial repaint',()=>{
  const {s,z,p}=court();must(s,order(p));
  const before=saveSim(s);
  for(const q of [p,{...p,name:'Neighbor'},{...p,buildings:[235838292]},{...p,paths:[-1]},{...p,held:[571917]},
    {...p,style:{...p.style,facade:{...p.style.facade,sign:'Lost lettering'}}}]){
    assert.equal(s.apply(order(q)).ok,false);assert(saveSim(s)===before);
  }
  z.districts![0].paths.push(0);
  assert.throws(()=>loadSim(saveSim(s)),/invalid linked district/);
});
