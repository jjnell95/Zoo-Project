// A breakout from start to finish: who could get out, the emergency while they are out, and the way home.
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Animal, Sim } from '../src/core/types.ts';
import { setLoose } from '../src/sim/animal-escape.ts';
import { field, herd, hire, pave, yard } from './fixture-people.ts';

const fed = (s: Sim) => { for (const a of s.state.animals) { a.health = 95; a.hunger = 90; a.happiness = 90; } for (const e of s.state.exhibits) { e.food = 30; } };
const out = (s: Sim, a: Animal, x: number, y: number) => { a.x = a.px = a.tx = x; a.y = a.py = a.ty = y; setLoose(s, a, 'jumped'); };

test('a vet who has to cross another exhibit on the way still brings the animal to its own', () => {
  // The lions live in a yard inside the zebra paddock, so the only way to their gate is through the zebras.
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 8, 1, 9);
  const inner = yard(s, x - 4, y - 24, 8, 8, 'glass_wall', 'savanna'), outer = s.d.byId.exhibit(yard(s, x - 10, y - 30, 20, 20, 'glass_wall', 'savanna').id)!;
  assert.notEqual(inner.id, outer.id);
  const [lion] = herd(s, 'lion', x, y - 20, 1), zebras = herd(s, 'zebra', x - 7, y - 27, 3); fed(s);
  assert.equal(lion.exhibit, inner.id); assert.ok(zebras.every(z => z.exhibit === outer.id)); lion.home = inner.id;
  hire(s, 'vet'); out(s, lion, x + 0.5, y - 4.5);
  let through = false;
  for (let i = 0; i < 4000 && (lion.escaped || lion.exhibit !== inner.id || s.state.staff.some(p => p.duty?.carry)); i++) { s.step(); fed(s); through ||= s.d.exhibitAt[Math.floor(lion.y) * s.state.world.w + Math.floor(lion.x)] === outer.id; }
  assert.ok(through, 'the walk went through the paddock');
  assert.equal(lion.exhibit, inner.id); assert.equal(lion.escaped, false); assert.equal(lion.home, inner.id);
  assert.deepEqual(zebras.map(z => [z.exhibit, z.escaped, s.state.animals.includes(z)]), zebras.map(() => [outer.id, false, true]), s.state.messages.map(m => m.text).join(' | '));
});
