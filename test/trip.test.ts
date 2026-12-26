import test from 'node:test';
import assert from 'node:assert/strict';
import { field, pave } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { idx } from '../src/core/grid.ts';
import { entranceTile, pathDistance } from '../src/sim/paths.ts';
import { guestTrip } from '../src/sim/trip.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { planOfLine } from '../src/core/transport.ts';

test('trip directions use the guest route, walking before and after a transfer and staying aboard at intermediate stops',()=>{
  const s=field(),{x,y}=s.state.entrance,w=s.state.world;
  const at=(a:number,b:number)=>idx(w,x+a,y-b);
  pave(s,x,y-5,1,5);pave(s,x-15,y-37,5,1);
  const gate=entranceTile(s),a=at(0,5),b=at(4,13),c=at(0,23),d=c-1,end=at(-11,37);
  ok(s,{type:'transport',plan:{kind:'monorail',name:'Grove',color:'rose',open:true,
    stops:[{name:'Front',tile:a,bend:1},{name:'Oak',tile:b},{name:'Willow',tile:c}]}});
  ok(s,{type:'transport',plan:{kind:'gondola',name:'Lake',color:'navy',open:true,
    stops:[{name:'River',tile:d},{name:'Valley',tile:end}]}});
  const before=saveSim(s),trip=guestTrip(s,[gate],[end-4,end-3]);
  assert.ok(trip);assert.equal(trip.to,end-3);
  assert.deepEqual(trip.legs.map(l=>l.kind),['walk','ride','walk','ride','walk']);
  assert.deepEqual(trip.legs[1].tiles,[a,b,c]);assert.deepEqual(trip.legs[2].tiles,[c,d]);
  assert.equal(trip.rides,2);
  assert.equal(trip.walking,Math.abs(gate-a)/w.w+1+3);
  assert.equal(trip.ticks,pathDistance(s,gate,end-3)*4);
  assert.equal(trip.legs.reduce((sum,l)=>sum+l.ticks,0),trip.ticks);
  assert.ok(saveSim(s)===before);
  const back=guestTrip(loadSim(before),[end-4,end-3],[gate])!;
  assert.deepEqual(back.legs[1].tiles,[end,d]);assert.deepEqual(back.legs[3].tiles,[c,b,a]);
  assert.equal(back.ticks,trip.ticks);
  const line=s.state.transport![1];
  ok(s,{type:'transport',id:line.id,plan:{...planOfLine(line),open:false}});
  assert.equal(guestTrip(s,[gate],[end]),null);
  assert.equal(guestTrip(s,[],[gate]),null);
});

test('a route can wrap through stop one on a loop, stay on foot or stay put',()=>{
  const s=field(),w=s.state.world,stops=[[10,8],[18,8],[35,8],[35,36],[10,16]].map(([x,y],i)=>({name:String(i+1),tile:idx(w,x,y)}));
  ok(s,{type:'transport',plan:{kind:'gondola',name:'Loop',color:'teal',open:true,loop:true,stops}});
  const [a,b,,,e]=stops.map(s=>s.tile);
  assert.deepEqual(guestTrip(s,[e],[b])!.legs[0].tiles,[e,a,b]);
  assert.deepEqual(guestTrip(s,[b],[e])!.legs[0].tiles,[b,a,e]);
  assert.deepEqual(guestTrip(s,[e],[e])!.legs,[]);
  pave(s,11,8,7,1);
  assert.equal(guestTrip(s,[a],[b])?.rides,0);
  assert.equal(guestTrip(s,[a],[b])?.walking,8);
});

test('one boarding covers every intermediate stop on frequent shuttles in both directions',()=>{
  for(const kind of ['monorail','gondola'] as const){
    const s=field({size:[128,128],freeBuild:true}),w=s.state.world;
    const stops=Array.from({length:10},(_,i)=>({name:'Stop '+(i+1),tile:idx(w,8+i*12,37)}));
    ok(s,{type:'transport',plan:{kind,name:'Express',color:'rose',open:true,frequency:'frequent',stops}});
    for(const from of stops)for(const to of stops){
      if(from===to)continue;
      const trip=guestTrip(s,[from.tile],[to.tile]);
      assert.ok(trip);
      assert.equal(trip.rides,1,kind+' '+from.name+' to '+to.name);
    }
  }
});
