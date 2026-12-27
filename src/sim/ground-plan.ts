import { homeSpecies } from './coastal.ts';
import { growsOn } from '../core/roots.ts';
import type { Exhibit, Sim, SpeciesId, TerrainId, World } from '../core/types.ts';
import { PROPS, SPECIES, TERRAIN, TERRAIN_IDS, soilType } from '../content/index.ts';

export interface GroundGoal { id: TerrainId; have: number; want: number; share: number }
export interface PaintTarget { exhibit: number; species: SpeciesId }

/** Whole tile targets, including unwanted soils. Largest remainders share out the
 * last tiles so the quantities always add up to the actual size of the exhibit. */
export function groundGoals(w: World, e: Exhibit, species: SpeciesId, residents: readonly SpeciesId[] = []): GroundGoal[] {
  return mixGoals(w,e,homeSpecies(species,e.tank).terrain,[species,...residents]);
}
export function mixGoals(w:World,e:Exhibit,ideal:Partial<Record<TerrainId,number>>,residents:readonly SpeciesId[]):GroundGoal[] {
  const rows = new Map<TerrainId, GroundGoal>();
  let remaining = e.tiles.length;
  for (const [id, share] of Object.entries(ideal) as [TerrainId, number][]) {
    const want = Math.floor(share * e.tiles.length);
    remaining -= want; rows.set(id, { id, have: 0, want, share });
  }
  const order = [...rows.values()].sort((a, b) =>
    (b.share * e.tiles.length - b.want) - (a.share * e.tiles.length - a.want));
  for (const r of order) if (remaining > 0) { r.want++; remaining--; }
  // A dry-land animal's personal mix must leave other residents their drinking
  // and swimming water. Borrow whole tiles from its largest land patches.
  if (!e.tank) for (const id of new Set(residents)) {
    const sp = homeSpecies(id,e.tank);
    if (sp.water !== 'drink' && sp.water !== 'swim') continue;
    const water = sp.water === 'drink' ? 'fresh' : sp.salinity ?? 'fresh';
    const share = sp.terrain[water] ?? 0;
    const min = sp.water === 'drink' ? 1 : 3;
    const want = Math.max(min, Math.round(e.tiles.length * share));
    const goal = rows.get(water) ?? { id: water, share: 0, have: 0, want: 0 };
    while (goal.want < want) {
      const land = order.filter(r => !TERRAIN[r.id].water && r.want).sort((a, b) => b.want - a.want)[0];
      if (!land) break;
      land.want--; goal.want++;
    }
    rows.set(water, goal);
  }
  for (const i of e.tiles) {
    const id = soilType(TERRAIN_IDS[w.terrain[i]]);
    const r = rows.get(id);
    if (r) r.have++; else rows.set(id, { id, have: 1, want: 0, share: 0 });
  }
  return [...rows.values()].sort((a, b) => b.share - a.share || b.have - a.have);
}

function flat(w: World, i: number) {
  const row = w.w + 1, c = i + Math.floor(i / w.w), v = w.heights;
  return v[c] === v[c + 1] && v[c] === v[c + row] && v[c] === v[c + row + 1];
}

/** A guided brush. Take only from overrepresented ground, closest to the player's
 * click first. Leave planted banks, shelters and paths intact. Ordinary terrain
 * commands still handle validation, charging, affected tiles and undo. */
export function paintPatch(s: Sim, target: PaintTarget, paint: TerrainId, at: number) {
  const { exhibit, species } = target, w = s.state.world, e = s.d.byId.exhibit(exhibit);
  const invalid = (note: string) => ({ tiles: [] as number[], note });
  const residents = s.d.animalsIn(exhibit).map(a => a.species);
  if (!e || !residents.includes(species)) return invalid('Choose a resident in this exhibit.');
  if (s.d.exhibitAt[at] !== exhibit) return invalid('Point inside ' + e.name + '.');
  const goals = groundGoals(w, e, species, residents), row = goals.find(r => r.id === soilType(paint));
  if (!row || row.have >= row.want) return invalid('Enough ' + TERRAIN[paint].name.toLowerCase() + ' for this species.');
  const extra = new Map(goals.filter(g => g.have > g.want).map(g => [g.id, g.have - g.want]));
  const x = at % w.w, y = Math.floor(at / w.w), wet = !!TERRAIN[paint].water;
  const distance = (i: number) => (x - i % w.w) ** 2 + (y - Math.floor(i / w.w)) ** 2;
  const tiles: number[] = [], need = row.want - row.have;
  const candidates = e.tiles.filter(i => extra.has(soilType(TERRAIN_IDS[w.terrain[i]])));
  candidates.sort((a, b) => distance(a) - distance(b) || a - b);
  for (const i of candidates) {
    const id = soilType(TERRAIN_IDS[w.terrain[i]]), left = extra.get(id);
    if (!left || w.path[i] || (wet && (e.tank || !flat(w, i) || s.d.buildingAt[i]))) continue;
    if (!e.tank && s.d.propsAt.get(i)?.some(p => !growsOn(PROPS[p.def], TERRAIN[paint].water ?? null))) continue;
    tiles.push(i); extra.set(id, left - 1);
    if (tiles.length === need) break;
  }
  const note = tiles.length ? 'Add ' + tiles.length + ' of ' + need + ' tiles for ' + SPECIES[species].name
    : wet ? 'Free up some flat, unplanted ground first.' : 'Move plants or paths to make room.';
  return { tiles, note };
}
