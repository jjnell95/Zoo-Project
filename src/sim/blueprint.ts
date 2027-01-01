import { isTankDepth } from '../core/tank-depth.ts';
import { plantedForm, plantForm } from '../core/plant-forms.ts';
import { WALK_SHORT, walkLimit, walkCost } from '../core/aviary.ts';
import { isTankLight } from '../core/tank-light.ts';
import { galleryCost, galleryFits, galleryTiles, mapGallery } from '../core/gallery.ts';
import { isSchedule, type Schedule } from '../core/events.ts';
import { isViewPlan } from '../core/visiting.ts';
import { isProgram, tourProgram } from '../core/marine.ts';
// Blueprints: taking one from the ground, turning and mirroring it, keeping only part of it, and what it comes to. All of it is reading and drawing.
// The command that builds one is in stamp.ts, and the text that carries one from player to player in blueprint-code.ts.
import type { BarrierDef, Building, Exhibit, Prop, Rot, Sim, SpeciesId, TerrainId, Unlockable } from '../core/types.ts';
import { isCourse, turnCourse } from '../core/lure.ts';
import { canAdoptFamily, validGroups } from './adoption.ts';
import { sizesOf, validSizes } from './population.ts';
import { isCommunity } from './community.ts';
import { PRINT_SIDE, type Area, type Blueprint, type PrintPart, type PrintRoom, type PrintStand } from '../core/blueprint.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, EDGINGS, EDGING_IDS, PATHS, PATH_IDS, PROPS, SPECIES, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { canDesign, isFacade } from '../content/architecture.ts';
import { isCoat, isPaint } from '../content/paints.ts';
import { edgeCount, edgeInfo, edgeTiles, footprint, hEdge, idx, inside, tileEdges, vEdge } from '../core/grid.ts';
import { signWords } from './paint.ts';
import { autoName, PLAIN } from './exhibit-names.ts';
import { cleanText } from '../core/text.ts';
import { isSign } from './signs.ts';
import { MAX_LEVEL, SCULPT, corners, tilesAt } from './world.ts';

/* ------------------------------------------------------------------ turning */
const FULL = Math.PI * 2;
/** Keep to the hundredths the game stores a plant in. */
const angle = (v: number) => Math.round((((v % FULL) + FULL) % FULL) * 100) / 100;
const turns = new WeakMap<Blueprint, Blueprint[]>();
/** Mirrored west to east if asked, then turned clockwise by quarter turns. */
export function turnPrint(p: Blueprint, rot: Rot, flip = false): Blueprint {
  if (!rot && !flip) return p;
  let known = turns.get(p); if (!known) turns.set(p, known = []);
  return known[rot + (flip ? 4 : 0)] ??= turned(p, rot, flip);
}
export function turnPoint(p:Pick<Blueprint,'w'|'h'>,rot:Rot,flip:boolean,x:number,y:number):[number,number]{
  const a=flip?p.w-x:x;
  return rot===1?[p.h-y,a]:rot===2?[p.w-a,p.h-y]:rot===3?[y,p.w-a]:[a,y];
}
function turned(p: Blueprint, rot: Rot, flip: boolean): Blueprint {
  const w = rot % 2 ? p.h : p.w, h = rot % 2 ? p.w : p.h, size = { w, h };
  /** Where a point goes. Corners, tile middles and plants alike. */
  const go = (x: number,y: number)=>turnPoint(p,rot,flip,x,y);
  const tile = (i: number) => { const [x, y] = go((i % p.w) + 0.5, Math.floor(i / p.w) + 0.5); return Math.floor(y) * w + Math.floor(x); };
  const edge = (e: number) => { const i = edgeInfo(p, e), [ax, ay] = go(i.x, i.y), [bx, by] = i.horizontal ? go(i.x + 1, i.y) : go(i.x, i.y + 1); return ay === by ? hEdge(size, Math.min(ax, bx), ay) : vEdge(size, ax, Math.min(ay, by)); };
  const face = (r: Rot) => (((flip ? 4 - r : r) + rot) % 4) as Rot;
  const spread = <T>(list: T[]) => { const out = new Array<T>(list.length); list.forEach((v, i) => { out[tile(i)] = v; }); return out; };
  const out: Blueprint = {
    name: p.name, w, h, soil: spread(p.soil), path: spread(p.path), ...(p.edging ? { edging: spread(p.edging) } : {}), fence: p.fence.map(([e, id]) => [edge(e), id]),
    plants: p.plants.map(q => { const [x, y] = go(q.x, q.y); return { ...q, x, y, rot: angle((flip ? -q.rot : q.rot) + (4 - rot) * Math.PI / 2) }; }),
    stands: p.stands.map(b => { const [bw, bd] = footprint(BUILDINGS[b.def], b.rot), [x, y] = go(b.x + bw / 2, b.y + bd / 2), [fw, fd] = rot % 2 ? [bd, bw] : [bw, bd]; return { ...b, x: Math.round(x - fw / 2), y: Math.round(y - fd / 2), rot: face(b.rot), ...(b.course?{course:turnCourse(b.course,rot,flip)}:{}) }; }),
    rooms: p.rooms.map(r => ({ ...r, ...(r.viewPlan?.side!==undefined?{viewPlan:{...r.viewPlan,side:face(r.viewPlan.side)}}:{}), at: tile(r.at), ...(r.gallery?{gallery:mapGallery(r.gallery,tile)}:{}), ...(r.aviary?{aviary:{...mapGallery(r.aviary,tile),closed:r.aviary.closed}}:{}), ...(r.feedingSpot===undefined?{}:{feedingSpot:tile(r.feedingSpot)}), ...(r.gate === undefined ? {} : { gate: edge(r.gate) }) })),
  };
  if (p.rise) { const rise = out.rise = new Array<number>(p.rise.length); p.rise.forEach((l, v) => { const [x, y] = go(v % (p.w + 1), Math.floor(v / (p.w + 1))); rise[y * (w + 1) + x] = l; }); }
  return out;
}

/* ------------------------------------------------------------------ taking */
/** Keep plant poses identical in in-place previews, portable copies and new builds. */
export function printPlant(p:Prop,area:Pick<Area,'x'|'y'>):Omit<Prop,'id'>{
  const d=PROPS[p.def],x=p.x-area.x,y=p.y-area.y;
  return {def:p.def,form:plantedForm(p,d.kind),
    x:d.size===2?Math.floor(x)+.5:Math.floor(x*2)/2+.25,
    y:d.size===2?Math.floor(y)+.5:Math.floor(y*2)/2+.25,
    rot:angle(p.rot),scale:Math.round(Math.min(1.15,Math.max(.85,p.scale))*100)/100};
}

/** A blueprint and what each of its parts was in the zoo, in the same order. */
export interface Taken { print: Blueprint; area: Area; stands: Building[]; plants: Prop[]; rooms: Exhibit[] }
const cellOf = (def: Prop['def'], x: number, y: number) => (PROPS[def].size === 2 ? 15 : 1 << ((x - Math.floor(x) >= 0.5 ? 1 : 0) | (y - Math.floor(y) >= 0.5 ? 2 : 0)));
/** Whom an exhibit is home to, or meant for. */
function lodger(s: Sim, e: Exhibit): SpeciesId | undefined {
  const n = new Map<SpeciesId, number>(); for (const a of s.d.animalsIn(e.id)) n.set(a.species, (n.get(a.species) ?? 0) + 1);
  return n.size ? [...n].sort((a, b) => b[1] - a[1])[0][0] : e.intended;
}
/** Read a rectangle of the zoo. Land that is not the player's, the front gate, relics, and whatever is only partly inside are left out. A string says why there is nothing to take. */
export function takeArea(s: Sim, area: Area, part: PrintPart = 'all'): Taken | string {
  return readArea(s,area,part,true);
}

/** Keep paths and ground outside the fence for the in-place editor.
 * A large exhibit need not fit on a portable blueprint to be editable. */
export function exhibitScene(s:Sim,e:Exhibit){
  const world=s.state.world;
  let x=world.w,y=world.h,x1=0,y1=0;
  for(const t of e.tiles){
    const u=t%world.w,v=Math.floor(t/world.w);
    x=Math.min(x,u-1);y=Math.min(y,v-1);
    x1=Math.max(x1,u+2);y1=Math.max(y1,v+2);
  }
  x=Math.max(0,x);y=Math.max(0,y);
  return readArea(s,{x,y,w:Math.min(world.w,x1)-x,h:Math.min(world.h,y1)-y,exhibit:e.id},'all',false);
}

function readArea(s:Sim,area:Area,part:PrintPart,portable:boolean):Taken|string{
  const w = s.state.world, { x: x0, y: y0, w: pw, h: ph } = area;
  if (![x0, y0, pw, ph].every(Number.isInteger) || pw < 1 || ph < 1 || x0 < 0 || y0 < 0 || x0 + pw > w.w || y0 + ph > w.h) return 'That is outside your land.';
  if (portable&&(pw > PRINT_SIDE || ph > PRINT_SIDE)) return `A blueprint is ${PRINT_SIDE} by ${PRINT_SIDE} tiles at most.`;
  const size = { w: pw, h: ph }, n = pw * ph, gate = idx(w, s.state.entrance.x, s.state.entrance.y), at = (i: number) => (y0 + Math.floor(i / pw)) * w.w + x0 + (i % pw);
  const print: Blueprint = { name: '', w: pw, h: ph, soil: Array(n).fill(null), path: Array(n).fill(null), fence: [], plants: [], stands: [], rooms: [] };
  const mine = (t: number) => w.owned[t] === 1 && t !== gate, tankAt = (t: number) => { const e = s.d.exhibitAt[t]; return e && s.d.byId.exhibit(e)!.tank ? e : 0; }, stands: Building[] = [], plants: Prop[] = [], rooms: Exhibit[] = [], under = new Uint8Array(n);
  const ends = new Map<number, boolean>(), whole = (id: number) => { let v = ends.get(id); if (v === undefined) ends.set(id, v = s.d.byId.exhibit(id)!.tiles.every(t => { const x = t % w.w - x0, y = Math.floor(t / w.w) - y0; return x >= 0 && y >= 0 && x < pw && y < ph && mine(t); })); return v; };
  // Life in a tank needs its water: it comes with the whole of the tank, or as a garden from inside one.
  let reef = part === 'garden'; for (let i = 0; i < n && reef; i++) reef = tankAt(at(i)) > 0;
  const usable = (t: number) => { const e = tankAt(t); return mine(t) && (!e || (part === 'garden' ? reef : whole(e))); };
  for (const b of s.state.buildings) {
    const d = BUILDINGS[b.def], [fw, fd] = footprint(d, b.rot), x = b.x - x0, y = b.y - y0; if (d.role === 'entrance' || x < 0 || y < 0 || x + fw > pw || y + fd > ph) continue;
    let ok = true; for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) ok &&= usable(idx(w, b.x + i, b.y + j)); if (!ok) continue;
    const schedule:Schedule={};
    if(b.def==='encounter'&&b.feeding?.days)schedule.days=b.feeding.days;
    if(b.def==='encounter'&&b.feeding?.deck)schedule.browse=true;
    if(b.eventDelay)schedule.delay=b.eventDelay;
    if(b.inGuide)schedule.inGuide=true;
    stands.push(b); print.stands.push({ def: b.def, x, y, rot: b.rot, ...(schedule.days||schedule.delay||schedule.inGuide?{schedule}:{}), ...(b.program?{program:tourProgram(b.program)}:{}), ...(b.course ? {course:[...b.course]} : {}), ...(b.paint ? { paint: [b.paint[0], b.paint[1]] } : {}), ...(b.words ? { words: b.words } : {}), ...(b.facade ? { facade: { ...b.facade } } : {}) }); if (!d.onPath) for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) under[(y + j) * pw + x + i] = 1;
  }
  for (let i = 0; i < n; i++) {
    const t = at(i); if (!usable(t)) continue; const soil = TERRAIN_IDS[w.terrain[t]], path = w.path[t] ? PATH_IDS[w.path[t] - 1] : null;
    print.path[i] = path; if (path && w.edging?.[t]) (print.edging ??= Array(n).fill(null))[i] = EDGING_IDS[w.edging[t] - 1]; if (!path || TERRAIN[soil].water) print.soil[i] = soil;
    const room = s.d.exhibitAt[t]; if (room && (!area.exhibit || room === area.exhibit) && whole(room) && !rooms.some(e => e.id === room)) rooms.push(s.d.byId.exhibit(room)!);
    if (path || under[i]) continue;
    let used = 0;
    for (const p of s.d.propsAt.get(t) ?? []) {
      const d = PROPS[p.def], cell = cellOf(p.def, p.x, p.y); if (d.relic || used & cell) continue; used |= cell; plants.push(p);
      print.plants.push(printPlant(p,area));
    }
  }
  // Furniture stands on a path. A path tile that could not come leaves its bench behind.
  for (let i = stands.length - 1; i >= 0; i--) if (BUILDINGS[stands[i].def].onPath && !print.path[print.stands[i].y * pw + print.stands[i].x]) { stands.splice(i, 1); print.stands.splice(i, 1); }
  for (let e = 0; e < edgeCount(pw, ph); e++) {
    const i = edgeInfo(size, e), t = i.horizontal ? hEdge(w, x0 + i.x, y0 + i.y) : vEdge(w, x0 + i.x, y0 + i.y), v = w.barrier[t]; if (!v) continue;
    const sides = edgeTiles(w, t), homes = sides.map(q => (q < 0 ? 0 : s.d.exhibitAt[q])).filter(Boolean);
    // The fence of an exhibit that came whole, or one that belongs to nobody. Half an exhibit is ground and plants.
    if (!sides.some(q => q >= 0 && mine(q)) || (homes.length && !homes.some(whole))) continue;
    print.fence.push([e, BARRIER_IDS[v - 1]]);
  }
  for (const e of rooms) {
    const i = edgeInfo(w, e.gate < 0 ? 0 : e.gate), t = e.tiles[0], room: PrintRoom = { at: (Math.floor(t / w.w) - y0) * pw + t % w.w - x0 }, species = lodger(s, e);
    if (species) room.species = species;
    if(e.tank&&e.tankDepth)room.tankDepth=e.tankDepth;
    if(e.tank&&e.tankLight)room.tankLight=e.tankLight;
    if (e.viewPlan) room.viewPlan={...e.viewPlan};
    if (e.aviary) room.aviary={...mapGallery(e.aviary,t=>(Math.floor(t/w.w)-y0)*pw+t%w.w-x0),closed:e.aviary.closed};
    if (e.gallery) room.gallery=mapGallery(e.gallery,t=>(Math.floor(t/w.w)-y0)*pw+t%w.w-x0);
    if (e.community) { room.community=[...e.community]; room.species=e.community[0]; }
    if (e.groups && room.species && validGroups(e.groups,room.community??[room.species])) room.groups=structuredClone(e.groups);
    if (e.standing && room.species) { const sizes = sizesOf(e); for (const id of Object.keys(sizes) as SpeciesId[]) if (!(room.community ?? [room.species]).includes(id)) delete sizes[id]; if (Object.keys(sizes).length) room.sizes = sizes; }
    if (e.family && room.species && (room.community??[room.species]).some(canAdoptFamily)) room.family=true;
    if (e.stain) room.stain = e.stain; if (e.tank) room.salinity = e.salinity; if (e.gate >= 0 && e.gateManual) room.gate = i.horizontal ? hEdge(size, i.x - x0, i.y - y0) : vEdge(size, i.x - x0, i.y - y0);
    if(!PLAIN.test(e.name) && !autoName(e.name) && cleanText(e.name,40)) room.name=cleanText(e.name,40);
    if(e.feedingSpot!==undefined&&e.foodAt===e.feedingSpot&&e.tiles.includes(e.foodAt)){
      const spot=(Math.floor(e.foodAt/w.w)-y0)*pw+e.foodAt%w.w-x0;
      if(clearForFood(print,room,spot))room.feedingSpot=spot;
    }
    print.rooms.push(room);
  }
  const rise: number[] = []; for (let y = 0; y <= ph; y++) for (let x = 0; x <= pw; x++) rise.push(w.heights[(y0 + y) * (w.w + 1) + x0 + x]); print.rise = rise;
  return choose({ print, area, stands, plants, rooms }, part);
}

const NOTHING: Record<PrintPart, string> = { all: 'There is nothing of yours to copy there.', garden: 'No plants or ponds there.', built: 'No paths or buildings there.', exhibit: 'Drag all the way around an exhibit, or click inside one.' };
/** Tiles of each room, by walking around inside its fence. */
export function roomTiles(p: Blueprint, room: PrintRoom): number[] {
  const shut = new Set(p.fence.map(f => f[0])), seen = new Set([room.at]), out = [room.at];
  for (const t of out) { const x = t % p.w, y = Math.floor(t / p.w); tileEdges(p, x, y).forEach((e, d) => { const i = x + (d === 1 ? 1 : d === 3 ? -1 : 0), j = y + (d === 2 ? 1 : d === 0 ? -1 : 0), q = j * p.w + i; if (!shut.has(e) && inside(p, i, j) && !seen.has(q)) { seen.add(q); out.push(q); } }); }
  return out;
}
/** Keep one part of what was taken, and cut the paper down to it. */
function choose(t: Taken, part: PrintPart): Taken | string {
  const p = t.print, n = p.w * p.h, keep = new Uint8Array(n), built = new Uint8Array(n), { soil } = p, path = p.path.slice();
  p.stands.forEach(b => { for (const i of standTiles(p, b)) built[i] = 1; });
  const planted = new Set(p.plants.map(q => tileAt(p, q))); let earth = soil.slice(), stand = (_b: PrintStand) => part !== 'garden', fence: (e: number) => boolean = () => part !== 'garden' && part !== 'built', { rooms } = p;
  if (part === 'all') for (let i = 0; i < n; i++) keep[i] = Number(!!(soil[i] || path[i] || built[i]));
  else if (part === 'garden') {
    // The plain ground between the beds is no part of a garden: it fits in around what is there.
    const plain = commonest(soil.filter((id, i) => id && !path[i] && !built[i] && !planted.has(i)));
    for (let i = 0; i < n; i++) keep[i] = Number(!!soil[i] && !path[i] && !built[i] && (planted.has(i) || soil[i] !== plain)); path.fill(null); rooms = [];
  } else if (part === 'built') {
    // Shelters and toys belong to an exhibit, and stay with it.
    stand = b => BUILDINGS[b.def].place !== 'exhibit' && BUILDINGS[b.def].place !== 'tank'; for (const b of p.stands) if (stand(b)) for (const i of standTiles(p, b)) keep[i] = 1;
    for (let i = 0; i < n; i++) if (path[i]) keep[i] = 1; earth = soil.map((id, i) => (path[i] && id && TERRAIN[id].water ? id : null)); rooms = [];
  } else { for (const r of p.rooms) for (const i of roomTiles(p, r)) keep[i] = 1; fence = e => edgeTiles(p, e).some(q => q >= 0 && keep[q]); }
  let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1; keep.forEach((k, i) => { if (k) { const x = i % p.w, y = Math.floor(i / p.w); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } });
  if (x1 < 0) return NOTHING[part];
  const w = x1 - x0 + 1, h = y1 - y0 + 1, size = { w, h }, tile = (i: number) => (Math.floor(i / p.w) - y0) * w + i % p.w - x0, on = (i: number) => i >= 0 && keep[i] === 1;
  const edge = (e: number) => { const i = edgeInfo(p, e); return i.horizontal ? hEdge(size, i.x - x0, i.y - y0) : vEdge(size, i.x - x0, i.y - y0); };
  const cut = <T>(list: (T | null)[]) => { const out: (T | null)[] = Array(w * h).fill(null); list.forEach((v, i) => { if (on(i)) out[tile(i)] = v; }); return out; };
  const stands = p.stands.map((b, i) => ({ b, i })).filter(({ b }) => stand(b) && standTiles(p, b).every(on)), plants = p.plants.map((q, i) => ({ q, i })).filter(({ q }) => part !== 'built' && on(tileAt(p, q)));
  const held = p.fence.filter(([e]) => fence(e) && edgeTiles(p, e).some(on));
  const print: Blueprint = {
    name: p.name, w, h, soil: cut(earth), path: cut(path), ...(p.edging && path.some((id, i) => id && on(i) && p.edging![i]) ? { edging: cut(p.edging) } : {}), fence: held.map(([e, id]) => [edge(e), id]), plants: plants.map(({ q }) => ({ ...q, x: q.x - x0, y: q.y - y0 })), stands: stands.map(({ b }) => ({ ...b, x: b.x - x0, y: b.y - y0 })),
    rooms: rooms.map(r => ({ ...r, at: tile(r.at), ...(r.gallery?{gallery:mapGallery(r.gallery,tile)}:{}), ...(r.aviary?{aviary:{...mapGallery(r.aviary,tile),closed:r.aviary.closed}}:{}), ...(r.feedingSpot===undefined?{}:{feedingSpot:tile(r.feedingSpot)}), ...(r.gate === undefined ? {} : { gate: edge(r.gate) }) })),
  };
  if (p.rise && part !== 'built') {
    // Corners that touch nothing of the blueprint say nothing about its hills.
    const rise: number[] = [], used: number[] = []; for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) { const l = p.rise[(y0 + y) * (p.w + 1) + x0 + x]; rise.push(l); if ([[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some(([i, j]) => inside(size, i, j) && on((y0 + j) * p.w + x0 + i))) used.push(l); }
    const low = Math.min(...used), high = Math.max(...used); if (high > low) print.rise = rise.map(l => Math.min(high, Math.max(low, l)) - low);
  }
  return { print, area: { x: t.area.x + x0, y: t.area.y + y0, w, h }, stands: stands.map(({ i }) => t.stands[i]), plants: plants.map(({ i }) => t.plants[i]), rooms: rooms.length ? t.rooms : [] };
}
const commonest = <T>(list: T[]): T | undefined => { const n = new Map<T, number>(); for (const v of list) n.set(v, (n.get(v) ?? 0) + 1); let best: T | undefined, most = 0; for (const [v, k] of n) if (k > most) { most = k; best = v; } return best; };

/* ------------------------------------------------------------------ reading one */
export const tileAt = (p: { w: number }, q: { x: number; y: number }) => Math.floor(q.y) * p.w + Math.floor(q.x);
export const standTiles = (p: { w: number }, b: PrintStand): number[] => { const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), out: number[] = []; for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) out.push((b.y + j) * p.w + b.x + i); return out; };
export function clearForFood(p:Blueprint,r:PrintRoom,t:number,aboveWater=false){
  const soil=p.soil[t];
  return Number.isInteger(t)&&!!soil&&(aboveWater||!!r.salinity||!TERRAIN[soil].water)&&!p.path[t]&&
    !p.stands.some(b=>standTiles(p,b).includes(t))&&!p.plants.some(a=>tileAt(p,a)===t);
}

const covers = new WeakMap<Blueprint, Uint8Array>();
/** The tiles that are part of a blueprint: 1 for ground, 2 for path, 3 under a building. 0 is left as it is. */
export function coverOf(p: Blueprint): Uint8Array {
  let c = covers.get(p); if (c) return c; covers.set(p, c = new Uint8Array(p.w * p.h));
  for (let i = 0; i < c.length; i++) c[i] = p.path[i] ? 2 : p.soil[i] ? 1 : 0;
  for (const b of p.stands) if (!BUILDINGS[b.def].onPath) for (const i of standTiles(p, b)) c[i] = 3;
  return c;
}
/** What its hills cost on level ground: every corner that is not as high as its outline is raised or lowered, a level at a time, as `rises` in stamp.ts has it. */
function hillCost(p: Blueprint): number {
  const { rise } = p; if (!rise) return 0;
  const cover = coverOf(p), all = new Set<number>(); cover.forEach((v, t) => { if (v) for (const c of corners(p, t)) all.add(c); });
  const edge = [...all].filter(v => { const around = tilesAt(p, v); return around.length < 4 || around.some(t => !cover[t]); }).map(v => rise[v]).sort((a, b) => b - a), level = edge[edge.length >> 1] ?? 0;
  let steps = 0; for (const v of all) steps += Math.abs(rise[v] - level); return steps * SCULPT;
}
/** What all of it costs on bare, level ground that is nothing like it. */
export function printCost(p: Blueprint): number {
  let n = hillCost(p)+p.rooms.reduce((sum,r)=>sum+(r.gallery?galleryCost(p.w,r.gallery):r.aviary?walkCost(p.w,r.aviary):0),0); for (const t of p.soil) if (t) n += TERRAIN[t].cost; for (const t of p.path) if (t) n += PATHS[t].cost; for (const t of p.edging ?? []) if (t) n += EDGINGS[t].cost; for (const [, id] of p.fence) n += BARRIERS[id].cost;
  for (const q of p.plants) n += PROPS[q.def].cost; for (const b of p.stands) n += BUILDINGS[b.def].cost; return n;
}
export const printUpkeep = (p: Blueprint): number => p.stands.reduce((n, b) => n + BUILDINGS[b.def].upkeep, 0);
/** Everything in it that has to be researched first. */
export function printResearch(p: Blueprint): string[] {
  const all: Unlockable[] = [...new Set(p.path)].flatMap(t => (t ? [PATHS[t]] : [])); for (const id of new Set(p.fence.map(f => f[1]))) all.push(BARRIERS[id]); for (const id of new Set(p.stands.map(b => b.def))) all.push(BUILDINGS[id]); for (const id of new Set(p.plants.map(q => q.def))) all.push(PROPS[id]);
  return [...new Set(all.map(d => d.research).filter((r): r is string => !!r))];
}
/** A fence in it that this scenario does without. */
export const printBan = (s: Sim, p: Blueprint): BarrierDef | undefined => { const ban = s.scenario.noBarriers; const id = ban && p.fence.find(f => ban.includes(f[1]))?.[1]; return id && BARRIERS[id]; };

/** Could this have been taken from a zoo? Asked of every blueprint that comes from outside, and of every order to build one. */
const good = new WeakSet<Blueprint>();
export function soundPrint(p: Blueprint): boolean {
  if (good.has(p)) return true;
  const own = (o: object, k: unknown) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), whole = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !whole(p.w, 1, PRINT_SIDE) || !whole(p.h, 1, PRINT_SIDE)) return false;
  const n = p.w * p.h, corners = (p.w + 1) * (p.h + 1);
  if (![p.soil, p.path, p.fence, p.plants, p.stands, p.rooms].every(Array.isArray) || p.soil.length !== n || p.path.length !== n) return false;
  for (let i = 0; i < n; i++) if ((p.soil[i] !== null && !own(TERRAIN, p.soil[i])) || (p.path[i] !== null && !own(PATHS, p.path[i]))) return false;
  if (p.edging !== undefined && (!Array.isArray(p.edging) || p.edging.length !== n || !p.edging.every((t, i) => t === null || (own(EDGINGS, t) && p.path[i])))) return false;
  if (p.rise !== undefined && (!Array.isArray(p.rise) || p.rise.length !== corners || !p.rise.every(l => whole(l, 0, MAX_LEVEL)))) return false;
  const edges = new Set<number>(); for (const f of p.fence) { if (!Array.isArray(f) || !whole(f[0], 0, edgeCount(p.w, p.h) - 1) || !own(BARRIERS, f[1]) || edges.has(f[0])) return false; edges.add(f[0]); }
  const full = new Uint8Array(n), walls = new Uint8Array(n);
  for (const b of p.stands) {
    if (!b || !own(BUILDINGS, b.def) || !whole(b.rot, 0, 3)) return false; const d = BUILDINGS[b.def], [fw, fd] = footprint(d, b.rot); if (d.role === 'entrance' || !whole(b.x, 0, p.w - fw) || !whole(b.y, 0, p.h - fd)) return false;
    if(b.schedule!==undefined&&!isSchedule(b.def,b.schedule))return false;
    if(b.program!==undefined&&(b.def!=='show_stadium'||!isProgram(b.program)||b.program.tank!==0))return false;
    if(b.course!==undefined&&(b.def!=='lure_reel'||!isCourse(b.course)))return false;
    if (b.facade !== undefined && !(canDesign(b.def) && isFacade(b.facade))) return false;
    if ((b.paint !== undefined && !isCoat(b.paint)) || (b.words !== undefined && !(isSign(b.def) && signWords(b.words) === b.words))) return false;
    for (const i of standTiles(p, b)) { if (full[i] || !!p.path[i] !== !!d.onPath) return false; full[i] = 1; if (!d.onPath) walls[i] = 1; }
  }
  const cells = new Uint8Array(n);
  for (const q of p.plants) {
    if (!q || q.form!==undefined&&!plantForm(q.form) || !own(PROPS, q.def) || PROPS[q.def].relic || ![q.x, q.y, q.rot, q.scale].every(Number.isFinite) || q.x < 0 || q.y < 0 || q.x >= p.w || q.y >= p.h || q.scale < 0.85 || q.scale > 1.15 || q.rot < 0 || q.rot > 6.29) return false;
    const i = tileAt(p, q), c = cellOf(q.def, q.x, q.y), at = PROPS[q.def].size === 2 ? [0.5] : [0.25, 0.75]; if (!at.includes(q.x % 1) || !at.includes(q.y % 1) || cells[i] & c || p.path[i] || walls[i] || !p.soil[i]) return false; cells[i] |= c;
  }
  const c = coverOf(p); if (!c.some(Boolean)) return false; const homes = new Set<number>();
  for (const r of p.rooms) {
    if (!r || !whole(r.at, 0, n - 1) || (r.species !== undefined && !own(SPECIES, r.species)) || ![undefined, 'fresh', 'salt'].includes(r.salinity) || (r.stain !== undefined && !isPaint(r.stain)) || (r.gate !== undefined && !edges.has(r.gate))) return false;
    if(r.community!==undefined&&(!isCommunity(r.community)||r.species!==r.community[0]))return false;
    if(r.groups!==undefined&&(!r.species||!validGroups(r.groups,r.community??[r.species])))return false;
    if (r.sizes !== undefined && (!r.species || !validSizes(r.sizes) || !Object.keys(r.sizes).every(id => (r.community ?? [r.species]).includes(id as SpeciesId)))) return false;
    if(r.family!==undefined&&(r.family!==true||!r.species||!(r.community??[r.species]).some(canAdoptFamily)))return false;
    if(r.name!==undefined && (!r.name || cleanText(r.name,40)!==r.name)) return false;
    const floor=roomTiles(p,r);
    if(r.tankDepth!==undefined&&(!r.salinity||!isTankDepth(r.tankDepth)))return false;
    if(r.tankLight!==undefined&&(!r.salinity||!isTankLight(r.tankLight)))return false;
    if(r.viewPlan!==undefined&&(!isViewPlan(r.viewPlan)||r.viewPlan.inside&&!r.gallery))return false;
    if(r.aviary!==undefined){
      if(r.salinity||!galleryFits(p.w,p.h,floor,r.aviary)||typeof r.aviary.closed!=='boolean')return false;
      const path=galleryTiles(p.w,r.aviary),ends=new Set([path[0],path[path.length-1]]);
      if(path.length<WALK_SHORT||path.length>walkLimit(r.aviary)||r.aviary.raised!==undefined&&r.aviary.raised!==true||
        path.some(t=>t===r.feedingSpot||!clearForFood(p,r,t,r.aviary!.raised&&!ends.has(t))))return false;
      if(r.gate!==undefined){
        const across=path[1]-path[0]===1;
        if(edgeTiles(p,r.gate).some(t=>ends.has(t))&&edgeInfo(p,r.gate).horizontal!==across)return false;
      }
    }
    if(r.gallery!==undefined&&(!r.salinity||!galleryFits(p.w,p.h,floor,r.gallery)||
        !galleryTiles(p.w,r.gallery).every(t=>clearForFood(p,r,t))))return false;
    if(r.feedingSpot!==undefined&&(!floor.includes(r.feedingSpot)||!clearForFood(p,r,r.feedingSpot)))return false;
    for (const t of floor) { const x = t % p.w, y = Math.floor(t / p.w); if (homes.has(t) || !c[t] || p.path[t]) return false; homes.add(t); if ((!x || !y || x === p.w - 1 || y === p.h - 1) && tileEdges(p, x, y).some((e, d) => !edges.has(e) && edgeTiles(p, e)[d === 0 || d === 3 ? 0 : 1] < 0)) return false; }
  }
  good.add(p); return true;
}
/** How many of each sort of thing there are, for a line of words. */
export const printCounts = (p: Blueprint) => ({ paths: p.path.filter(Boolean).length, fences: p.fence.length, plants: p.plants.length, buildings: p.stands.filter(b => !BUILDINGS[b.def].onPath).length, furniture: p.stands.filter(b => BUILDINGS[b.def].onPath).length, ponds: p.soil.filter((t, i): t is TerrainId => !!t && !p.path[i] && !!TERRAIN[t].water).length, rooms: p.rooms.length });
