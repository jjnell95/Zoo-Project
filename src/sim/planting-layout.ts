// How a planting mix is laid out on the ground. Even mixes treat every tile alone. The others are read off one slow map of
// the whole zoo, so groves, clearings and drifts run on from stroke to stroke, whichever way the brush was dragged.
import type { Biome, PropDef, PropId, Sim } from '../core/types.ts';
import { chooseWeighted, groupWeight, type Blend } from '../core/plant-mix.ts';
import { hash2 } from '../core/rng.ts';
import { clamp, hEdge, idx, inside, vEdge } from '../core/grid.ts';
import { growsOn } from '../core/roots.ts';
import { PROPS, SPECIES, SPECIES_IDS } from '../content/index.ts';
import type { Layout } from '../content/wilds.ts';
import { idealLeaf, leafOf } from './suitability.ts';
import { noise, waterAt } from './world.ts';

export const LAYOUTS: Record<Layout, { name: string; hint: string }> = {
  open: { name: 'Open country', hint: 'A few trees together, drifts of low plants and plenty of bare ground.' },
  grove: { name: 'Groves', hint: 'Clumps of trees with shrubs around the edge and sunny clearings between.' },
  layered: { name: 'Layered', hint: 'Thick planting that steps down from tall trees to low plants beside the path.' },
  reef: { name: 'Reef shelves', hint: 'Group corals along the tank walls. Leave open sand between them and low plants by the viewing path.' },
  margin: { name: "Water's edge", hint: 'Reeds and lush plants gather along the water and thin out behind it.' },
};
export const isLayout = (v: unknown): v is Layout => typeof v === 'string' && Object.hasOwn(LAYOUTS, v);

/** Beside a path nothing stands taller than this, so guests look over it. */
export const LOW = 0.5;
type Role = 'shrub' | 'grass' | 'ground';
type Share = readonly [shrub: number, grass: number, ground: number];
const ROLES: readonly Role[] = ['shrub', 'grass', 'ground'];
/** `size` is how far one grove or clearing reaches and `gap` the least distance between trunks, in tiles. `wood` is the share of the ground
 *  under groves. `trees` and `lone` are how many of the places for a trunk are taken inside one and outside, and `small` the share of slim trees in the
 *  middle of a grove. `beds` says how much sooner a bed lies under the trees, round the edge of a grove or out in the open, `thick` how many plants it has
 *  to a tile and `mix` which kinds. How many beds there are is not said here. That depends on the animals of the habitat (`greens`). */
interface Plan {
  size: number; gap: number; wood: number; trees: number; lone: number; small: number; specimen?: boolean;
  beds: Share; thick: number; mix: readonly [Share, Share, Share]; stones: number;
}
const PLANS: Record<Layout, Plan> = {
  open: { size: 5, gap: 1.4, wood: 0.18, trees: 0.8, lone: 0.05, small: 0.3, specimen: true, beds: [0.35, 0.5, 0.15], thick: 2.5, mix: [[4, 1, 1], [3, 3, 1], [1, 5, 3]], stones: 0.5 },
  grove: { size: 5.2, gap: 1.4, wood: 0.42, trees: 0.92, lone: 0.02, small: 0.2, beds: [0.2, 0.7, 0.08], thick: 2.2, mix: [[3, 1, 2], [4, 2, 1], [1, 3, 3]], stones: 0.5 },
  layered: { size: 5.5, gap: 1.4, wood: 0.5, trees: 0.7, lone: 0.12, small: 0.55, beds: [0.5, 0.66, 0.22], thick: 1.75, mix: [[4, 2, 2], [4, 2, 2], [2, 2, 4]], stones: 0.3 },
  reef: { size: 4, gap: 1.6, wood: 0.36, trees: 0.64, lone: 0.04, small: 0.55, beds: [0.45, 0.64, 0.2], thick: 1.55, mix: [[1, 4, 1], [1, 3, 2], [1, 1, 4]], stones: 0.35 },
  margin: { size: 5.5, gap: 2, wood: 0.42, trees: 0.9, lone: 0.06, small: 0.35, beds: [0.25, 0.3, 0.18], thick: 1.5, mix: [[3, 2, 2], [3, 3, 2], [1, 3, 2]], stones: 0.35 },
};
/** Light, natural and lush, against the greenery the animals of the habitat like. A light planting still suits them, and so does a lush one. */
const FULL = { light: 0.85, natural: 1, lush: 1.25 } as const;
/** Each time the same ground is painted again it is filled a little further, gently at first, so that a second stroke spoils nothing. */
const fuller = (pass: number) => 1 + 0.2 * pass + 0.05 * pass * pass, PASSES = 24;
/** At most a quarter more of the places for trees are taken than the plan says. */
const LUSH = 1.25, wooded = (full: number) => Math.min(LUSH, 0.75 + full * 0.25);
/** Smooth noise crowds round its middle. This spreads it out again, so that 0.7 is about higher than seven tenths of the ground. */
const rank = (v: number, tight = 0.11) => 1 / (1 + Math.exp((0.5 - v) / tight));
const role = (d: PropDef): Role => d.height <= 0.36 ? 'ground' : d.kind === 'shrub' ? 'shrub' : 'grass';
/** Plants that like wet feet: reeds stand in the shallows, and the lush ones grow on the bank. */
const wetFeet = (d: PropDef) => d.kind !== 'rock' && d.kind !== 'tree' && d.needs !== 'water' && (d.needs === 'any' || d.needs === 'tidal' || d.biomes.includes('wetland'));

/** How much greenery to a tile a mix should come to (`leafOf`). Animals of the open plains mind more than a few trees and tufts, the ones from the jungle hardly know
 *  what too much is. Reef animals need swimming space between the coral heads.
 *  Reserve 10% of the reef cover for the gaps between shelves. On land, allow 40% extra for clearings. */
const greens = new Map<Biome, number>();
function greenery(ids: readonly PropId[]): number {
  const n = new Map<Biome, number>(); for (const id of ids) for (const b of PROPS[id].biomes) if (b !== 'garden') n.set(b, (n.get(b) ?? 0) + 1);
  const home = [...n].reduce<[Biome, number]>((a, b) => (b[1] > a[1] ? b : a), ['garden', 0])[0];
  let v = greens.get(home);
  if (v === undefined) {
    const reef = home === 'reef';
    const all = SPECIES_IDS.map(id => SPECIES[id]).filter(q => (q.water === 'aquatic') === reef && q.group !== 'cryptid');
    const own = all.filter(q => q.biome === home), who = own.length ? own : all;
    greens.set(home, v = (reef ? .9 : 1.4) * who.reduce((a, q) => a + idealLeaf(q), 0) / who.length);
  }
  return v;
}

export interface Laid { def: PropId; x: number; y: number }
/** What a stroke over these tiles would add. The first pass follows the composition and leaves alone what already stands, so a
 *  stroke that overlaps an older one only carries on from it. A stroke with nothing left to add thickens what is there. */
export function composeMix(sim: Sim, tiles: Iterable<number>, ids: readonly PropId[], layout: Layout, density: keyof typeof FULL,blend?:Blend): Laid[] {
  const list = [...tiles], page = new Page(sim, ids, PLANS[layout], layout === 'margin',blend);
  for (let pass = 0; pass < PASSES; pass++) {
    const out = list.flatMap(t => page.plant(t, FULL[density] * fuller(pass), pass));
    if (out.length) return out;
  }
  // Nowhere to plant at all. One plant on the first tile lets the command that checks it say why.
  const t = list.reduce((a, b) => Math.min(a, b), Infinity), w = sim.state.world;
  return list.length && list.every(q => page.shut(q)) ? [{ def: page.fitting(t), x: t % w.w + 0.25, y: Math.floor(t / w.w) + 0.25 }] : [];
}

/** A place for a tree, and how full a planting has to be before it is taken. */
interface Trunk { def: PropDef; from: number }
interface Lie { near: number; wet: boolean; shore: number; rim: boolean; v: number; bed: number }
/** Low plants for one tile: `want` of them out of `from`. The higher the `rank`, the sooner it is planted. `leaf` is the greenery that brings, `tree` that of a tree on the tile. */
interface Bed { rank: number; want: number; from: PropDef[]; share: Share; leaf: number; tree: number }
/** A bed is weighed against everything this many tiles round it. */
const ROUND = 4;
/** Where the trees alone are as much as the habitat wants, this share of it is planted low all the same. A grove needs its beds. */
const LEAST = 0.4;
class Page {
  private seed: number; private w: Sim['state']['world'];
  private sites = new Map<number, number>(); private trees = new Map<number, Trunk | null>(); private pools = new Map<string, PropDef[]>(); private lies = new Map<number, Lie>(); private wooded: boolean;
  private beds = new Map<number, Bed>(); private dues = new Map<number, number>(); private green: number; private flowers: boolean;
  private breadth=1;
  private weight=1;
  constructor(private sim: Sim, private ids: readonly PropId[], private p: Plan, private banks: boolean,private blend?:Blend) {
    this.breadth=(blend?.breadth??100)/100;
    this.weight=groupWeight(ids,blend,id=>id);
    this.w = sim.state.world; this.seed = sim.state.seed; this.wooded = ids.some(id => PROPS[id].kind === 'tree'); this.green = greenery(ids); this.flowers = !this.wooded && ids.filter(id => PROPS[id].biomes.includes('garden')).length * 2 > ids.length; }

  /* ---- the ground ---- */
  private tile(x: number, y: number) { return inside(this.w, x, y) ? idx(this.w, x, y) : -1; }
  private wet(t: number) { const e = this.sim.d.byId.exhibit(this.sim.d.exhibitAt[t]); return e?.tank ? e.salinity : waterAt(this.w, t); }
  /** Which of the chosen plants grow on this tile. */
  private pool(t: number): PropDef[] {
    const tank = !!this.sim.d.byId.exhibit(this.sim.d.exhibitAt[t])?.tank, water = this.wet(t), key = `${tank}${water}`;
    let p = this.pools.get(key); if (!p) this.pools.set(key, p = this.ids.map(id => PROPS[id]).filter(d => growsOn(d, water, tank)));
    return p;
  }
  shut(t: number) {
    const w = this.w, here = this.sim.d.propsAt.get(t) ?? [];
    return !w.owned[t] || !!w.path[t] || !!this.sim.d.buildingAt[t] || here.length > 3 || here.some(q => PROPS[q.def].size === 2) || !this.pool(t).length;
  }
  fitting(t: number): PropId { return this.pool(t)[0]?.id ?? this.ids[0]; }
  /** Nearest tile of a kind, in rings, or `far` when there is none within reach. */
  private away(t: number, reach: number, hit: (q: number) => boolean): number {
    const x = t % this.w.w, y = Math.floor(t / this.w.w);
    for (let r = 1; r <= reach; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const q = this.tile(x + i, y + j); if (q >= 0 && hit(q)) return r;
    }
    return reach + 1;
  }
  private path(t: number, reach = 2) { return this.away(t, reach, q => this.w.path[q] > 0); }
  /** Just inside or outside a fence, where planting thins so the fence and the animals behind it stay in view. */
  private rim(t: number) {
    const x = t % this.w.w, y = Math.floor(t / this.w.w), b = this.w.barrier;
    return !!(b[hEdge(this.w, x, y)] || b[hEdge(this.w, x, y + 1)] || b[vEdge(this.w, x, y)] || b[vEdge(this.w, x + 1, y)]);
  }

  /* ---- the slow map ---- */
  /** Two octaves on a slant, so no edge of a grove follows the tiles. */
  private slow(x: number, y: number, size: number, salt: number) {
    size*=this.breadth;
    const u = 0.8 * x + 0.6 * y, v = 0.8 * y - 0.6 * x;
    return rank(0.77 * noise(u / size, v / size, this.seed + salt) + 0.23 * noise(u / size * 2.1, v / size * 2.1, this.seed + salt + 8));
  }
  /** Above zero inside a grove, and just below it round the edge. */
  private wood(x: number, y: number) { return this.slow(x, y, this.p.size, 401) - 1 + this.p.wood; }

  /** Places where a trunk could stand: each beats every tile closer than the gap, so no two are ever too close and no list of them is needed. A second round fills the holes. */
  private site(x: number, y: number): 0 | 1 | 2 {
    const key = (y + 64) * 4096 + x + 64, known = this.sites.get(key); if (known !== undefined) return known as 0 | 1 | 2;
    const g = this.p.gap, r = Math.ceil(g), luck = (i: number, j: number) => hash2(i, j, this.seed + 443), near = (f: (i: number, j: number) => boolean, cx: number, cy: number) => {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if ((i || j) && Math.hypot(i, j) < g && f(cx + i, cy + j)) return true;
      return false;
    };
    const first = (i: number, j: number) => { const v = luck(i, j); return !near((a, b) => luck(a, b) >= v, i, j); }, free = (i: number, j: number) => !first(i, j) && !near(first, i, j);
    const v = first(x, y) ? 1 : free(x, y) && !near((i, j) => luck(i, j) >= luck(x, y) && free(i, j), x, y) ? 2 : 0;
    this.sites.set(key, v); return v;
  }
  /** The tree the composition wants on a tile. Nothing here depends on what has been planted. */
  private tree(t: number): Trunk | null {
    const known = this.trees.get(t); if (known !== undefined) return known;
    const x = t % this.w.w, y = Math.floor(t / this.w.w), p = this.p; let found: Trunk | null = null;
    const pool = this.site(x, y) ? this.pool(t).filter(d => d.kind === 'tree') : [];
    if (pool.length && this.w.owned[t] && !this.w.path[t] && !this.sim.d.buildingAt[t] && this.path(t) > 1 && !this.rim(t)) {
      const v = this.wood(x, y), shore = this.banks ? this.shore(t) : 0;
      const odds = (v > 0 ? p.trees : p.lone) * (shore === 1 && !this.wet(t) ? 0.35 : 1) * (groupWeight(pool,this.blend,d=>d.id)/this.weight);
      const from = hash2(x, y, this.seed + 457) / odds;
      if (from < LUSH) {
        // Large trees hold the middle of a grove. Slim ones stand round its edge.
        const small = pool.filter(d => d.size === 1), big = pool.filter(d => d.size === 2), core = clamp(v / 0.2, 0, 1), tall = Math.max(...big.map(d => d.height));
        const stand = p.specimen && big.length > 1 ? big.filter(d => (d.height === tall) === v <= 0) : big;   // the giant of the savanna stands alone
        const oddsSmall=0.8+(p.small-0.8)*core;
        const a=oddsSmall*groupWeight(small,this.blend,d=>d.id);
        const b=(1-oddsSmall)*groupWeight(stand,this.blend,d=>d.id);
        const kind = !small.length ? stand : !big.length ? small : hash2(x, y, this.seed + 461) < (this.blend?a/(a+b):oddsSmall) ? small : stand;
        const def = this.drift(kind, x, y, 5, 0.35); if (def) found = { def, from };
      }
    }
    this.trees.set(t, found); return found;
  }
  /** Tiles to the nearest change between land and water, up to four. */
  private shore(t: number) { const wet = !!this.wet(t); return this.away(t, 3, q => !!this.wet(q) !== wet); }
  /** One kind gives way to the next across the ground, with a few strays. */
  private drift(list: readonly PropDef[], x: number, y: number, size: number, stray = 0.2, salt = 0): PropDef | undefined {
    size*=this.breadth;
    const h = hash2(x, y, this.seed + 479 + salt), v = h < stray ? h / stray : rank(noise(x / size, y / size, this.seed + 487 + list.length), 0.14);
    return chooseWeighted(list,v,this.blend,d=>d.id);
  }

  /** What a tile is like. Kept, because a stroke over planted ground asks again on every pass. */
  private lie(t: number, x: number, y: number): Lie {
    let l = this.lies.get(t);
    if (!l) this.lies.set(t, l = { near: this.path(t), wet: !!this.wet(t), shore: this.shore(t), rim: this.rim(t), v: this.wood(x, y), bed: this.slow(x, y, 2.7, 421) });
    return l;
  }

  /* ---- one tile ---- */
  plant(t: number, full: number, pass: number): Laid[] {
    const w = this.w, d = this.sim.d;
    if (this.shut(t)) return [];
    const pool = this.pool(t), x = t % w.w, y = Math.floor(t / w.w), here = d.propsAt.get(t) ?? [], p = this.p;
    // Low plants fill the corners in one order and a slim tree or a stone takes the last, so a fuller planting adds to a lighter one and moves nothing.
    const out: Laid[] = [], used = new Set(here.map(q => (q.x - x >= 0.5 ? 1 : 0) | (q.y - y >= 0.5 ? 2 : 0))), turn = Math.floor(hash2(y, x, this.seed + 7) * 4), corners = [0, 3, 1, 2].map(k => k ^ turn).filter(k => !used.has(k));
    const put = (def: PropDef, last = false) => {
      // Some bushes (e.g. jade vine) fill all four corners too.
      if(def.size===2){
        if(!out.length&&!here.length)out.push({def:def.id,x:x+.5,y:y+.5});
        return;
      }
      const q=last?corners.pop():corners.shift();
      if(q!==undefined)out.push({def:def.id,x:x+.25+(q&1)*.5,y:y+.25+(q>>1)*.5});
    };
    const trunk = this.tree(t);
    if (trunk) {
      const taken = trunk.from < wooded(full) && !this.crowded(x, y), whole = trunk.def.size === 2;
      if (taken && !(whole && here.length)) put(trunk.def, true);
      if (whole) return out;
    }
    const { rim } = this.lie(t, x, y), stones = this.low(t, x, y).filter(q => q.kind === 'rock');
    // A rock, a log or a termite mound now and then, never two together.
    if (stones.length && !trunk && this.lone(x, y, 3) && hash2(x, y, this.seed + 509) < p.stones * Math.min(1.5, full) * (groupWeight(stones,this.blend,d=>d.id)/this.weight) && !(rim && stones[0].size === 2)) {
      const s = chooseWeighted(stones,hash2(x, y, this.seed + 521),this.blend,d=>d.id);
      if (s.size === 2 ? !here.length : !here.some(q => PROPS[q.def].kind === 'rock')) put(s, true);
      if (s.size === 2) return out;
    }
    const { want, from, share } = this.bed(t);
    const h = hash2(x, y, this.seed + 541), planted = want && full >= this.due(t);
    // Beds spread first. Only then do they grow thicker.
    let n = Math.max(h < 0.03 * full ? 1 : 0, planted ? Math.min(4, Math.floor(want * (1 + 0.1 * pass) + h * 1.7 - 0.4)) : 0);
    if (trunk || out.length) n = Math.min(3, n);
    for (let i = here.filter(q => !/tree|rock/.test(PROPS[q.def].kind)).length; i < n && from.length; i++) {
      const def = this.bedding(from, share, x, y, i);
      if(def)put(def);
      if(def?.size===2)break;
    }
    return out;
  }
  /** Low beside a path and a little higher behind it, so a planted walk opens like a stage. */
  private low(t: number, x: number, y: number) { const { near } = this.lie(t, x, y), tall = near === 1 ? LOW : near === 2 ? 0.85 : 9; return this.pool(t).filter(q => q.kind !== 'tree' && q.height <= tall); }
  /** What the composition would plant low on a tile, and how much it would like to. Nothing here depends on what has been planted. */
  private bed(t: number): Bed {
    const known = this.beds.get(t); if (known) return known;
    const x = t % this.w.w, y = Math.floor(t / this.w.w), p = this.p, { wet, shore, rim, v, bed } = this.lie(t, x, y), trunk = this.tree(t), whole = trunk?.def.size === 2, tree = trunk && trunk.from < 1 ? leafOf(trunk.def) : 0;
    const plants = whole ? [] : this.low(t, x, y).filter(q => q.kind !== 'rock'), out: Bed = { rank: -9, want: 0, from: [], share: [1, 1, 1], leaf: 0, tree };
    this.beds.set(t, out); if (!plants.length) return out;
    const wetter = plants.filter(wetFeet), floats = plants.filter(q => q.needs === 'water');
    const home = this.sim.d.exhibitAt[t], tank = wet && this.sim.d.byId.exhibit(home)?.tank;
    if (p === PLANS.reef && tank) {
      // Group the tallest colonies by glass away from the path. Rank
      // sites by their distance to the wall so adjacent strokes join up.
      const wall = this.away(t, 3, q => this.sim.d.exhibitAt[q] !== home);
      const front = this.path(t, 3);
      const shelf = (4 - wall) / 3, view = (4 - front) / 3;
      out.from = plants;
      out.share = p.mix[view > .5 ? 2 : shelf > .5 ? 0 : 1];
      out.rank = bed + .57 * shelf - .68 * view;
      out.want = p.thick * (.74 + .42 * shelf);
    } else if (wet && !tank) {
      // Lilies lie in rafts with open water between. Reeds keep to the shallows. The rest of the water is planted last of all.
      if (wetter.length && shore === 1 && bed > 0.55) { out.from = wetter; out.rank = bed - 0.55; out.want = 1.2 + out.rank * 4; }
      else if (floats.length && bed < 0.36) { out.from = floats; out.rank = 0.36 - bed; out.want = 0.5 + out.rank * 5; }
      else { out.from = floats.length ? floats : wetter; out.rank = bed - 3; out.want = 0.6; }
    } else {
      const zone = v > 0 ? 0 : v > -0.14 ? 1 : 2, dry = plants.filter(q => q.kind !== 'aquatic' && !(q.kind === 'grass' && q.needs === 'any'));
      out.share = p.mix[zone]; out.from = dry.length ? dry : plants;
      // Beds are thick in the middle and end at a clear edge. Between them the ground stays open, but for a stray.
      let cover = p.beds[zone] * (dry.length ? 1 : 0.4) * (this.wooded ? 1 : 1.25);   // a meadow has the ground to itself
      if (this.banks) cover *= shore === 2 ? 1.6 : shore === 3 ? 1.1 : 0.8;
      if (shore === 1 && wetter.length) { out.from = wetter; cover = this.banks ? 0.8 : 0.6; }
      if (rim) cover *= 0.45;
      out.rank = bed - 1 + cover; out.want = p.thick * (0.55 + 0.6 * clamp(out.rank / 0.25, 0, 1));
    }
    const n = Math.min(4, Math.floor(out.want + hash2(x, y, this.seed + 541) * 1.7 - 0.4));
    for (let i = 0; i < n; i++) {
      const def=this.bedding(out.from,out.share,x,y,i);
      if(def?.size===2){
        if(i===0&&!trunk)out.leaf+=leafOf(def);
        break;
      }
      if(def)out.leaf+=leafOf(def);
    }
    return out;
  }
  /** How full a planting has to be before the bed on this tile is planted: when all the trees round about, and every bed that comes before it, still leave some of the
   *  greenery that suits the habitat. So there are fewer beds under trees and more in the open, and any exhibit comes out about as green as its animals like.
   *  Garden flowers outside an exhibit are for the guests, who like twice as many. */
  private due(t: number): number {
    const known = this.dues.get(t); if (known !== undefined) return known;
    const x = t % this.w.w, y = Math.floor(t / this.w.w), home = this.sim.d.exhibitAt[t], { rank } = this.bed(t); let n = 0, trees = 0, beds = 0;
    for (let j = -ROUND; j <= ROUND; j++) for (let i = -ROUND; i <= ROUND; i++) {
      const q = this.tile(x + i, y + j); if (q < 0 || this.w.path[q] || this.sim.d.buildingAt[q] || this.sim.d.exhibitAt[q] !== home) continue;
      const b = this.bed(q); n++; trees += b.tree; if (b.rank > rank) beds += b.leaf;
    }
    const v = Math.min(trees + beds, beds / LEAST) / (this.green * n * (this.flowers && !home ? 2 : 1)); this.dues.set(t, v); return v;
  }
  /** A tree already stands too close, whoever planted it. */
  private crowded(x: number, y: number) {
    const r = Math.ceil(this.p.gap); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j) < this.p.gap && this.sim.d.propsAt.get(this.tile(x + i, y + j))?.some(q => PROPS[q.def].kind === 'tree')) return true;
    return false;
  }
  private lone(x: number, y: number, r: number) { const v = hash2(x, y, this.seed + 503); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if ((i || j) && hash2(x + i, y + j, this.seed + 503) >= v) return false; return true; }
  /** A bed is mostly one kind of plant, in the shares its place asks for. */
  private bedding(from: readonly PropDef[], share: Share, x: number, y: number, i: number): PropDef | undefined {
    const kinds = ROLES.map((r,k)=>{
      const list=from.filter(d=>role(d)===r);
      return {list,share:share[k]*groupWeight(list,this.blend,d=>d.id)};
    }).filter(k=>k.list.length),sum=kinds.reduce((n,k)=>n+k.share,0);
    const across=4*this.breadth;
    const h = hash2(x, y, this.seed + 557 + i); let u = (h < 0.08 ? h / 0.08 : rank(noise(x / across, y / across, this.seed + 569), 0.14)) * sum;
    const kind = kinds.find(k => (u -= k.share) < 0) ?? kinds[kinds.length - 1];
    return kind && this.drift(kind.list, x, y, 4, 0.08, i);
  }
}
