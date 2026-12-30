import test from 'node:test';
import assert from 'node:assert/strict';
import { decide,spawnGroup } from '../src/sim/guests.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { feel } from '../src/sim/guest-memory.ts';
import { recordExit, closeFeedback, validResponses } from '../src/sim/guest-feedback.ts';
import { comfort, breakdown } from '../src/sim/guest-comfort.ts';
import { people, visitorMood } from '../src/sim/admissions.ts';
import { entranceTile, route } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/core/types.ts';
import { idx } from '../src/core/grid.ts';
import { build, field, pave, must } from './fixture-people.ts';

test('a busy park counts people on their way out, including multiple simultaneous problems and lost points',()=>{
  const s=field(),st=s.state;
  const a=spawnGroup(s)!,b=spawnGroup(s)!;
  a.state='walk'; a.mood=100; b.state='leave';b.mood=36;b.visit!.parties=10;b.thirst=b.energy=0;
  b.thought='A wonderful day!';
  const total=people(a)+people(b),mean=Math.round((people(a)*100+people(b)*36)/total);
  assert.equal(visitorMood(st.guests),mean);
  assert.equal(visitorReport(s).mood,mean);
  const r=comfort(st);
  assert.deepEqual([r.n,r.upset,r.angryOut,r.happy],[total,people(b),people(b),people(a)]);
  const rows=breakdown(st,'angry');
  assert.equal(rows.impacted,people(b));
  for(const key of ['energy','thirst'])assert.equal(rows.rows.find(r=>r.key===key)?.guests,people(b));
  assert.ok(!breakdown(st,'angry',true).rows.length);
  feel(b,-7,'care');feel(b,-4,'care');
  const record=breakdown(st,'out',true).rows[0];
  assert.equal(record.guests,people(b));
  assert.ok(Math.abs(record.points/record.guests-(36-b.mood))<1e-7);
  const resumed=loadSim(saveSim(s));
  assert.equal(breakdown(resumed.state,'angry',true).rows[0].points,record.points);
});

test('exit reports count each person once per setback, preserve points, and roll into last month',()=>{
  const s=field(),st=s.state;
  const a=spawnGroup(s)!, b=spawnGroup(s)!;
  a.state=b.state='walk';
  a.mood=87; b.mood=47;b.visit!.parties=5;
  const n=people(a),m=people(b);
  feel(a,-5,'care');
  recordExit(st,a);
  feel(b,-7,'care');feel(b,-2,'care');feel(b,-10,'thirst');
  recordExit(st,b);
  const month=st.guestSurvey!.month, old={n:n+m,angry:m,mood:month.mood,learning:month.learning};
  assert.equal(month.n,n+m);assert.equal(month.angry,m);
  assert.deepEqual(month.issues!.map(q=>q.slice(0,4)),[['care',n+m,m,n*5+m*9],['thirst',m,m,9.5*m]]);
  assert.ok(validResponses(old)&&validResponses(month));
  const care=month.issues![0];
  for(const issues of [[care,care],[['care',n+m+1,0,5,0,0]],[['other',1,0,1,0,0]],[['care',1,2,1,0,0]]])
    assert.equal(validResponses({...old,issues}),false);
  closeFeedback(st);
  const saved=loadSim(saveSim(s)).state.guestSurvey!;
  assert.equal(saved.month.n,0);
  assert.deepEqual(saved.last,month);
});

test('long walks home can use a real open water tap and still exit, with a single final survey across a reload',()=>{
  for(const open of [false,true]){
    const s=field(),st=s.state,{x,y}=st.entrance;
    pave(s,x,y-36,1,36);
    const tap=build(s,'drinking_fountain',x,y-29);
    tap.open=open;
    const g=spawnGroup(s)!, v=g.visit!, gate=entranceTile(s);
    g.state='leave';g.goal={type:'exit',id:0,tile:gate};
    v.at=idx(st.world,x,y-34);v.parties=3;
    g.path=route(s,v.at,gate)!;
    g.x=g.px=x+.5;g.y=g.py=y-33.5;
    g.thirst=1;g.energy=94;
    must(s,{type:'guestLimit',limit:1});
    let reload:typeof s|undefined, stopped=false;
    for(let t=0;t<320 && st.guests.length;t++){
      s.step();reload?.step();
      if(v.headingOut){stopped=true;reload??=loadSim(saveSim(s));}
    }
    assert.equal(stopped,open);
    assert.equal(tap.used>0,open);
    assert.equal(g.thirst>=14,open);
    assert.equal(st.guests.length,0);
    assert.equal(s.state.guestSurvey?.month.n,people(g));
    assert.equal(s.state.guestSurvey?.month.mood,g.mood*people(g));
    if(reload)assert.equal(saveSim(s),saveSim(reload));
    const c=loadSim(saveSim(s));c.state.tick=TICKS_PER_MONTH-1;
    c.step();
    assert.equal(c.state.guestSurvey!.today.n,0);
    assert.equal(c.state.guestSurvey!.month.n,0);
    assert.equal(c.state.guestSurvey!.last.n,people(g));
  }
});

test('a hungry group records a failed final search without losing points or changing the farewell',()=>{
  const go=(hunger:number)=>{
    const s=field(),st=s.state,g=spawnGroup(s)!,v=g.visit!;
    st.tick=60;
    v.plan=59;
    g.hunger=hunger;
    g.thirst=g.energy=g.bladder=90;
    g.state='walk';g.mood=75;
    decide(s,g,v);
    assert.equal(g.state,'leave');
    assert.equal(g.mood,75);
    assert.equal(v.losses,undefined);
    return {note:v.day?.find(m=>m[0]==='need'),farewell:g.thought,rng:st.rng};
  };
  const failed=go(41),casual=go(60);
  assert.deepEqual(failed.note?.slice(3),['hunger',1,'none']);
  assert.equal(casual.note,undefined);
  assert.equal(failed.farewell,casual.farewell);
  assert.equal(failed.rng,casual.rng);
});

test('a departing guest who has not left has one daily vote, even when stuck on the way to the gate',()=>{
  const s=field(),st=s.state;
  const a=spawnGroup(s)!,b=spawnGroup(s)!;
  b.members=a.members.map(m=>({...m}));
  a.state='walk';a.mood=90;b.state='leave';b.mood=10;
  st.tick=TICKS_PER_DAY-1;
  s.step();
  assert.equal(st.books!.moodSum,50);
});
