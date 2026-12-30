import test from 'node:test';
import assert from 'node:assert/strict';
import { creativeZoo } from '../src/content/creative.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { openStore } from '../src/saves.ts';
import { directory, searchStops, spreadPins } from '../src/ui/guide.ts';

test('a saved name is searchable and leads to the right animal even in a mixed exhibit', () => {
  const s = createSim(creativeZoo());
  const a = s.state.animals.find((a) => a.species === 'zebra')!;
  const ref = { type: 'animal' as const, id: a.id };
  assert.ok(s.apply({ type: 'rename', ref, name: 'Café-Brûlée' }).ok);
  const other = loadSim(saveSim(s)),
    book = directory(other);
  const mine = searchStops(book, 'Named', '');
  assert.equal(mine.length, 1);
  assert.equal(mine[0].camera, a.id);
  for (const q of ['cafe brulee', 'Café-Brûlée', 'Brulee zeb']) {
    const got = searchStops(book, 'Highlights', q)[0];
    assert.deepEqual(got.ref, ref);
    assert.equal(got.x, a.x);
    assert.equal(got.y, a.y);
  }
  assert.ok(searchStops(book, 'Highlights', 'zebra').some((p) => p.ref.type === 'exhibit' && p.ref.id === a.exhibit));
  assert.equal(searchStops(book, 'Highlights', 'no such species').length, 0);
  assert.ok(other.apply({ type: 'rename', ref, name: 'Sugar' }).ok);
  assert.equal(searchStops(directory(other), 'Named', '')[0].title, 'Sugar');
});

test('the live park directory includes the shows and talks, sets in-bounds pins and leaves the simulation alone', async () => {
  const { default: code } = await import('../src/content/lakeside.zoo.txt');
  const s = loadSim(await openStore().unpack(code));
  s.step();
  const before = saveSim(s),
    book = directory(s),
    w = s.state.world;
  assert.equal(searchStops(book, 'Animals', '').length, s.state.exhibits.length);
  assert.equal(searchStops(book, 'Attractions', '').filter((p) => p.building === 'encounter').length, 4);
  assert.equal(
    searchStops(book, 'Services', '').some((p) => p.building === 'restroom'),
    true,
  );
  assert.equal(searchStops(book, 'Named', '').length, 0);
  assert.equal(book.highlights.filter((p) => p.building === 'encounter').length, 4);
  assert.ok(book.highlights.some((p) => p.building === 'show_stadium' && p.sub.includes('Seal')));
  assert.ok(searchStops(book, 'Highlights', 'macaw').some((p) => p.camera));
  for (const p of [...book.places, ...book.individuals]) {
    assert.ok(p.x >= 0 && p.x <= w.w && p.y >= 0 && p.y <= w.h);
    if (p.camera) assert.equal(s.d.byId.animal(p.camera)!.species, p.species);
  }
  assert.equal(saveSim(s), before);
});

test('numbered pins for a herd at the edge stay on the map and individually targetable', () => {
  for (const [x, y] of [
    [99, 99],
    [0, 0],
    [42, 25],
  ]) {
    const result = spreadPins(
      Array.from({ length: 18 }, () => ({ x, y })),
      10.5,
    );
    for (const [i, p] of result.entries()) {
      assert.ok(p.x >= 1 && p.x <= 99 && p.y >= 1 && p.y <= 99);
      for (const q of result.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 10.49);
    }
  }
});

test('transport names, line colors, and custom shop signs are searchable on the park plan',async()=>{
  const {field,build}=await import('./fixture-people.ts');
  const {STYLES}=await import('../src/content/architecture.ts');
  const s=field();
  const shop=build(s,'gift_shop',22,32);
  shop.facade={...STYLES[0].facade,sign:'Stripe Corner'};
  const tile=s.state.world.w*19+25;
  assert.ok(s.apply({type:'transport',plan:{kind:'gondola',color:'grape',name:'Treetops',open:true,
    stops:[{name:'Heron Bay',tile},{name:'Upper Hill',tile:tile+12}]}}).ok);
  const book=directory(s);
  assert.equal(searchStops(book,'Transport','').length,2);
  assert.equal(searchStops(book,'Highlights','Grape gondola').length,2);
  const p=searchStops(book,'Named','treetops heron')[0];
  assert.equal(p.x,25.5);assert.equal(p.y,19.5);
  assert.equal(p.ref.type,'station');
  assert.equal(searchStops(book,'Highlights','stripe corner')[0].ref.id,shop.id);
});

test('the guide distinguishes plazas, omits loose furniture and follows a named trail in order',async()=>{
  const {field,build,yard,pave}=await import('./fixture-people.ts');
  const s=field();
  const west=build(s,'tide_lab',11,22),east=build(s,'tide_lab',40,22);
  const flowers=build(s,'orchid_court',39,17);
  const spring=build(s,'spring_washrooms',19,19);
  build(s,'forest_table',19,12);
  build(s,'picnic_table',20,25);
  pave(s,21,23,1,1);build(s,'bench',21,23);
  const first=yard(s,11,32,7,7),last=yard(s,29,32,7,7);
  first.name='Yellow Hills';last.name='Blue Heights';
  s.state.trails=[{id:13980,name:'Hilltop Walk',color:'ochre',offer:'regular',stops:[first.id,last.id]}];
  const book=directory(s);
  assert.deepEqual(searchStops(book,'Plazas','').map(p=>p.ref.id),[flowers.id,west.id,spring.id,east.id]);
  assert.equal(searchStops(book,'Plazas','east tide')[0].ref.id,east.id);
  assert.equal(searchStops(book,'Plazas','west tide')[0].ref.id,west.id);
  assert.equal(searchStops(book,'Highlights','ORCHID')[0].ref.id,flowers.id);
  const trail=searchStops(book,'Animals','hilltop walk');
  assert.deepEqual(trail.map(p=>p.ref.id),[first.id,last.id]);
  assert.match(trail[1].sub,/^Stop 2/);
  assert.ok(!searchStops(book,'Highlights','Blue Heights')[0].sub.includes('Stop'));
});
