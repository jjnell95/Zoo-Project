import test from 'node:test';
import pond from '../src/content/millpond.zoo.txt';
import { openStore } from '../src/saves.ts';
import assert from 'node:assert/strict';
import { edgeTiles, idx, tx, ty } from '../src/core/grid.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { roomTiles, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { newRow, rowHabitat } from '../src/sim/exhibit-row.ts';
import { hasFilter } from '../src/sim/exhibits.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { alongPaths, districtPlan, pathAreas } from '../src/sim/path-district.ts';
import { entranceTile, viewSpots, connected } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { terrainIndex } from '../src/sim/world.ts';
import { build, field, must, pave } from './fixture-people.ts';

const four=['zebra','lion','archerfish','clownfish'] as const;
const small={x:22,y:12,w:15,h:12},big={x:17,y:10,w:24,h:18};
const avenue=()=>{
  const s=field();
  pave(s,28,5,1,s.state.entrance.y-4);
  return s;
};
function collection(s:Sim,...ids:SpeciesId[]){
  const row=newRow(rowHabitat(s,ids[0]));
  for(const id of ids.slice(1))row.plots.push({design:rowHabitat(s,id),side:0});
  row.bank='root_wall';
  return row;
}

test('fill a whole avenue beside an occupied path with two land habitats, two tanks and one shared filter',()=>{
  const s=avenue(),w=s.state.world,row=collection(s,...four);
  const bench=build(s,'bench',28,16);
  const saved=saveSim(s),draft=structuredClone(row),paths=w.path.slice();
  const result=alongPaths(s,row,small,{mode:'fill',sharedFilters:true});
  const site=result.sites[0];
  assert.ok(site,result.problem);
  assert.deepEqual(row,draft);
  assert.equal(saveSim(s),saved);
  assert.equal(site.approach.at(-1),entranceTile(s));
  assert.equal(site.used,166);
  assert.equal(site.services,2);
  assert.equal(site.paths,12);
  assert.ok(site.panels>=12);
  assert.ok(site.cmd.print.path.every(p=>!p));
  const preview=districtPlan(s,site);
  assert.ok(soundPrint(preview));
  assert.ok(preview.path.filter(Boolean).length>=12);
  const code=readPrintCode(printCode(turnPrint(preview,3,true)));
  assert.ok(typeof code!=='string',String(code));
  const blank=field();
  must(blank,{type:'stamp',x:10,y:12,rot:0,print:code});
  assert.equal(blank.state.exhibits.length,4);
  assert.equal(must(s,site.cmd).cost,site.price);
  assert.equal(s.state.exhibits.length,4);
  assert.deepEqual(s.state.world.path,paths);
  assert.equal(s.d.buildingAt[idx(w,28,16)],bench.id);
  const {x,y,print}=site.cmd;
  for(const [i,r] of print.rooms.entries()){
    const id=s.d.exhibitAt[idx(w,x+tx(print,r.at),y+ty(print,r.at))],e=s.d.byId.exhibit(id)!;
    assert.equal(e.intended,four[i]);
    assert.equal(e.tiles.length,site.homes[i].tiles);
    assert.ok(e.tiles.length>=site.homes[i].need);
    assert.ok(edgeTiles(w,e.gate).some(t=>!s.d.exhibitAt[t]));
    assert.ok(viewSpots(s,e.id).some(t=>connected(s,t)));
    if(e.tank)assert.ok(hasFilter(s,e)&&site.homes[i].filtered);
  }
  const done=saveSim(s);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),saved);
  assert.ok(s.redo().ok);
  assert.equal(saveSim(s),done);
  assert.equal(saveSim(loadSim(done)),done);
});

test('an existing filter can serve several plans only while it is running',()=>{
  const s=avenue(),row=collection(s,...four);
  const filter=build(s,'filtration_plant',25,24);
  for(const running of [true,false]){
    filter.open=running;
    const a=alongPaths(s,row,small,{mode:'compact',sharedFilters:true}).sites[0];
    assert.ok(a);
    assert.equal(a.services,running?0:2);
    assert.equal(a.homes.filter(h=>h.filtered).length,2);
    const b=alongPaths(s,row,small,{mode:'compact'}).sites[0];
    assert.equal(b.services,4);
  }
});

test('a junction can serve seven individual habitats without thin tails or any new paving',()=>{
  const s=avenue();
  pave(s,12,18,16,1);pave(s,36,11,1,8);pave(s,28,19,9,1);
  const row=collection(s,...four,'mallard','penguin','walrus');
  const result=alongPaths(s,row,big,{mode:'fill',sharedFilters:true});
  const site=result.sites[0];
  assert.ok(site,result.problem);
  assert.ok(site.homes.every(h=>h.tiles>=h.need&&h.fit>=95));
  assert.ok(site.frontage.every(v=>v>0));
  assert.ok(site.used>=result.available*.94);
  const p=site.cmd.print;
  for(const r of p.rooms){
    const home=new Set(roomTiles(p,r));
    for(const t of home)assert.ok([-1,1].some(dx=>tx(p,t)+dx>=0&&tx(p,t)+dx<p.w&&home.has(t+dx)&&
      [-p.w,p.w].some(dy=>home.has(t+dy)&&home.has(t+dy+dx))));
  }
  const before=s.state.world.path.slice();
  must(s,site.cmd);
  assert.deepEqual(s.state.world.path,before);
  assert.equal(s.state.exhibits.length,7);
  for(const e of s.state.exhibits){
    assert.ok(viewSpots(s,e.id).some(t=>connected(s,t)));
    assert.ok(e.gate>=0);
    if(e.tank)assert.ok(hasFilter(s,e));
  }
});

test('pinned paint stays with the design, even when the neighbours grow',()=>{
  const s=avenue(),row=collection(s,'zebra','lion');
  const first=row.plots[0],p=first.design;
  const tiles=new Uint8Array(p.width*p.depth);
  tiles[p.width+1]=terrainIndex('game_trail')+1;
  p.paint={w:p.width,h:p.depth,tiles};first.mirror=true;
  const area={x:14,y:10,w:27,h:20};
  const keep=structuredClone(row),site=alongPaths(s,row,area,{mode:'fill'}).sites[0];
  assert.ok(site);
  assert.deepEqual(row,keep);
  assert.equal(site.homes[0].tiles,habitatPrint(s,p)!.area);
  assert.ok(site.homes[0].fixed);
  assert.ok(!site.homes[1].fixed);
  const draft=site.cmd.print;
  assert.ok(roomTiles(draft,draft.rooms[0]).some(t=>draft.soil[t]==='game_trail'));
  must(s,site.cmd);
  assert.equal(s.state.exhibits.length,2);
});

test('the survey stays on owned land, reports shortfalls and keeps clearing optional',()=>{
  const s=avenue(),row=collection(s,...four);
  const state=saveSim(s);
  const picks=pathAreas(s,row,{x:28,y:22});
  assert.ok(picks.length>1);
  for(const area of picks)assert.ok(area.x>=0&&area.y>=0&&area.x+area.w<=56&&area.y+area.h<=56);
  const options={mode:'compact' as const,sharedFilters:true};
  assert.ok(alongPaths(s,row,picks[0],options).sites.length);
  assert.match(alongPaths(s,row,{x:26,y:14,w:5,h:5},options).problem!,/more open tiles/);
  assert.match(alongPaths(s,row,{x:4,y:8,w:14,h:12},options).problem!,/path/);
  assert.match(alongPaths(s,row,{x:4,y:8,w:41,h:30},options).problem!,/40/);
  assert.equal(saveSim(s),state);
  must(s,{type:'prop',items:[{def:'acacia',x:29.5,y:14.5}]});
  const planted=saveSim(s);
  const proposed=alongPaths(s,row,small,{...options,mode:'fill'}).sites[0];
  if(proposed)assert.equal(proposed.clearing,0);
  const second=alongPaths(s,row,small,{...options,mode:'fill',clear:true}).sites[0];
  assert.equal(second.clearing,1);
  assert.equal(saveSim(s),planted);
  must(s,second.cmd);
  assert.ok(!s.state.props.some(p=>p.def==='acacia'&&p.x===29.5&&p.y===14.5));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),planted);
});

test('pins allocate a tile to its exact group, preserving the original editable designs',()=>{
  const s=avenue();
  pave(s,12,18,16,1);pave(s,36,11,1,8);pave(s,28,19,9,1);
  const w=s.state.world,row=collection(s,...four,'mallard','penguin','walrus');
  const anchors=new Map([[6,idx(w,27,14)]]);
  const saved=saveSim(s),original=structuredClone(row);
  const options={mode:'fill' as const,sharedFilters:true,anchors};
  const results=alongPaths(s,row,big,options);
  assert.ok(results.sites.length>1);
  for(const {cmd} of results.sites){
    const p=cmd.print;
    assert.ok(roomTiles(p,p.rooms[6]).includes(idx(p,27-cmd.x,14-cmd.y)));
  }
  anchors.set(0,idx(w,27,14));
  assert.match(alongPaths(s,row,big,options).problem!,/different tile/);
  anchors.set(0,idx(w,28,16));
  assert.match(alongPaths(s,row,big,options).problem!,/open land/);
  anchors.set(0,idx(w,10,25));
  assert.match(alongPaths(s,row,big,options).problem!,/into the marked area/);
  anchors.set(0,idx(w,27,22));
  const pinned=alongPaths(s,row,big,options);
  assert.ok(pinned.sites.length,pinned.problem);
  assert.equal(saveSim(s),saved);
  assert.deepEqual(row,original);
  const site=pinned.sites[0];
  must(s,site.cmd);
  for(const [i,t] of anchors)assert.equal(s.d.byId.exhibit(s.d.exhibitAt[t])?.intended,row.plots[i].design.species);
});

test('a mature park still has space in the stepped pockets between existing habitats',async()=>{
  const s=loadSim(await openStore().unpack(pond)),n=s.state.exhibits.length;
  const row=collection(s,'mallard','shoveler','nene');
  const plots=pathAreas(s,row,s.state.entrance,true,{w:40,h:40});
  const before=saveSim(s),paths=s.state.world.path.slice();
  const options={mode:'compact' as const,clear:true};
  const site=plots.flatMap(area=>alongPaths(s,row,area,options).sites).find(v=>v.frontage.every(Boolean));
  assert.ok(site);
  assert.ok(site.clearing>0);
  assert.equal(saveSim(s),before);
  const old=s.state.exhibits.map(e=>[e.id,e.tiles.length]);
  must(s,site.cmd);
  assert.equal(s.state.exhibits.length,n+3);
  for(const [id,area] of old)assert.equal(s.d.byId.exhibit(id)?.tiles.length,area);
  assert.deepEqual(s.state.world.path,paths);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});

test('ten groups can share a network of paths compactly or grow across every block',()=>{
  const s=avenue();
  for(const y of [15,28,41])pave(s,6,y,44,1);
  const row=collection(s,'mallard','walrus','clownfish','archerfish','penguin','zebra','lion','beaver','giraffe','capybara');
  const box={x:8,y:8,w:40,h:40};
  const compact=alongPaths(s,row,box,{mode:'compact',sharedFilters:true}).sites[0];
  assert.ok(compact&&compact.used<390);
  assert.ok(compact.frontage.every(Boolean));
  for(const q of row.plots){
    const plan=habitatPrint(s,{...q.design,walk:'none',filter:false})!;
    const required=plan.print.stands.map(b=>b.def);
    const r=compact.cmd.print.rooms[row.plots.indexOf(q)];
    const home=new Set(roomTiles(compact.cmd.print,r));
    for(const stand of compact.cmd.print.stands){
      const at=idx(compact.cmd.print,stand.x,stand.y);
      if(!home.has(at))continue;
      const item=required.indexOf(stand.def);
      if(item>=0)required.splice(item,1);
    }
    assert.deepEqual(required,[]);
  }
  const full=alongPaths(s,row,box,{mode:'fill',sharedFilters:true});
  const plan=full.sites[0];
  assert.ok(plan,full.problem);
  assert.ok(plan.used>=full.available*.93);
  assert.ok(plan.frontage.every(Boolean));
  assert.ok(plan.homes.every(q=>q.tiles>=q.need));
  const before=s.state.world.path.slice();
  must(s,plan.cmd);
  assert.equal(s.state.exhibits.length,10);
  assert.deepEqual(s.state.world.path,before);
  for(const e of s.state.exhibits){
    assert.ok(e.gate>=0);
    if(e.tank)assert.ok(hasFilter(s,e));
  }
});
