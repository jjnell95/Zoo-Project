import test from 'node:test';
import assert from 'node:assert/strict';
import { field, pathRevision, walkable } from '../src/sim/paths.ts';
import { box, land, ok } from './core-util.ts';

test('a lone paving stone counts as a change to the walks', () => {
  const s = land(), t = box(s, 10, 10, 1, 1)[0], before = pathRevision(s);
  assert.equal(field(s, t)[t], 0xffff, 'nothing to stand on yet');
  ok(s, { type: 'path', tiles: [t], path: 'gravel' });
  assert.ok(walkable(s, t));
  assert.notEqual(pathRevision(s), before);
  assert.equal(field(s, t)[t], 0, 'the field remembered from before it was laid is thrown away');
});
