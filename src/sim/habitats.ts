import { plantForm, mixedForm, type PlantForm } from '../core/plant-forms.ts';
import { hippoKind } from '../core/hippos.ts';
import { clamCorners, shapePool, recommendedPool, type Pool } from './pools.ts';
import { growsOn } from '../core/roots.ts';
import { naturalCurrent } from '../core/currents.ts';
import { shellfish } from '../core/otter.ts';
import { twigTrees } from '../core/lodge.ts';
import { pondMenu } from '../core/waterfowl.ts';
import { groundDancer, displayGround } from '../core/display-ground.ts';
import { shelterFor } from '../core/shelter.ts';
import { feedingBeds, plantingBeds, completeBeds, fringe, plantTarget, underplant, type BedStyle } from './plant-beds.ts';
import { homeSpecies, pinniped } from './coastal.ts';
// A habitat pattern is drawn in local coordinates. Moving the cursor never rolls a new
// pond or consumes the zoo's random numbers. The same drawing feeds preview and construction.
import type { BarrierId, BuildingId, GroupPlans, HabitatCommand, HabitatStyle, Prop, PropId, Rot, Sim, SpeciesDef, TerrainId } from '../core/types.ts';
import { featuredRegion, REGIONS } from '../content/regions.ts';
import { BLOSSOM_TERRAIN, HABITAT_TERRAIN, REGION_TERRAIN, WATERSIDE_TERRAIN, PATAGONIA_TERRAIN } from '../content/ids.ts';
import { clearLane, lanes, type Course } from '../core/lure.ts';
import { foraging } from '../core/enrichment.ts';
import { starterGroup, plannedNumber } from './adoption.ts';
import { exhibitSoils } from './community.ts';
import { LEAPERS, leapsCaves } from '../core/ledge.ts';
import { BRANCH_CLIMBERS, ROCK_BASKERS } from '../core/wildlife.ts';
import { BOUGHS, CANOPY_BIRDS } from '../core/canopy.ts';
import { BARRIER_IDS, BARRIERS, BUILDING_IDS, BUILDINGS, PROPS, SPECIES, SPECIES_IDS, TERRAIN, TERRAIN_IDS, soilType, waterDepth } from '../content/index.ts';
import { canClump } from '../core/roots.ts';
import { idx, inside, tileEdges } from '../core/grid.ts';
import { buildingTiles, tileOf } from './derive.ts';
import { inRange } from './exhibits.ts';
import { localPlants, chosenPlant, groves, kelpCoast, manualPlant, plantingOptions, sharedPlants, type PlantChoice } from './exhibit-plants.ts';
import { hillLimits,fitHills } from './hill-shape.ts';
import type { Drawing } from './footprint.ts';
import { corners, waterAt, MAX_LEVEL, MAX_STEP } from './world.ts';
import { hash2 } from '../core/rng.ts';
import { idealLeaf, leafOf, likedToys, shelterUnits, suits } from './suitability.ts';
import { belowRope, isPost, isTreetop, NEAR, REACH } from '../core/treetops.ts';
import { springSides } from '../core/springs.ts';

interface Spot { x: number; y: number }
type Filter = Spot & { def: 'filtration_plant'; rot: Rot };
export interface Habitat {
  ceiling?:Drawing;
  width: number; depth: number; fence?: BarrierId;
  ground: (Spot & { soil: TerrainId })[];
  hill: (Spot & { level: number })[];
  filter?: Filter | 'shared' | 'blocked';
  structures: (Spot & { def: BuildingId; rot: Rot; course?:Course })[];
  plants: Omit<Prop, 'id'>[];
}

export { starterGroup };

/** A box saves money on fencing. Natural and reserve layouts round off the corners
 * and leave the family space for babies. Reserve adds space for a second species. */
export function dimensions(sp: SpeciesDef, style: HabitatStyle, boxWidth?: number) {
  const box = style === 'box', large = style === 'reserve', family = starterGroup(sp);
  const need = Math.ceil((sp.space + (family - 1) * sp.spaceEach) * (box ? 1 : large ? 1.8 : 1.18));
  const width = box && Number.isSafeInteger(boxWidth) ? Math.max(5, Math.min(24, boxWidth!)) : Math.max(box ? 5 : large ? 10 : 7, Math.ceil(Math.sqrt(need * (box ? 1.12 : 1.5))));
  const cut = box ? 0 : Math.max(1, Math.round(width / 5.5));
  const depth = Math.max(box ? 5 : large ? 8 : 6, Math.ceil((need + 2 * cut * (cut + 1)) / width));
  return { width, depth, cut };
}

type Cell = Spot & { i:number; j:number; key:number; soil:TerrainId };

/** Find two clear landing trees in the same row or column. A pond can
 * lie between them, but leave the strip free of trunks, rocks and roofs. */
function flightLane(spots: Cell[], cells: Cell[], width: number, depth: number) {
  const open = new Set(spots.map(t => t.key));
  for (const t of cells) if (TERRAIN[t.soil].water) open.add(t.key);
  let best = -Infinity;
  let lane: { first:Cell; last:Cell; angle:number; middle:Set<number> } | undefined;
  for (const a of spots) for (const b of spots) {
    const across = a.j === b.j;
    if (!across && a.i !== b.i) continue;
    const distance = across ? b.i - a.i : b.j - a.j;
    if (distance < 3 || distance > 8) continue;
    const mid = ((across ? width : depth) - 1) / 2;
    const start = across ? a.i : a.j;
    if (start > mid || start + distance < mid) continue;
    const score = Math.min(6, distance) - .15 * Math.abs(2*start + distance - 2*mid);
    if (score <= best) continue;
    const middle = new Set<number>();
    const step = across ? 1 : width;
    for (let k = a.key + step; k < b.key && open.has(k); k += step) middle.add(k);
    if (middle.size !== distance - 1) continue;
    lane = {first:a, last:b, angle:across ? 0 : -Math.PI/2, middle};
    best = score;
  }
  return lane;
}

// Keep the familiar variations for existing habitats. These extra
// surfaces decorate a share of the same soil without changing care.
const regionalSoils=new Set<TerrainId>([...REGION_TERRAIN,...WATERSIDE_TERRAIN,...PATAGONIA_TERRAIN,...BLOSSOM_TERRAIN]);
// Never scatter purposeful features as colour variations. A single
// shallow square can cut a penguin's dive lane across an ordinary pond.
const reservedPaints=new Set<TerrainId>([...regionalSoils,...HABITAT_TERRAIN]);
const tones = new Map(TERRAIN_IDS.map(id => [id, TERRAIN_IDS.filter(k => k !== id && !reservedPaints.has(k) && soilType(k) === id)]));
/** A group fills three of the four small planting spots. Its open
 * corner follows the angle, so it can be aimed at a path or a pond. */
export interface Planting { form?:PlantForm; rot?:number; scale?:number; clump?:boolean }
/** Fractions of the inside width and depth, independent of the path band.
 * A second shelter of the same kind gets its own ordinal. A bare spot
 * suppresses automatic planting even if the surrounding grove is shuffled. */
export interface Arrangement {
  furnishings:(Spot&{id:BuildingId;index:number})[];
  plants:(Spot&Planting&{id:PropId|null})[];
}
/** Controls for designing a portable layout, independent of site elevations. */
export interface Furnishings extends PlantChoice, BedStyle {
  shore?:boolean; // a pinniped beach, with a saltwater pool inside a land fence
  groups?:GroupPlans;
  arrangement?:Arrangement;
  /** Undefined uses the species recommendation. Null shelter and no toys leave space to build by hand. */
  shelter?: BuildingId | null;
  toys?: BuildingId[];
  course?:Course;
  water?: number;
  poolPlan?:Pool;
}
export function furnishings(s:Sim,residents:readonly SpeciesDef[]) {
  const tank=residents[0].water==='aquatic';
  const shelters=BUILDING_IDS.filter(id=>{
    const b=BUILDINGS[id],kind=b.shelter;
    return kind&&b.capacity&&s.unlocked(b)&&residents.some(q=>shelterFor(q,b));
  });
  const toys=[...new Set(residents.flatMap(q=>likedToys(q.id)))].filter(id=>
    !isPost(id)&&s.unlocked(BUILDINGS[id])&&(tank||BUILDINGS[id].place!=='tank'));
  toys.sort((a,b)=>Number(foraging(b)||naturalCurrent(b))-Number(foraging(a)||naturalCurrent(a)));
  return {shelters,toys};
}

export interface HabitatDrawing extends Furnishings {
  width:number;depth:number;include:(x:number,y:number)=>boolean;
  foliage:number;rocks:number;hills:boolean;pool:'left'|'right'|'center';
  neighbors?:SpeciesDef[];
  paint?:Uint8Array;
  feedingSpot?:Spot;
  elevations?:Drawing;
}
/** Exact planning test, including the 5% allowance for wear. Live escape
 * checks still use the actual condition and surroundings of each panel. */
export function fenceExclusion(s:Sim, sp:SpeciesDef, id:BarrierId):string {
  const b=BARRIERS[id], tank=sp.water==='aquatic';
  if (!!b.tank !== tank) return tank ? sp.name+' needs a tank.' : sp.name+' needs a land barrier.';
  if (b.height < sp.jump) return sp.name+' can jump this barrier.';
  if (sp.climbs && b.climbable && b.height < 4) return sp.name+' can climb this barrier.';
  if (b.strength * .95 < sp.force) return b.strength < sp.force ? 'Too weak for '+sp.name+'.' :
    sp.name+' needs a stronger barrier after allowing for wear.';
  if (s.scenario.noBarriers?.includes(id)) return 'Unavailable in this scenario.';
  if (!s.unlocked(b)) return 'Research this barrier first.';
  return '';
}
export function suitableFences(s:Sim,sp:SpeciesDef) {
  return BARRIER_IDS.filter(id=>!fenceExclusion(s,sp,id)).map(id=>BARRIERS[id]);
}

export function sharedFences(s:Sim,sp:SpeciesDef,neighbors:readonly SpeciesDef[]=[]){
  const options=suitableFences(s,sp);
  if(!neighbors.length)return options;
  const extra=neighbors.map(q=>suitableFences(s,q));
  return options.filter(b=>extra.every(list=>list.includes(b)));
}

export function habitatFor(s: Sim, cmd: HabitatCommand,drawing?:HabitatDrawing): Habitat {
  const sp = homeSpecies(cmd.species,!drawing?.shore), defaults=dimensions(sp, cmd.style, cmd.boxWidth);
  const {width,depth}=drawing??defaults;
  const seed = SPECIES_IDS.indexOf(sp.id) * 1193 + cmd.variation, tank = sp.water === 'aquatic', box = cmd.style === 'box';
  const rnd = (n: number) => hash2(n, seed, 73), x0 = cmd.x - (width >> 1), y0 = cmd.y - (depth >> 1);
  // Ordinary wear starts on the first day. Leave time for the maintenance crew
  // to reach the fence before an adult can push through.
  const residents=[sp,...drawing?.neighbors??[]],shared=residents.length>1;
  const mean=(value:(q:SpeciesDef)=>number)=>residents.reduce((n,q)=>n+value(q),0)/residents.length;
  const safe = sharedFences(s,sp,drawing?.neighbors);
  const value = (b: typeof safe[number]) => b.cost * (box ? 1 : 0.45) + (1 - b.view) * 46 + (b.strength * 0.86 < sp.force ? 21 : 0) + (sp.flight > 4 ? b.expose * 24 : 0)
    + (drawing&&b.id==='moat'?43:0);
  safe.sort((a, b) => value(a) - value(b));
  const fence = safe[0]?.id;
  const cells: Cell[] = [];
  for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
    if (drawing ? !drawing.include(i,j) : Math.min(i, width - 1 - i) + Math.min(j, depth - 1 - j) < defaults.cut) continue;
    cells.push({ x: i + x0, y: j + y0, i, j, key: j * width + i, soil: 'lawn' });
  }

  // Fill from different centres, stopping each soil at its share of the exhibit.
  // Put water down first to get a continuous pool with a gently irregular shore.
  const mix = (Object.entries(exhibitSoils(residents,cells.length,drawing?.water)) as [TerrainId, number][]).sort(([a, p], [b, q]) => Number(!!TERRAIN[b].water) - Number(!!TERRAIN[a].water) || p - q);
  const region=featuredRegion(sp.id);
  // The Andean district includes salt lagoons and a coastal colony.
  // Their salt and sand use the same materials as a seaside district.
  const coast=region==='andes'&&(sp.biome==='coast'||sp.biome==='wetland');
  const landscape=coast?REGIONS.headland.landscape:region&&REGIONS[region].landscape;
  let remaining = cells.slice(), share = 0, pool: Spot | undefined;
  for (const [n, [soil, fraction]] of mix.entries()) {
    const wet = TERRAIN[soil].water, colors = tones.get(soil)!.filter(k => TERRAIN[k].biomes.includes(sp.biome));
    const alt = colors.length ? colors[Math.floor(rnd(38 + n) * colors.length)] : undefined;
    const east=0.65+rnd(1)*0.23;
    const cx = (wet ? drawing?.pool==='left'?1-east:drawing?.pool==='center' ? .5 : east : rnd(n + 3)) * width, cy = (wet ? 0.28 + rnd(2) * 0.45 : rnd(n + 12)) * depth;
    if (wet) pool ??= { x: cx / width, y: cy / depth };
    const distance = (t: typeof cells[number]) => (t.i - cx) ** 2 + (t.j - cy) ** 2 * 0.84 + rnd(50 + t.key) * 2.2;
    remaining.sort((a, b) => distance(a) - distance(b));
    share += fraction;
    const count = Math.max(wet ? 1 : 0, Math.round(cells.length * share) - (cells.length - remaining.length));
    const patch = remaining.splice(0, n === mix.length - 1 ? remaining.length : count);
    const native=landscape&&!box?landscape.banks.filter(id=>regionalSoils.has(id)&&soilType(id)===soil):[];
    if(region==='blossom'&&!box){
      if(soil==='scree')native.push('mossy_stone');
      if(soil==='woodland')native.push('maple_drift');
      if(soil==='lawn')native.push('blue_flower_field');
    }
    const pond=landscape&&landscape.pond;
    if(pond&&wet&&!box&&regionalSoils.has(pond)&&soilType(pond)===soil)native.push(pond);
    const deepPool=wet==='fresh'&&!drawing?.poolPlan&&residents.some(q=>hippoKind(q.id));
    for (const [i, t] of patch.entries()) {
      // The first part of a wet patch is nearest its center. Give a
      // hippo room below the surface, keeping the old wading margin.
      // Painted tiles and shaped ponds take precedence below.
      if(deepPool&&i<patch.length*.7)t.soil='fresh_pool';
      else if(native.length&&i<patch.length*.79)t.soil=native.length>1&&i>patch.length*.42?native[1]:native[0];
      else t.soil = !box && alt && i < Math.floor(patch.length * 0.33) ? alt : soil;
    }
  }

  // Lay down the hand-painted patches before foundations and tree roots.
  // Paths, fences and the outline are unaffected by changing a tile.
  if(drawing?.paint){
    const paint=drawing.paint;
    for(const c of cells){
      const id=TERRAIN_IDS[paint[c.key]-1];
      if(id&&(!tank||!TERRAIN[id].water))c.soil=id;
    }
    if(sp.id==='platypus'){
      const wet=cells.filter(c=>TERRAIN[c.soil].water);
      pool=wet.length?{
        x:wet.reduce((n,c)=>n+c.i+.5,0)/wet.length/width,
        y:wet.reduce((n,c)=>n+c.j+.5,0)/wet.length/depth
      }:undefined;
    }
  }

  if(!tank&&drawing?.poolPlan){
    const profile=drawing.poolPlan;
    const {dry,share}=recommendedPool(exhibitSoils(residents,cells.length,drawing.water));
    const tiles=new Uint8Array(width*depth);
    for(const c of cells)tiles[c.key]=TERRAIN_IDS.indexOf(c.soil)+1;
    const locked=new Uint8Array(tiles.length);
    for(let i=0;i<tiles.length;i++)if(drawing.paint?.[i])locked[i]=1;
    // Keep foundations, hand-set roots and the feeding spot in the
    // player's chosen place even if the water moves across them.
    const pin=(i:number,j:number,wet:Pool['water']|null=null)=>{
      const k=j*width+i;
      if(i<0||i>=width||!tiles[k]||locked[k])return;
      if((TERRAIN[TERRAIN_IDS[tiles[k]-1]].water??null)!==wet)
        tiles[k]=TERRAIN_IDS.indexOf(wet??dry)+1;
      locked[k]=1;
    };
    const feed=drawing.feedingSpot;
    if(feed)pin(feed.x,feed.y);
    for(const point of drawing.arrangement?.furnishings??[]){
      const b=BUILDINGS[point.id];
      const i=Math.round(point.x*width-b.w/2),j=Math.round(point.y*depth-b.d/2);
      for(let y=0;y<b.d;y++)for(let x=0;x<b.w;x++)pin(i+x,j+y);
    }
    for(const point of drawing.arrangement?.plants??[]){
      if(!point.id)continue;
      const p=PROPS[point.id];
      const land=growsOn(p,null);
      if(!land||!growsOn(p,profile.water)){
        const pond=growsOn(p,profile.water)?profile.water:growsOn(p,'salt')?'salt':'fresh';
        pin(Math.floor(point.x*width),Math.floor(point.y*depth),land?null:pond);
      }
    }
    const shore=shapePool({tiles,w:width,h:depth},profile,share,{locked,dry});
    let x=0,y=0,n=0;
    for(const c of cells){
      c.soil=TERRAIN_IDS[shore.tiles[c.key]-1];
      if(TERRAIN[c.soil].water){x+=c.i+.5;y+=c.j+.5;n++;}
    }
    pool=n?{x:x/n/width,y:y/n/depth}:undefined;
  }

  const structures: Habitat['structures'] = [], plants: Habitat['plants'] = [];
  const free = new Set(cells.filter(t => !TERRAIN[t.soil].water).map(t => t.key));
  // Keep painted walks and mud baths clear for their occupants.
  // Prefer to leave grazing patches open, too. Hand placed items
  // still win, and a whole field can still have a shelter.
  const lanesForAnimals=new Set<number>(),forage=new Set<number>();
  for(const t of cells){
    if(t.soil==='wallow'||t.soil==='game_trail')lanesForAnimals.add(t.key);
    if(t.soil==='pasture'||t.soil==='tall_grass')forage.add(t.key);
  }
  // A clear stretch of bank for drinking. Prefer shoreline with a dry
  // approach behind it. A keeper's explicit tile choice still wins.
  const bank=new Set<number>();
  if(drawing&&!tank&&free.size<cells.length&&!CANOPY_BIRDS.has(sp.id)){
    const beach=pinniped(sp.id);
    const water=new Set(cells.filter(c=>TERRAIN[c.soil].water===(beach?'salt':'fresh')).map(c=>c.key));
    const possible=cells.filter(c=>free.has(c.key)).map(c=>{
      const edges=[width,-width,...c.i>0?[-1]:[],...c.i<width-1?[1]:[]];
      if(!edges.some(d=>water.has(c.key+d)))return;
      const open=edges.filter(d=>free.has(c.key+d)).length;
      const center=Math.hypot(c.i+.5-width/2,c.j+.5-depth/2);
      return {key:c.key,score:open-.1*center};
    }).filter(c=>c!==undefined).sort((a,b)=>b.score-a.score);
    const count=Math.min(Math.max(2,...residents.map(q=>q.groupMin)),5,Math.floor(free.size/6));
    // Spread feeding moose along the shore so their heads and antlers
    // do not converge on one spot, even with a food tray by the pond.
    if(beach){
      // Reserve the most open banks for the group to rest together.
      for(const t of possible.slice(0,Math.max(count,Math.ceil(possible.length*.7))))bank.add(t.key);
    }else if(sp.id==='moose'&&possible.length){
      const limit=Math.min(possible.length,Math.max(count,3));
      while(bank.size<limit){
        const spacing=(k:number)=>Math.min(3,...[...bank].map(b=>
          Math.hypot(k%width-b%width,Math.floor(k/width)-Math.floor(b/width))));
        const best=possible.filter(t=>!bank.has(t.key)).sort((a,b)=>
          b.score-a.score+1.24*(spacing(b.key)-spacing(a.key)))[0];
        bank.add(best.key);
      }
    }else for(const t of possible.slice(0,count))bank.add(t.key);
  }
  if(drawing&&residents.some(q=>groundDancer(q.id))){
    const floor=displayGround(width,new Set(cells.map(t=>t.key)),free,bank);
    for(const t of floor)bank.add(t);
  }
  // Buildings and big rocks must leave a way into each shelter and spring, and may not wall off part of the exhibit.
  const dry = new Set(free), clear = new Set(residents.every(q=>q.water==='swim') ? cells.map(t => t.key) : dry), fronts: number[][] = [];
  /** The parts such ground falls into, less the nooks nobody misses. */
  const parts = (on: Set<number>, least = Math.max(4, cells.length / 25)) => {
    const seen = new Set<number>(), out: Set<number>[] = [];
    for (const k of on) if (!seen.has(k)) {
      const part = new Set([k]);
      for (const q of part) for (const r of [q - width, q + width, q % width ? q - 1 : -1, (q + 1) % width ? q + 1 : -1]) if (on.has(r)) part.add(r);
      for (const q of part) seen.add(q);
      if (part.size >= least) out.push(part);
    }
    return out;
  };
  const spoils = (keys: number[], front?: number[]) => {
    if (tank) return [...fronts,...front?[front]:[]].some(f=>!f.some(t=>clear.has(t)&&!keys.includes(t)));
    const left = parts(new Set([...clear].filter(k => !keys.includes(k))));
    return (!CANOPY_BIRDS.has(sp.id) && left.length > parts(clear).length) || [...fronts, ...front ? [front] : []].some(f => !f.some(k => dry.has(k) && left.some(p => p.has(k))));
  };
  /** Would this cut off even a tile or two? Animals get to those by walking through whatever is in the way. */
  const nooks = (keys: number[]) => !tank && !CANOPY_BIRDS.has(sp.id) && parts(new Set([...clear].filter(k => !keys.includes(k))), 1).length > parts(clear, 1).length;
  /** `neat` asks for a place that leaves no nook behind it. Without it such places come first, and the others will do. */
  const place = (id: BuildingId, a: number, b: number, only?: number, neat?: boolean): boolean => {
    if(neat===undefined&&only===undefined&&drawing?.arrangement){
      const index=structures.filter(b=>b.def===id).length;
      const point=drawing.arrangement.furnishings.find(m=>m.id===id&&m.index===index);
      if(point){
        const bld=BUILDINGS[id];
        const u=Math.round(point.x*width-bld.w/2),v=Math.round(point.y*depth-bld.d/2);
        if(u>=0&&v>=0&&u+bld.w<=width&&v+bld.d<=depth&&place(id,a,b,v*width+u))return true;
        // A change of water or footprint can make a marked tile unusable.
        a=point.x;b=point.y;
      }
    }
    if (neat === undefined) return place(id, a, b, only, true) || place(id, a, b, only, false);
    const d = BUILDINGS[id], riverside=id==='beaver_lodge'||id==='otter_holt';
    // Aim the door at the closest landing. A patch of dry ground
    // remains at the mouth for resting beside the water.
    const pond=riverside&&only===undefined?new Set(cells.filter(q=>TERRAIN[q.soil].water).map(q=>q.key)):null;
    const dist = (t: Cell) => {
      const sq=(t.i - a * (width - d.w)) ** 2 + (t.j - b * (depth - d.d)) ** 2;
      if(!pond?.size)return sq;
      const k=t.key+d.d*width;
      if(pond.has(k)||pond.has(k+1))return sq-2*width*depth;
      const near=pond.has(k+width)||pond.has(k+width+1)||t.i>0&&pond.has(k-1)||t.i+2<width&&pond.has(k+2);
      return near?sq-width*depth:sq;
    };
    for (const t of cells.slice().sort((p, q) => dist(p) - dist(q))) {
      if (t.i + d.w > width || t.j + d.d > depth || (only !== undefined && t.key !== only)) continue;
      const keys = Array.from({ length: d.w * d.d }, (_, k) => t.key + (k % d.w) + Math.floor(k / d.w) * width);
      if (keys.some(k => !free.has(k)||only===undefined&&
          (lanesForAnimals.has(k)||neat&&(bank.has(k)||forage.has(k))))) continue;
      const front = id === 'hot_spring' ? springSides({ w: width, h: depth }, t.i, t.j).map(([, k]) => k)
        : d.shelter ? (t.j + d.d < depth ? Array.from({ length: d.w }, (_, k) => t.key + k + d.d * width) : []) : undefined;
      const flat = id === 'mud_wallow';
      if (!flat && (spoils(keys, front) || (neat && nooks(keys)))) continue;
      for (const k of keys) { free.delete(k); if (!flat) clear.delete(k); }
      if (front) {
        fronts.push(front);
        // Leave water just outside the entry clear of automatic coral,
        // rocks and aquarium toys. The owner can still garden by hand.
        if(tank&&d.shelter==='reef')for(const k of front){
          if(free.has(k))lanesForAnimals.add(k);
        }
      }
      structures.push({ x: t.x, y: t.y, rot: 0, def: id });
      return true;
    }
    return false;
  };
  /** Posts round the middle of the habitat, a comfortable rope apart. Returns the tiles that lie under the ropes, where nothing tall may stand. */
  function ring(climber:SpeciesDef): Set<number> {
    const family = cmd.style === 'reserve' ? 6 : box ? 3 : 4, want = climber.id === 'two_toed_sloth' ? family - 1 : family, tower = !box && s.unlocked(BUILDINGS.treetop_tower);
    const set: Spot[] = [], under = new Set<number>(), solid = new Set(structures.flatMap(b => { const d = BUILDINGS[b.def]; return Array.from({ length: d.w * d.d }, (_, k) => (b.y - y0 + Math.floor(k / d.w)) * width + b.x - x0 + (k % d.w)); }));
    const below = (p: Spot, q: Spot) => { const len = Math.hypot(p.x - q.x, p.y - q.y), out = new Set<number>(); for (let u = 0; u <= 1; u += 0.1 / len) for (const side of [-0.42, 0, 0.42]) out.add(Math.floor(p.y + (q.y - p.y) * u + (q.x - p.x) / len * side) * width + Math.floor(p.x + (q.x - p.x) * u - (q.y - p.y) / len * side)); return out; };
    const tied = (p: Spot) => set.filter(q => { const g = Math.hypot(p.x - q.x, p.y - q.y); return g <= REACH - 0.2 && ![...below(p, q)].some(k => solid.has(k)); });
    const rx = Math.min((width - 1) / 2 - 1.1, 2.7 + want * 0.14), ry = Math.min((depth - 1) / 2 - 1.1, 2.3 + want * 0.12), turn = rnd(41) * 0.7 + 0.35;
    for (let n = 0; n < want; n++) {
      const id: BuildingId = !n && tower ? 'treetop_tower' : 'climbing_pole', d = BUILDINGS[id], a = turn + n * Math.PI * 2 / want, gx = (width - d.w) / 2 + Math.cos(a) * rx, gy = (depth - d.d) / 2 + Math.sin(a) * ry, at = (c: Cell): Spot => ({ x: c.i + d.w / 2, y: c.j + d.d / 2 });
      const near = cells.filter(c => free.has(c.key) && !lanesForAnimals.has(c.key) && set.every(q => Math.hypot(at(c).x - q.x, at(c).y - q.y) > NEAR + 0.9) && (!set.length || tied(at(c)).length)).sort((p, q) => Math.hypot(p.i - gx, p.j - gy) - Math.hypot(q.i - gx, q.j - gy))
        .slice(0, 8), put = (neat: boolean) => near.find(c => place(id, c.i / Math.max(1, width - d.w), c.j / Math.max(1, depth - d.d), c.key, neat)), spot = put(true) ?? put(false);
      if (!spot) continue;
      for (const q of tied(at(spot))) for (const k of below(at(spot), q)) under.add(k);
      set.push(at(spot));
    }
    return under;
  }
  const recommended=sp.id==='beaver'?'beaver_lodge':sp.id==='river_otter'?'otter_holt':undefined;
  const preferred=drawing?.shelter===undefined&&!box?recommended:drawing?.shelter;
  if(preferred!==null){
  // Optional cover is chosen explicitly. Aquariums and seal beaches
  // still work with open water and an unobstructed stretch of sand.
  const extra=preferred&&BUILDINGS[preferred];
  if(extra&&s.unlocked(extra)&&residents.some(q=>shelterFor(q,extra))&&
      !residents.some(q=>q.shelter.length&&shelterFor(q,extra)))place(extra.id,.27,.22);
  if(shared){
    // Use common shelters where possible. Subtract capacity already installed
    // and count every group that would be comfortable in those same shelters.
    for(const animal of residents){
      if(!animal.shelter.length)continue;
      const needs= residents.filter(q=>q.shelter.some(k=>animal.shelter.includes(k)));
      const demand=needs.reduce((n,q)=>n+plannedNumber(q.id,drawing?.groups)*shelterUnits(q),0);
      const accepts=(id:BuildingId)=>shelterFor(animal,BUILDINGS[id]);
      const places=structures.reduce((n,b)=>n+(accepts(b.def)?BUILDINGS[b.def].capacity??0:0),0);
      const options=BUILDING_IDS.filter(id=>accepts(id)&&BUILDINGS[id].capacity&&s.unlocked(BUILDINGS[id]));
      const rank=(id:BuildingId)=>{
        const roof=BUILDINGS[id];
        const accepted=needs.filter(q=>shelterFor(q,roof)).length;
        const warm=roof.shelter==='heated'&&s.state.climate!=='tropical'&&needs.some(q=>!q.coldHardy);
        if(id===preferred)return 1000;
        return accepted*100+(warm?20:0)-roof.cost/1000;
      };
      const best=options.sort((a,b)=>rank(b)-rank(a))[0];
      if(!best)continue;
      for(let n=places;n<demand;n+=BUILDINGS[best].capacity!){
        if(!place(best,.1+.22*(structures.length%4),.1))break;
      }
    }
  }else{
  const roofs = BUILDING_IDS.map(id => BUILDINGS[id]).filter(b => sp.shelter.length && shelterFor(sp,b) && s.unlocked(b));
  const winter = !box && !sp.coldHardy && s.state.climate !== 'tropical';
  const rank = (b: typeof roofs[number]) => b.id===preferred?-2:winter && b.shelter === 'heated' ? -1 : b.cost;
  const roof = roofs.sort((a, b) => rank(a) - rank(b))[0];
  if (roof && roof.capacity) {
    const demand = shelterUnits(sp) * plannedNumber(sp.id,drawing?.groups);
    // A platypus digs in at the water's edge. The first dry ground beside the pool will do.
    const bank = sp.id === 'platypus'||recommended&&roof.id===recommended ? pool : undefined;
    for (let n = 0; n < Math.ceil(demand / roof.capacity); n++) if (!place(roof.id, bank ? bank.x : 0.1 + 0.25 * rnd(n + 25), bank ? bank.y : 0.1)) break;
  }
  }
  }
  // Treetop animals get their ropes before anything else: posts in a wide ring, each within reach of the next.
  const climber = residents.find(q=>isTreetop(q.id));
  const roped = climber ? ring(climber) : new Set<number>(), later = [...roped].filter(k => free.delete(k));
  const toys = likedToys(sp.id).filter(k => !isPost(k) && s.unlocked(BUILDINGS[k]) && (tank || BUILDINGS[k].place !== 'tank'));
  const toyRank = (k: BuildingId) => drawing&&naturalCurrent(k)?(k==='plankton_spring'?-4:k==='kelp_thicket'?-3:-2):k==='lure_reel'?(drawing&&sp.id==='cheetah'?-3:1e6):drawing&&foraging(k) ? -2 : k === 'hot_spring' && sp.coldHardy ? -1 : box ? BUILDINGS[k].cost : rnd(BUILDING_IDS.indexOf(k) + 32);
  const selected=toys.sort((a, b) => toyRank(a) - toyRank(b)).slice(0, box ? 1 : 2);
  if(shared){
    const lists=residents.map(q=>likedToys(q.id).filter(k=>!isPost(k)&&s.unlocked(BUILDINGS[k])&&(tank||BUILDINGS[k].place!=='tank')));
    const choices=[...new Set(lists.flat())];
    // First give each group something to do. Then seek a second
    // activity for each one, preferring items they can share.
    const benefit=(id:BuildingId)=>lists.reduce((sum,list)=>{
      if(!list.includes(id))return sum;
      const have=selected.filter(k=>list.includes(k)).length;
      return sum+(have===0?4:have===1?1:0);
    },0);
    selected.length=0;
    while(choices.length&&selected.length<4){
      choices.sort((a,b)=>benefit(b)-benefit(a)||toyRank(a)-toyRank(b));
      if(!benefit(choices[0]))break;
      selected.push(choices.shift()!);
    }
  }
  if(drawing?.toys){
    const available=furnishings(s,residents).toys;
    selected.length=0;
    selected.push(...[...new Set(drawing.toys)].filter(k=>available.includes(k)));
  }
  selected.forEach((k, i) => {
    if(k==='lure_reel')return;
    if(k==='hot_spring')place(k,.5,.45);
    else place(k,i===2?.81:i===3?.14:i?.72:.33,i===2?.78:i===3?.48:i?.25:.73);
  });

  // Try sites by length of the clear run. A marked reel keeps its
  // position, even when the player later plants a tree in its lane.
  const courseTiles=new Set<number>();
  if(selected.includes('lure_reel')){
    const stop=new Set((drawing?.arrangement?.plants??[]).filter(q=>q.id)
      .map(q=>Math.floor(q.y*depth)*width+Math.floor(q.x*width)));
    const local={w:width,h:depth,wall:()=>false,dry:(k:number)=>free.has(k)&&!stop.has(k)};
    const pinned=drawing?.arrangement?.furnishings.some(q=>q.id==='lure_reel');
    const site=()=>cells.filter(t=>local.dry(t.key)&&!lanesForAnimals.has(t.key)).map(t=>{
      const d=lanes(local,{x:t.i,y:t.j}).automatic();
      return {t,len:d?Math.hypot(...d):0};
    }).filter(p=>p.len>0).sort((a,b)=>b.len-a.len||b.t.j-a.t.j)
      .some(({t})=>place('lure_reel',.5,.75,t.key));
    if(pinned||!site())place('lure_reel',.5,.75);
    const reel=structures.find(b=>b.def==='lure_reel');
    if(reel){
      const at={x:reel.x-x0,y:reel.y-y0},d=drawing?.course??lanes(local,at).automatic();
      if(drawing?.course)reel.course=[...drawing.course];
      if(d&&!clearLane(local,at,d,courseTiles))courseTiles.clear();
    }
  }
  for (const k of later) free.add(k);

  // Leave sightlines open in the middle and plant groups along the outside.
  const border = (t: typeof cells[number]) => Math.min(t.i, t.j, width - t.i - 1, depth - t.j - 1);
  const priority = (t: typeof cells[number]) => rnd(t.key + 650) + 0.43 * border(t) + 0.36 * (t.i / width + t.j / depth);
  let spots = cells.filter(t => free.has(t.key) && !lanesForAnimals.has(t.key) &&
    (!forage.has(t.key)||forage.size*2>free.size)).sort((a, b) => priority(a) - priority(b));
  const lane = CANOPY_BIRDS.has(sp.id) ? flightLane(spots,cells,width,depth) : undefined;
  if (lane) spots = [lane.first, lane.last, ...spots.filter(t => t !== lane.first && t !== lane.last && !lane.middle.has(t.key))];
  const choices=plantingOptions(s,residents).filter(localPlants(residents,drawing));
  const wantsBranch=drawing&&drawing.stone===undefined&&residents.some(q=>BRANCH_CLIMBERS.has(q.id));
  const wantsLedge=drawing&&drawing.stone===undefined&&residents.some(q=>
    ROCK_BASKERS.has(q.id)||LEAPERS.has(q.id)&&!(leapsCaves(q.id)&&structures.some(b=>b.def==='rock_den')));
  const otters=tank&&residents.some(q=>q.id==='sea_otter');
  const local = choices.filter(p=>chosenPlant(p,drawing)&&(!otters||kelpCoast(p,drawing))&&
    (p.id!=='clam_bed'||drawing?.undergrowth==='clam_bed')&&
    (p.id!=='basking_branch'||drawing?.stone===p.id||wantsBranch)&&
    (p.id!=='sun_ledge'||drawing?.stone===p.id||wantsLedge));
  const fixed=new Set<number>();
  let handLeaf=0,handRock=0;
  if(drawing?.arrangement?.plants.length){
    // Include pond cells for hand planting only. Buildings still need a
    // free foundation and automatic groves keep their dry planting sites.
    const sites=new Map(cells.map(t=>[t.key,t]));
    // Keep a clear takeoff lane and leave pole ropes undisturbed.
    for(const point of drawing.arrangement.plants){
      const k=Math.floor(point.x*width)+Math.floor(point.y*depth)*width;
      const site=sites.get(k);
      if(!site||fixed.has(k)||roped.has(k)||lane?.middle.has(k))continue;
      if(!free.has(k)&&!TERRAIN[site.soil].water)continue;
      if(point.id===null){fixed.add(k);continue;}
      const p=PROPS[point.id];
      if(!p||!manualPlant(s,residents,p,site.soil))continue;
      if(p.kind==='rock'&&p.size===2){if(spoils([k]))continue;clear.delete(k);}
      const x=x0+k%width,y=y0+Math.floor(k/width);
      const angle=point.rot??rnd(1700+k)*6.28;
      const count=point.clump&&canClump(p)?3:1;
      const corner=(4-Math.floor(angle*2/Math.PI))%4;
      const side=p.size===2?.5:.25;
      for(let i=0;i<count;i++){
        const j=(corner+i)%4;
        const dx=count>1&&(j===1||j===2) ? .75 : side;
        const dy=count>1&&j>=2 ? .75 : side;
        const scale=point.scale??1;
        plants.push({def:p.id,x:x+dx,y:y+dy,...(plantForm(point.form)?{form:point.form}:{}),
          rot:i?(angle+i*2.4)%(Math.PI*2):angle,
          scale:i?Math.max(.85,Math.round((scale-i*.07)*100)/100):scale});
        if(p.kind==='rock')handRock+=p.size;
        else handLeaf+=leafOf(p);
      }
      fixed.add(k);
    }
    spots=spots.filter(t=>!fixed.has(t.key));
  }
  // Floating rafts shelter ambush swimmers without taking up the bank.
  // Leave a large clear lane between rafts and never replace hand work.
  const garden=drawing?.garden && drawing.garden!=='classic' ? drawing : undefined;
  const automatic=plants.length;
  const leafGoal=mean(garden?plantTarget:idealLeaf)*cells.length*(drawing?.foliage??1);
  // Keep clam beds in the open centre of a pool, with enough space
  // around them to lower the head. Reserve the second for another diver.
  if(residents.some(q=>q.id==='walrus')&&drawing?.margins!=='bare'&&
    (drawing?.undergrowth===undefined||drawing.undergrowth==='clam_bed')&&
    !plants.some(q=>q.def==='clam_bed')&&s.unlocked(PROPS.clam_bed)){
    const wet=new Set((tank?spots:cells.filter(t=>TERRAIN[t.soil].water==='salt'&&waterDepth(t.soil)>.26)).map(t=>t.key));
    const beds=cells.filter(t=>wet.has(t.key)&&!fixed.has(t.key)&&!roped.has(t.key)&&
      (drawing?.margins==='all'||!drawing?.paint?.[t.key])&&
      t.i>0&&t.i<width-1&&[1,-1,width,-width].every(d=>wet.has(t.key+d)));
    beds.sort((a,b)=>rnd(17413+a.key)-rnd(17413+b.key));
    const cost=leafOf(PROPS.clam_bed);
    let first:Cell|undefined;
    for(const t of beds){
      if(leafGoal-handLeaf<cost*.75)break;
      if(first&&Math.hypot(first.i-t.i,first.j-t.j)<2.85)continue;
      plants.push({def:'clam_bed',x:t.x+.25,y:t.y+.25,rot:rnd(4772+t.key)*6.28,scale:1});
      fixed.add(t.key);handLeaf+=cost;
      if(first)break;
      first=t;
    }
    // A narrow island channel or wading shelf may have no deep cross.
    // Keep the water outline. Gently dip just enough of the unpainted
    // shelf for a diagonal dive and retain all hand-painted shallows.
    if(!first&&!tank&&drawing?.poolPlan&&leafGoal-handLeaf>=cost*.75){
      const salt=new Map(cells.filter(q=>TERRAIN[q.soil].water==='salt'&&!roped.has(q.key)&&
        !fixed.has(q.key)&&!drawing.paint?.[q.key]).map(q=>[q.key,q]));
      const room=(k:number)=>salt.has(k)||free.has(k);
      let best=Infinity,patch:number[]|undefined;
      for(const t of salt.values())for(const square of clamCorners(t.key,width)){
        if(!square.every(i=>salt.has(i)))continue;
        // Leave a clear tile beyond the tusks on both axes.
        const [k,u,v]=square;
        const clear=t.i>0&&t.i<width-1&&room(2*k-u)&&room(2*k-v)&&room(3*k-u-v);
        const rank=(clear?0:6)+square.filter(i=>!wet.has(i)).length+rnd(3381+t.key)*.4-.1*Math.min(4,border(t));
        if(rank<best){best=rank;patch=square;}
      }
      if(patch){
        for(const i of patch)if(!wet.has(i))salt.get(i)!.soil='salt';
        const [k,u,v]=patch,t=salt.get(k)!;
        plants.push({def:'clam_bed',x:t.x+(u>k?.25:.75),y:t.y+(v>k?.25:.75),rot:rnd(4772+k)*6.28,scale:1});
        fixed.add(k);handLeaf+=cost;first=t;
      }
    }
    if(first)spots=spots.filter(t=>!fixed.has(t.key));
  }
  if((sp.id==='mata_mata'||sp.id==='spectacled_caiman')&&drawing?.margins!=='bare'&&drawing?.undergrowth===undefined&&leafGoal>handLeaf){
    const dry=new Set(cells.filter(t=>!TERRAIN[t.soil].water).map(t=>t.key));
    const wet=cells.filter(t=>TERRAIN[t.soil].water==='fresh'&&!fixed.has(t.key)&&(drawing?.margins==='all'||!drawing?.paint?.[t.key]));
    const palette:PropId[]=['victoria_lily','water_hyacinth','water_poppy'];
    const pads=palette.filter(id=>s.unlocked(PROPS[id]));
    const raftSites=wet.filter(t=>[t.key-width,t.key+width,t.key+1,t.key-1]
      .some(k=>dry.has(k)&&Math.abs(k%width-t.i)<=1)).sort((a,b)=>rnd(4112+a.key)-rnd(4112+b.key));
    const count=pads.length?Math.min(raftSites.length,Math.floor(wet.length/5),5):0;
    let left=Math.min(leafGoal-handLeaf,leafGoal*.37);
    for(let i=0;i<count&&left>.09;i++){
      const t=raftSites[i],n=i%2?2:3;
      for(let j=0;j<n&&left>.09;j++){
        const def=pads[(i+j)%pads.length],cost=leafOf(PROPS[def]);
        plants.push({def,x:t.x+(j===1?.75:.25),y:t.y+(j===2?.75:.25),
          rot:rnd(4191+t.key+j)*6.28,scale:j?.857:1.13});
        handLeaf+=cost;left-=cost;
      }
      fixed.add(t.key);
    }
  }
  // Moose browse fresh shoots at the water's edge. Put one bogbean
  // within reach of each clear bank, counting it against the foliage
  // budget. Hand planting and explicit clear tiles take precedence.
  if(drawing&&sp.id==='moose'&&drawing.margins!=='bare'&&drawing.undergrowth===undefined&&bank.size&&
    (drawing.foliage??1)>0&&s.unlocked(PROPS.buckbean)){
    const wet=new Set(cells.filter(t=>TERRAIN[t.soil].water==='fresh').map(t=>t.key));
    for(const t of bank){
      const x=t%width,y=Math.floor(t/width);
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const k=t+dx+width*dy;
        if(x+dx<0||x+dx>=width||!wet.has(k)||fixed.has(k)||drawing.margins!=='all'&&drawing.paint?.[k])continue;
        const px=dx>0?.25:dx<0?.75:rnd(k)<.5?.25:.75;
        const py=dy>0?.25:dy<0?.75:rnd(k)<.5?.25:.75;
        plants.push({def:'buckbean',x:x0+x+dx+px,y:y0+y+dy+py,rot:rnd(3900+k)*6.28,scale:1.12});
        handLeaf+=leafOf(PROPS.buckbean);fixed.add(k);break;
      }
    }
  }
  // Continue planting into the water at a few points around the bank.
  // Keep a connected swimming centre and alternate bare access points.
  if(garden && !tank && garden.margins!=='bare' && garden.undergrowth!==null && leafGoal>handLeaf){
    const water=cells.filter(t=>TERRAIN[t.soil].water), dry=new Set(cells.filter(t=>!TERRAIN[t.soil].water).map(t=>t.key));
    const edges=water.filter(t=>(garden.margins==='all'||!garden.paint?.[t.key])&&!fixed.has(t.key)&&[t.key+1,t.key-1,t.key+width,t.key-width].some(n=>
      dry.has(n)&&Math.abs(n%width-t.i)<=1));
    const seeds=plantingOptions(s,residents,water.map(t=>t.soil)).filter(q=>fringe.has(q.id)&&(sp.id!=='moose'||q.id==='buckbean'||garden.undergrowth===q.id)&&chosenPlant(q,garden));
    const candidates=shared?sharedPlants(seeds,residents,garden):seeds;
    const diets=residents.map(a=>pondMenu(a.id)).filter(d=>!!d);
    const used=new Set<number>();
    let remaining=Math.min(leafGoal-handLeaf,leafGoal*(garden.shore?.485:.245));
    const limit=Math.min(Math.ceil(edges.length*.51),Math.floor(water.length*.38));
    for(const t of edges.sort((a,b)=>rnd(52011+a.key)-rnd(52011+b.key))){
      if(remaining<.052 || used.size>=limit || used.has(t.key+1)||used.has(t.key+width))continue;
      const suitable=candidates.filter(q=>manualPlant(s,residents,q,t.soil)&&(!roped.has(t.key)||belowRope(q,1.124))&&leafOf(q)<=remaining+.021);
      if(!suitable.length)continue;
      const diet=diets.find(d=>suitable.some(q=>d.has(q.id)));
      const pool=diet?suitable.filter(q=>diet.has(q.id)):suitable;
      const q=pool[Math.floor(rnd(t.key+54567)*pool.length)];
      for(let i=diets.length-1;i>=0;i--)if(diets[i].has(q.id))diets.splice(i,1);
      const dx=dry.has(t.key+1)?.75:.25,dy=dry.has(t.key+width)?.75:.25;
      plants.push({def:q.id,x:t.x+dx,y:t.y+dy,rot:rnd(38947+t.key)*6.28,scale:.92+.204*rnd(t.key+54911)});
      handLeaf+=leafOf(q);remaining-=leafOf(q);fixed.add(t.key);used.add(t.key);
    }
  }
  if(courseTiles.size)spots=spots.filter(t=>!courseTiles.has(t.key));
  if(bank.size)spots=spots.filter(t=>!bank.has(t.key));
  const beds=garden&&spots.length&&!lane&&!roped.size ? plantingBeds(spots,width,depth,garden,rnd,tank) : undefined;
  if(beds)spots=beds.ordered;
  const groups=drawing&&!tank&&!lane&&!roped.size?groves(cells,spots,width,depth,residents,rnd,drawing):undefined;
  if(groups)spots=groups.spots;
  // Trees at the high points, lower companions near the glass. Keep
  // the gallery pattern concentrated at the back of a land exhibit.
  if(groups&&beds&&garden?.garden==='backdrop')spots.sort((a,b)=>
    (a.j+rnd(45129+a.key)*2.6)-(b.j+rnd(45129+b.key)*2.6));
  const rockGoal=Math.max(wantsBranch&&(drawing.rocks??1)>=1?1:0,mean(q=>q.rocks)*cells.length/10*(drawing?.rocks??1))-handRock;
  // Reserve some sites for stone before spending the foliage allowance.
  // Hand planting, the chosen layers and the optional rock slider still win.
  const reserve=(!tank||!!beds)&&rockGoal>0&&local.some(p=>p.kind==='rock')
    ? Math.min(groups||beds?Math.ceil(rockGoal):1,Math.floor(spots.length/3)) : 0;
  function plant(rocks: boolean, goal: number) {
    const available = local.filter(p => rocks ? p.kind === 'rock' : !!leafOf(p));
    const options = shared ? sharedPlants(available,residents,drawing) : available;
    if(rocks&&groups){
      const edge=(t:Cell)=>(groups.bank(t)?-2.05:0)+Math.abs(border(t)-1)*.67+rnd(3170+t.key)*1.6;
      spots.sort((a,b)=>edge(a)-edge(b));
    }
    const amount = (p: typeof options[number]) => rocks ? p.size : leafOf(p);
    if (!options.length) return;
    const worth = (p: typeof options[number]) => amount(p) * (shared?residents.filter(q=>suits(p,q)).length**2:1) / (box ? p.cost : Math.sqrt(p.cost));
    options.sort((a, b) => worth(b) - worth(a));
    const perches = !rocks && CANOPY_BIRDS.has(sp.id) ? options.filter(p=>BOUGHS[p.id]) : [];
    // Where the local biome supports them, reserve the first suitable
    // rock for basking and the first flexible stem for a seahorse.
    const feature = rocks && wantsBranch && !handRock && goal>=1 ? options.find(p=>p.id==='basking_branch') :
      rocks && wantsLedge && !handRock && goal>=1 ?
      options.find(p=>p.id==='sandstone_slab')??options.find(p=>p.id==='sun_ledge') :
      rocks && ROCK_BASKERS.has(sp.id) && goal >= 1 ? options.find(p => p.id === 'sandstone_slab') :
      !rocks && sp.id === 'seahorse' ? options.find(p => p.id === 'seagrass') ?? options.find(p => p.flexible) :
      !rocks && sp.id === 'leafy_seadragon' ? options.find(p => p.id === 'kelp') ?? options.find(p => p.flexible) : null;
    const wood=!rocks&&sp.id==='beaver'&&!plants.some(q=>twigTrees.has(q.def))?
      options.find(q=>q.id==='willow')??options.find(q=>twigTrees.has(q.id)):undefined;
    const lodge=wood&&structures.find(b=>b.def==='beaver_lodge');
    if(lodge&&goal>0){
      // A tree across the water makes a good supply of branches. Sort
      // just the first planting site and keep the rest of the drifts.
      const x=lodge.x-x0+1,y=lodge.y-y0+2;
      const rank=(t:Cell)=>{
        const dx=t.i+.5-x,dy=t.j+.5-y;
        const distance=Math.hypot(dx,dy);
        let across=0;
        for(let i=1;i<9;i++){
          const k=Math.floor(y+dy*i/9)*width+Math.floor(x+dx*i/9);
          if(!dry.has(k)&&clear.has(k))across++;
        }
        return Math.min(6,distance)+across*.85+(groups?.bank(t)?1.1:0)+rnd(t.key+14632);
      };
      let best=-Infinity,where=0;
      spots.forEach((t,i)=>{const value=rank(t);if(value>best){best=value;where=i;}});
      if(where)spots.unshift(...spots.splice(where,1));
    }
    // Keep two distinct feeding grounds away from obstructions. A
    // second diver can forage while the first is cracking its shell.
    const tidal=otters&&rocks&&drawing?.stone===undefined?
      options.filter(q=>shellfish(q.id)&&!plants.some(p=>p.def===q.id)):[];
    if(tidal.length){
      const rank=(t:Cell)=>Math.min(t.i,t.j,width-t.i-1,depth-t.j-1,1)*3+rnd(73219+t.key);
      spots.sort((a,b)=>rank(b)-rank(a));
      const first=spots[0];
      if(first&&spots.length>2){
        const dist=(t:Cell)=>Math.hypot(first.i-t.i,first.j-t.j)+rank(t);
        const other=spots.slice(1).reduce((a,b)=>dist(a)>dist(b)?a:b);
        spots.splice(spots.indexOf(other),1);spots.splice(1,0,other);
      }
    }
    const kelp=otters&&!rocks&&garden?.garden!=='low'&&drawing?.undergrowth===undefined?
      options.filter(p=>p.id==='kelp'||p.id==='bull_kelp'||p.id==='ribbon_kelp'):[];
    let n = 0;
    const keep=rocks?1:1+reserve;
    const feeding=tank&&!rocks&&drawing?feedingBeds(residents,plants,rnd):undefined;
    while (goal > 0.001 && spots.length > keep) {
      const t = spots.shift()!;
      // Vary the canopy and undergrowth. Avoid a whole tree for a tiny last gap.
      const within = options.filter(p => amount(p) <= goal + (rocks ? 1 : 0.35));
      const scale=0.85+rnd(980+t.key)*.3;
      const pool = (within.length ? within : options).filter(p => !roped.has(t.key) ||
        (p.kind !== 'tree' && p.height < (p.kind === 'rock' ? 0.5 : 0.85) && belowRope(p,scale)));
      if (!pool.length) continue;
      // Put the first perches on the perimeter, reaching into open air.
      const perch = perches.length && n < Math.max(2,plannedNumber(sp.id,drawing?.groups)) ? perches[n % perches.length] : null;
      const selection=beds&&!rocks&&!drawing?.canopy ? beds.low(pool) : pool;
      const aquatic=beds&&tank&&!rocks?beds.aquatic(t,selection,n,goal):undefined;
      const forest=kelp.length&&n%5===0&&goal>.23?kelp[Math.floor(rnd(5740+t.key)*kelp.length)]:undefined;
      const p = perch ?? tidal[n] ?? forest ?? (n === 0 ? wood??feature : null) ?? feeding?.pick(t,selection,goal,n) ?? aquatic ?? groups?.choose(t,selection,rocks,n) ?? pool[Math.floor(rnd(391 + t.key) ** (box || n === 0 ? 4 : 1.35) * pool.length)];
      if (p.kind === 'rock' && p.size === 2) { if (spoils([t.key])) continue; clear.delete(t.key); }
      const rot = !perch ? rnd(740 + t.key) * 6.28 : lane && n < 2 ? lane.angle + Math.PI*n :
        Math.atan2(t.j - (depth-1)/2,(width-1)/2 - t.i);
      const offset = (k: number) => p.size === 2 ? 0.5 : rnd(k) < 0.5 ? 0.25 : 0.75;
      // atan2 may point a perch clockwise. Save the same bearing in
      // the non-negative range used by portable blueprints and rotations.
      plants.push({ def: p.id, x: t.x + offset(300 + t.key), y: t.y + offset(570 + t.key), rot:rot<0?rot+2*Math.PI:rot, scale: groups&&p.kind==='tree'?.98+rnd(980+t.key)*.17:scale });
      feeding?.record(p);
      const leaf=amount(p);
      goal-=leaf;
      // Tiny plants spread in pairs and drifts. Concentrate them when
      // single stems would exhaust the remaining ground, so a small
      // enclosure can still fit boulders and keep its clearings open.
      if(!rocks&&beds&&canClump(p)){
        const root=plants.at(-1)!;
        const paired=goal>Math.max(0,spots.length-keep)*.192;
        const extra=paired?2:rnd(44029+t.key)<(tank?.58:.52)?1:0;
        for(let i=1;i<=extra;i++){
          const q=underplant(p,options,t.key+i*46027,rnd,goal);
          if(!q)break;
          plants.push({def:q.id,x:i===1?2*t.x+1-root.x:root.x,y:i===2?2*t.y+1-root.y:root.y,
            rot:(root.rot+i*2.39996)%(Math.PI*2),scale:.85+.18*rnd(48024+t.key+i)});
          goal-=leafOf(q);
        }
      }else if(!rocks&&groups&&leaf<=.34&&canClump(p)&&p.kind!=='tree'&&goal>=leaf){
        const tight=goal>Math.max(0,spots.length-keep)*.27;
        const extra=tight?2:region&&rnd(4109+t.key)<.35?1:0;
        const root=plants.at(-1)!;
        for(let k=1;k<=extra&&goal>=leaf;k++){
          plants.push({def:p.id,x:k===1?2*t.x+1-root.x:root.x,y:k===2?2*t.y+1-root.y:root.y,
            rot:(root.rot+k*2.4)%(Math.PI*2),scale:Math.max(.85,root.scale-k*.05)});
          goal-=leaf;
        }
      }
      n++;
    }
  }
  plant(false,leafGoal-handLeaf);
  if(beds)completeBeds(plants,automatic,mean(idealLeaf)*cells.length*(drawing?.foliage??1),leafGoal,residents,rnd);
  plant(true,rockGoal);
  // A knoll for climbing on flat sites. Every corner it lifts is surrounded by four
  // free, dry tiles. The rim, waterline and foundations keep their original heights.
  const hill: Habitat['hill'] = [], world = s.state.world, stride = world.w + 1;
  const level = drawing?0:world.heights[cells[0].y * stride + cells[0].x], rise = Math.min(Math.max(...residents.map(q=>q.relief)), MAX_LEVEL - level);
  const ceiling=drawing&&!tank?hillLimits(width,depth,k=>free.has(k)&&!roped.has(k)&&!courseTiles.has(k)):undefined;
  if(ceiling&&drawing?.elevations&&drawing.hills){
    const d=fitHills(drawing.elevations,ceiling);
    d.tiles.forEach((lift,k)=>{
      if(lift)hill.push({x:x0+k%d.w,y:y0+Math.floor(k/d.w),level:level+lift});
    });
  }else if (!box && !tank && rise > 0 && (drawing?drawing.hills:
    x0 >= 0 && y0 >= 0 && x0 + width <= world.w && y0 + depth <= world.h &&
    cells.every(t => {
      const v = t.y * stride + t.x;
      return [v, v + 1, v + stride, v + stride + 1].every(k => world.heights[k] === level);
    }))) {
    const dry = new Set<number>();
    for (const { i, j, key } of cells) if (i && j && [key, key - 1, key - width, key - width - 1].every(k => free.has(k) && !roped.has(k))) dry.add(key);
    const room = (k: number) => [-1, 1, -width, width].filter(d => dry.has(k + d)).length;
    const merit = (k: number) => room(k) + rnd(1300 + k);
    const peak = [...dry].sort((a, b) => merit(b) - merit(a))[0];
    for (const k of dry) {
      const i = k % width, j = Math.floor(k / width);
      const r = Math.hypot(i - peak % width, j - Math.floor(peak / width));
      const lift = Math.min(room(k) === 4 ? rise : MAX_STEP, Math.round(rise * Math.max(0, 1 - r / (1.6 + 0.6 * rise))));
      if (lift > 0) hill.push({ x: x0 + i, y: y0 + j, level: level + lift });
    }
  }

  // Turn the completed plan about its centre. The stored position of a building is its
  // top-left tile, while a shrub is a point, often a quarter tile off centre.
  const rot = cmd.rot ?? 0, w = rot % 2 ? depth : width, h = rot % 2 ? width : depth;
  const ground = cells.map(({ x, y, soil }) => ({ x, y, soil }));
  if (rot) {
    function turn(p: Spot, fw: number, fd: number) {
      const i = p.x - x0, j = p.y - y0;
      p.x = cmd.x - (w >> 1) + (rot === 1 ? depth - j - fd : rot === 2 ? width - i - fw : j);
      p.y = cmd.y - (h >> 1) + (rot === 1 ? i : rot === 2 ? depth - j - fd : width - i - fw);
    }
    for (const t of ground) turn(t, 1, 1);
    for (const v of hill) turn(v, 0, 0);
    for (const b of structures) { const d = BUILDINGS[b.def]; turn(b, d.w, d.d); b.rot = rot; }
    for (const p of plants) { turn(p, 0, 0); p.rot = (p.rot + (4 - rot) * Math.PI / 2) % (2 * Math.PI); }
  }
  const filter = tank && cmd.filter ? filterSite(s, cmd, w, h, ground) : undefined;
  for(const p of plants)p.form??=mixedForm(Math.round(p.y*2)*w*2+Math.round(p.x*2),seed);
  return { width: w, depth: h, fence, ground, hill, structures, plants, filter, ...(ceiling?{ceiling}:{}) };
}

/** Use an existing filter before buying another. Try the back first, leaving a tile
 * for a path. Nothing outside the tank may be cleared or graded to make it fit. */
function filterSite(s: Sim, cmd: HabitatCommand, w: number, h: number, ground: Spot[]): Habitat['filter'] {
  const world = s.state.world, def = BUILDINGS.filtration_plant;
  const plot = { tiles: ground.map(t => idx(world, t.x, t.y)) };
  if (s.state.buildings.some(b => b.open && b.def === def.id && inRange(world, b, plot))) return 'shared';
  if (!s.unlocked(def)) return 'blocked';
  const x = cmd.x - (w >> 1), y = cmd.y - (h >> 1);
  const failed = new Set(s.state.fallen?.map(f => f.edge));
  for (let side = 0; side < 4; side++) {
    const rot = ((side + (cmd.rot ?? 0)) % 4) as Rot;
    for (const shift of [0, 1, -1, 2, -2, 3, -3]) {
      const a = rot === 1 ? x + w + 1 : rot === 3 ? x - 2 : cmd.x - 1 + shift;
      const b = rot === 0 ? y - 2 : rot === 2 ? y + h + 1 : cmd.y - 1 + shift;
      if (!inside(world, a, b) || !inside(world, a + 1 - rot % 2, b + rot % 2)) continue;
      const spot: Filter = { def: 'filtration_plant', x: a, y: b, rot };
      const floor = buildingTiles(world, spot), level = world.heights[b * (world.w + 1) + a];
      if (floor.some(t => !world.owned[t] || world.path[t] || waterAt(world, t) || s.d.exhibitAt[t] || s.d.buildingAt[t] ||
        s.d.propsAt.get(t)?.length || corners(world, t).some(v => world.heights[v] !== level) ||
        tileEdges(world, t % world.w, Math.floor(t / world.w)).some(e => world.barrier[e] || failed.has(e)))) continue;
      if (s.state.animals.some(animal => floor.includes(tileOf(world, animal)))) continue;
      if (inRange(world, spot, plot)) return spot;
    }
  }
  return 'blocked';
}
