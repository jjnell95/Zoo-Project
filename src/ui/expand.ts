import { REGIONS, REGION_IDS, isRegion } from '../content/regions.ts';
import { TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { expansionOffset, expansionSizes, extensionLand } from '../sim/expand.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { btn } from './parts.ts';
import { drawPlan } from './minimap.ts';

export function expansionPanel(app: App, cancel: () => void, opened: () => void) {
  const sim = app.sim(), s = sim.state, old = s.world.w;
  const size = h('select', { 'aria-label': 'New map size' },
    expansionSizes(s).map(n => h('option', { value: n }, n + ' × ' + n)));
  const trees = h('select', { 'aria-label': 'New landscape' },
    h('option', { value: '' }, 'Open grass'),
    REGION_IDS.map(id => h('option', { value: id }, REGIONS[id].label)));
  const region = () => isRegion(trees.value) ? trees.value : undefined;
  const title = h('b'), area = h('span'), note = h('small', { role: 'status' });
  const map = h('canvas', { width: 480, height: 480, role: 'img' });
  const original = h('canvas');
  drawPlan(sim, original);
  const draw = () => {
    const n = Number(size.value), { dx, dy } = expansionOffset(old, n);
    const { world, plants } = extensionLand(s, n, region());
    const surrounding = h('canvas', { width: n, height: n });
    const layer = surrounding.getContext('2d')!;
    world.terrain.forEach((t, i) => {
      layer.fillStyle = TERRAIN[TERRAIN_IDS[t]].color;
      layer.fillRect(i % n, Math.floor(i / n), 1, 1);
    });
    layer.fillStyle = '#235337';
    for (const { tile } of plants) layer.fillRect(tile % n, Math.floor(tile / n), 1, 1);
    const g = map.getContext('2d')!, scale = map.width / n;
    g.drawImage(surrounding, 0, 0, map.width, map.height);
    g.drawImage(original, dx * scale, dy * scale, old * scale, old * scale);
    g.lineWidth = 4;
    g.strokeStyle = '#fff7d5';
    g.strokeRect(dx * scale, dy * scale, old * scale, old * scale);
    title.textContent = (n * n).toLocaleString('en-US') + ' tiles';
    area.textContent = (n * n / (old * old)).toLocaleString('en-US', { maximumFractionDigits: 1 }) + '× the current area';
    map.setAttribute('aria-label', 'Your ' + old + ' × ' + old + ' zoo with ' + dy + ' new rows to the north and ' + dx + ' columns on either side.');
    note.textContent = n > 128 ? 'Large forests work best on a fast desktop.' : '';
  };
  size.onchange = trees.onchange = draw;
  draw();
  const expand = btn('Open larger zoo', () => {
    const reason = app.game.expand(Number(size.value), region());
    if (reason) { note.textContent = reason; app.sfx('deny'); return; }
    opened();
    app.sfx('open');
    app.toast('Expanded to ' + size.value + ' × ' + size.value + '. The new park is paused.', 'good');
  }, { kind: 'main', icon: 'map' });
  return h('div', { class: 'od-copy od-expand' },
    h('div', { class: 'od-land' }, map,
      h('div', null, title, area,
        h('label', { class: 'od-newname' }, 'New map size', size),
        h('label', { class: 'od-newname' }, 'New landscape', trees))),
    h('p', null, 'Your current park stays inside the white outline. The new land extends north, east and west.'),
    h('p', null, 'Keep the date, animals, staff, guests and accounts in a separate copy. Undo history starts fresh.'),
    note, h('div', { class: 'btns end' }, btn('Cancel', cancel), expand));
}
