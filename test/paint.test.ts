import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { body, box, fence, hash, land, ok, rect } from './core-util.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { BARRIER_IDS, BUILDINGS, BUILDING_IDS } from '../src/content/index.ts';
import { PAINTED, PAINTS, PAINT_IDS, SCHEMES, SCHEME_IDS, coatOf, hasAccent, paintable, stainable } from '../src/content/paints.ts';
import type { Building, Command, Sim } from '../src/core/types.ts';
import { exhibitBeside, MOST_WORDS, signFace } from '../src/sim/signs.ts';
import { barrierShape, buildingShape } from '../src/render/view-objects.ts';
import { paintedColors, wear, PAINT } from '../src/render/models-paint.ts';
import { roleOf } from '../src/render/surface-tag.ts';
import { buildingModel } from '../src/render/models.ts';
import { version } from '../src/render/view-lite.ts';
import { setType } from '../src/render/view-signs.ts';
import { Stage } from '../src/render/view.ts';

const put = (s: Sim, def: Building['def'], x: number, y: number, more: Partial<Extract<Command, { type: 'building' }>> = {}) => s.d.byId.building(ok(s, { type: 'building', def, x, y, rot: 0, ...more }).created![0])!;
/** A lawn with a path along y = 20, a stand, a shop and an exhibit south of it. */
function park() {
  const s = land(); ok(s, { type: 'path', tiles: box(s, 8, 20, 20, 1), path: 'brick' }); fence(s, 10, 14, 6, 6);
  return { s, stand: put(s, 'snack_kiosk', 20, 19), shop: put(s, 'gift_shop', 22, 18), e: s.state.exhibits[0] };
}
/** What a mark says: 0 nothing, 1 main, 2 accent. */
const role = roleOf;

test('paint, zoo colors, fence paint and sign words are free, previewed truly and undone exactly', () => {
  const { s, shop, e } = park(), sign = put(s, 'exhibit_sign', 12, 20);
  const orders: Command[] = [
    { type: 'paint', building: shop.id, coat: ['teal', null] }, { type: 'paint', building: shop.id, coat: ['own', 'rose'] }, { type: 'paint', building: shop.id, coat: null },
    { type: 'zooColors', colors: 'harbor' }, { type: 'zooColors', colors: ['grape', 'snow'] }, { type: 'zooColors', colors: null },
    { type: 'stain', exhibit: e.id, stain: 'navy' }, { type: 'stain', exhibit: e.id, stain: null }, { type: 'signWords', building: sign.id, words: 'Shh! Cubs asleep' }, { type: 'signWords', building: sign.id, words: '' },
  ];
  const at: string[] = [], cash = s.state.money;
  for (const c of orders) {
    const before = hash(s), plan = s.preview(c); assert.equal(hash(s), before, 'a preview leaves the zoo alone'); at.push(before);
    const done = s.apply(c); assert.deepEqual({ ok: done.ok, cost: done.cost }, { ok: plan.ok, cost: plan.cost }); assert.ok(done.ok, done.reason); assert.equal(done.cost, 0); assert.notEqual(hash(s), before);
    assert.equal(s.preview(c).ok, false, 'there is nothing left to do');
  }
  assert.equal(s.state.money, cash);
  for (const was of at.reverse()) { assert.ok(s.undo().ok); assert.equal(hash(s), was); }
  // Undo reaches back past the clock too.
  ok(s, orders[0]); ok(s, orders[6]); for (let i = 0; i < 30; i++) s.step(); assert.ok(s.undo().ok); assert.ok(s.undo().ok); assert.equal(s.d.byId.building(shop.id)!.paint, undefined); assert.equal(s.state.exhibits[0].stain, undefined);
});

test('what cannot be painted is refused in words, and nonsense is no paint', () => {
  const { s, stand, e } = park(), arch = put(s, 'flower_arch', 9, 20), hash0 = hash(s);
  for (const c of [
    { type: 'paint', building: arch.id, coat: ['teal', null] }, { type: 'paint', building: 9999, coat: ['teal', null] }, { type: 'paint', building: stand.id, coat: ['constructor', null] }, { type: 'paint', building: stand.id, coat: 'teal' },
    { type: 'zooColors', colors: 'toString' }, { type: 'zooColors', colors: ['teal'] }, { type: 'stain', exhibit: e.id, stain: 'plaid' }, { type: 'stain', exhibit: 77, stain: 'teal' }, { type: 'signWords', building: stand.id, words: 'Hi' },
  ]) { const o = s.apply(c as Command); assert.equal(o.ok, false, JSON.stringify(c)); assert.match(o.reason!, /^[A-Z].*\.$/); }
  assert.equal(hash(s), hash0);
  ok(s, { type: 'barrier', edges: rect(s, 24, 26, 4, 4), barrier: 'hedge' }); assert.match(s.apply({ type: 'stain', exhibit: s.state.exhibits.at(-1)!.id, stain: 'teal' }).reason!, /does not take paint/);
});

test('a painted zoo runs exactly like a plain one', () => {
  const run = (paint: boolean) => {
    const { s, stand, shop, e } = park(); put(s, 'exhibit_sign', 12, 20); body(s, 'zebra', 12, 16); body(s, 'zebra', 13, 17);
    if (paint) { ok(s, { type: 'zooColors', colors: 'candy' }); ok(s, { type: 'paint', building: stand.id, coat: ['navy', 'cream'] }); ok(s, { type: 'stain', exhibit: e.id, stain: 'poppy' }); }
    for (let i = 0; i < 900; i++) s.step();
    if (paint) { delete s.state.colors; delete s.d.byId.building(stand.id)!.paint; delete s.d.byId.exhibit(e.id)!.stain; } assert.ok(shop.open);
    return hash(s);
  };
  assert.equal(run(true), run(false));
});

test('paint goes with the zoo: through a save and into both halves of a divided exhibit', () => {
  const { s, shop, stand, e } = park(), sign = put(s, 'exhibit_sign', 12, 20, { words: '  Meet \u0007 the \n herd  ', paint: ['rose', null] });
  assert.equal(sign.words, 'Meet the herd'); assert.deepEqual(sign.paint, ['rose', null]);
  ok(s, { type: 'zooColors', colors: ['pine', 'cream'] }); ok(s, { type: 'paint', building: shop.id, coat: ['own', 'teal'] }); ok(s, { type: 'stain', exhibit: e.id, stain: 'navy' });
  assert.deepEqual(coatOf(s.state, shop), [null, 'teal']); assert.deepEqual(coatOf(s.state, stand), ['pine', 'cream']); assert.deepEqual(coatOf(s.state, { def: 'flower_arch' }), [null, null]);
  const text = saveSim(s), back = loadSim(text); assert.equal(saveSim(back), text); assert.deepEqual(back.state.colors, ['pine', 'cream']); assert.deepEqual(back.d.byId.building(shop.id)!.paint, ['own', 'teal']); assert.equal(back.state.exhibits[0].stain, 'navy');
  // Cut the exhibit in two: both halves keep the paint.
  ok(s, { type: 'barrier', edges: Array.from({ length: 6 }, (_, i) => rect(s, 13, 14, 1, 6)[2 + 2 * i]), barrier: 'split_rail' });
  assert.ok(s.state.exhibits.length >= 2); for (const x of s.state.exhibits) assert.equal(x.stain, 'navy');
  // Nothing an old save lacks appears in it by loading.
  const old = land(), plain = saveSim(old); assert.ok(!/"colors"|"paint"|"stain"|"words"/.test(plain)); assert.equal(saveSim(loadSim(plain)), plain);
});

test('bad looks in a save are dropped and the zoo opens', () => {
  const { s, stand, shop } = park(), sign = put(s, 'exhibit_sign', 12, 20), arch = put(s, 'flower_arch', 9, 20), anyway = (o: unknown) => o as never;
  s.state.colors = anyway('__proto__'); stand.paint = anyway(['teal', 'plaid']); shop.paint = anyway(['navy', null]); s.state.exhibits[0].stain = anyway(7); arch.paint = anyway(['teal', null]); arch.words = 'no room'; sign.words = `\u202e${'A long story '.repeat(9)}`;
  const t = loadSim(saveSim(s)), b = (id: number) => t.d.byId.building(id)!;
  assert.equal(t.state.colors, undefined); assert.equal(b(stand.id).paint, undefined); assert.deepEqual(b(shop.id).paint, ['navy', null]); assert.equal(t.state.exhibits[0].stain, undefined); assert.equal(b(arch.id).paint, undefined); assert.equal(b(arch.id).words, undefined);
  assert.ok(b(sign.id).words!.length <= MOST_WORDS && b(sign.id).words!.startsWith('A long story'));
  // Half a panda is no panda: what does not fit is left off whole, or it would not come back from a blueprint code the way it went in.
  ok(t, { type: 'signWords', building: sign.id, words: `${'a'.repeat(MOST_WORDS - 1)}\u{1F43C}` }); assert.equal(b(sign.id).words, 'a'.repeat(MOST_WORDS - 1));
});

test('a sign speaks for the exhibit beside it until the player writes on it', () => {
  const { s, e } = park(), sign = put(s, 'exhibit_sign', 12, 20), far = put(s, 'exhibit_sign', 26, 20), arch = put(s, 'welcome_arch', 17, 20);
  assert.equal(exhibitBeside(s, sign)?.id, e.id); assert.deepEqual(signFace(s, sign), { text: e.name, exhibit: e.id }); assert.deepEqual(signFace(s, far), { text: 'Test' }); assert.deepEqual(signFace(s, arch), { over: 'Welcome to', text: 'Test' });
  body(s, 'zebra', 12, 16); assert.equal(signFace(s, sign).species, 'zebra'); ok(s, { type: 'rename', ref: { type: 'exhibit', id: e.id }, name: 'Stripes' }); assert.equal(signFace(s, sign).text, 'Stripes');
  ok(s, { type: 'signWords', building: sign.id, words: '<b>Hello</b>' }); assert.equal(signFace(s, sign).text, '<b>Hello</b>', 'words are words and never markup'); assert.equal(signFace(s, sign).species, 'zebra');
  body(s, 'giraffe', 13, 16); for (const [words, id] of [['Zebra Heights', 'zebra'], ['Home of our giraffes', 'giraffe']] as const) { ok(s, { type: 'signWords', building: sign.id, words }); assert.equal(signFace(s, sign).species, id, 'the picture is of whom the words name'); }
  ok(s, { type: 'signWords', building: arch.id, words: 'Come in!' }); assert.deepEqual(signFace(s, arch), { text: 'Come in!' });
  // Between two exhibits it is the one at its back.
  fence(s, 10, 21, 6, 6); assert.equal(exhibitBeside(s, sign)?.id, e.id); assert.notEqual(exhibitBeside(s, { ...sign, rot: 2 })?.id, e.id);
});

test('lettering fills its field and no word is cut', () => {
  const wide = (l: string) => l.length * 55;
  for (const [text, lines] of [['Lions', 1], ['Tyrannosaurus Exhibit', 2], ['The very friendly red pandas', 3]] as const) { const t = setType(text, 300, 190, 3, wide); assert.equal(t.lines.join(' '), text); assert.equal(t.lines.length, lines, text); for (const l of t.lines) assert.ok(wide(l) * t.size / 100 <= 300.01); assert.ok(t.size * 1.06 * t.lines.length <= 190.01 && t.size > 20); }
});

const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
test('every building on the list has faces to paint and nothing else is touched', () => {
  for (const id of BUILDING_IDS) {
    const raw = buildingModel(id), shape = buildingShape(id), seen = new Set<number>();
    for (const [part, was] of [[shape.body, raw.body], [shape.spin, raw.spin]] as const) {
      if (!part || !was) continue; const glow = part.attributes.aGlow, keep = (was.userData.marks ?? []) as [number, number][];
      for (let i = 0; i < glow.count; i++) { const r = role(glow.getX(i)); if (!r) continue; seen.add(r); assert.equal(role(glow.getX(i - i % 3)), r, 'a face is painted whole'); if (part === shape.body) assert.ok(!keep.some(([at, n]) => i >= at && i < at + n), `${id}: the sign on the roof stays as it is`); }
      // As built, a shape has the very colors its builder gave it.
      assert.ok(same(part.attributes.color.array, was.attributes.color.array), id);
    }
    assert.equal(seen.size > 0, paintable(id), id); if (paintable(id)) { assert.ok(seen.has(1), `${id} has a main color`); assert.equal(seen.has(2), hasAccent(id), `${id} and its accent`); assert.equal(BUILDINGS[id].place, 'grounds'); }
  }
  assert.equal(new Set(PAINTED).size, PAINTED.length);
  for (const id of BARRIER_IDS) for (const gate of [false, true]) { const g = barrierShape(id, gate).body.attributes.aGlow, n = Array.from({ length: g.count }, (_, i) => role(g.getX(i))).filter(Boolean).length; if (gate) assert.ok(!n || stainable(id), id); else assert.equal(n > 0, stainable(id), id); for (let i = 0; gate && i < g.count; i += 3) if (role(g.getX(i))) assert.ok(Math.abs(barrierShape(id, true).body.attributes.position.getX(i)) > 0.2, `${id}: the zookeepers' door keeps its timber`); }
});

test('paint keeps the shades of a roof, stays in the lines from afar and never blinds', () => {
  const shop = buildingShape('gift_shop').body, C = paintedColors(shop, 'navy', null), was = shop.attributes.color, glow = shop.attributes.aGlow, tones = new Set<string>(); let kept = 0;
  for (let i = 0; i < C.count; i++) if (role(glow.getX(i)) === 1) tones.add([C.getX(i), C.getY(i), C.getZ(i)].map(v => v.toFixed(3)).join()); else { kept++; assert.equal(C.getX(i), was.getX(i)); }
  assert.ok(tones.size >= 3 && kept > 0); assert.ok(paintedColors(shop, 'snow', 'snow').array.every(v => v >= 0 && v <= 1));
  // The plain copies go by the face, not by the nearest corner, or the stripes of an awning would run.
  for (const [id, cell] of [['snack_kiosk', 0.02], ['snack_kiosk', 0.045], ['cafeteria', 0.045], ['carousel', 0.045]] as const) for (const g of [buildingShape(id).body, buildingShape(id).spin]) {
    if (!g) continue; const far = version(g, cell), a = far.attributes.aGlow, by = new Map<string, number>(), key = (q: THREE.BufferGeometry, i: number) => [0, 1, 2].map(k => q.attributes.color.getComponent(i, k).toFixed(4)).join();
    for (let i = 0; i < g.attributes.aGlow.count; i++) { const r = role(g.attributes.aGlow.getX(i)); by.set(key(g, i), (by.get(key(g, i)) ?? 0) | (1 << r)); }
    let marked = 0; for (let i = 0; i < a.count; i++) { const r = role(a.getX(i)); assert.equal(role(a.getX(i - i % 3)), r); assert.ok(by.get(key(far, i))! & (1 << r), `${id} at ${cell}`); if (r) marked++; } if (id !== 'carousel') assert.ok(marked > 12);
  }
});

test('painting a zoo adds no draw call, and every copy wears its own coat', () => {
  const { s, stand, shop, e } = park(); const stage = new Stage(s, true), go = (g: Parameters<Stage['frame']>[2] = null) => stage.frame(1 / 30, 1, g, null); stage.rig.resize(1200, 800); stage.rig.place(18, 18, 30); go();
  const count = () => { let n = 0; stage.scene.traverse(o => { if (o instanceof THREE.Mesh && o.visible) n++; }); return n; }, before = count(), coat = (id: number) => stage.houses.get(id)!.coat;
  ok(s, { type: 'zooColors', colors: 'harbor' }); ok(s, { type: 'paint', building: shop.id, coat: ['rose', null] }); ok(s, { type: 'stain', exhibit: e.id, stain: 'snow' }); go();
  assert.equal(count(), before); assert.deepEqual(coat(stand.id), [...SCHEMES.harbor.pairs[0]]); assert.deepEqual(coat(shop.id), ['rose', SCHEMES.harbor.pairs[2][1]]);
  // A coat tried on is seen at once and gone when the brush moves on. The zoo knows nothing of it.
  const now = hash(s); go({ kind: 'paint', building: stand.id, coat: ['grape', 'own'], ok: true }); assert.deepEqual(coat(stand.id), ['grape', null]); go(); assert.deepEqual(coat(stand.id), [...SCHEMES.harbor.pairs[0]]); assert.equal(hash(s), now);
  while (s.canUndo() && s.state.colors) s.undo(); go(); assert.deepEqual(coat(stand.id), [null, null]); stage.dispose();
});

test('the numbers a copy carries are the ones the shader reads', () => {
  assert.deepEqual(wear(0.74, null, null), [0.74, 0.74, 0.74], 'as built, the tint is what it always was');
  PAINT_IDS.forEach((id, i) => { assert.deepEqual(wear(1, id, null), [1, 2 + i, 1]); assert.deepEqual(wear(1, null, id), [1, 1, 2 + i]); assert.equal(Math.trunc(2 + i - 1.5), i, 'int(can - 1.5) finds the can'); });
  assert.match(PAINT, /int\(can - 1\.5\)/); assert.match(PAINT, /vInst\.gb = vInst\.rr/);
});

test('cans and schemes have plain names, distinct colors and contrast between main and accent', () => {
  const v = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, apart = (a: string, b: string) => Math.hypot(...v(a).map((x, i) => x - v(b)[i]));
  assert.equal(PAINT_IDS.length, 20); for (const a of PAINT_IDS) { assert.match(PAINTS[a].name, /^[A-Z][a-z]+( [a-z]+)?$/); for (const b of PAINT_IDS) if (a !== b) assert.ok(apart(PAINTS[a].hex, PAINTS[b].hex) > 32, `${a} and ${b}`); }
  assert.equal(SCHEME_IDS.length, 9); for (const id of SCHEME_IDS) { assert.ok(SCHEMES[id].blurb.endsWith('.') && !SCHEMES[id].blurb.includes('\u2014')); for (const [a, b] of SCHEMES[id].pairs) assert.ok(apart(PAINTS[a].hex, PAINTS[b].hex) > 60, `${id}: ${a} on ${b}`); }
});

/* ---- the brush in the player's hand */
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { edgeMid, hEdge } from '../src/core/grid.ts';
import { Binds } from '../src/ui/dom.ts';
import { buildingColors, signPanel, swatches } from '../src/ui/paint-shop.ts';

test('the brush tries a coat on, puts it on with one step of undo, and Alt+click takes colors along', () => withPage(() => {
  const { s, stand, shop, e } = park(), d = desk(s), { tools } = d, hover = (x: number, y: number, id = 0) => { d.point(x, y, id ? { type: 'building', id } : null); tools.nudge(); tools.frame(0.1); };
  tools.set({ kind: 'paint' }); tools.setOpts({ coat: ['rose', null] }); hover(20.5, 19.5, stand.id);
  assert.deepEqual(d.ghost(), { kind: 'paint', building: stand.id, coat: ['rose', null], ok: true }); assert.equal(tools.readout.cost, 'Free'); assert.equal(stand.paint, undefined, 'only tried on');
  assert.ok(tools.commit()); assert.deepEqual(stand.paint, ['rose', null]); assert.equal(tools.undoing(), 'the paint'); assert.equal(tools.tool?.kind, 'paint', 'the brush stays in hand');
  assert.equal(tools.commit(), false, 'it is that color already'); assert.ok(tools.undo()); assert.equal(stand.paint, undefined);
  // Its colors as they are to be seen go onto the brush, then onto the shop.
  ok(s, { type: 'paint', building: stand.id, coat: ['navy', 'cream'] }); d.point(20.5, 19.5, { type: 'building', id: stand.id }); d.world.fire('pointerdown', { altKey: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: 205, clientY: 195 });
  assert.deepEqual(tools.opts.coat, ['navy', 'cream']); hover(23, 19, shop.id); tools.commit(); assert.deepEqual(shop.paint, ['navy', 'cream']);
  // Held to a fence it paints all of it. Held to a lawn it does nothing.
  const w = s.state.world, m = edgeMid(w, hEdge(w, 12, 20)); d.point(m.x, m.y - 0.05); const at = d.app.game.view.pick(0, 0); at.edge = hEdge(w, 12, 20); tools.nudge(); tools.frame(0.1);
  assert.deepEqual(d.ghost(), { kind: 'paint', exhibit: e.id, stain: 'navy', ok: true }); tools.commit(); assert.equal(e.stain ?? s.d.byId.exhibit(e.id)!.stain, 'navy');
  hover(30.5, 30.5); assert.equal(d.ghost(), null); assert.equal(tools.commit(), false);
}));

test('a building takes its paint and its words along when it moves, and a new sign turns its back to the fence', () => withPage(() => {
  const { s, shop } = park(), arch = put(s, 'welcome_arch', 17, 20, { words: 'Hello!', paint: ['sky', null] }), d = desk(s), { tools } = d, to = (x: number, y: number) => { d.point(x, y); tools.nudge(); tools.frame(0.1); };
  tools.set({ kind: 'building', id: 'welcome_arch', move: arch.id }); to(19.5, 20.5); assert.ok(tools.commit()); const now = s.state.buildings.find(b => b.def === 'welcome_arch')!; assert.deepEqual([now.x, now.words, now.paint], [19, 'Hello!', ['sky', null]]);
  ok(s, { type: 'paint', building: shop.id, coat: ['teal', null] }); tools.set({ kind: 'building', id: 'exhibit_sign' }); to(12.5, 20.5); assert.equal(tools.opts.rot, 0); assert.match(tools.readout.note, /^Sign for /); assert.equal(tools.opts.finish, undefined);
  fence(s, 10, 21, 6, 6); ok(s, { type: 'barrier', edges: rect(s, 10, 14, 6, 6), barrier: null }); tools.set(null); tools.set({ kind: 'building', id: 'exhibit_sign' }); to(12.5, 20.5); assert.equal(tools.opts.rot, 2, 'the exhibit is south of the path now');
}));

test('the panels: a can for every paint, words for a sign, and nothing where nothing can be painted', () => withPage(() => {
  const { s, shop, stand } = park(), sign = put(s, 'exhibit_sign', 12, 20), arch = put(s, 'flower_arch', 9, 20), { app } = desk(s), b = new Binds(), ran: Command[] = []; (app as { run: unknown }).run = (c: Command) => { ran.push(c); return s.apply(c); };
  const el = buildingColors(app, b, () => shop) as unknown as Fake, rows = el.all('paint-row'); assert.equal(rows.length, 2); assert.equal(rows[0].all('can').length, PAINT_IDS.length+2); assert.equal(rows[0].all('can-zoo')[0].getAttribute('aria-pressed'), 'true');
  const teal = rows[0].all('can').find(c => c.getAttribute('title') === 'Teal')!; teal.fire('click'); assert.deepEqual(shop.paint, ['teal', null]); assert.equal(teal.getAttribute('aria-pressed'), 'true'); assert.equal(rows[0].all('paint-name')[0].textContent, 'Teal');
  assert.equal(buildingColors(app, b, () => arch), null); assert.equal(signPanel(app, b, () => stand), null); assert.ok((signPanel({ ...app, sim: () => s } as typeof app, b, () => sign) as unknown as Fake).textContent.includes(s.state.exhibits[0].name)); assert.equal(ran.length, 1);
  const row = swatches(b, 'Paint', () => null, () => {}, { none: null }) as unknown as Fake; for (const c of row.all('can')) assert.ok(c.getAttribute('aria-label'));
}));
