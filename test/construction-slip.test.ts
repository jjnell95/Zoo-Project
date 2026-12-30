import assert from 'node:assert/strict';
import test from 'node:test';
import { edgeMid,hEdge,idx,vEdge } from '../src/core/grid.ts';
import { price } from '../src/core/money.ts';
import { BUILDINGS,PATHS } from '../src/content/index.ts';
import { doorTile,frontAccess,connected } from '../src/sim/paths.ts';
import { saveSim } from '../src/sim/sim.ts';
import { estimate,reviewOrder,issuePoint } from '../src/ui/work-slip.ts';
import { box,field,build,must,pave,yard } from './fixture-people.ts';
import { desk,withPage } from './fixture-dom.ts';

test('a repeated, partly blocked drag has one exact net charge, two causes and clickable locations',()=>withPage(()=>{
  const s=field(),w=s.state.world,d=desk(s);
  const a=idx(w,13,17);
  build(s,'snack_kiosk',14,17);must(s,{type:'terrain',terrain:'fresh',tiles:[a+3]});
  const cost=3*PATHS.asphalt.cost,cash=s.state.money,raw=saveSim(s);
  const cmd={type:'path' as const,path:'asphalt' as const,tiles:[a,a+1,a+2,a+3,a+4,a+1,a]};
  const preview=s.preview(cmd);
  assert.deepEqual(preview.accepted,[a,a+2,a+4]);
  assert.deepEqual(preview.declined?.map(q=>q.at),[a+1,a+3]);
  assert.match(preview.declined![0].reason,/in the way/);
  assert.match(preview.declined![1].reason,/water/);
  assert.equal(preview.cost,cost);
  assert.equal(saveSim(s),raw);
  d.tools.set({kind:'path',id:'asphalt'});
  d.tools.setOpts({pathMode:'line'});
  d.world.fire('pointerdown',d.point(13.5,17.5));
  const end=d.point(17.5,17.5);
  assert.equal(d.tools.readout.cost,price(cost));
  const g=d.ghost();
  assert(g?.kind==='tiles');
  assert.deepEqual(g.bad,[a+1,a+3]);
  d.world.fire('pointerup',end);
  assert.equal(s.state.money,cash-cost);
  assert.deepEqual([...w.path.slice(a,a+5)].map(Boolean),[true,false,true,false,true]);
  d.root.all('ws-toggle')[0].fire('click');
  const slip=d.root.all('ws-body')[0];
  assert.match(slip.textContent,/3 tiles · 2 blocked/);
  assert.match(slip.textContent,/Net cost/);
  const links=slip.all('ws-locate');
  assert.equal(links.length,2);
  for(const [i,at] of [a+1,a+3].entries()){
    links[i].fire('click');const mark=d.ghost();
    assert(mark?.kind==='tiles');assert.deepEqual(mark.tiles,[at]);
  }
  d.tools.cancel();
  assert(d.tools.undo());assert.equal(s.state.money,cash);
  assert(!w.path.slice(a,a+5).some(Boolean));
  assert(d.tools.redo());assert.equal(s.state.money,cash-cost);
}));

test('a supported side entrance beats a fenced or isolated middle, and warns again on disconnection',()=>{
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  const side=idx(w,x,y-7),middle=side+1,edge=vEdge(w,x+1,y-7);
  pave(s,x,y-7,1,8);pave(s,x+1,y-7,1,1);
  must(s,{type:'barrier',edges:[edge],barrier:'chain_link'});
  const site={x,y:y-9,def:'cafeteria' as const,rot:0 as const};
  assert(!connected(s,middle));
  assert.equal(doorTile(s,site),side);
  assert(frontAccess(s,site).open);
  const b=build(s,site.def,site.x,site.y);
  assert.equal(doorTile(s,b),side);
  must(s,{type:'path',path:null,tiles:[side+w.w*2]});
  assert.match(frontAccess(s,b).reason,/cannot reach/);
  assert(s.undo().ok);assert(frontAccess(s,b).open);
  must(s,{type:'barrier',edges:[hEdge(w,x,y-7),hEdge(w,x+1,y-7)],barrier:'chain_link'});
  assert.equal(doorTile(s,b),-1);
  assert.match(frontAccess(s,b).reason,/fence/i);
  assert(s.undo().ok);assert(frontAccess(s,b).open);
});

test('separate the replacement cost, grading, clearing and old building credit through running undo and redo',()=>{
  const s=field(),w=s.state.world,b=build(s,'snack_kiosk',13,14);
  must(s,{type:'sculpt',op:'raise',tiles:[idx(w,19,15)]});
  must(s,{type:'prop',items:[{def:'boulder',x:20.5,y:15.5}]});
  const cmd={type:'building' as const,def:b.def,x:20,y:15,rot:0 as const,from:b.id};
  const q=s.preview(cmd),parts=estimate(q);
  assert(q.ok&&parts.grading>0);
  assert.equal(parts.cleared,1);assert.equal(parts.move,BUILDINGS[b.def].cost);
  assert.equal(parts.build,0);assert.equal(parts.refund,parts.move*.5);
  assert.equal(q.cost,parts.move-parts.refund+parts.grading);
  const balance=s.state.money;
  const done=must(s,cmd);
  assert.deepEqual(estimate(done),parts);
  assert.equal(s.state.money,balance-parts.net);
  for(let i=0;i<85;i++)s.step();
  const advanced=s.state.money;
  assert(s.undo().ok);assert.equal(s.state.tick,85);
  assert.equal(s.state.money,Math.round((advanced+parts.net)*100)/100);
  assert.equal(s.d.byId.building(b.id)?.x,13);
  assert(s.redo().ok);assert.equal(s.state.tick,85);assert.equal(s.state.money,advanced);
});

test('ordinary ground needs no visitor path at a keeper gate, a building obstruction names the actual edge',()=>{
  const s=field(),w=s.state.world,e=yard(s,10,10,7,8,'chain_link');
  const clear=hEdge(w,11,10),blocked=hEdge(w,14,10);
  must(s,{type:'moveGate',exhibit:e.id,edge:clear});
  assert(!w.path[idx(w,11,9)]);
  const shop=build(s,'snack_kiosk',14,9);
  const cmd={type:'moveGate' as const,exhibit:e.id,edge:blocked};
  const raw=saveSim(s),v=s.apply(cmd);
  assert(!v.ok);assert.match(v.reason!,/blocks the service gate/);
  const review=reviewOrder(cmd,v,'Gate',false)!;
  assert.deepEqual(issuePoint(w,review.edge,review.rejected[0].at),edgeMid(w,blocked));
  assert.equal(saveSim(s),raw);
  assert.equal(e.gate,clear);
  must(s,{type:'removeBuilding',id:shop.id});
  must(s,cmd);assert.equal(e.gate,blocked);
});

test('a physical stroke canceled by Escape, the other button or a lost pointer cannot commit on release',()=>withPage(()=>{
  for(const via of ['escape','button','cancel']){
    const s=field(),d=desk(s),before=saveSim(s);
    d.tools.set({kind:'terrain',id:'sand'});d.tools.setOpts({brush:1});
    d.world.fire('pointerdown',d.point(14.5,14.5));
    const end=d.point(22.5,17.5);
    assert(d.tools.readout.ready);
    if(via==='button')d.world.fire('pointermove',{...end,buttons:3});
    else if(via==='cancel')d.world.fire('pointercancel',end);
    else assert(d.tools.cancel());
    d.world.fire('pointerup',end);
    assert.equal(saveSim(s),before,via);
  }
}));

test('the sculpt preview includes every slope tile moved outside the drag and the exact post-build heights',()=>withPage(()=>{
  const s=field(),d=desk(s),w=s.state.world;
  d.tools.set({kind:'sculpt',op:'raise'});d.tools.setOpts({dig:1});
  for(let i=0;i<4;i++){
    const start=d.point(20.5,20.5);
    d.world.fire('pointerdown',start);
    const end=d.point(23.5,20.5);
    const before=w.heights.slice(),proposal=d.ghost();
    assert(proposal?.kind==='habitat'&&proposal.heights);
    const expected=proposal.heights.slice(),charge=d.tools.readout.cost,balance=s.state.money;
    d.world.fire('pointerup',end);
    assert.deepEqual(w.heights,expected);
    assert.equal(charge,price(balance-s.state.money));
    assert.notDeepEqual(w.heights,before);
    if(i===3)assert(proposal.tiles.length>box(s,20,20,4,1).length);
  }
}));
