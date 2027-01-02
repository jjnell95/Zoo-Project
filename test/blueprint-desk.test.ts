// Blueprints in the player's hands: drawing a box, carrying what was in it, setting it down, the library in the browser, the pictures, and redo at the desk.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { box, fence, hash, land, ok } from './core-util.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { herd, field, yard } from './fixture-people.ts';
import { SPECIES } from '../src/content/index.ts';
import { idx } from '../src/core/grid.ts';
import type { Blueprint } from '../src/core/blueprint.ts';
import type { Ghost, Sim } from '../src/core/types.ts';
import { Ground } from '../src/render/view-ground.ts';
import { PrintGhost, fenceFlip } from '../src/render/view-blueprint.ts';
import { diorama } from '../src/render/view-diorama.ts';
import { Shade } from '../src/render/view-shade.ts';
import { printCode } from '../src/sim/blueprint-code.ts';
import { takeArea, turnPrint, type Taken } from '../src/sim/blueprint.ts';
import { contents, decodeShelf, dropPrint, keepPrint, nameFor, printFile, renamePrint, rereadShelf, savedPrints, MAX_SHELF, SHELF_SIZE } from '../src/ui/blueprints.ts';
import { everyItem, itemOf, itemOfTool, lockReason, matches, panelOf, TABS } from '../src/ui/catalogue.ts';
import { Binds, editable } from '../src/ui/dom.ts';
import { PaintPlan } from '../src/ui/paint-plan.ts';
import { printOptions } from '../src/ui/print-options.ts';
import type { Tool } from '../src/ui/tools.ts';

/** A small browser drawer that can be filled up. */
function drawer(room = Infinity) { const kept = new Map<string, string>(); (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > room) throw new Error('full'); kept.set(k, v); } }; rereadShelf(); return kept; }
function zoo(): Sim & { at: { x: number; y: number } } {
  const s = land({ size: [64, 64], money: 5e5 }), w = s.state.world, { x, y } = s.state.entrance; w.heights.fill(2); ok(s, { type: 'bulldoze', tiles: box(s, 2, 2, 60, 61).filter(t => t !== idx(w, x, y) && !s.d.buildingAt[t]), what: 'props' });
  ok(s, { type: 'path', tiles: box(s, x, y - 30, 1, 31), path: 'brick' }); fence(s, x + 2, y - 28, 7, 6); ok(s, { type: 'prop', items: [{ def: 'acacia', x: x + 3.5, y: y - 26.5 }, { def: 'oak', x: x + 5.5, y: y - 20.5 }] }); ok(s, { type: 'building', def: 'snack_kiosk', x: x + 1, y: y - 20, rot: 1 }); ok(s, { type: 'planFor', exhibit: s.state.exhibits[0].id, species: 'zebra' });
  (s as unknown as { undos: unknown[] }).undos.length = 0; return Object.assign(s, { at: { x, y } });
}
const press = (d: ReturnType<typeof desk>, x: number, y: number) => { const e = d.point(x, y); d.world.fire('pointerdown', { ...e, clientX: x * 10, clientY: y * 10 }); return e; }, let_go = (d: ReturnType<typeof desk>, x: number, y: number) => { const e = d.point(x, y); d.world.fire('pointerup', e); };
const click = (d: ReturnType<typeof desk>, x: number, y: number) => { press(d, x, y); let_go(d, x, y); }, drag = (d: ReturnType<typeof desk>, x0: number, y0: number, x1: number, y1: number) => { press(d, x0, y0); let_go(d, x1, y1); };
const stamp = (g: Ghost | null) => { assert.equal(g?.kind, 'stamp'); return g as Extract<Ghost, { kind: 'stamp' }>; };

test('drag a box, carry it off, turn and flip it, set it down twice, take it back and put it back', () => withPage(() => {
  drawer(); const s = zoo(), { x, y } = s.at, d = desk(s), { tools } = d; tools.set({ kind: 'copy' }); d.point(x + 20.5, y - 10.5); assert.match(tools.readout.note, /Drag a box/); assert.equal(tools.readout.bad, '');
  press(d, x + 0.5, y - 28.5); d.point(x + 9.5, y - 18.5); assert.match(tools.readout.note, /^10\u00a0×\u00a011 · 1 exhibit, 1 building and 2 plants$/); const lit = d.ghost() as Extract<Ghost, { kind: 'tiles' }>; assert.equal(lit.tiles.length, 110); assert.deepEqual(lit.frame, { x, y: y - 29, w: 10, h: 11 }); let_go(d, x + 9.5, y - 18.5);
  assert.deepEqual([tools.tool!.kind, tools.hand!.print.w, tools.hand!.part], ['stamp', 10, 'all']); assert.equal(d.ghost(), null, 'nothing is laid over the spot it came from');
  d.point(x - 14.5, y - 20.5); let g = stamp(d.ghost()); assert.ok(g.ok); assert.deepEqual([g.x, g.y, g.print.w, g.print.h], [x - 19, y - 26, 10, 11]); assert.ok(tools.readout.ready); assert.match(tools.readout.warn, /Guests cannot get in/);
  tools.rotate(1); d.point(x - 14.6, y - 20.5); g = stamp(d.ghost()); assert.deepEqual([g.print.w, g.print.h], [11, 10]); tools.flip(); d.point(x - 14.5, y - 20.5); assert.equal(stamp(d.ghost()).print, turnPrint(tools.hand!.print, 1, true));
  const before = hash(s); click(d, x - 14.5, y - 20.5); assert.equal(s.state.exhibits.length, 2); assert.equal(tools.tool!.kind, 'stamp', 'it stays in hand'); assert.match(d.said.at(-1)!, /ready for plains zebras/); const built = hash(s);
  click(d, x - 14.5, y - 40.5); assert.equal(s.state.exhibits.length, 3); assert.match(tools.undoing(), /the copy/); assert.ok(tools.undo() && tools.undo()); assert.ok(hash(s) === before); assert.match(tools.redoing(), /the copy/); assert.ok(tools.redo()); assert.ok(hash(s) === built); assert.match(d.said.at(-1)!, /^Put back the copy\. That cost \$/); assert.ok(tools.redo()); assert.equal(tools.canRedo(), false); assert.equal(tools.redo(), false);
  // On top of itself: no scolding, it is there.
  d.point(x - 10, y - 5); d.point(x - 14.5, y - 40.5); assert.match(tools.readout.note, /there already/); assert.equal(tools.readout.bad, '');
}));

test('a click takes what is under it, the choices can be changed in hand, and nothing to take says so', () => withPage(() => {
  drawer(); const s = zoo(), { x, y } = s.at, d = desk(s), { tools } = d; tools.set({ kind: 'copy' }); click(d, x + 5.5, y - 25.5); assert.deepEqual([tools.hand!.part, tools.hand!.print.w, tools.hand!.print.h, tools.hand!.print.fence.length], ['exhibit', 7, 6, 26]);
  tools.set({ kind: 'copy' }); click(d, x + 1.5, y - 19.5); assert.deepEqual([tools.hand!.print.stands.length, tools.hand!.print.w], [1, 1]);
  tools.set({ kind: 'copy' }); click(d, x + 25.5, y - 5.5); assert.equal(tools.tool!.kind, 'copy'); assert.match(d.said.at(-1)!, /Drag a box/);
  tools.setOpts({ part: 'exhibit' }); drag(d, x + 3.5, y - 27.5, x + 5.5, y - 24.5); assert.equal(tools.tool!.kind, 'copy'); assert.match(d.said.at(-1)!, /all the way around/); tools.setOpts({ part: 'all' });
  drag(d, x + 0.5, y - 28.5, x + 9.5, y - 18.5); tools.include('garden'); assert.equal(tools.hand!.print.plants.length, 2); assert.equal(tools.hand!.print.fence.length, 0); tools.include('built'); assert.equal(tools.hand!.print.path.filter(Boolean).length, 11); tools.include('all'); assert.equal(tools.hand!.print.fence.length, 26);
  tools.copyExhibit(s.state.exhibits[0].id); assert.equal(tools.hand!.print.fence.length, 26); assert.equal(tools.cancel(), true); assert.equal(tools.tool, null); assert.ok(tools.again()); assert.equal(tools.tool!.kind, 'stamp');
  // No more than forty tiles a side, however far the pointer goes.
  tools.set({ kind: 'copy' }); press(d, 4.5, 4.5); d.point(60.5, 9.5); assert.match(tools.readout.warn, /40 by 40/); assert.match(tools.readout.note, /^40\u00a0×\u00a06/); let_go(d, 60.5, 9.5); assert.equal(tools.hand!.print.w, 40);
}));

test('moving picks the place up, shows where it was, sets it down once and is one step back', () => withPage(() => {
  drawer(); const s = zoo(), { x, y } = s.at, d = desk(s), { tools } = d, before = hash(s); tools.set({ kind: 'copy', move: true }); click(d, x + 5.5, y - 25.5); d.point(x + 19.5, y - 25); const g = stamp(d.ghost()); assert.equal(g.from!.length, 42); assert.ok(g.ok);
  click(d, x + 19.5, y - 25); assert.equal(tools.tool, null); assert.equal(s.state.exhibits.length, 1); assert.equal(s.d.exhibitAt[idx(s.state.world, x + 5, y - 25)], 0); assert.match(tools.undoing(), /the move/); tools.undo(); assert.ok(hash(s) === before); assert.ok(tools.redo());
  herd(s, 'zebra', x + 18, y - 25, 2); tools.set({ kind: 'copy', move: true }); press(d, x + 19.5, y - 25); assert.match(tools.readout.warn, /Animals live in/); let_go(d, x + 19.5, y - 25); assert.equal(tools.tool!.kind, 'copy'); assert.match(d.said.at(-1)!, /Move them out first/);
  tools.set({ kind: 'copy' }); click(d, x + 19.5, y - 25); assert.equal(tools.tool!.kind, 'stamp', 'a copy may be taken at any time');
}));

test('a blueprint saved in another tab survives saving, renaming and deleting in this one', () => {
  const kept = drawer(), s = zoo(), { x, y } = s.at, print = (takeArea(s, { x, y: y - 29, w: 10, h: 11 }) as Taken).print, KEY = 'zd-blueprints-v1';
  const names = () => { rereadShelf(); return savedPrints().map(e => e.print.name); }, beside = (name: string) => { const all = JSON.parse(kept.get(KEY)!) as { id: number; code: string }[]; kept.set(KEY, JSON.stringify([...all, { id: Math.max(...all.map(e => e.id)) + 1, code: printCode({ ...print, name }) }])); };
  const mine = keepPrint(print, 'From A'); assert.ok(typeof mine !== 'string'); beside('From B'); assert.ok(typeof keepPrint(print, 'Also A') !== 'string'); assert.deepEqual(names(), ['Also A', 'From A', 'From B']); assert.equal(new Set(savedPrints().map(e => e.id)).size, 3);
  beside('B again'); assert.equal(renamePrint(mine.id, 'New A'), ''); assert.deepEqual(names(), ['Also A', 'New A', 'From B', 'B again']);
  beside('B last'); assert.equal(dropPrint(mine.id), ''); assert.deepEqual(names(), ['Also A', 'From B', 'B again', 'B last']);
});

test('another tool taken up halfway through a drag puts nothing down when the button comes up', () => withPage(() => {
  drawer(); const s = zoo(), { x, y } = s.at, d = desk(s), { tools } = d; tools.set({ kind: 'copy' }); click(d, x + 5.5, y - 25.5); const { edits } = s;
  tools.set({ kind: 'path', id: 'brick' }); press(d, x + 14.5, y - 10.5); d.point(x + 19.5, y - 12.5); assert.ok(tools.again()); let_go(d, x + 19.5, y - 12.5); assert.equal(s.edits, edits); click(d, x + 19.5, y - 12.5); assert.equal(s.edits, edits + 1);
}));

test('a blueprint that is still locked here can be kept, shared and thrown away, and a locked copy can be taken another way', () => withPage(() => {
  drawer(); const s = zoo(), { x, y } = s.at, d = desk(s), { tools } = d, b = new Binds(() => true), words = (t: Tool) => printOptions(d.app, t, b).map(e => e.textContent).join(' '), e = keepPrint(sample(s), 'Stripes'); assert.ok(typeof e !== 'string');
  tools.see(`s${e.id}`); assert.equal(tools.tool, null); assert.equal(tools.hand!.print, e.print); assert.equal(words({ kind: 'stamp', id: `s${e.id}` }), 'RenameShare'); tools.set({ kind: 'stamp', id: `s${e.id}` }); assert.equal(words(tools.tool!), 'TurnFlip Join fencesShare paths Test habitat RenameShare');
  tools.set({ kind: 'copy' }); click(d, x + 5.5, y - 25.5); assert.match(words(tools.tool!), /Garden.*Turn.*Save/); drawer();
}));

test('redo at the desk: a moved building goes in one step, brushstrokes of a plan too, and new work forgets it', () => withPage(() => {
  drawer(); const s = zoo(), { x, y } = s.at, d = desk(s), { tools } = d, b = s.state.buildings.find(q => q.def === 'snack_kiosk')!; ok(s, { type: 'setPrice', building: b.id, price: 2.5 }); tools.set({ kind: 'building', id: 'snack_kiosk', move: b.id }); click(d, x + 1.5, y - 10.5);
  const now = () => s.state.buildings.filter(q => q.def === 'snack_kiosk').map(q => [q.y, q.price]); assert.deepEqual(now(), [[y - 11, 2.5]]); const moved = hash(s); tools.undo(); assert.deepEqual(now(), [[y - 20, 2.5]]); assert.ok(tools.redo()); assert.deepEqual(now(), [[y - 11, 2.5]]); assert.ok(hash(s) === moved); tools.undo(); assert.deepEqual(now(), [[y - 20, 2.5]]);
  for (let i = 0; i < 5; i++) s.step(); assert.ok(tools.redo()); assert.equal(now().length, 1); assert.equal(now()[0][0], y - 11); tools.undo(); assert.equal(now()[0][0], y - 20);
  tools.set({ kind: 'path', id: 'brick' }); assert.ok(tools.canRedo()); drag(d, x + 20.5, y - 5.5, x + 24.5, y - 5.5); assert.equal(tools.canRedo(), false); assert.equal(tools.redoing(), '');
  const plan = new PaintPlan(), t = (tile: number, terrain: 'sand' | 'savanna') => ({ type: 'terrain', tiles: [tile, tile + 1], terrain } as const), paint = (q: ReturnType<typeof t>) => plan.add(s, { ...q, tiles: [...q.tiles] }), look = () => JSON.stringify(plan.command(s)); paint(t(300, 'sand')); paint(t(301, 'savanna')); const two = look(); plan.undo(); const one = look(); plan.undo(); assert.equal(plan.size, 0); assert.equal(plan.undone, 2); plan.redo(); assert.equal(look(), one); plan.redo(); assert.equal(JSON.stringify(plan.command(s)!.soils!.slice().sort()), JSON.stringify(JSON.parse(two).soils.sort())); assert.equal(plan.undone, 0); plan.undo(); paint(t(400, 'sand')); assert.equal(plan.undone, 0);
}));

const sample = (s = zoo()): Blueprint => (takeArea(s, { x: (s as ReturnType<typeof zoo>).at.x, y: (s as ReturnType<typeof zoo>).at.y - 29, w: 10, h: 11 }) as Taken).print;
test('the library keeps, renames and deletes, survives a reload, and is bounded and checked', () => {
  const kept = drawer(), p = sample(), a = keepPrint(p, 'Zebra corner'); assert.ok(typeof a !== 'string'); assert.equal((keepPrint(p, 'Zebra corner') as typeof a).id, a.id, 'twice is once'); const b = keepPrint(turnPrint(p, 1), 'Zebra corner'); assert.ok(typeof b !== 'string' && b.id !== a.id);
  rereadShelf(); assert.deepEqual(savedPrints().map(e => [e.id, e.print.name, e.print.w]), [[b.id, 'Zebra corner', 11], [a.id, 'Zebra corner', 10]]); assert.equal(renamePrint(a.id, 'Stripes'), ''); assert.equal(itemOf(`bp:s${a.id}`)!.name, 'Stripes'); assert.equal(dropPrint(b.id), ''); rereadShelf(); assert.deepEqual(savedPrints().map(e => e.print.name), ['Stripes']);
  const raw = [...kept.values()][0], good = JSON.parse(raw)[0].code as string; assert.equal(decodeShelf('{').length, 0); assert.equal(decodeShelf('7').length, 0); assert.equal(decodeShelf(JSON.stringify([null, 5, { id: 1 }, { id: 1, code: 'ZB1.x' }, { id: 'a', code: good }, { id: 2, code: good }, { id: 2, code: good }, { id: -1, code: good }])).length, 1);
  assert.equal(decodeShelf(JSON.stringify(Array.from({ length: 90 }, (_, i) => ({ id: i + 1, code: good })))).length, SHELF_SIZE); for (let i = 1; i < SHELF_SIZE; i++) assert.ok(typeof keepPrint(p, `No. ${i}`) !== 'string', `${i}`); assert.match(keepPrint(p, 'One more') as string, /library is full/); assert.ok(MAX_SHELF < 5e6);
  drawer(50); assert.match(keepPrint(p, 'Too big') as string, /could not save/); assert.equal(savedPrints().length, 0); (globalThis as Record<string, unknown>).localStorage = undefined; rereadShelf(); assert.equal(savedPrints().length, 0); drawer();
});

test('in the catalog: next to Places, priced, searchable, locked by research, named after what is in it', () => {
  drawer(); const s = zoo(), p = sample(s), tabs = panelOf('blueprints')!.tabs.map(t => t.id); assert.equal(tabs.indexOf('blueprints'), tabs.indexOf('places') + 1); assert.ok(TABS.find(t => t.id === 'blueprints')!.hint.length < 120);
  assert.equal(nameFor(p), `${SPECIES.zebra.name} exhibit`); assert.equal(contents(p), '1 exhibit, 1 building and 2 plants'); const e = keepPrint(p, nameFor(p)); assert.ok(typeof e !== 'string'); assert.equal(nameFor(p), `${SPECIES.zebra.name} exhibit 2`); assert.equal(printFile('Ría / 7!'), 'ría-7.blueprint.txt'); assert.equal(printFile('***'), 'blueprint.blueprint.txt');
  const it = itemOf(`bp:s${e.id}`)!; assert.equal(it.price, s.preview({ type: 'stamp', print: p, x: s.at.x - 15, y: s.at.y - 25, rot: 0 }).cost + p.soil.filter(Boolean).length, 'on ground of another kind it would cost the turf as well'); assert.ok(everyItem().includes(it) && matches(it, 'zebra') && !matches(it, 'lion')); assert.equal(itemOfTool({ kind: 'stamp', id: `s${e.id}` }), it); assert.equal(itemOfTool({ kind: 'copy', move: true })!.key, 'bc:move');
  assert.equal(lockReason(s, it), ''); const glass = keepPrint({ ...p, fence: p.fence.map(([q]) => [q, 'tank_glass']) }, 'Glass'); assert.match(lockReason(land({ allResearch: false }), itemOf(`bp:s${(glass as typeof e).id}`)!), /^Research .+ first\./); drawer();
});

test('the ghost draws every part once in few calls, follows without rebuilding, and the picture has everything in it', () => {
  const s = zoo(), p = sample(s), root = new THREE.Group(), relief = new Ground(root, new Shade(), s).relief, ink = () => ({ solid: new THREE.MeshLambertMaterial(), leaf: new THREE.MeshLambertMaterial() }), inks = { good: ink(), bad: ink() }, g = new PrintGhost(inks), show = (over: object = {}) => g.show(s, { kind: 'stamp', print: p, x: 8, y: 9, ok: true, ...over }, relief, 'summer');
  show(); const rows = () => g.root.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh), first = rows(); assert.ok(first.length >= 4 && first.length <= 9, `${first.length} draws`); assert.equal(Math.max(...first.map(m => m.count)), 26, 'all of the fence in one');
  const m = new THREE.Matrix4(), at = (i: number) => { first[i].getMatrixAt(0, m); return [m.elements[12], m.elements[14]]; }, a = first.map((_, i) => at(i)); show({ x: 11, y: 7 }); assert.deepEqual(rows(), first, 'moved, not made again'); first.forEach((_, i) => { const [x, z] = at(i); assert.ok(Math.abs(x - a[i][0] - 3) < 1e-5 && Math.abs(z - a[i][1] + 2) < 1e-5); });
  show({ ok: false, bad: [idx(s.state.world, 9, 10)] }); assert.ok(first.every(q => q.material === inks.bad.solid || q.material === inks.bad.leaf)); show({ x: -4, y: 60 }); show({ print: turnPrint(p, 1) }); assert.notDeepEqual(rows(), first); g.hide(); assert.equal(rows().length, 0); g.dispose();
  // A fence shows its face to the guests on all four sides, however it is turned.
  for (const rot of [0, 1, 2, 3] as const) { const q = turnPrint(p, rot, rot > 1), faces = q.fence.map(([e, id]) => fenceFlip(q, e, id)); assert.equal(faces.filter(Boolean).length, 13); }
  const model = new THREE.Group(), clear: (() => void)[] = [], mat = new THREE.MeshLambertMaterial(), points = diorama(model, p, { solid: mat, leaf: mat, lit: mat, pane: mat, depth: mat }, clear); assert.ok(model.children.length > 26 + 2 + 1); assert.ok(points.every(v => v.x >= -0.1 && v.x <= p.w + 0.1 && v.z >= -0.1 && v.z <= p.h + 0.1)); for (const c of clear) c(); assert.ok(printCode(p).length < 700);
});

test('Enter puts a name in, once', () => withPage(() => {
  let name = 'Old', stopped = 0; const box = editable(new Binds(() => true), 'Name', () => name, v => { name = v; }) as unknown as Fake, [show, input] = box.children, key = (k: string) => input.fire('keydown', { key: k, preventDefault: () => { stopped++; } });
  show.fire('click'); assert.equal(input.hidden, false); input.value = 'New'; key('Enter'); assert.equal(name, 'New'); assert.equal(input.hidden, true); assert.equal(stopped, 1, 'or the browser presses the button that has the focus again');
}));

test('a close-up in a dense forest keeps a selected ground plant and follows it around a turn',()=>{
  const w=29,h=25,n=w*h;
  const p:Blueprint={name:'Woodland',w,h,soil:Array(n).fill('woodland'),path:Array(n).fill(null),
    plants:Array.from({length:n},(_,i)=>({def:i===n-1?'royal_fern':'oak',x:i%w+.5,y:Math.floor(i/w)+.5,
      form:0,rot:0,scale:1})),stands:[],rooms:[],fence:[]};
  const ink=new THREE.MeshLambertMaterial(),inks={solid:ink,leaf:ink,lit:ink,pane:ink,depth:ink};
  for(const turn of [0,1,2,3] as const){
    const root=new THREE.Group(),clear:(()=>void)[]=[],plan=turnPrint(p,turn);
    const spot=plan.plants[n-1];
    assert.equal(spot.def,'royal_fern');
    const study={index:n-1,center:new THREE.Vector3(),half:0,close:turn%2===0};
    diorama(root,plan,inks,clear,undefined,undefined,undefined,study);
    assert.ok(study.half>1&&study.center.y>0);
    assert.equal(study.center.x,spot.x);assert.equal(study.center.z,spot.y);
    clear.forEach(f=>f());
  }
  ink.dispose();
});

test('a model of adjoining land and sea marks only the tank bottom for reef textures',()=>{
  const s=field(),wood=yard(s,17,10,7,7,'steel_mesh','woodland');
  const e=yard(s,9,10,8,7,'reef_wall','sand');
  assert.ok(e.tank&&!s.d.byId.exhibit(wood.id)!.tank);
  const scene=takeArea(s,{x:8,y:9,w:17,h:9});
  if(typeof scene==='string')return assert.fail(scene);
  const model=new THREE.Group(),clear:(()=>void)[]=[],ink=new THREE.MeshLambertMaterial(),soil=ink.clone();
  diorama(model,scene.print,{solid:ink,leaf:ink,lit:ink,pane:ink,depth:ink,soil},clear);
  const bed=model.children.find(q=>q instanceof THREE.Mesh&&q.material===soil) as THREE.Mesh;
  assert.ok(bed);
  const {aBank,aRoad,position}=bed.geometry.attributes;
  assert.equal(aRoad.count,position.count);assert.equal(aBank.count,position.count);
  let water=0,land=0;
  for(let i=0;i<position.count;i+=3){
    const x:number=(position.getX(i)+position.getX(i+1)+position.getX(i+2))/3+scene.area.x;
    const z:number=(position.getZ(i)+position.getZ(i+1)+position.getZ(i+2))/3+scene.area.y;
    if(x>9&&x<17&&z>10&&z<17){
      assert.equal(aBank.getX(i),-2);
      assert.equal(aRoad.getX(i),-2-s.state.world.terrain[Math.floor(z)*s.state.world.w+Math.floor(x)]);
      water++;
    }else{
      assert.notEqual(aBank.getX(i),-2);land++;
    }
  }
  assert.ok(water&&land);
  clear.forEach(f=>f());ink.dispose();soil.dispose();
});
