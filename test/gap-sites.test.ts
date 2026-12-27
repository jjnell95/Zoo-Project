import assert from 'node:assert/strict';
import test from 'node:test';
import { build, field, must, pave, yard } from './fixture-people.ts';
import { idx,vEdge } from '../src/core/grid.ts';
import { SPECIES } from '../src/content/index.ts';
import { groupSize,validGroups } from '../src/sim/adoption.ts';
import { adultGroup,checkGap,gapChoices,filtration } from '../src/sim/gap-choices.ts';
import { gapSites } from '../src/sim/gap-sites.ts';
import { newEnclosure,spaceForGroup } from '../src/sim/habitat-print.ts';
import { parkGrid } from '../src/sim/park-footprint.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';

function avenue(tank=false){
  const s=field({freeBuild:true});
  const fence=tank?'tank_glass':'steel_mesh';
  const left=yard(s,10,14,10,10,fence),right=yard(s,27,14,10,10,fence);
  pave(s,10,24,27,1);
  const {x,y}=s.state.entrance;
  pave(s,x,24,1,y-23);
  const w=s.state.world,center={x:23.5,y:19};
  const p=newEnclosure(s,'zebra');
  const grid=parkGrid(s,p,center,left.id,undefined,true);
  const from=grid.index(idx(w,20,14)),to=grid.index(idx(w,26,23));
  grid.d.tiles=grid.box(to,from,false);
  assert.deepEqual(grid.d.tiles,grid.box(from,to,false));
  const draft=grid.design({clear:false,filter:false,walk:false});
  assert.ok(typeof draft!=='string');
  return {s,w,grid,p,draft,left,right,center};
}

test('a full gap starts at the path and ends with the two fences, including all the usable land',()=>{
  const {s,left,right,draft,grid,center}=avenue();
  const before=saveSim(s);
  const [found]=gapSites(s,center,left.id);
  const {x,y,w,h,home,linked,shared,frontage,near}=found;
  assert.deepEqual([x,y,w,h,home,linked,shared,frontage,near],[20,14,7,10,'land',true,20,7,true]);
  assert.equal(grid.neighbors(),'land');
  const options=gapChoices(s,70,'land');
  const herd=options.find(q=>q.id==='zebra')!;
  assert.deepEqual([herd.min,herd.max,herd.count],[3,7,3]);
  assert.equal(typeof checkGap(s,draft,herd,8),'string');
  const site=checkGap(s,draft,herd,7);
  assert.ok(typeof site!=='string',String(site));
  assert.deepEqual([site.fit.area,site.fit.need,site.fit.site.windows,site.fit.site.reuse.length],[70,66,7,20]);
  assert.equal(site.care.score,100);
  assert.equal(saveSim(s),before);
  must(s,site.fit.site.cmd);
  const reopened=loadSim(saveSim(s));
  for(const e of [left,right])assert.equal(reopened.d.byId.exhibit(e.id)!.tiles.length,100);
  const ex=reopened.state.exhibits.find(e=>e.intended==='zebra')!;
  assert.equal(groupSize(ex.groups!.zebra!),7);
  must(reopened,{type:'adoptPlans',exhibits:[{id:ex.id}]});
  assert.equal(reopened.d.animalsIn(ex.id).length,7);
  assert.ok(s.undo().ok);
  assert.equal(s.state.exhibits.length,2);
});

test('the same location can be surveyed from a dry draft in an aquarium and only recommends swimmers',()=>{
  const {s,grid,draft,center,left}=avenue(true);
  const [g]=gapSites(s,center,left.id);
  assert.equal(grid.neighbors(),'tank');assert.equal(g.home,'tank');
  const options=gapChoices(s,70,'tank');
  assert.ok(options.length>20&&options.every(q=>q.tank&&!q.shore));
  assert.ok(options.some(q=>q.id==='walrus'));
  const fish=options.find(q=>q.id==='clownfish')!;
  const result=checkGap(s,draft,fish);
  assert.ok(typeof result!=='string',String(result));
  must(s,result.fit.site.cmd);
  const ex=s.state.exhibits.find(e=>e.intended==='clownfish')!;
  assert.equal(ex.tank,true);assert.equal(ex.salinity,'salt');
  assert.equal(ex.tiles.length,70);
});

test('a protected gate and a tree both break the rectangle, only the tree may be cleared',()=>{
  const {s,left,center,w}=avenue();
  const tree=idx(w,23,20);
  must(s,{type:'prop',items:[{def:'oak',x:23.5,y:20.5}]});
  const [preserve]=gapSites(s,center,left.id);
  assert.equal(preserve.h,3);
  const [clear]=gapSites(s,center,left.id,true);
  assert.equal(clear.h,10);assert.equal(clear.plants,1);
  must(s,{type:'moveGate',edge:vEdge(w,20,18),exhibit:left.id});
  const [short]=gapSites(s,center,left.id,true);
  assert.equal(short.h,5);assert.equal(short.y,19);
  assert.equal(s.d.propsAt.get(tree)!.length,1);
});

test('capacity never exceeds the species limit or the adult space forecast',()=>{
  const s=field({freeBuild:true});
  for(const n of [10,24,31,70,140,480,784]){
    const seen=gapChoices(s,n);
    for(const q of seen){
      const sp=SPECIES[q.id];
      assert.ok(q.count>=q.min&&q.count<=q.max&&q.max<=sp.groupMax);
      assert.equal(q.need,spaceForGroup(q.id,[],adultGroup(q.id,q.count)));
      const largest=adultGroup(q.id,q.max);
      assert.ok(validGroups(largest,[q.id]),q.id);
      assert.ok(spaceForGroup(q.id,[],largest)<=n);
      assert.ok(q.max===sp.groupMax||spaceForGroup(q.id,[],adultGroup(q.id,q.max+1))>n);
    }
  }
});

test('two aquariums can rely on one working filter without giving up extra space',()=>{
  const {s,draft}=avenue(true);
  const option=gapChoices(s,70,'tank').find(q=>q.id==='clownfish')!;
  const alone=checkGap(s,draft,option);
  assert.ok(typeof alone!=='string',String(alone));
  assert.equal(filtration(s,alone.fit.site),'Included');
  assert.ok(alone.choice.plan.filter);
  const plant=build(s,'filtration_plant',17,12);
  const served=checkGap(s,draft,option);
  assert.ok(typeof served!=='string',String(served));
  assert.equal(filtration(s,served.fit.site),'Existing filter in reach');
  assert.equal(served.choice.plan.filter,false);
  assert.equal(served.fit.site.preview.h+1,alone.fit.site.preview.h);
  plant.open=false;
  assert.equal(filtration(s,served.fit.site),'Add a filter nearby');
});

test('a retaining wall lets a dry exhibit or an aquarium fill the whole gap between two unlike rooms',()=>{
  const s=field({freeBuild:true}),w=s.state.world,center={x:23.5,y:19};
  const left=yard(s,10,14,10,10,'steel_mesh'),right=yard(s,27,14,10,10,'tank_glass');
  pave(s,10,24,27,1);
  const {x,y}=s.state.entrance;pave(s,x,24,1,y-23);
  assert.ok(!gapSites(s,center,left.id).some(q=>q.x===20&&q.y===14&&q.w===7&&q.h===10));
  const [space]=gapSites(s,center,left.id,false,true);
  assert.deepEqual([space.x,space.y,space.w,space.h,space.home,space.shared],[20,14,7,10,'either',20]);
  const grid=parkGrid(s,newEnclosure(s,'zebra'),center,left.id,undefined,true,'basalt_wall');
  grid.d.tiles=grid.box(grid.index(idx(w,20,14)),grid.index(idx(w,26,23)),false);
  assert.equal(grid.neighbors(),'either');
  const draft=grid.design({clear:false,filter:false,walk:false});
  assert.ok(typeof draft!=='string');
  for(const id of ['zebra','clownfish'] as const){
    const q=gapChoices(s,70).find(q=>q.id===id)!;
    const candidate=checkGap(s,draft,q);
    assert.ok(typeof candidate!=='string',String(candidate));
    const before=saveSim(s),{fit}=candidate;
    assert.equal(fit.site.retaining,10);
    assert.equal(fit.site.reuse.length,10);
    assert.equal(fit.site.windows,7);
    must(s,fit.site.cmd);
    for(const park of [s,loadSim(saveSim(s))]){
      assert.equal(park.d.byId.exhibit(left.id)!.tank,false);
      assert.equal(park.d.byId.exhibit(right.id)!.tank,true);
      const home=park.state.exhibits.find(e=>e.intended===id)!;
      assert.equal(home.tank,id==='clownfish');
      assert.equal(home.tiles.length,70);
    }
    assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  }
});
