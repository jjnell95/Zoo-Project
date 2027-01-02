import { askingFor } from './population.ts';
import { plantedForm } from '../core/plant-forms.ts';
import { working, newDeck, WAIT_FOR_DECK } from '../core/browse-deck.ts';
import { walkCost, walkSpan } from '../core/aviary.ts';
import { galleryCost, galleryFits, mapGallery, onGallery, sameGallery } from '../core/gallery.ts';
import { moveStops } from './trail-edit.ts';
import { copyVisits } from '../core/visiting.ts';
import { moveShow } from './shows.ts';
import { boundaries, retaining, printFloors, joinLabel, type Boundary } from './shared-fence.ts';
// Building a blueprint, and moving a part of the zoo. Both are one plan: what is to be picked up, if anything, is thought away first, and then every part
// is set down by the rule it follows on its own. The whole of it is one edit with one price and one undo. A part that lies there already is kept and
// costs nothing, so an exhibit can share a fence with its neighbor and a design can be laid over itself.
import type { Building, Exhibit, Prop, ShiftCommand, StampCommand, TerrainId, World } from '../core/types.ts';
import type { Blueprint, PrintStand } from '../core/blueprint.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, EDGINGS, EDGING_IDS, PATHS, PATH_IDS, PROPS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { edgeInfo, edgeTiles, footprint, hEdge, idx, inside, tileEdges, vEdge } from '../core/grid.ts';
import { plantingError } from '../core/roots.ts';
import { spoken } from './animal-names.ts';
import { shiftPaving } from './district.ts';
import { turnPoint,coverOf, printBan, printResearch, soundPrint, standTiles, takeArea, tileAt, turnPrint, type Taken } from './blueprint.ts';
import { Shed, Sieve, freshBuilding, layEarth, mine, needs, no, OUTSIDE, REFUND, SCULPT, The, type Plan } from './commands.ts';
import { tileOf } from './derive.ts';
import { perimeter, placeFood, scanRegions, settleGates } from './exhibits.ts';
import { program } from './feedings.ts';
import { carryOver } from './carry.ts';
import { isTrophy, trophyLock } from './trophies.ts';
import { platformAt } from '../core/transport.ts';
import { dress, finish, hasWood, same } from './paint.ts';
import { cutOff } from './paths.ts';
import { clearFallen } from './ruins.ts';
import { putBuilding, putProps, setByte, takeBuildings, takeProps } from './sim-edit.ts';
import { cents, type SimCore } from './sim-core.ts';
import { corners, moveEarth, terrainIndex, tilesAt, waterAt, MAX_LEVEL, MAX_STEP } from './world.ts';

type Order = StampCommand | ShiftCommand;
export const ALREADY = 'All of that is there already.';
const STEEP = 'The ground is too steep here. Level it or try another spot.', LANDMARK = 'There is a landmark here. Choose a clear spot.', WALL = 'There is a fence in the way.';
const lower = (s: string) => s.toLowerCase(), near = (a: number, b: number) => Math.abs(a - b) < 0.006;
/** The middle one of some numbers. */
const middle = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1];

/** What is picked up for a move, as sets to look things up in. */
class Lift {
  readonly buildings: Set<number>; readonly plants: Set<number>; readonly rooms: Set<number>; readonly edges = new Set<number>(); readonly paths = new Set<number>(); readonly ground = new Set<number>();
  constructor(c: SimCore, readonly taken?: Taken) {
    this.buildings = new Set(taken?.stands.map(b => b.id)); this.plants = new Set(taken?.plants.map(p => p.id)); this.rooms = new Set(taken?.rooms.map(e => e.id)); if (!taken) return;
    const { print, area } = taken, w = c.state.world, cover = coverOf(print);
    // A fence shared with a neighbor who stays has to stay as well.
    for (const [e] of print.fence) { const t = edgeOn(w, print, e, area.x, area.y); if (edgeTiles(w, t).every(q => q < 0 || !c.d.exhibitAt[q] || this.rooms.has(c.d.exhibitAt[q]))) this.edges.add(t); }
    for (let i = 0; i < cover.length; i++) { const t = (area.y + Math.floor(i / print.w)) * w.w + area.x + i % print.w; if (cover[i] === 2) this.paths.add(t); if (print.soil[i]) this.ground.add(t); }
  }
}
/** An edge of a blueprint, on the map it lies on. */
export const edgeOn = (w: { w: number; h: number }, p: Blueprint, e: number, x: number, y: number) => { const i = edgeInfo(p, e); return i.horizontal ? hEdge(w, x + i.x, y + i.y) : vEdge(w, x + i.x, y + i.y); };

const drawing = (cmd: Order, t?: Taken) => turnPrint(t ? t.print : (cmd as StampCommand).print, cmd.rot, cmd.flip === true);
/** The ground an order has to do with, for asking the animals who live there. */
export function stampSites(c: SimCore, cmd: Order): number[] {
  const w = c.state.world, out: number[] = [], t = cmd.type === 'shift' ? takeArea(c, cmd.from, cmd.part) : undefined; if (typeof t === 'string') return out;
  const add = (p: Blueprint, x: number, y: number) => coverOf(p).forEach((v, i) => { const a = x + i % p.w, b = y + Math.floor(i / p.w); if (v && inside(w, a, b)) out.push(idx(w, a, b)); });
  add(drawing(cmd, t), cmd.x, cmd.y); if (t) add(t.print, t.area.x, t.area.y); return out;
}

export function planStamp(c: SimCore, cmd: Order): Plan {
  const w = c.state.world, back=new Map<number,number>();   // new number to old, for the exhibits that move
  if (![0, 1, 2, 3].includes(cmd.rot) || (cmd.type === 'stamp' && !soundPrint(cmd.print))) return no('That blueprint cannot be read.');
  if (!Number.isInteger(cmd.x) || !Number.isInteger(cmd.y)) return no(OUTSIDE);
  const taken = cmd.type === 'shift' ? takeArea(c, cmd.from, cmd.part) : undefined; if (typeof taken === 'string') return no(taken);
  const p = drawing(cmd, taken), lift = new Lift(c, taken), x0 = cmd.x, y0 = cmd.y, cover = coverOf(p);
  for(const t of lift.paths) if(platformAt(c.state,t)) return no('Move the stop in Transport before moving its path.',[t]);
  if (cmd.type === 'stamp') {
    const locked = printResearch(p).find(research => !c.unlocked({ research })); if (locked) return no(needs(c, locked));
    const early = !c.free && p.stands.some(b => isTrophy(b.def)) && trophyLock(c.state); if (early) return no(early);
    const ban = c.free ? undefined : printBan(c, p); if (ban) return no(`This scenario does not allow ${lower(ban.name)}.`);
  }
  if (taken) {
    if (cmd.x === taken.area.x && cmd.y === taken.area.y && !cmd.rot && !cmd.flip) return no(ALREADY);
    if(taken.stands.some(working))return no(WAIT_FOR_DECK);
    const home = taken.rooms.find(e => c.d.animalsIn(e.id).length);
    if (home) return no(`Animals live in ${home.name}. Move them out first, and then the exhibit can go.`, home.tiles);
  }

  /* ---- what is there, with whatever is being picked up already gone ---- */
  const on = (i: number) => { const x = x0 + i % p.w, y = y0 + Math.floor(i / p.w); return inside(w, x, y) ? idx(w, x, y) : -1; }, own = new Map<number, number>();
  let off = false; cover.forEach((v, i) => { if (!v) return; const t = on(i); if (t < 0) off = true; else own.set(t, i); });
  if (off) return no(OUTSIDE, [...own.keys()]);
  const gate = idx(w, c.state.entrance.x, c.state.entrance.y), broken = new Set(c.state.fallen?.map(f => f.edge));
  const path = (t: number) => (lift.paths.has(t) ? 0 : w.path[t]), barrier = (e: number) => (lift.edges.has(e) ? 0 : w.barrier[e]);
  const building = (t: number): Building | undefined => { const id = c.d.buildingAt[t]; return id && !lift.buildings.has(id) ? c.d.byId.building(id) : undefined; };
  const room = (t: number): Exhibit | undefined => { const id = c.d.exhibitAt[t]; return id && !lift.rooms.has(id) ? c.d.byId.exhibit(id) : undefined; };
  const none: Prop[] = [], plants = (t: number) => { const l = c.d.propsAt.get(t); return !l ? none : lift.plants.size ? l.filter(q => !lift.plants.has(q.id)) : l; };
  const soilAt = (t: number) => { const i = own.get(t); return (i !== undefined && p.soil[i]) || TERRAIN_IDS[w.terrain[t]]; }, wet = (t: number) => TERRAIN[soilAt(t)].water ?? null;

  const fences = new Map<number, number>(); for (const [e, id] of p.fence) fences.set(edgeOn(w, p, e, x0, y0), BARRIER_IDS.indexOf(id) + 1);
  let shared:Boundary|undefined;
  const kept=new Set<number>(),upgraded=new Set<number>();
  if(p.rooms.length&&p.fence.length&&p.rooms.every(r=>!room(on(r.at)))&&[...fences.keys()].some(e=>barrier(e)&&edgeTiles(w,e).some(t=>t>=0&&room(t)))){
    const residents=printFloors(p).at(on,e=>edgeOn(w,p,e,x0,y0));
    const panels=new Map([...fences].map(([e,id])=>[e,BARRIER_IDS[id-1]] as const));
    shared=boundaries(c,panels,new Set(residents.keys()),residents,!!cmd.join,lift.rooms);
    if(shared.problem)return no(shared.problem,shared.bad);
    for(const [edge,id] of shared.material)fences.set(edge,BARRIER_IDS.indexOf(id)+1);
    for(const edge of shared.reuse)kept.add(edge);
    for(const edge of shared.change)upgraded.add(edge);
  }
  const standOn = new Map<number, number>(); p.stands.forEach((b, k) => { for (const i of standTiles(p, b)) standOn.set(on(i), k); });
  const growing = new Map<number, Blueprint['plants']>(); for (const q of p.plants) { const t = on(tileAt(p, q)), l = growing.get(t); if (l) l.push(q); else growing.set(t, [q]); }

  // With every fence of it standing where it would go, this is the same exhibit, and only gets its ground and plants back.
  const standing = [...fences].every(([e, v]) => barrier(e) === v);

  // Which enclosures there will be: a plant for a tank has to know that it will be in one.
  let label: Int32Array | undefined, tanks: boolean[] = [];
  const walks=new Set<number>();
  if (p.fence.length || lift.edges.size) {
    const next = { ...w, barrier: w.barrier.slice(), path: w.path.slice() }; for (const e of lift.edges) next.barrier[e] = 0; for (const t of lift.paths) next.path[t] = 0; for (const [e, v] of fences) next.barrier[e] = v;
    for (const [t, i] of own) if (p.path[i]) next.path[t] = PATH_IDS.indexOf(p.path[i]!) + 1;
    const scan = scanRegions(next); label = scan.label; tanks = scan.regions.map(r => r.tank);
    for(const r of p.rooms)if(r.aviary){
      const proposed=mapGallery(r.aviary,on);
      const land=scan.regions[label[on(r.at)]],old=room(on(r.at));
      if(!land||land.tank||!galleryFits(w.w,w.h,land.tiles,proposed))
        return no('The boardwalk needs a clear span from wall to wall.');
      if(old&&!sameGallery(old.aviary,proposed))return no('Change the boardwalk on the existing exhibit first.');
      for(const t of walkSpan(w.w,proposed))walks.add(t);
    }
    for(const r of p.rooms)if(r.gallery){
      const proposed=mapGallery(r.gallery,on);
      const tank=scan.regions[label[on(r.at)]],old=room(on(r.at));
      if(!tank?.tank||!galleryFits(w.w,w.h,tank.tiles,proposed))
        return no('The aquarium passage needs a clear span from wall to wall.');
      if(old&&!sameGallery(old.gallery,proposed))return no('Change the passage on the existing tank first.');
    }
    // Fitting the last shared edge must not turn an unoccupied, planned
    // land room into a tank. There may not be any animals to warn us yet.
    if(p.fence.some(([,id])=>retaining(id))||shared?.material.size){
      for(const r of p.rooms){
        const room=label[on(r.at)];
        if(room>=0&&tanks[room]!==!!r.salinity)return no(r.salinity?
          'Keep a waterproof wall around the tank.':'Keep a dry outside fence on '+r.name+' to prevent flooding.');
      }
    }
  }
  const salts = new Map<number, 'fresh' | 'salt'>(); if (label) for (const r of p.rooms) { const l = label[on(r.at)]; if (l >= 0 && r.salinity) salts.set(l, r.salinity); }
  const tankAt = (t: number): 'fresh' | 'salt' | null => { const e = room(t); if (e) return e.tank ? e.salinity : null; const l = label ? label[t] : -1; return l >= 0 && tanks[l] ? salts.get(l) ?? 'salt' : null; };

  /* ---- tile by tile ---- */
  const old: Prop[] = [], keptPlants = new Set<object>(), stays = new Set<number>();
  const s = new Sieve([...own.keys()], t => {
    const i = own.get(t)!, kind = cover[i], b = building(t), ex = room(t), k = standOn.get(t), stand = k === undefined ? undefined : p.stands[k], def = stand && BUILDINGS[stand.def], tank = tankAt(t), x = t % w.w, y = Math.floor(t / w.w);
    if (!mine(c, t)) return OUTSIDE;
    if(ex?.aviary&&onGallery(w.w,ex.aviary,t)&&(stand||growing.has(t)||wet(t)&&(!ex.aviary.raised||t===ex.aviary.from||t===ex.aviary.to)))return 'Keep the aviary boardwalk clear and dry.';
    if(ex?.gallery&&onGallery(w.w,ex.gallery,t)&&(stand||growing.has(t)))return 'Keep the aquarium passage clear.';
    const twin = !!b && !!stand && b.def === stand.def && b.x === x0 + stand.x && b.y === y0 + stand.y && b.rot === stand.rot;
    if (twin) stays.add(k!);
    if (b && !twin && (!BUILDINGS[b.def].onPath || stand)) return `${The(b)} is in the way.`;
    if (ex && (!standing || kind === 2 || def?.place === 'grounds')) return kind === 2 ? `Guests cannot walk through ${ex.name}. Keep the path outside the fence.` : `That goes outside the fence, not in ${ex.name}.`;
    if (kind !== 2 && path(t)) return 'There is a path in the way.';
    if (stand && platformAt(c.state,t)) return 'Keep the station platform clear.';
    if (kind === 2 && stand && t === gate) return 'Keep the way in clear.';
    if (kind === 2 && wet(t) && p.path[i] !== 'boardwalk') return 'Only a boardwalk can cross water.';
    if (kind === 1 && t === gate) return 'Guests need somewhere to step in from the gate.';
    // Two tiles of one path, one building or one exhibit, with somebody else's fence between them.
    const around = tileEdges(w, x, y); for (let d = 0; d < 4; d++) {
      const e = around[d], v = barrier(e), want = fences.get(e); if (want !== undefined ? !v || v === want || upgraded.has(e) : !v && !broken.has(e)) continue;
      const q = own.get([t - w.w, t + 1, t + w.w, t - 1][d]); if (want !== undefined || (q !== undefined && (p.fence.length || (kind === 2 && cover[q] === 2) || (kind === 3 && standOn.get(on(q)) === k)))) return want === undefined ? WALL : 'Another kind of fence stands there.';
    }
    if (def && !def.onPath) {
      if (def.place === 'tank' && !tank) return 'That only works inside a tank.';
      if (def.role !== 'enrich' && def.place!=='tank' && (wet(t) || tank)) return 'That needs dry land.';
    }
    if (p.soil[i] && TERRAIN[p.soil[i]!].water && ex?.tank) return 'That tank is already full of water.';
    for (const q of growing.get(t) ?? []) {
      const issue = plantingError(PROPS[q.def], tank ?? wet(t), !!tank);
      if (issue) return issue;
    }
    for (const q of plants(t)) {
      const same = growing.get(t)?.find(g => g.def === q.def && (g.form===undefined||g.form===plantedForm(q,PROPS[q.def].kind)) && near(g.x + x0, q.x) && near(g.y + y0, q.y) && near(g.rot, q.rot) && near(g.scale, q.scale));
      if (same) keptPlants.add(same); else if (PROPS[q.def].relic) return LANDMARK; else old.push(q);
    }
    return null;
  });
  if (s.bad.length) return s.denied();
  // Whoever is loose would find itself behind the new fence.
  if (p.rooms.length && !standing && c.state.animals.some(a => own.has(tileOf(w, a)))) return no('There is an animal in the way.', c.state.animals.map(a => tileOf(w, a)).filter(t => own.has(t)));
  if (label) for (const a of c.state.animals) { const l = label[tileOf(w, a)], e = c.d.byId.exhibit(a.exhibit); if (e && l >= 0 && tanks[l] !== e.tank) return no(`That would flood ${e.name} with the ${spoken(a.species)[1]} still in it. Move them out first.`); }

  /* ---- the ground ---- */
  // With hills the land takes the shape of the blueprint. Without, it stays as it is, and only what has to stand level is leveled.
  const walls = (t: number) => { const b = building(t); return !!b && !BUILDINGS[b.def].onPath; };
  /** Corners that have to stay: beside somebody else's land, a building, or water that is not being painted over, and those of the exhibits next door. */
  const pinned = (v: number) => tilesAt(w, v).some(t => { const i = own.get(t); return !mine(c, t) || walls(t) || (!!waterAt(w, t) && (i === undefined ? !lift.ground.has(t) : !p.soil[i])) || (i === undefined && !!c.d.exhibitAt[t] && !lift.rooms.has(c.d.exhibitAt[t])); });
  const flats = groups([...own].filter(([t, i]) => walks.has(t) || (cover[i] === 3 && !stays.has(standOn.get(t)!)) || (wet(t) && p.soil[i])).map(([t]) => t), t => corners(w, t));
  const shaped = p.rise && rises(w, p, own, p.rise, x0, y0), tries: Map<number, number>[] = shaped ? [shaped.all, shaped.inner] : [new Map()];
  let job: { moves: Map<number, number>; steps: number } | undefined, steep: number[] = [];
  for (const want of tries) {
    let ok = true;
    for (const { corners: feet, tiles } of flats) { const now = feet.map(v => want.get(v) ?? w.heights[v]), lo = Math.min(...now), hi = Math.max(...now); if (hi === lo) continue; if (hi - lo > 2) { ok = false; steep = tiles; break; } const floor = middle(now.slice()); for (const v of feet) want.set(v, floor); }
    if (!ok) continue;
    const held = [...want].find(([v, l]) => l !== w.heights[v] && pinned(v)), moved = held ? { stuck: held[0] } : moveEarth(w, want, pinned);
    if ('stuck' in moved) { const v = moved.stuck, by = tilesAt(w, v).filter(t => own.has(t)); steep = by.length ? by : [...own.keys()]; continue; }
    const high = (t: number) => corners(w, t).map(v => moved.moves.get(v) ?? w.heights[v]), slope = [...own].filter(([t, i]) => cover[i] === 2 && Math.max(...high(t)) - Math.min(...high(t)) > MAX_STEP).map(([t]) => t);
    if (slope.length) { steep = slope; continue; }
    job = moved; break;
  }
  if (!job) return no(STEEP, steep);

  /* ---- the bill ---- */
  const shed = new Shed(c), have = (t: number, id: string) => w.terrain[t] === terrainIndex(id as never);
  const soils = [...own].flatMap(([t, i]) => (p.soil[i] && !have(t, p.soil[i]!) ? [{ t, soil: p.soil[i]! }] : [])), paths = [...own].flatMap(([t, i]) => { const id = p.path[i], v = id ? PATH_IDS.indexOf(id) + 1 : 0; return id && path(t) !== v ? [{ t, id, v }] : []; });
  // What runs along a path. One that was there already keeps its border when the blueprint names none, as with any path that is drawn over.
  const trims = [...own].flatMap(([t, i]) => {
    if (cover[i] !== 2) return []; const id = p.edging?.[i], now = w.edging?.[t] ?? 0, had = lift.paths.has(t) ? 0 : now, v = id ? EDGING_IDS.indexOf(id) + 1 : had;
    return v === now && v === had ? [] : [{ t, v, cost: id && v !== had ? EDGINGS[id].cost : 0 }];
  });
  // The look of what stands there already. Whatever the blueprint names goes on, as free as any coat of paint.
  const looks = p.stands.flatMap((b, k) => { const was = stays.has(k) ? building(on(b.y * p.w + b.x)) : undefined, next = was && finish({ ...was }, b); return was && next && !(same(next.paint, was.paint) && same(next.facade, was.facade) && same(next.course,was.course) && same(next.program,was.program) && next.words === was.words) ? [next] : []; });
  const coats = standing ? p.rooms.flatMap(r => { const e = room(on(r.at)); return e && r.stain && e.stain !== r.stain && hasWood(c, e) ? [{ id: e.id, stain: r.stain }] : []; }) : [];
  const rails = [...fences].filter(([e, v]) => !kept.has(e)&&(barrier(e) !== v || w.barrierCond[e] < 100)), beds = p.plants.filter(q => !keptPlants.has(q)), stands = p.stands.map((b, k) => ({ b, k })).filter(({ k }) => !stays.has(k));
  if (taken) { const plain = around(c, lift, own); if (plain) for (const t of lift.ground) if (!own.has(t) && !have(t, plain) && !building(t) && !plants(t).length) soils.push({ t, soil: plain }); }
  let cost = job.steps * SCULPT; for (const { soil } of soils) cost += TERRAIN[soil].cost; for (const { id } of paths) cost += PATHS[id].cost; for (const q of trims) cost += q.cost;
  for (const [e, v] of rails) { const def = BARRIERS[BARRIER_IDS[v - 1]]; cost += barrier(e) === v ? def.cost * (1 - w.barrierCond[e] / 100) : !taken && shed.take(def.id) ? 0 : def.cost; }
  for (const q of beds) if (taken || !shed.take(q.def)) cost += PROPS[q.def].cost; for (const { b } of stands) cost += BUILDINGS[b.def].cost;
  for(const r of p.rooms)if(r.aviary&&!room(on(r.at)))cost+=walkCost(p.w,r.aviary);
  for(const r of p.rooms)if(r.gallery&&!room(on(r.at)))cost+=galleryCost(p.w,r.gallery);
  if (!cost && !trims.length && !looks.length && !coats.length && !paths.length && !rails.length && !beds.length && !stands.length && !old.length && !lift.edges.size) return no(ALREADY);
  // What is picked up pays for half of itself, as if it had been cleared away. So a move costs half of what a copy does, like moving one building.
  const gross=cents(cost);
  if (taken) { let back = taken.print.rooms.reduce((sum,r)=>sum+(r.gallery?galleryCost(taken.print.w,r.gallery):r.aviary?walkCost(taken.print.w,r.aviary):0),0); for (const e of lift.edges) back += BARRIERS[BARRIER_IDS[w.barrier[e] - 1]].cost; for (const id of taken.print.path) if (id) back += PATHS[id].cost; for (const id of taken.print.edging ?? []) if (id) back += EDGINGS[id].cost; for (const q of taken.plants) back += PROPS[q.def].cost; for (const b of taken.stands) back += BUILDINGS[b.def].cost; cost -= back * REFUND; }

  const walk = [...own].filter(([, i]) => cover[i] === 2).map(([t]) => t), shut = p.stands.find(b => BUILDINGS[b.def].needsPath && !front(b).some(([x, y]) => { const i = x0 + x, j = y0 + y, t = inside(w, i, j) ? idx(w, i, j) : -1, k = own.get(t); return t >= 0 && (k === undefined ? path(t) > 0 : cover[k] === 2); }));
  const message = paths.length && cutOff(c, walk).length === walk.length ? 'Guests cannot get in yet. Join its path to one of yours.' : shut ? `The front of the ${lower(BUILDINGS[shut.def].name)} does not touch a path yet.` : old.length ? 'Replaces plants and rocks inside the outline.' : undefined;
  const reason=[shared&&joinLabel(shared),message].filter(Boolean).join(' · ')||undefined;
  const made = new Map<number, Building>(); let crew: Map<number, number[]> | undefined; const before = new Set(c.state.exhibits.map(e => e.id));
  const parts={grading:job.steps*SCULPT,cleared:old.length,...(taken?{relocation:cents(gross-job.steps*SCULPT),credit:cents(gross-cents(cost))}:{})};
  return { ok: true, cost: cents(cost) || 0, parts, at: { x: x0 + p.w / 2, y: y0 + p.h / 2 }, reason, earth: job.moves.size ? [...job.moves] : undefined, build: ed => {
    if(taken){ed.movedRooms=back;ed.log.push(()=>moveStops(c.state,back));}
    const bytes = (e: number, v: number) => { setByte(ed, w.barrier, e, v); setByte(ed, w.barrierCond, e, v ? 100 : 0); ed.touched.edges.add(e); };
    crew = ed.assigned; shed.clear(ed); if (rails.length || lift.edges.size) clearFallen(c, [...fences.keys(), ...lift.edges]);
    if (taken) {
      if(c.state.districts&&lift.paths.size){
        const move=new Map<number,number>();
        for(const t of lift.paths){
          const [x,y]=turnPoint(taken.print,cmd.rot,cmd.flip===true,t%w.w-taken.area.x+.5,Math.floor(t/w.w)-taken.area.y+.5);
          move.set(t,idx(w,x0+Math.floor(x),y0+Math.floor(y)));
        }
        shiftPaving(c.state,ed,move);
      }
      for (const e of lift.edges) if (!fences.has(e)) bytes(e, 0);
      for (const t of lift.paths) if (!(cover[own.get(t) ?? -1] === 2)) { setByte(ed, w.path, t, 0); if (w.edging) setByte(ed, w.edging, t, 0); setByte(ed, w.litter, t, 0); ed.touched.paths.add(t); }
      takeProps(c, ed, taken.plants); takeBuildings(c, ed, taken.stands);
    }
    layEarth(c, ed, job.moves); takeProps(c, ed, old);
    for (const { t, soil } of soils) { setByte(ed, w.terrain, t, terrainIndex(soil)); ed.touched.ground.add(t); }
    for (const { t, v } of paths) { setByte(ed, w.path, t, v); ed.touched.paths.add(t); }
    if (trims.some(q => q.v)) w.edging ??= new Uint8Array(w.w * w.h);
    for (const { t, v } of trims) { setByte(ed, w.edging!, t, v); ed.touched.paths.add(t); }
    for (const { id, paint, words, facade, course, program } of looks) { const find = () => c.d.byId.building(id); dress(find, 'paint', paint).build!(ed); dress(find, 'words', words).build!(ed); dress(find, 'facade', facade).build!(ed); if(program)dress(find,'program',program).build!(ed); if(course||find()?.course)dress(find,'course',course).build!(ed); }
    for (const { id, stain } of coats) dress(() => c.d.byId.exhibit(id), 'stain', stain).build!(ed);
    for (const [e, v] of rails) bytes(e, v);
    for (const { b, k } of stands) {
      const was = taken?.stands[k], next = finish(freshBuilding(c, { ...b, x: x0 + b.x, y: y0 + b.y }), b);
      // A building that only changes its place keeps its till, its price and its wear.
      if (was) {
        carryOver(c, next, was);
        (ed.movedLinks??=new Map()).set(was.id,next.id);
      }
      else {
        if(b.schedule?.inGuide)next.inGuide=true;
        if(b.schedule?.delay){
          next.eventDelay=b.schedule.delay;
          if(b.def==='show_stadium')moveShow(next,c.state.tick+b.schedule.delay);
        }
        if(b.def==='encounter'&&b.schedule){
          const f=program(c,next);
          f.days=b.schedule.days??14;
          if(b.schedule.browse)f.deck=newDeck();
        }
      }
      putBuilding(c, ed, next); made.set(k, next);
    }
    putProps(c, ed, beds.map(q => ({ ...q, x: x0 + q.x, y: y0 + q.y, id: c.id() })));
    return [...made.values()].map(b => b.id);
  }, after: () => {
    const ids: number[] = [];
    p.rooms.forEach((r, k) => {
      const e = c.d.byId.exhibit(c.d.exhibitAt[on(r.at)]), was = taken?.rooms[k]; if (!e || (!was && before.has(e.id)) || c.d.animalsIn(e.id).length) return; ids.push(e.id);
      if (was && was.id !== e.id) {
        const { name, food, dirt, waterQuality, donations, donationsLast, viewers, viewersLast, built, spent, spentLast } = was; Object.assign(e, { name, food, dirt, waterQuality, donations, donationsLast, viewers, viewersLast, built, spent, spentLast });
        c.state.ruins = c.state.ruins?.filter(q => q.exhibit.id !== was.id);
      }
      if (!was && r.name) e.name = r.name;
      if (r.stain && hasWood(c, e)) e.stain = r.stain; if (r.salinity) e.salinity = r.salinity; if (r.species) e.intended = r.species;
      if (r.community) e.community=[...r.community];
      if (r.groups) e.groups=structuredClone(r.groups);
      if (was) e.standing = was.standing; else if (r.sizes) e.standing = askingFor(r.sizes);
      if (r.family) e.family=true;
      if(r.aviary){
        e.aviary={...mapGallery(r.aviary,on),closed:r.aviary.closed};
        placeFood(c,e);
      }
      if(r.gallery){
        e.gallery=mapGallery(r.gallery,on);
        c.d.versions.paths++;
      }
      if(r.tankDepth)e.tankDepth=r.tankDepth;
      if(r.tankLight)e.tankLight=r.tankLight;
      if (r.viewPlan)e.viewPlan={...r.viewPlan};
      if (was?.watching)e.watching=copyVisits(was.watching,undefined,cmd.rot,cmd.flip);
      if (was?.watchingLast)e.watchingLast=copyVisits(was.watchingLast,undefined,cmd.rot,cmd.flip);
      if (r.feedingSpot!==undefined){e.feedingSpot=on(r.feedingSpot);placeFood(c,e);}
      if (r.gate !== undefined) { const to = edgeOn(w, p, r.gate, x0, y0); if (perimeter(c, e).includes(to)&&edgeTiles(w,to).some(t=>t>=0&&!c.d.exhibitAt[t])) { e.gate = to; e.gateManual = true; placeFood(c, e); } }
    });
    if (taken) {
      const moved = new Map(p.rooms.map((r, k) => [taken.rooms[k].id, c.d.exhibitAt[on(r.at)]]));
      for(const [a,b] of moved)if(b)back.set(b,a);
      moveStops(c.state,moved);
      // An exhibit set down partly on its neighbor can take over that one's number, so go by who looked after what before.
      for (const q of c.state.staff) {
        const was = crew?.get(q.id) ?? q.assigned; if (!was.some(id => moved.get(id) && moved.get(id) !== id)) continue;
        crew?.set(q.id, was); q.assigned = [...new Set([...q.assigned.filter(id => !moved.get(id)), ...was.map(id => moved.get(id) ?? 0).filter(Boolean)])];
      }
      for (const [k, b] of made) { const f = taken.stands[k].feeding; if (f) program(c, b).days = f.days; }
    }
    if(p.rooms.some(r=>r.gallery||r.aviary))ids.push(...settleGates(c,false));
    if (ids.length) { c.d.versions.exhibits++; c.emit('exhibits', { ids }); }
  } };
}

/* ------------------------------------------------------------------ small sums */
/** The tiles in front of a building, all along that side. */
function front(b: PrintStand): [number, number][] {
  const [fw, fd] = footprint(BUILDINGS[b.def], b.rot);
  return Array.from({ length: b.rot % 2 ? fd : fw }, (_, k): [number, number] => (b.rot === 0 ? [b.x + k, b.y + fd] : b.rot === 2 ? [b.x + k, b.y - 1] : b.rot === 1 ? [b.x - 1, b.y + k] : [b.x + fw, b.y + k]));
}
/** Tiles that meet, if only at a corner, have to be leveled together. */
function groups(tiles: number[], feet: (t: number) => number[]): { tiles: number[]; corners: number[] }[] {
  const at = new Map<number, number[]>(), seen = new Set<number>(), out: { tiles: number[]; corners: number[] }[] = [];
  for (const t of tiles) for (const v of feet(t)) { const l = at.get(v); if (l) l.push(t); else at.set(v, [t]); }
  for (const t of tiles) {
    if (seen.has(t)) continue; const all = [t], on = new Set<number>(); seen.add(t);
    for (const q of all) for (const v of feet(q)) { on.add(v); for (const n of at.get(v)!) if (!seen.has(n)) { seen.add(n); all.push(n); } }
    out.push({ tiles: all, corners: [...on] });
  }
  return out;
}
/** What the corners of the ground should be for the hills of a blueprint to stand on this land. `inner` leaves the ones on its outline alone, for a tight spot. */
function rises(w: World, p: Blueprint, own: Map<number, number>, rise: number[], x0: number, y0: number): { all: Map<number, number>; inner: Map<number, number> } {
  const at = new Map<number, number>(), edge = new Set<number>(); for (const t of own.keys()) for (const v of corners(w, t)) at.set(v, 0);
  for (const v of at.keys()) { at.set(v, rise[(Math.floor(v / (w.w + 1)) - y0) * (p.w + 1) + v % (w.w + 1) - x0]); const around = tilesAt(w, v); if (around.length < 4 || around.some(t => !own.has(t))) edge.add(v); }
  const top = Math.max(...at.values()), base = Math.min(MAX_LEVEL - top, Math.max(0, middle([...edge].map(v => w.heights[v] - at.get(v)!)))), all = new Map([...at].map(([v, l]) => [v, base + l]));
  return { all, inner: new Map([...all].filter(([v]) => !edge.has(v))) };
}
/** The dry ground most common around what is picked up. It closes over the gap. */
function around(c: SimCore, lift: Lift, own: Map<number, number>): TerrainId | undefined {
  const w = c.state.world, n = new Map<TerrainId, number>(), seen = new Set<number>(); let best: TerrainId | undefined, most = 0;
  for (const t of lift.ground) for (const q of [t - 1, t + 1, t - w.w, t + w.w]) {
    if (seen.has(q) || lift.ground.has(q) || own.has(q) || !mine(c, q) || w.path[q] || c.d.exhibitAt[q]) continue; seen.add(q);
    const id = TERRAIN_IDS[w.terrain[q]]; if (TERRAIN[id].water) continue; const k = (n.get(id) ?? 0) + 1; n.set(id, k); if (k > most) { most = k; best = id; }
  }
  return best;
}
