import test from 'node:test';
import assert from 'node:assert/strict';
import { smallZoo } from './fixture-people.ts';
import { TrailPassport } from '../src/ui/trail-passport.ts';
import { walkLayout, guestWalk } from '../src/sim/guest-walk.ts';
import { trailStop } from '../src/sim/trail-planner.ts';
import { discoverStops } from '../src/sim/discovery-walk.ts';
import { saveSim } from '../src/sim/sim.ts';

const park={scenario:'free',seed:678,zooName:'Big River'};

test('one stamp per exhibit, with shared trail stops, separate parks and merged browser tabs',()=>{
  const store=new Map<string,string>();
  const shelf={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
  const a=new TrailPassport(park,shelf),b=new TrailPassport(park,shelf);
  assert(a.stamp(34));assert(!b.stamp(34));assert(!a.stamp(34));
  assert(b.stamp(28));assert(a.stamp(15));
  assert.equal(new TrailPassport(park,shelf).count([34,15,28]),3);
  assert.equal(new TrailPassport({...park,seed:77},shelf).count([34,15,28]),0);
  assert.equal(new TrailPassport({...park,zooName:'Lake'},shelf).has(28),false);
});

test('a new name for the park keeps the stamps, and an older save under the old name keeps its own',()=>{
  const store=new Map<string,string>();
  const shelf={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
  const lake={...park,zooName:'Lake'},book=new TrailPassport(park,shelf),other=new TrailPassport(park,shelf);
  book.stamp(34);other.stamp(28);
  book.rename(lake);assert(book.stamp(15));
  assert.equal(new TrailPassport(lake,shelf).count([34,28,15]),3);
  const old=new TrailPassport(park,shelf);
  assert.equal(old.count([34,28]),2);assert(!old.has(15));
});

test('unavailable or corrupted browser storage retains session progress',()=>{
  const book=new TrailPassport(park,{getItem:()=>'{',setItem:()=>{throw Error('quota');}});
  assert(!book.stamp(-1));assert(!book.stamp(Number.NaN));
  assert(book.stamp(48));assert(book.stamp(32));assert.equal(book.persistent,false);
  assert.equal(book.count([48,32,5]),2);
});

test('discovery walk follows actual pedestrian paths, skips collected stops and leaves the park unchanged',()=>{
  const s=smallZoo(),before=saveSim(s);
  const first=discoverStops(s,[],()=>false);
  assert.equal(first.length,3);
  const next=discoverStops(s,[first[2]],id=>first.includes(id));
  assert.equal(next.length,3);
  const ids=[...first,...next];
  assert.equal(new Set(ids).size,6);
  const stops=ids.map(id=>trailStop(s,id)),layout=walkLayout(s,stops)!;
  const actual=guestWalk(s,stops)!;
  assert.deepEqual(layout.path,actual.path);
  assert.deepEqual(layout.stops.map(q=>q.at),actual.stops.map(q=>q.at));
  assert.deepEqual(discoverStops(s,ids,()=>false),[]);
  assert.deepEqual(discoverStops(s,[],()=>true),[]);
  assert.deepEqual(discoverStops(s,[29987642],()=>false),[]);
  assert.equal(saveSim(s),before);
});
