import test from 'node:test';
import assert from 'node:assert/strict';
import { field, pave, herd, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { idx } from '../src/core/grid.ts';
import type { LinePlan, Sim, TransportKind } from '../src/core/types.ts';
import { carAt, lineCost, lineUpkeep, fleetSize, MAX_STOPS, planError, planOfLine, timetable, tripTime, runAt } from '../src/core/transport.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { connected, cutOff, entranceTile, pathDistance, route, stepOpen } from '../src/sim/paths.ts';
import { checkStop } from '../src/sim/commands.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { passengerRides, travelField, type Links } from '../src/sim/transport.ts';

const plan=(tiles:number[],kind:TransportKind='monorail'):LinePlan=>({
  kind,name:'Forest line',color:'teal',open:true,stops:tiles.map((tile,i)=>({tile,name:'Stop '+(i+1)})),
});
function island(kind:TransportKind='gondola') {
  const s=field(), {x,y}=s.state.entrance, w=s.state.world;
  pave(s,x,y-5,1,5); pave(s,x-8,y-32,17,2);
  const tiles=[[x,y-5],[x+9,y-18],[x,y-31]].map(([i,j])=>idx(w,i,j));
  return {s,x,y,w,tiles,cmd:{type:'transport' as const,plan:plan(tiles,kind)}};
}

test('a walked shortcut can beat a scheduled ride and connect to an earlier one on a different line',()=>{
  // Three strips of path. The second can be reached directly or via
  // the end of a walk on the first. The third requires changing lines.
  const width=8,n=width*3,open=new Uint8Array(n);
  for(let i=0;i<n;i++)open[i]=(i%width===0?0:8)|(i%width===width-1?0:2);
  const network:Links=new Map();
  let id=0;
  function service(a:number,b:number,cost:number){
    const line={...plan([a,b]),id:++id,started:0,riders:0};
    for(const [from,tile] of [[a,b],[b,a]]){
      const i=Number(from===b);
      network.set(from,[...network.get(from)??[],{tile,line,i,j:1-i,cost}]);
    }
  }
  service(0,4,11); service(0,8,18); service(4,8,3); service(4,10,3);
  service(9,18,5); service(11,23,2); service(6,16,11);
  // Independent shortest times, including ties and duplicate sources.
  const paths=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>
    (i/width|0)===(j/width|0)?Math.abs(i-j):Infinity));
  for(const [i,hops] of network)for(const {tile,cost} of hops)paths[i][tile]=Math.min(paths[i][tile],cost);
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)
    paths[i][j]=Math.min(paths[i][j],paths[i][k]+paths[k][j]);
  for(const starts of [[0],[8],[23],[10,10,18],[]])for(const limit of [0,6,7,10,16,65535]){
    const result=new Uint16Array(n).fill(65535),touched:number[]=[];
    travelField(result,starts,width,open,network,new Int32Array(n),limit,touched);
    const expected=paths.map(row=>Math.min(...starts.map(t=>row[t]))).map(d=>d>limit?65535:d);
    assert.deepEqual([...result],expected);
    assert.deepEqual(touched.sort((a,b)=>a-b),expected.flatMap((d,i)=>d<65535?[i]:[]));
  }
});

test('a line can link separate pieces of path, and an interchange can connect a third',()=>{
  const {s,w,tiles:[a,b,c],cmd}=island(), gate=entranceTile(s);
  assert.equal(route(s,gate,c),null); assert.equal(connected(s,c),false);
  const text=saveSim(s);
  assert.ok(s.preview(cmd).ok); assert.equal(saveSim(s),text);
  const built=ok(s,cmd), l=s.state.transport![0], start=saveSim(s);
  assert.ok(built.cost>lineCost(w,l)); assert.equal(l.id,built.created![0]);
  assert.ok(w.path[b]); assert.ok(connected(s,b)); assert.ok(connected(s,c));
  assert.equal(stepOpen(s,a,b),false);
  assert.deepEqual(route(s,c,a),[a]); assert.deepEqual(route(s,a,c),[c]);
  assert.ok(pathDistance(s,c,gate)<Infinity); assert.equal(pathDistance(s,c,gate),pathDistance(s,gate,c));
  assert.deepEqual(cutOff(s,[b+1]),[]);
  assert.ok(s.undo().ok); assert.equal(saveSim(s),text);
  assert.equal(connected(s,c),false); assert.ok(s.redo().ok); assert.equal(saveSim(s),start);
  const more=plan([b+1,idx(w,45,14)]);
  ok(s,{type:'transport',plan:more});
  const d=more.stops[1].tile;
  assert.deepEqual(route(s,d,a),[b+1,b,a]); assert.deepEqual(route(s,a,d),[b,b+1,d]);
  const change={...cmd,id:l.id,plan:{...cmd.plan,open:false}};
  assert.equal(ok(s,change).cost,0); assert.equal(connected(s,d),false);
  assert.equal(lineUpkeep(w,s.state.transport![0]),0);
  assert.ok(s.undo().ok); assert.ok(connected(s,d));
  assert.ok(ok(s,{type:'removeLine',id:l.id}).cost<0);
  assert.ok(!connected(s,d) && w.path[b]);
  assert.ok(s.undo().ok); assert.equal(s.state.transport?.length,2);
  assert.deepEqual(route(s,d,c),[b+1,b,c]);
});

test('construction and edits are atomic, leave gate, exhibits and existing stations clear, and charge for extensions only',()=>{
  const {s,w,x,y,tiles:[a,b,c],cmd}=island();
  const t=entranceTile(s), before=saveSim(s);
  assert.match(checkStop(s,plan([t]))!,/entrance/i);
  assert.equal(checkStop(s,plan([a])),undefined);
  for(const tiles of [[t,c],[a],[a,a+1],[a,c,a],[a,c,c+1],[a,c,a+2],[-2,a],[w.w*w.h,b],Array(MAX_STOPS+1).fill(b)]) {
    assert.equal(s.apply({...cmd,plan:plan(tiles)}).ok,false);
    assert.equal(saveSim(s),before);
  }
  assert.ok(planError(w,{...cmd.plan,name:' '}));
  const id=ok(s,cmd).created![0], l=s.state.transport![0];
  assert.equal(s.apply({type:'bulldoze',what:'paths',tiles:[b]}).ok,false);
  assert.equal(s.apply({type:'building',def:'bench',x,y:y-5,rot:0}).ok,false);
  assert.equal(s.apply({...cmd,plan:plan([c,b])}).ok,false);
  const replace={...cmd,id,plan:{...cmd.plan,name:'Lake gondola'}};
  assert.equal(ok(s,replace).cost,0);
  const extra=plan([a,b,c,c-7],'gondola');
  assert.equal(ok(s,{...cmd,id,plan:extra}).cost,lineCost(w,extra)-lineCost(w,l));
  const state=saveSim(s);
  extra.stops[0].name='scribble';
  assert.equal(saveSim(s),state);
  for(let i=0;i<3;i++) assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  for(let i=0;i<3;i++) assert.ok(s.redo().ok);
  assert.equal(saveSim(s),state);
  yard(s,6,7,7,7);
  assert.match(checkStop(s,plan([idx(w,9,9)]))!,/fence|walk|exhibit/i);
});

for(const kind of ['gondola','monorail'] as const) {
  test(kind+' timetables agree with vehicles and transfers in both directions',()=>{
    const {s,w,tiles,cmd}=island(kind); ok(s,cmd);
    const l=s.state.transport![0], t=timetable(w,l);
    assert.ok(t.cars>1 && t.offsets[0]===0 && t.runs.length===4);
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) if(i!==j) {
      const a=t.runs.find(r=>r.from===i && (r.to>i)===(j>i))!;
      const now=a.leave+tripTime(t,i,j);
      assert.equal(tripTime(t,i,j),tripTime(t,j,i));
      assert.equal(runAt(t,0,0,now).run.from,j);
      const pt=carAt(w,l,0,now);
      assert.equal(idx(w,Math.floor(pt.x),Math.floor(pt.y)),tiles[j]);
    }
    for(let k=0;k<t.cars;k++) {
      const at=(tick:number)=>carAt(w,l,k,tick);
      for(let tick=0;tick<t.period;tick++) assert.ok(Math.hypot(at(tick).x-at(tick+1).x,at(tick).y-at(tick+1).y)<.62);
      assert.deepEqual(at(0),at(t.period));
    }
  });
  test(kind+' actually takes families to the animals and home, including across a save with riders on board',()=>{
    const {s,x,y,w,cmd}=island(kind);
    yard(s,x-10,y-40,10,8,'moat','savanna'); herd(s,'giraffe',x-6,y-36,3);
    yard(s,x+1,y-40,10,8,'moat','savanna'); herd(s,'zebra',x+4,y-36,4);
    ok(s,cmd);
    const l=s.state.transport![0], t=timetable(w,l);
    for(let i=0;i<12;i++) spawnGroup(s);
    let back:Sim|undefined, aboard=0, seen=0, returned=0;
    for(let n=0;n<650;n++){
      s.step(); back?.step();
      const cars=Array(t.cars).fill(0);
      for(const g of s.state.guests){
        if(g.state==='view') seen++;
        const j=g.journey;
        if(!j || j.car<0) continue;
        if(g.state==='leave' && g.seen.length) returned++;
        if(!back) { back=loadSim(saveSim(s)); assert.equal(saveSim(s),saveSim(back)); }
        cars[j.car]+=g.members.length;
        assert.ok(cars[j.car]<=t.capacity);
        if(j.since!==s.state.tick){
          const at=carAt(w,l,j.car,s.state.tick);
          assert.equal(g.x,at.x); assert.equal(g.y,at.y);
        }
        aboard++;
      }
    }
    assert.ok(aboard && returned && seen && l.riders>25);
    assert.equal(saveSim(s),saveSim(back!));
  });
}

test('changing livery keeps passengers, removing service returns them to platforms, undo can put them back on board',()=>{
  const {s,x,y,cmd}=island();
  yard(s,x-10,y-40,10,8,'moat','savanna'); herd(s,'giraffe',x-6,y-36,3);
  ok(s,cmd); for(let i=0;i<8;i++) spawnGroup(s);
  for(let n=0;n<100;n++) s.step();
  const before=s.state.guests.filter(g=>g.journey);
  assert.ok(before.some(g=>g.journey!.car>=0));
  const l=s.state.transport![0];
  ok(s,{type:'transport',id:l.id,plan:{...planOfLine(l),color:'poppy',roof:'lodge'}});
  assert.ok(before.every(g=>g.journey)); const snapshot=saveSim(s);
  ok(s,{type:'removeLine',id:l.id}); assert.ok(before.every(g=>!g.journey));
  const end=saveSim(s); assert.equal(saveSim(loadSim(end)),end);
  assert.ok(l.riders>0);
  assert.equal(passengerRides(loadSim(end)),l.riders,'past rides still count after the line is removed');
  assert.ok(s.undo().ok); assert.equal(saveSim(s),snapshot);
  assert.ok(s.redo().ok); assert.equal(saveSim(s),end);
  for(let n=0;n<180;n++) s.step();
  assert.ok(s.state.guests.every(g=>!g.journey && Number.isFinite(g.x)));
});

for(const kind of ['monorail','gondola'] as const){
  test(kind+' loops connect the end stops directly, with vehicles in both directions',()=>{
    const {s,x,y,w,cmd,tiles}=island(kind);
    const [a,c]=[tiles[0],tiles.at(-1)!];
    const circle={...cmd,plan:{...cmd.plan,loop:true,stops:plan([a,idx(w,x+16,y-5),idx(w,x+16,y-31),c],kind).stops}};
    const bad={...circle.plan,stops:circle.plan.stops.slice(0,2)};
    assert.match(planError(w,bad)!,/three/);
    const endsTooClose={...circle.plan,stops:[...circle.plan.stops,{tile:a+2,name:'Extra'}]};
    assert.ok(planError(w,endsTooClose));
    yard(s,x-10,y-40,10,8,'moat','savanna');herd(s,'giraffe',x-6,y-36,3);
    ok(s,circle);
    const line=s.state.transport![0], t=timetable(w,line), cars=t.cars;
    assert.equal(line.loop,true);assert.ok(cars>=2&&t.reverse?.length===4);
    assert.equal(t.trips[0][3].via,3);assert.equal(t.trips[3][0].via,0);
    assert.equal(t.trips[0][2].via,-1);
    assert.ok(lineCost(w,line)>lineCost(w,{...line,loop:false}));
    for(let i=0;i<4;i++) for(let j=0;j<4;j++) if(i!==j){
      const trip=t.trips[i][j];
      assert.equal(trip.time,t.trips[j][i].time);
      const car=[0,1].find(k=>(k?t.reverse!:t.runs).some(r=>r.from===i&&(trip.via===-1||r.to===trip.via)))!;
      const departure:typeof t.runs[number]=(car?t.reverse!:t.runs).find(r=>r.from===i)!;
      const arrive:number=departure.leave+trip.time-t.offsets[car];
      assert.equal(carAt(w,line,car,arrive).from,j);
    }
    for(let i=0;i<14;i++) spawnGroup(s);
    const directions=new Set<number>();
    let restart:Sim|undefined;
    for(let tick=0;tick<650;tick++){
      s.step();restart?.step();
      for(const g of s.state.guests) if(g.journey && g.journey.car>=0){
        const j=g.journey;
        if(j.from===a&&j.to===c){assert.equal(j.car%2,1);directions.add(1);}
        if(j.from===c&&j.to===a){assert.equal(j.car%2,0);directions.add(0);}
        if(!restart) restart=loadSim(saveSim(s));
      }
    }
    assert.equal(directions.size,2);assert.ok(restart&&saveSim(s)===saveSim(restart));
    ok(s,{...circle,id:line.id,plan:{...circle.plan,loop:false}});
    assert.ok(!s.state.transport![0].loop);
    assert.ok(s.undo().ok);assert.ok(s.state.transport![0].loop);
  });
}

test('service frequency changes costs and waiting times without selling track or losing the route style',()=>{
  for(const kind of ['gondola','monorail'] as const)for(const loop of [false,true]){
    const {s,w,cmd}=island(kind);
    const p={...cmd.plan,loop,roof:'market' as const};
    const quiet={...p,frequency:'quiet' as const}, busy={...p,frequency:'frequent' as const};
    const plan=loop?{...p,stops:p.stops.map((stop,i)=>i===1?{...stop,tile:stop.tile+14}:stop)}:p;
    for(const q of [quiet,busy])q.stops=plan.stops;
    assert.ok(fleetSize(w,quiet).cars<fleetSize(w,plan).cars);
    assert.ok(fleetSize(w,busy).cars>fleetSize(w,plan).cars);
    assert.ok(lineUpkeep(w,quiet)<lineUpkeep(w,plan) && lineUpkeep(w,plan)<lineUpkeep(w,busy));
    ok(s,{type:'transport',plan:quiet});
    const before=saveSim(s), first=s.state.transport![0];
    const fare=pathDistance(s,first.stops[0].tile,first.stops[1].tile);
    const order={type:'transport' as const,plan:busy,id:first.id};
    assert.equal(s.preview(order).cost,0);ok(s,order);
    const second=s.state.transport![0],t=timetable(w,second);
    assert.equal(t.cars,fleetSize(w,busy).cars);
    assert.equal(t.period,fleetSize(w,busy).period);
    assert.ok(pathDistance(s,second.stops[0].tile,second.stops[1].tile)<fare);
    const saved=saveSim(s),back=loadSim(saved);
    assert.equal(saveSim(back),saved);assert.equal(back.state.transport![0].roof,'market');
    assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
    assert.ok(s.redo().ok);assert.equal(saveSim(s),saved);
    for(const bad of [{roof:'toString'},{frequency:'invented'},{roof:null}]){
      assert.ok(planError(w,{...busy,...bad} as unknown as LinePlan));
    }
  }
});

test('families can walk out of a long queue, keeping the exit route and leaving the remaining seats alone',()=>{
  const {s,x,y,w,tiles:[gateStop,,hill]}=island();
  ok(s,{type:'transport',plan:plan([gateStop,hill],'gondola')});
  const gate=entranceTile(s), line=s.state.transport![0];
  assert.equal(route(s,hill,gateStop,true),null,'no shortcut between unconnected platforms');
  const onward=route(s,gateStop,gate)!;
  const groups=Array.from({length:32},()=>{
    const g=spawnGroup(s)!;
    g.x=g.px=x+.5;g.y=g.py=y-31+.5;
    g.state='leave';g.goal={type:'exit',id:0,tile:gate};
    g.visit!.at=hill;g.visit!.sx=g.visit!.sy=-1;
    g.path=[gateStop,...onward];
    g.journey={line:line.id,car:-1,from:hill,to:gateStop,since:s.state.tick,arrive:0};
    return g;
  });
  const last=groups.at(-1)!;
  s.step();
  assert.equal(last.journey?.car,-1);
  assert.deepEqual(last.path,[gateStop,...onward]);
  pave(s,x,y-30,1,25);
  const onFoot=route(s,hill,gateStop,true)!;
  assert.equal(onFoot.length,26);
  assert.deepEqual(route(s,hill,gateStop),[gateStop]);
  const restored=loadSim(saveSim(s));
  for(let i=0;i<22;i++){s.step();restored.step();}
  assert.equal(last.journey,undefined);
  assert.equal(last.visit!.at,hill);
  assert.deepEqual(last.path,[...onFoot,...onward]);
  assert.ok(groups.some(g=>g.journey && g.journey.car>=0));
  assert.equal(passengerRides(s),groups.reduce((n,g)=>n+(g.journey && g.journey.car>=0?g.members.length*g.visit!.parties:0),0));
  for(let i=0;i<200;i++){s.step();restored.step();}
  assert.ok(!s.state.guests.includes(last));
  assert.equal(saveSim(s),saveSim(restored));
  ok(s,{type:'bulldoze',what:'paths',tiles:[idx(w,x,y-22)]});
  assert.equal(route(s,hill,gateStop,true),null);
  assert.deepEqual(route(s,hill,gateStop),[gateStop]);
});

test('guest queues count every family on platforms, exclude riders and restore the same wait on undo',async()=>{
  const {visitorReport}=await import('../src/sim/guest-report.ts');
  const {people}=await import('../src/sim/admissions.ts');
  const {s,x,y,cmd}=island();
  yard(s,x-10,y-40,10,8,'moat','savanna');herd(s,'giraffe',x-6,y-36,3);
  ok(s,cmd);
  for(let i=0;i<28;i++){
    const g=spawnGroup(s)!;g.visit!.parties=1+i%4;
  }
  for(let n=0;n<200;n++){
    s.step();
    const awaiting=s.state.guests.filter(g=>g.journey?.car===-1);
    const riding=s.state.guests.filter(g=>g.journey&&g.journey.car>=0);
    if(!awaiting.length||!riding.length)continue;
    const r=visitorReport(s),q=r.transit.lines[0],size=awaiting.reduce((a,g)=>a+people(g),0);
    assert.equal(q.waiting,size);
    assert.equal(q.stops.reduce((a,row)=>a+row.guests,0),size);
    assert.equal(q.wait,Math.max(...awaiting.map(g=>s.state.tick-g.journey!.since)));
    assert.equal(q.aboard,riding.reduce((a,g)=>a+people(g),0));
    assert.equal(r.waiting,size+r.serviceWaiting);
    assert(q.next>q.cars&&q.cost>0);
    const trips=s.state.guests.map(g=>g.journey);
    ok(s,{type:'transport',id:q.line.id,plan:q.extra});
    assert.equal(visitorReport(s).transit.lines[0].cars,q.next);
    assert.equal(visitorReport(s).transit.aboard,0);
    assert(s.undo().ok);
    assert.deepEqual(s.state.guests.map(g=>g.journey),trips);
    assert.deepEqual(visitorReport(s).transit,r.transit);
    return;
  }
  assert.fail('expected a mixed queue and passengers');
});
