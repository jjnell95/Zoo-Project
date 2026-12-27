// A blueprint as a little zoo of its own, so that whatever the game works out from what stands there can be asked of a drawing as well.
import type { Building, GameState, Prop, Sim, World } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { BARRIER_IDS, EDGING_IDS, PATH_IDS, TERRAIN_IDS } from '../content/index.ts';
import { isPost } from '../core/treetops.ts';
import { roomTiles, standTiles, tileAt } from './blueprint.ts';
import { treetops, type Net } from './treetops.ts';

const made = new WeakMap<Blueprint, Sim>();
/** Ground, paths, fences, plants and buildings, and which exhibit each tile is in. Nobody lives there, and it has no clock and no money. */
export function printZoo(p: Blueprint): Sim {
  let s = made.get(p); if (s) return s; const n = p.w * p.h, corners = (p.w + 1) * (p.h + 1);
  const world: World = { w: p.w, h: p.h, heights: Uint8Array.from({ length: corners }, (_, v) => p.rise?.[v] ?? 0), terrain: Uint8Array.from(p.soil, t => (t ? TERRAIN_IDS.indexOf(t) : 0)), path: Uint8Array.from(p.path, t => (t ? PATH_IDS.indexOf(t) + 1 : 0)), barrier: new Uint8Array(p.w * (p.h + 1) + (p.w + 1) * p.h), barrierCond: new Uint8Array(0), litter: new Uint8Array(n), owned: new Uint8Array(n).fill(1) };
  for (const [e, id] of p.fence) world.barrier[e] = BARRIER_IDS.indexOf(id) + 1; if (p.edging) world.edging = Uint8Array.from(p.edging, t => (t ? EDGING_IDS.indexOf(t) + 1 : 0));
  const buildings = p.stands.map((b, i) => ({ ...b, id: i + 1 }) as Building), props: Prop[] = p.plants.map((q, i) => ({ ...q, id: i + 1 + buildings.length })), exhibitAt = new Int32Array(n), buildingAt = new Int32Array(n), propsAt = new Map<number, Prop[]>();
  p.rooms.forEach((r, i) => { for (const t of roomTiles(p, r)) exhibitAt[t] = i + 1; }); p.stands.forEach((b, i) => { for (const t of standTiles(p, b)) buildingAt[t] = i + 1; }); for (const q of props) { const t = tileAt(p, q), l = propsAt.get(t); if (l) l.push(q); else propsAt.set(t, [q]); }
  const exhibits=p.rooms.map((r,i)=>({...r,id:i+1,tank:!!r.salinity,tiles:roomTiles(p,r)}));
  const state = { world, buildings, props, exhibits, animals: [] } as unknown as GameState, d = { exhibitAt, buildingAt, propsAt, versions: { terrain: 1, paths: 1, barriers: 1, props: 1, buildings: 1, exhibits: 1 }, byId: { exhibit:(id:number)=>exhibits[id-1], building: (id: number) => buildings[id - 1] } };
  made.set(p, s = { state, d } as unknown as Sim); return s;
}
/** The ropes its climbing poles will tie, if it has any. */
export const printRopes = (p: Blueprint): Net | null => (p.stands.some(b => isPost(b.def)) ? treetops(printZoo(p)) : null);
