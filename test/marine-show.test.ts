import test from 'node:test';
import assert from 'node:assert/strict';
import { debut, runTime, ACT_IDS, isProgram, segment, LEAD_IN, type MarineProgram } from '../src/core/marine.ts';
import { TANK_DEPTH, TICKS_PER_DAY, type Sim } from '../src/core/types.ts';
import { takeArea } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { makePlan } from '../src/sim/remix.ts';
import { displayPose } from '../src/sim/acts.ts';
import { rehearse } from '../src/sim/rehearsal.ts';
import { boarding, curtain, nextShow, stageFor } from '../src/sim/shows.ts';
import { ok } from './core-util.ts';
import { cove } from './show-ground.ts';

const advance=(s:Sim,ticks:number)=>{while(ticks-->0)s.step();};
function onStage(){
  const {s,b,e,pod}=cove();
  const p:MarineProgram={...debut(),title:'Foam & fin',days:0,tank:e.id,cast:[pod[1].id,pod[0].id]};
  const set=(program:MarineProgram|null)=>ok(s,{type:'marineProgram',building:b.id,program});
  set(p);
  const invite=()=>ok(s,{type:'callShow',building:b.id});
  return {s,b,e,pod,p,invite,set};
}

test('shows carry through undo, redo, scenarios, and portable blueprints without borrowing animal IDs',()=>{
  const {s,b,p,pod}=onStage();
  assert.deepEqual(b.program,p);
  assert.ok(s.undo().ok);
  assert.equal(b.program,undefined);
  assert.ok(s.redo().ok);
  assert.deepEqual(b.program,p);
  const saved=saveSim(s);
  for(const animals of [true,false]){
    const plan=makePlan(s,{name:'Tide pools',staff:true,animals});
    const stadium=plan.d.byId.building(b.id)!;
    assert.deepEqual(stadium.program,{...p,cast:animals?p.cast:[]});
    assert.equal(stadium.show,undefined);
  }
  const area=takeArea(s,{x:b.x,y:b.y,w:5,h:3});
  assert.notEqual(typeof area,'string');
  if(typeof area==='string')return;
  area.print.name='Cove theatre';
  const code=printCode(area.print), blueprint=readPrintCode(code);
  assert.notEqual(typeof blueprint,'string');
  if(typeof blueprint==='string')return;
  assert.deepEqual(blueprint.stands[0].program,{...p,tank:0,cast:[]});
  assert.equal(printCode(blueprint),code);
  assert.equal(saveSim(s),saved);
  for(const change of [{acts:[]},{title:'    '},{acts:['something']},{days:-1},{cast:[pod[0].id,pod[0].id]},
                       {cast:pod.map(a=>a.id)},{tank:0,cast:p.cast},{tank:42},{cast:[9e6]}]){
    assert.equal(s.preview({type:'marineProgram',building:b.id,program:{...p,...change} as MarineProgram}).ok,false);
  }
});

test('on demand, performers in order, ticket settlement and an edit during boarding survive a save mid-act',()=>{
  const {s,b,p,invite,set}=onStage();
  advance(s,230);
  assert.equal(b.show?.next,0);
  invite();
  const w=b.show!, start=w.next, end=start+runTime(p);
  assert.equal(boarding(s,b),true);
  assert.equal(curtain(b),end);
  assert.equal(s.preview({type:'callShow',building:b.id}).ok,false);
  set({...p,days:8,acts:['sound'],stage:'tank'});
  assert.deepEqual(w.bill,p);
  advance(s,start-s.state.tick+35);
  assert.deepEqual(w.performers,p.cast);
  assert.equal(w.until,end);
  assert.equal(b.used,0);
  assert.ok(s.state.guests.some(g=>g.visit?.ticket?.start===start));
  const other=loadSim(saveSim(s));
  for(const sim of [s,other])advance(sim,end-sim.state.tick+6);
  assert.equal(saveSim(s),saveSim(other));
  assert.ok(b.used>0 && b.income>0);
  assert.equal(w.sessions,1);
  assert.equal(nextShow(s,b),end+8*TICKS_PER_DAY);
  advance(s,w.next-s.state.tick+3);
  assert.deepEqual(w.bill,b.program);
});

test('the keeper never substitutes an unchosen resident. Resting and cancelled shows earn no tickets',()=>{
  const {s,b,p,pod,invite}=onStage();
  advance(s,190);
  pod[0].energy=3;
  pod[1].energy=3;
  assert.equal(s.preview({type:'callShow',building:b.id}).ok,false);
  pod[1].energy=99;
  invite();
  const w=b.show!;
  while(s.state.tick<w.next){pod[0].energy=3;s.step();}
  assert.deepEqual(w.performers,[p.cast[0]]);
  assert.ok(s.state.guests.some(g=>g.visit?.ticket));
  pod[1].sedated=s.state.tick+40;
  advance(s,4);
  assert.equal(w.until,0);
  assert.ok(!s.state.guests.some(g=>g.visit?.ticket));
  advance(s,runTime(p)+300);
  assert.equal(b.used,0);
  assert.equal(s.state.shows??0,0);
  assert.equal(nextShow(s,b),0);
  assert.ok(stageFor(s,b));
});

test('the private rehearsal can scrub to any act without advancing the player’s zoo',()=>{
  const {s,b,p}=onStage();
  s.state.planning=true;
  const before=saveSim(s);
  const t=rehearse(s,b,p);
  let top=0;
  const xy=new Set<number>(), names=new Set<string>();
  for(let i=0;i<t.length;i++){
    t.seek(i);
    const cue=segment(p,i);
    if(cue.act)names.add(cue.act);
    for(const a of t.cast){
      top=Math.max(top,a.z);
      const tile=Math.floor(a.x)+Math.floor(a.y)*t.sim.state.world.w;
      assert.equal(t.sim.d.exhibitAt[tile],a.exhibit);
      xy.add(tile);
    }
  }
  assert.ok(top>TANK_DEPTH+1 && xy.size>6);
  assert.deepEqual([...names],p.acts);
  t.seek(72);
  const here=t.cast.map(a=>[a.x,a.y,a.z]);
  t.seek(4);t.seek(72);
  assert.deepEqual(t.cast.map(a=>[a.x,a.y,a.z]),here);
  assert.equal(saveSim(s),before);
});

test('each act enters and leaves at the surface with a continuous turn. Ripple jumps and the finale have different timing',()=>{
  const p=debut();
  for(const act of ACT_IDS){
    p.acts=[act]; assert.ok(isProgram(p));
    const cue=segment(p,LEAD_IN), peak:number[]=[];
    for(let i=0;i<3;i++){
      let high=0, at=0, last=0;
      for(let t=LEAD_IN;t<=LEAD_IN+cue.ticks;t++){
        const a=displayPose(p,'dolphin',t,i,3);
        assert.ok(a.travel>last && Number.isFinite(a.roll));
        if(a.z>high){high=a.z;at=t;}
        if(t===LEAD_IN||t===LEAD_IN+cue.ticks)assert.ok(Math.abs(a.z-(TANK_DEPTH-.105))<.0001);
        last=a.travel;
      }
      peak.push(at);
    }
    if(act==='wave')assert.ok(peak[0]<peak[1]&&peak[1]<peak[2]);
    if(act==='bow')assert.equal(new Set(peak).size,1);
  }
});

/** Run the stadium's ordinary show until it is this many ticks in. */
function midShow(into:number){
  const zoo=cove(),{s,b}=zoo;
  for(let i=0;i<1500&&!(b.show?.until&&s.state.tick-b.show.next===into);i++)s.step();
  assert.ok(b.show?.until);
  return zoo;
}
test('an ordinary show that is called off empties the seats and sells no tickets',()=>{
  for(const how of ['full','close','sick'] as const){
    const {s,b,pod}=midShow(15);
    const seated=s.state.guests.filter(g=>g.goal.id===b.id&&g.visit?.aisle&&!g.visit.aisle.leaving);
    let rides=0;
    s.on('money',e=>{if(e.key==='rides')rides+=e.delta;});
    assert.ok(seated.length);
    assert.equal(b.income,0,'nobody pays before the show is over');
    if(how==='close')ok(s,{type:'setOpen',building:b.id,open:false});
    if(how==='sick')for(const a of pod)a.sick='a cough';
    advance(s,2);
    const out=seated.filter(g=>!g.visit?.aisle||g.visit.aisle.leaving);
    assert.equal(out.length,how==='full'?0:seated.length,how);
    advance(s,100);
    const diary=seated.filter(g=>g.visit?.day?.some(m=>m[0]==='show')).length;
    if(how==='full'){
      assert.ok(rides>0&&b.income>0&&b.used>0&&diary>0);
      assert.equal(s.state.shows,1);
    }else{
      assert.deepEqual([rides,b.income,b.used,diary],[0,0,0,0],how);
      assert.equal(s.state.shows,undefined);
    }
  }
});

test('a dear ticket still annoys guests at the door of a show',()=>{
  const {s,b}=cove();
  b.price=b.price*1.6;
  let grumbles=0;
  for(let i=0;i<1500&&!b.show?.last;i++){
    s.step();
    grumbles+=s.state.guests.filter(g=>g.visit?.aisle&&/No way!|costs too much|crazy|No, thank you|In my day|stay hungry/.test(g.thought)).length;
  }
  assert.ok(grumbles);
});

test('selling a stadium in the middle of a show sets its performers free at once',()=>{
  const {s,b,pod}=midShow(10);
  assert.ok(pod.some(a=>a.act==='show'));
  ok(s,{type:'removeBuilding',id:b.id});
  const from=pod.map(a=>[a.x,a.y]), far=pod.map(()=>0);
  advance(s,2);
  assert.ok(pod.every(a=>a.act!=='show'&&a.plan!=='show'));
  for(let i=0;i<60;i++){
    s.step();
    pod.forEach((a,j)=>{far[j]=Math.max(far[j],Math.hypot(a.x-from[j][0],a.y-from[j][1]));});
  }
  assert.ok(far.every(d=>d>.5),String(far));
});

test('undoing the sale of a stadium never brings back a show without its cast',()=>{
  for(const wait of [0,5,300]){
    const {s,b,pod}=midShow(10);
    ok(s,{type:'removeBuilding',id:b.id});
    advance(s,wait);
    assert.ok(s.undo().ok);
    const back=s.d.byId.building(b.id)!;
    advance(s,1);
    assert.equal(pod.some(a=>a.act==='show'),!wait);
    assert.equal(!!back.show?.until,!wait);
    advance(s,90);
    // Only an undo on the spot finds everybody still in place.
    assert.equal(s.state.shows,wait?undefined:1);
    assert.equal(back.income>0,!wait);
  }
});

test('the player hears when everyone picked for a show has left, and a new cast brings it back',()=>{
  const {s,b,e,pod}=cove();
  const cast=(a:number)=>ok(s,{type:'marineProgram',building:b.id,program:{...debut(),tank:e.id,cast:[a]}});
  cast(pod[0].id);
  ok(s,{type:'transferAnimal',id:pod[0].id});
  const told=()=>s.state.messages.filter(m=>/has no performers left/.test(m.text)).length;
  advance(s,900);
  assert.equal(told(),1);
  assert.equal(b.show?.sessions,undefined);
  cast(pod[1].id);
  for(let i=0;i<3000&&!b.show?.until;i++)s.step();
  assert.deepEqual(b.show?.performers,[pod[1].id]);
});
