import test from 'node:test';
import assert from 'node:assert/strict';
import { weather, SPELL, type Weather } from '../src/sim/weather.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { decide, spawnGroup, tickGuests } from '../src/sim/guests.ts';
import { field, build, hire, pave } from './fixture-people.ts';
import { dayLine } from '../src/ui/guest-day.ts';

function trail(sky:Weather){
  const s=field(),st=s.state,{x,y}=st.entrance;
  pave(s,x,y-12,1,13);
  st.startMonth=5;st.tick=2*SPELL;
  for(st.seed=1;st.seed<400&&weather(st)!==sky;st.seed++);
  assert.equal(weather(st),sky);
  const g=spawnGroup(s)!;
  Object.assign(g,{state:'walk',hunger:90,energy:90,thirst:31,bladder:90,mood:70,money:8});
  return {s,st,g,x,y};
}

test('parties refill bottles on the path, keep the water through a save and take real sips',()=>{
  const {s,st,g,x,y}=trail('hot');
  const arch=build(s,'mist_arch',x,y-2);
  const taps=build(s,'refill_station',x,y-6);
  decide(s,g,g.visit!);
  assert.equal(g.goal.id,taps.id);
  for(let i=0;i<92&&!g.visit!.bottle;i++){st.tick++;tickGuests(s);}
  assert.ok(arch.used>0);
  assert.ok((g.visit!.cooledUntil??0)>st.tick);
  assert.equal(g.visit!.bottle,32);
  assert.equal(g.spent,0);
  assert.ok(g.visit!.day!.some(m=>dayLine(m).includes('bottle')));
  assert.ok(g.visit!.day!.some(m=>dayLine(m).includes('mist')));
  const loaded=loadSim(saveSim(s)),p=loaded.d.byId.group(g.id)!;
  assert.equal(p.visit!.bottle,32);
  assert.equal(p.visit!.cooledUntil,g.visit!.cooledUntil);
  p.thirst=61;loaded.state.tick++;tickGuests(loaded);
  assert.equal(p.visit!.bottle,24);
  assert.ok(p.thirst>68);
});
test('a mist arch stays off in rain and respects closure during a heat wave',()=>{
  for(const sky of ['hot','rain'] as const){
    const {s,st,g,x,y}=trail(sky);
    const arch=build(s,'mist_arch',x,y-2);
    if(sky==='hot')arch.open=false;
    const taps=build(s,'refill_station',x,y-6);
    decide(s,g,g.visit!);assert.equal(g.goal.id,taps.id);
    for(let i=0;i<90&&!g.visit!.bottle;i++){st.tick++;tickGuests(s);}
    assert.equal(g.visit!.bottle,32);
    assert.equal(g.visit!.cooledUntil,undefined);
    assert.equal(arch.used,0);
  }
});

test('a sheltered lunch, a garden rest and family washrooms all serve visitors',()=>{
  for(const id of ['forest_table','quiet_garden','trail_lodge','orchard_cart'] as const){
    const {s,st,g,x,y}=trail('clear');
    const b=build(s,id,x+1,y-4,1);
    g.thirst=92;
    if(id==='forest_table'){g.visit!.snack=st.tick+86;g.visit!.meal=true;}
    if(id==='quiet_garden')g.energy=17;
    if(id==='trail_lodge')g.bladder=15;
    if(id==='orchard_cart')g.hunger=22;
    decide(s,g,g.visit!);
    assert.equal(g.goal.id,b.id,id);
    for(let i=0;i<135&&!g.visit?.day?.some(m=>m[2]===b.id);i++){st.tick++;tickGuests(s);}
    assert.ok(b.used>0,id);
    assert.ok(g.visit?.day?.some(m=>m[2]===b.id),id);
    if(id==='quiet_garden')assert.ok(g.energy>72);
    if(id==='trail_lodge')assert.ok(g.bladder>95);
    if(id==='orchard_cart')assert.ok(g.hunger>52);
  }
});

test('active nearby scientists add to what a party learns on a visit',()=>{
  for(const which of ['coral_nursery','fossil_gallery'] as const){
    const lesson=(far:boolean)=>{
      const {s,g,x,y,st}=trail('clear'),v=g.visit!;
      const b=build(s,which,x+1,y-5,1);
      const p=hire(s,which==='coral_nursery'?'aquarist':'paleontologist',x,y-(far?18:5));
      p.state='work';
      if(p.role==='aquarist')p.dive={since:st.tick-40,outside:0,tiles:[1,2],level:[.7,.7],hold:120};
      g.goal={id:b.id,type:'building',tile:x+(y-5)*st.world.w};
      g.learning=0;g.state='use';v.line=0;g.until=st.tick;
      st.tick++;tickGuests(s);
      assert.ok(v.day?.some(m=>m[2]===b.id));
      return g.learning;
    };
    assert.equal(lesson(false)-lesson(true),10,which);
  }
});

test('balloons, panda buns, the track lab and the glade serve guests and survive a save', () => {
  for (const [id, entry, stamp] of [
    ['balloon_safari', 'balloon', 'ride'], ['panda_buns', 'panda buns', 'meal'],
    ['track_lab', 'animal tracks', 'discovery'], ['firefly_glade', 'fireflies', ''],
  ] as const) {
    const { s, st, g, x, y } = trail('clear');
    const b = build(s, id, x + 1, y - 7, 1);
    // A well-fed party after its second exhibit is ready to go on a ride or try a lesson.
    g.visited = [91, 92];
    g.seen = ['zebra', 'giraffe'];
    g.learning = 0; g.thirst = 92;
    if (id === 'panda_buns') g.hunger = 21;
    if (id === 'firefly_glade') g.energy = 20;
    st.rng = 9;  // This party opts for a treat and buys tickets at the usual price.
    decide(s, g, g.visit!);
    assert.equal(g.goal.id, b.id, id);
    const visit = () => g.visit?.day?.find(m => m[2] === b.id);
    for (let i = 0; i < 200 && !visit(); i++) { st.tick++; tickGuests(s); }
    assert.ok(b.used > 0, id);
    assert.ok(visit() && dayLine(visit()!).includes(entry), id);
    if (stamp) assert.ok(g.visit!.stamps?.some(e => e.mark === stamp && e.source === id), id);
    if (id === 'balloon_safari' || id === 'panda_buns') assert.ok(b.income > 0, id);
    if (id === 'panda_buns') assert.ok(g.hunger > 60);
    if (id === 'firefly_glade') assert.ok(g.energy > 70);
    if (id === 'track_lab') assert.equal(g.learning, 18 + 2 * 4);
    const copy = loadSim(saveSim(s));
    assert.equal(copy.d.byId.building(b.id)?.def, id);
    assert.equal(copy.d.byId.building(b.id)?.used, b.used);
  }
});

test('leaving visitors can pause at the free garden, but skip a closed or distant one',()=>{
  for(const mode of ['near','far','closed'] as const){
    const {s,st,g,x,y}=trail('clear');
    const court=build(s,'quiet_garden',x+1,y-(mode==='far'?9:4),1);
    if(mode==='closed')court.open=false;
    Object.assign(g,{energy:54,thirst:90});
    const v=g.visit!;v.plan=st.tick-1;
    decide(s,g,v);
    if(mode!=='near'){
      assert.notEqual(g.goal.id,court.id,mode);
      assert.equal(court.used,0);
      continue;
    }
    assert.equal(g.goal.id,court.id);
    for(let tick=0;tick<120&&g.energy<70;tick++){st.tick++;tickGuests(s);}
    assert.ok(g.energy>=70&&court.used>0);
    assert.equal(court.queue,0);
  }
});
