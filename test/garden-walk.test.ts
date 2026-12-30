import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS, EDGING_IDS, PROPS } from '../src/content/index.ts';
import { walks, type WalkStyle } from '../src/core/garden-walk.ts';
import { idx, tx, ty } from '../src/core/grid.ts';
import { binRange, canFor } from '../src/sim/bin-reach.ts';
import { combineSections, plantingTile, walkBill, walkOptions, walkProposal } from '../src/sim/garden-walk.ts';
import { fromGate } from '../src/sim/guest-reach.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { entranceTile, viewSpotInfo } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, must, pave, smallZoo, build } from './fixture-people.ts';

function route(style:WalkStyle='blossom'){
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  pave(s,x,y-34,1,35);
  const end=idx(w,x,y-34),r=visitorReport(s),opt={...walkOptions,style};
  const p=walkProposal(s,r,end,opt);
  return {s,w,end,r,opt,p,cmd:combineSections(style,p.sections,new Set())};
}

test('each promenade is one reversible purchase with a real drinking fountain, bins and rest stops',()=>{
  for(const style of Object.keys(walks) as WalkStyle[]){
    const {s,w,r,p,cmd}=route(style),before=saveSim(s),money=s.state.money;
    assert.equal(p.steps,34);
    assert(!cmd.borders.includes(entranceTile(s)));
    const {quote,plants,upkeep}=walkBill(s,cmd);
    assert(quote?.ok,quote?.reason);
    assert(plants.some(q=>q.def===walks[style].tree));
    assert.equal(saveSim(s),before);
    assert.equal(upkeep,cmd.stops.reduce((n,q)=>n+BUILDINGS[q.def].upkeep,0));
    const o=must(s,cmd);
    assert.equal(money-s.state.money,quote.cost);
    assert.equal(o.cost,quote.cost);
    assert.equal(o.created?.length,cmd.stops.length+plants.length);
    assert(cmd.borders.every(t=>EDGING_IDS[w.edging![t]-1]===walks[style].border));
    const after=visitorReport(s);
    assert.deepEqual(after.paths,r.paths);
    assert(after.service.thirst.covered>r.service.thirst.covered);
    assert(after.service.energy.covered>r.service.energy.covered);
    const can=cmd.stops.find(q=>q.def==='bin')!;
    assert(can);
    assert([...binRange(s,can.at).keys()].every(t=>canFor(s,t)));
    const saved=saveSim(s);
    assert.equal(saveSim(loadSim(saved)),saved);
    assert(s.undo().ok);
    assert.equal(s.state.money,money);
    assert(!cmd.borders.some(t=>w.edging![t]));
    assert(!canFor(s,can.at));
    assert(!cmd.beds.some(q=>s.d.propsAt.get(plantingTile(s,q))?.length));
    assert.equal(s.redo().cost,quote.cost);
    assert(canFor(s,can.at));
    assert.equal(s.state.money,money-quote.cost);
  }
});
test('a stale site, duplicate, locked sight line or insufficient budget cancels the entire order',()=>{
  const {s,w,cmd}=route();
  const reject=(c:typeof cmd)=>{
    const old=saveSim(s);
    assert(!s.preview(c).ok);assert(!s.apply(c).ok);
    assert.equal(saveSim(s),old);
  };
  reject({...cmd,stops:cmd.stops.concat(cmd.stops[0])});
  reject({...cmd,beds:cmd.beds.concat(cmd.beds[0])});
  reject({...cmd,borders:[...cmd.borders,entranceTile(s)],previous:[...cmd.previous,0]});
  const funds=s.state.money;
  s.state.money=1;reject(cmd);s.state.money=funds;
  const t=cmd.stops[0].at;
  build(s,'lamp',tx(w,t),ty(w,t));
  reject(cmd);
  assert(s.undo().ok);
  const g=plantingTile(s,cmd.beds[0]);
  must(s,{type:'prop',items:[{def:'oak',x:tx(w,g)+.5,y:ty(w,g)+.5}]});
  reject(cmd);
});
test('spare existing path borders unless chosen, skip a section and restore the old border on undo',()=>{
  const {s,w,r,end,opt,p}=route(),t=p.sections[0].borders[1];
  must(s,{type:'path',path:'asphalt',tiles:[t],borderOnly:true,edging:'rope'});
  assert(!walkProposal(s,r,end,opt).sections.some(q=>q.borders.includes(t)));
  const {sections}=walkProposal(s,r,end,{...opt,replace:true});
  const cmd=combineSections(opt.style,sections,new Set([1]));
  assert(cmd.borders.includes(t));
  must(s,cmd);
  assert(sections[1].points.every(t=>!w.edging?.[t]&&!s.d.buildingAt[t]));
  assert.equal(EDGING_IDS[w.edging![t]-1],'flowers');
  assert(s.undo().ok);
  assert.equal(EDGING_IDS[w.edging![t]-1],'rope');
});
test('a planted walk keeps all six viewing scores and leaves the built habitat alone',()=>{
  const s=smallZoo(),r=visitorReport(s),rows=fromGate(s,r.gate)(0).rows;
  const score=()=>rows.map(q=>viewSpotInfo(s,q.e.id).map(p=>[p.tile,p.quality]));
  const before=score();
  const e=rows[0];
  assert.equal(rows.length,6);
  for(const style of Object.keys(walks) as WalkStyle[]){
    const {sections}=walkProposal(s,r,e.rail,{...walkOptions,style});
    const cmd=combineSections(style,sections,new Set());
    const {plants}=walkBill(s,cmd);
    assert(plants.length>0);
    assert(plants.every(q=>PROPS[q.def].height<=.2));
    assert(cmd.beds.every(b=>!s.d.exhibitAt[plantingTile(s,b)]));
    assert(!s.apply({...cmd,beds:cmd.beds.map(b=>({...b,layer:'tree'}))}).ok);
    must(s,cmd);
    assert.deepEqual(score(),before);
    assert(s.undo().ok);
  }
});
