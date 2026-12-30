import test from 'node:test';
import assert from 'node:assert/strict';
import { BROWSE_GROUPS,BROWSE_PORTION,atDeck,deckStop } from '../src/core/browse-deck.ts';
import { doorTile } from '../src/sim/paths.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { connected } from '../src/sim/paths.ts';
import { deckSite,guideHere } from '../src/sim/browse-deck.ts';
import { browseDemo } from './fixture-deck.ts';
import { must } from './fixture-people.ts';

test('a scheduled guide, two real groups, one branch from keeper stock and no fee or duplicate after reload',()=>{
  const {s,a,b,e,educator:p}=browseDemo(),f=b.feeding!,d=f.deck!,end=f.next+104;
  const states=new Set<string>(),restored:ReturnType<typeof loadSim>[]=[];
  let arrived=0;
  for(let i=0;i<end;i++){
    const x=a.x,y=a.y,h=a.hunger,food=e.food;
    s.step();
    for(const fork of restored)fork.step();
    assert(Math.hypot(a.x-x,a.y-y)<.14);
    assert(d.queue.length<=BROWSE_GROUPS);
    assert.equal(new Set(d.queue).size,d.queue.length);
    assert.equal(b.income,0);
    if(d.queue.length){
      assert(guideHere(s,p!,f));
      for(const id of d.queue)assert.equal(s.d.byId.group(id)!.visit!.feeding,f.next);
    }
    if(d.phase==='offering'){
      const g=s.d.byId.group(d.queue[0])!,stop=deckStop(b,0);
      assert(Math.hypot(g.x-stop.x,g.y-stop.y)<.12);
      assert.equal(a.plan,'handfeed');
      assert.equal(a.act,'idle');
      assert(d.queue.length>0&&f.animal===a.id);
      if(!arrived)arrived=d.queue.reduce((sum,id)=>{
        const guest=s.d.byId.group(id)!;
        return sum+guest.members.length*guest.visit!.parties;
      },0);
    }
    if(d.phase==='eating'&&!states.has('eating')){
      assert.equal(d.total,1);
      assert(Math.abs(a.hunger-h-50*BROWSE_PORTION)<.001);
      assert(food-e.food>=BROWSE_PORTION-.000001);
      assert(a.ateAt===s.state.tick&&a.browsedAt===s.state.tick);
    }
    if(!states.has(d.phase)&&d.phase!=='waiting'){
      const raw=saveSim(s),copy=loadSim(raw);
      assert.equal(saveSim(copy),raw);
      restored.push(copy);
    }
    states.add(d.phase);
  }
  assert.deepEqual([...states],['waiting','coming','offering','eating']);
  assert.equal(d.total,1);
  assert.deepEqual([d.queue.length,f.guide,f.animal,f.until,f.watched,b.used],[0,0,0,0,a.id,arrived]);
  assert(!s.state.guests.some(g=>g.visit?.feeding));
  assert.equal(f.sessions,1);
  for(const fork of restored)assert.equal(saveSim(fork),saveSim(s));
});

test('the same station fits all four orientations and refuses a break behind the rail',()=>{
  for(const rot of [0,1,2,3] as const){
    const {s,b,e}=browseDemo(true,false,rot);
    const q=deckSite(s,b);
    assert.equal(q.issue,'',String(rot)+' '+q.issue);
    assert.equal(q.room,e);
    assert(connected(s,q.door));
    const p=atDeck(b,.5,-1);
    must(s,{type:'prop',items:[{def:'boulder',x:p.x,y:p.y,rot:0}]});
    assert.match(deckSite(s,b).issue,/approach/);
    assert(!s.preview({type:'browseDeck',building:b.id,mode:'open'}).ok);
    assert(s.undo().ok);
    must(s,{type:'browseDeck',building:b.id,mode:'open'});
    assert(b.feeding!.deck);
  }
});

test('no guide gives no invitation, nutrition, successful talk or credit',()=>{
  const {s,b,a}=browseDemo(false);
  for(let i=0;i<200;i++)s.step();
  assert.deepEqual([b.used,b.feeding?.deck?.total,b.feeding?.sessions,b.income],[0,0,0,0]);
  assert.equal(b.feeding!.deck?.last,'staff');assert.equal(a.browsedAt,undefined);
});

test('a sick, tired, full or retiring giraffe cannot be called, and an empty larder or cooldown prevents a bite',()=>{
  for(const reason of ['sick','sleep','full','quiet','ration','rest'] as const){
    const {s,b,e,a,mate}=browseDemo();
    const f=b.feeding!,d=f.deck!;
    for(let i=0;i<213;i++){
      for(const animal of [a,mate]){
        if(reason==='quiet')animal.composure=15;
        if(reason==='sleep'){animal.act='sleep';animal.actUntil=400;}
        if(reason==='full')animal.hunger=99;
        if(reason==='sick')animal.sick="Illness";
        if(reason==='rest')animal.browsedAt=0;
      }
      if(reason==='ration')e.food=.01;
      s.step();
      assert(!d.total&&!f.animal,reason);
    }
    assert.equal(f.sessions,1,reason);assert.equal(f.watched,0);
    assert.equal(d.last,reason==='ration'||reason==='rest'?reason:'declined',reason);
    assert.equal(d.refused,1);
    assert.equal(b.income,0);assert(b.used>0);
    assert(!s.state.guests.some(g=>g.visit?.feeding));
  }
});

test('withdrawals during handover release one reservation and cannot consume stock or bill twice',()=>{
  for(const cause of ['cancel','path','guide','closed','reserve','care','crowd','guest'] as const){
    const {s,b,e,a,educator:p,x,y}=browseDemo(),f=b.feeding!,d=f.deck!;
    for(let t=0;t<119;t++)s.step();
    assert.equal(d.phase,'offering',cause);
    assert(!s.preview({type:'removeBuilding',id:b.id}).ok);
    const ids=d.queue.slice();
    switch(cause){
      case 'cancel':
        must(s,{type:'browseDeck',building:b.id,mode:'cancel'});
        assert(!s.apply({type:'browseDeck',building:b.id,mode:'cancel'}).ok);break;
      case 'guide':must(s,{type:'fire',id:p!.id});break;
      case 'path':must(s,{type:'path',tiles:[doorTile(s,b)],path:null});break;
      case 'closed':must(s,{type:'setOpen',building:b.id,open:false});break;
      case 'reserve':e.food=.01;break;
      case 'care':a.sick="Illness";break;
      case 'crowd':a.composure=26;break;
      case 'guest':must(s,{type:'moveGuest',id:d.queue[0],x:x+.5,y:y-1.5});break;
    }
    for(let t=0;t<100;t++)s.step();
    assert.notEqual(a.plan,'handfeed',cause);
    assert.equal(a.browsedAt,undefined);
    assert(!s.state.guests.some(g=>ids.includes(g.id)&&g.visit?.feeding));
    assert.deepEqual([d.total,b.income,d.queue.length,f.guide,f.animal,f.until],[0,0,0,0,0,0]);
    assert.equal(d.refused+d.canceled,1,cause);
    if(d.canceled)assert(!b.used&&!f.sessions);
  }
});

test('a missing or repeated participant in a saved handover releases the entire session',()=>{
  const {s,b,a}=browseDemo();
  for(let i=0;i<113;i++)s.step();
  const old=b.feeding!,q=old.deck!.queue;
  for(const id of [q[0],999888]){
    q[1]=id;
    const copy=loadSim(saveSim(s)),f=copy.d.byId.building(b.id)!.feeding!;
    assert.equal(f.deck!.last,'moved');assert.equal(f.animal,0);
    assert.notEqual(copy.d.byId.animal(a.id)!.plan,'handfeed');
    for(let i=0;i<100;i++)copy.step();
    assert.equal(f.deck!.total,0);assert.equal(f.deck!.queue.length,0);
  }
});

import { makePlan } from '../src/sim/remix.ts';
import { takeArea,turnPrint } from '../src/sim/blueprint.ts';
import { printCode,readPrintCode } from '../src/sim/blueprint-code.ts';
import { field } from './fixture-people.ts';

test('a deck can be shared without cloning a live animal, educator, portion, party or booking',()=>{
  const {s,b,x,y}=browseDemo();
  for(let i=0;i<124;i++)s.step();
  assert.equal(b.feeding?.deck?.phase,'offering');
  const copy=makePlan(s,{name:'Deck layout',staff:true,animals:true});
  const copyTalk=copy.state.buildings.find(q=>q.def==='encounter')!;
  assert(copyTalk.feeding?.deck);
  assert.equal(copyTalk.feeding.deck.queue.length,0);
  assert.equal(copyTalk.feeding.guide,0);assert.equal(copyTalk.feeding.animal,0);
  const source=takeArea(s,{x:x-8,y:y-23,w:16,h:16});
  if(typeof source==='string')return assert.fail(source);
  for(const rot of [0,1,2,3] as const){
    const print=readPrintCode(printCode(turnPrint(source.print,rot,false)));
    if(typeof print==='string')return assert.fail(print);
    assert.equal(print.stands.find(q=>q.def==='encounter')?.schedule?.browse,true);
    const target=field();
    must(target,{type:'stamp',print,x:12,y:18,rot:0,flip:false});
    const stage=target.state.buildings.find(q=>q.def==='encounter')!;
    assert.equal(stage.feeding?.deck?.phase,'waiting');
    assert.deepEqual(stage.feeding?.deck?.queue,[]);
    assert.equal(target.state.animals.length,0);
    assert.equal(target.state.guests.length,0);
    assert.equal(stage.feeding?.sessions,0);
  }
});

test('a bite already taken is not charged again when the station closes and the game is reopened',()=>{
  const {s,b,a}=browseDemo();
  for(let i=0;i<136;i++)s.step();
  assert.equal(b.feeding?.deck?.total,1);
  assert.equal(b.feeding?.deck?.phase,'eating');
  const hunger=a.hunger;
  must(s,{type:'setOpen',building:b.id,open:false});
  const fork=loadSim(saveSim(s)),copy=fork.d.byId.building(b.id)!;
  for(let i=0;i<65;i++)fork.step();
  assert.equal(copy.feeding?.deck?.total,1);
  assert.equal(copy.feeding?.sessions,1);
  assert.equal(copy.feeding?.deck?.queue.length,0);
  assert(fork.d.byId.animal(a.id)!.hunger<=hunger);
  assert(!fork.state.guests.some(q=>q.visit?.feeding));
});
