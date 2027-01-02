import test from 'node:test'; import assert from 'node:assert/strict'; import { loadSim, saveSim } from '../src/sim/sim.ts'; import { shaped, shapedExhibit, shapedVisit } from '../src/sim/shapes.ts'; import { rememberUnpack } from '../src/render/gl-memory.ts'; import { park } from './robust-stroll.ts';

test('animals, exhibits and visits keep one list of fields, however long the zoo runs', () => {
  const first = park('glen'); delete first.state.planning; for (let i = 0; i < 300; i++) first.step();
  const s = loadSim(saveSim(first)), was = JSON.stringify(Object.keys(shaped({} as never))), rooms = JSON.stringify(Object.keys(shapedExhibit({} as never))), visits = JSON.stringify(Object.keys(shapedVisit({} as never)));
  for (let i = 0; i < 600; i++) s.step();
  assert.ok(s.state.animals.length > 0 && s.state.guests.some(g => g.visit));
  for (const a of s.state.animals) assert.equal(JSON.stringify(Object.keys(a)), was, `${a.name} the ${a.species}`);
  for (const e of s.state.exhibits) assert.equal(JSON.stringify(Object.keys(e)), rooms, e.name);
  for (const g of s.state.guests) if (g.visit) assert.equal(JSON.stringify(Object.keys(g.visit)), visits, g.name);
});

test('an empty field is not written to the save, and a zoo goes on the same after it is opened', () => {
  const a = park('glen'); delete a.state.planning; for (let i = 0; i < 200; i++) a.step();
  const text = saveSim(a), b = loadSim(text); assert.ok(!text.includes('"~u"')); assert.equal(saveSim(b).length, text.length);
  for (let i = 0; i < 200; i++) { a.step(); b.step(); }
  assert.equal(b.state.rng, a.state.rng); assert.deepEqual(b.state.animals.map(q => [q.id, q.x, q.y, q.hunger]), a.state.animals.map(q => [q.id, q.x, q.y, q.hunger]));
});

test('the graphics card is asked for its unpack settings once', () => {
  let asked = 0, lost = () => {}; const real = new Map<number, number>([[1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [9, 77]]);
  const gl = { UNPACK_ROW_LENGTH: 1, UNPACK_IMAGE_HEIGHT: 2, UNPACK_SKIP_PIXELS: 3, UNPACK_SKIP_ROWS: 4, UNPACK_SKIP_IMAGES: 5, getParameter: (n: number) => { asked++; return real.get(n); }, pixelStorei: (n: number, v: number) => { real.set(n, v); }, createFramebuffer: () => ({}), bindFramebuffer: () => {} } as unknown as WebGL2RenderingContext;
  rememberUnpack(gl, { addEventListener: (_, f) => { lost = f; } }); asked = 0;
  gl.pixelStorei(1, 512); gl.pixelStorei(8, 3);
  assert.equal(gl.getParameter(1), 512); assert.equal(real.get(1), 512); assert.equal(real.get(8), 3); assert.equal(asked, 0);
  assert.equal(gl.getParameter(9), 77); assert.equal(asked, 1);
  lost(); assert.equal(gl.getParameter(1), 0);
});

test('a framebuffer three made before the graphics context was lost is stood in for by one that works', () => {
  let restore = () => {}, bound: unknown;
  const gl = { getParameter: () => 0, pixelStorei() {}, createFramebuffer: () => ({}), bindFramebuffer: (_: number, f: unknown) => { bound = f; } } as unknown as WebGL2RenderingContext;
  const early = gl.createFramebuffer()!, bind = (f: WebGLFramebuffer | null) => { gl.bindFramebuffer(1, f); return bound; };
  rememberUnpack(gl, { addEventListener: (_, f) => { restore = f; } });
  const old = gl.createFramebuffer()!;
  assert.equal(bind(early), early); assert.equal(bind(old), old);
  restore();
  const second = bind(early);
  assert.notEqual(second, early); assert.equal(bind(early), second, 'and the same one every time');
  assert.notEqual(bind(old), old); assert.notEqual(bind(old), second);
  const made = gl.createFramebuffer()!;
  assert.equal(bind(made), made); assert.equal(bind(null), null);
  restore();
  const third = bind(early);
  assert.ok(third !== early && third !== second); assert.equal(bind(early), third);
  assert.notEqual(bind(made), made);
});
