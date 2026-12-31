// Buildings as visitors see them: where the door is, where the line forms, who is being served.
import type { Building, BuildingDef, GuestGroup, GuestNeed, Sim } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { isWatch, watchPosition } from '../core/watch.ts';
import { tableAt } from '../core/terrace.ts';
import { deckStop } from '../core/browse-deck.ts';
import { DIRS, footprint, tx, ty } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { doorTile, pathRevision, stepOpen } from './paths.ts';

export const SERVICE_REACH=80;
/** A hot meal can be carried at most this far, less as it cools. */
export const TABLE_REACH=10;
export function serves(d:BuildingDef,need:GuestNeed){
  // A ride's energy bonus is incidental. Guests don't visit it for a rest.
  return (d.relief?.[need]??0)>0&&d.role!=='ride'&&d.role!=='house'&&d.role!=='show'&&
    (d.role!=='teach'||need==='energy');
}

export interface Service {
  b: Building; def: BuildingDef; door: number;     // door: path tile, -1 when cut off
  ox: number; oy: number;                          // unit vector pointing out of the front
  lx: number; ly: number; room: number;            // direction the line grows from the door, and tiles it has
  serving: GuestGroup[]; waiting: GuestGroup[];    // refreshed every tick
}
interface Book { made: number; rev: number; count: number; list: Service[]; outfitters: Service[]; byId: Map<number, Service>; doors: Map<number,Service[]>; bins: Service[]; booths: Service[] }
const books = new WeakMap<Sim, Book>();

export function services(s: Sim): Book {
  const made = s.d.versions.buildings, rev = pathRevision(s), count = s.state.buildings.length;
  let k = books.get(s);
  if (k && k.made === made && k.rev === rev && k.count === count) return k;
  k = { made, rev, count, list: [], outfitters: [], byId: new Map(), doors:new Map(), bins: [], booths: [] };
  for (const b of s.state.buildings) {
    const def = BUILDINGS[b.def];
    if (def.role === 'bin') { k.bins.push(open(s, b, def)); continue; }
    if (def.role === 'view' || !def.serveTicks) continue;      // lookouts are places to stand, handled with the exhibit they face
    const v = open(s, b, def);
    k.list.push(v); k.byId.set(b.id, v);
    if(v.door>=0 && def.relief){
      const row=k.doors.get(v.door);
      if(row)row.push(v);else k.doors.set(v.door,[v]);
    }
    if (b.def === 'info_booth') k.booths.push(v);
    if (b.def === 'umbrella_cart' || b.def === 'safari_hats') k.outfitters.push(v);
  }
  books.set(s, k);
  return k;
}
function open(s: Sim, b: Building, def: BuildingDef): Service {
  const door = doorTile(s, b), [ox, oy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][b.rot];
  let lx = ox, ly = oy, room = 0;
  // Along the front if there is path to stand on, so the line does not cut the walk in two. Straight out otherwise.
  if (door >= 0) for (const [dx, dy] of [[-oy, ox], [oy, -ox], [ox, oy]]) {
    let n = 0;
    for (let at = door; n < 4; n++) { const to = at + dx + dy * s.state.world.w; if (!stepOpen(s, at, to)) break; at = to; }
    if (n > room + (dx === ox && dy === oy ? 1 : 0)) { room = n; lx = dx; ly = dy; }
  }
  return { b, def, door, ox, oy, lx, ly, room, serving: [], waiting: [] };
}

/** Parties willing to stand behind the ones being served. */
export const lineLimit = (v: Service) => (v.def.role === 'rest' ? 0 : Math.min(9, 2 + (v.def.capacity ?? 1)));
/** People go inside anything bigger than a counter. */
export const goInside = (d: BuildingDef) => !d.onPath && d.w * d.d > 1;

/** Where the nth party in line stands. */
export function linePoint(s: Sim, v: Service, n: number): [number, number] {
  const w = s.state.world, along = Math.min(0.35 + n * 0.42, v.room + 0.35), out = v.lx === v.ox && v.ly === v.oy, side = n % 2 ? 0.16 : -0.16;
  // Hug the front when the line runs along it, stagger a little when it runs straight out.
  const px = out ? v.oy * side : -v.ox * 0.2, py = out ? v.ox * side : -v.oy * 0.2;
  return [tx(w, v.door) + 0.5 + v.lx * along + px, ty(w, v.door) + 0.5 + v.ly * along + py];
}
/** Where a party stands or sits while being served. */
export function servePoint(s: Sim, v: Service, g: GuestGroup, place: number): [number, number] {
  const w = s.state.world, { b, def } = v;
  if(isWatch(b.def)){
    const p=watchPosition(b,place);return [p.x,p.y];
  }
  if(b.def==='cedar_terrace'){
    const p=tableAt(b,place);return [p.x,p.y];
  }
  if(b.feeding?.deck){
    const p=deckStop(b,b.feeding.deck.queue.indexOf(g.id));
    return [p.x,p.y];
  }
  if (def.onPath) return [b.x + 0.5, b.y + 0.5];
  // While the party is inside the stadium, the path simulation keeps
  // its place at the door. The stands give each person a separate route.
  if(def.role==='show')return [tx(w,v.door)+.5,ty(w,v.door)+.5];
  if (!goInside(def)) {
    const side = [0, -0.3, 0.3][place % 3];
    return [tx(w, v.door) + 0.5 - v.ox * 0.24 + v.oy * side, ty(w, v.door) + 0.5 - v.oy * 0.24 + v.ox * side];
  }
  const [fw, fd] = footprint(def, b.rot);
  return [b.x + 0.45 + hash2(g.id, b.id, 1) * (fw - 0.9), b.y + 0.45 + hash2(g.id, b.id, 2) * (fd - 0.9)];
}
/** Any walkable neighbour of a tile. */
export function openNeighbour(s: Sim, tile: number, r: number): number {
  for (let k = 0; k < 4; k++) { const [dx, dy] = DIRS[(k + r) % 4], to = tile + dx + dy * s.state.world.w; if (stepOpen(s, tile, to)) return to; }
  return -1;
}
