import test from 'node:test';
import assert from 'node:assert/strict';
import type { PropId } from '../src/core/types.ts';
import { PROP_IDS } from '../src/content/ids.ts';
import { PROPS } from '../src/content/props.ts';
import { LEAF, leafBoard, leafCell, type LeafId } from '../src/render/view-texture.ts';
import { propShape } from '../src/render/view-objects.ts';
import { field, must, yard } from './fixture-people.ts';
import { spawnAnimal, tickAnimals } from '../src/sim/animals.ts';

test('every leaf, flower and reef texture contains detail within its own cell', () => {
  const image = leafBoard().image;
  const bytes = image.data as Uint8Array;
  const ids = Object.keys(LEAF) as LeafId[];
  assert.equal(new Set(Object.values(LEAF)).size, ids.length);
  for (const id of ids) {
    const [u,v,s] = leafCell(id);
    assert.ok(u >= 0 && v >= 0 && u+s <= 1 && v+s <= 1,id);
    let filled = 0, empty = 0, low = 255, high = 0;
    for (let y=0;y<64;y++) for (let x=0;x<64;x++) {
      const px = Math.floor((u+s*(x+.5)/64)*image.width), py = Math.floor((v+s*(y+.5)/64)*image.height);
      const p = (py*image.width+px)*4;
      if (bytes[p+3]>128) {
        filled++;
        low = Math.min(low,bytes[p+1]);
        high = Math.max(high,bytes[p+1]);
      } else empty++;
    }
    assert.ok(filled > 160, id + ' visible');
    if (id !== 'solid') assert.ok(high-low>50,id+' shading');
    if (id !== 'solid' && id !== 'hedge') assert.ok(empty>50,id+' outline');
  }
});

test('tank materials distinguish soft growth and solid colonies', () => {
  for (const id of PROP_IDS) {
    const d = PROPS[id];
    if (d.flexible) assert.ok(d.needs === 'tank' || d.needs === 'tidal',id);
    if (d.needs !== 'tank') continue;
    const shape = propShape(id,1,'summer');
    const sway = shape.attributes.aSway.array as Float32Array;
    assert.equal(sway.some(x => x>0),!!d.flexible || id==='anemone' || id==='sea_fan',id);
  }
});

test('fish can swim through a kelp bed and rise over a coral ledge', () => {
  const over = (def: PropId) => {
    const s = field({seed:39});
    yard(s,8,8,12,12,'tank_glass','sand');
    must(s,{type:'prop',items:[{def,x:13.25,y:13.25}]});
    const a = spawnAnimal(s,'blue_tang','m',13.16,13.36);
    a.act='swim'; a.actUntil=100; a.heading=0; a.tx=17.5; a.ty=13.36;
    a.tz=a.z=a.pz=.26;
    for (let i=0;i<6;i++) { s.state.tick++; tickAnimals(s); }
    assert.ok(a.x>13.16 && a.x<14);
    return a.z;
  };
  assert.ok(over('table_coral')>.33);
  assert.equal(over('ribbon_kelp'),.26);
  assert.equal(over('bladderwrack'),.26);
});
