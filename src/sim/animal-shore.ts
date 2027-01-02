import { beachAccess } from './coastal.ts';
// Where the land meets the water: who fishes together, and what comes ashore afterwards. A long reach of open water makes room for a long line,
// and an open bank brings the catch and the wet wings to where guests can see them.
import type { Sim, Animal, SpeciesDef, SpeciesId } from '../core/types.ts';
import { clamp } from '../core/grid.ts';
import { FLEDGED } from '../core/fishing.ts';
import { pick, rand } from '../core/rng.ts';
import { yearsOld, type Plan } from './animal-memory.ts';
import { SPECIES } from '../content/index.ts';
import { bodyFor, HIDE_BELOW, HUNGRY, setOut } from './animal-mind.ts';
import { nestFor } from './nests.ts';
import { tileAt, wetAt, type Region } from './animal-nav.ts';

interface ShoreLife {
  swim: number;                         // how often it feels like the water, against the other things it could do
  idle?: boolean;                       // finds nothing to eat on dry land, so it does not potter about in the grass
  /** Fishes in company: how many at most, how often, and how far those on the wings are ahead of the middle, in shares of the gap between two. */
  party?: { most: number; often: number; bow: number };
  ashore?: 'catch' | 'dry';             // what it comes out for: to eat what it caught, or to dry its wings
}
const SHORE_LIFE: Partial<Record<SpeciesId, ShoreLife>> = {
  walrus:{swim:7,idle:true}, harbor_seal:{swim:9,idle:true}, ribbon_seal:{swim:8,idle:true},
  leopard_seal:{swim:8,idle:true}, south_american_sea_lion:{swim:9.5,idle:true}, sea_lion:{swim:9,idle:true}, fur_seal:{swim:8.5,idle:true}, elephant_seal:{swim:5,idle:true},
  painted_stork: { swim: 3.72 },
  saltwater_crocodile:{swim:6.7}, spectacled_caiman:{swim:5.55}, mata_mata:{swim:8.71,idle:true},
  fishing_cat: { swim: 2.88 },
  trumpeter_swan: { swim: 8 },black_swan:{swim:8},black_necked_swan:{swim:8},
  mallard:{swim:7},wood_duck:{swim:6},mandarin_duck:{swim:6},shoveler:{swim:9},pintail:{swim:8},
  hooded_merganser:{swim:10},ruddy_duck:{swim:11},canada_goose:{swim:4},bar_headed_goose:{swim:4},nene:{swim:1.4},
  red_crowned_crane: { swim: 3.15 },
  sandhill_crane: { swim: 2.9 },
  crowned_crane: { swim: 2.3 },
  platypus: { swim: 7, idle: true },
  river_otter: { swim: 2.6, party: { most: 8, often: 4.6, bow: 0.16 }, ashore: 'catch' },
  brown_pelican:{swim:4,party:{most:3,often:3.8,bow:.12},ashore:'dry'},
  blue_footed_booby:{swim:3.6,party:{most:4,often:3.9,bow:.1},ashore:'dry'},
  australian_pelican:{swim:2.7,party:{most:7,often:4.5,bow:.35},ashore:'dry'},
  pelican: { swim: 2, party: { most: 8, often: 4.2, bow: 0.34 }, ashore: 'dry' },
};
/** A booby chick in down can neither fly nor fish. Until it has its feathers it only paddles across water that is in its way. */
export const fledged = (s: Sim, a: Animal) => a.species !== 'blue_footed_booby' || yearsOld(s, a) >= SPECIES[a.species].maturity * FLEDGED;
export const shoreLife = (id: SpeciesId): ShoreLife | undefined => SHORE_LIFE[id];

const centre = (s: Sim, t: number) => { const w = s.state.world.w; return { x: (t % w) + 0.5, y: ((t / w) | 0) + 0.5 }; };
const RESTING = new Set<Animal['act']>(['idle', 'sit', 'groom', 'social', 'swim']), LOOSE = new Set<Plan>(['dip', 'roam', 'herd', 'social', 'play', 'rest', 'fish']);
/** Nothing better to do than come along, or nearly done with drying off. */
const free = (s: Sim, b: Animal) => (b.plan ? LOOSE.has(b.plan) || (b.plan === 'dry' && b.act === 'rear' && b.actUntil < s.state.tick + 60) : RESTING.has(b.act)) && b.composure > HIDE_BELOW && b.hunger > HUNGRY && !b.sick && !nestFor(s, b);
/** Is everybody who set out with it at the far side by now? Then they may as well turn and drive back. */
export const landed = (a: Animal, peers: readonly Animal[]) => !peers.some(b => b !== a && b.species === a.species && b.plan === 'fish' && Math.hypot(b.tx - b.x, b.ty - b.y) > 1.2);
const afloat = (s: Sim, a: Animal, x: number, y: number) => { const t = tileAt(s, x, y); return s.d.exhibitAt[t] === a.exhibit && wetAt(s, t); };

/** Gather whoever is free into a line across the water and drive the fish to the far side. The two ends swim ahead, so that it closes like a horseshoe.
 *  False when nobody will come, or the pool has no reach long enough. */
export function fishTogether(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], invited=false): boolean {
  const { party } = SHORE_LIFE[sp.id] ?? {}; if (!party || !fledged(s, a) || !invited && nestFor(s, a)) return false;
  // Three tiles of water to each, or they would swim over one another.
  const most = Math.min(party.most, Math.floor(r.wet.length / 3)), far = (b: Animal) => Math.hypot(b.x - a.x, b.y - a.y);
  // Those already out in a line come first. One line is all the water has room for.
  const out = (b: Animal) => Number(b.plan === 'fish'), kin = peers.filter(b => b !== a && b.species === a.species && free(s, b) && fledged(s, b) && (far(b) < 9 || out(b))).sort((p, q) => out(q) - out(p) || far(p) - far(q) || p.id - q.id);
  const crew = [a, ...kin.slice(0, most - 1)]; if (most < 2 || crew.length < 2 || peers.some(b => b.species === a.species && out(b) && !crew.includes(b))) return false;
  const x0 = crew.reduce((n, b) => n + b.x, 0) / crew.length, y0 = crew.reduce((n, b) => n + b.y, 0) / crew.length, gap = bodyFor(s, a).half * 2 + 0.22;
  const slot = (c: { x: number; y: number }, turn: number, i: number, pull = 1) => {
    const k = (i - (crew.length - 1) / 2) * pull, on = party.bow * gap * Math.abs(k) ** 1.5;
    return { x: c.x + Math.cos(turn) * on - Math.sin(turn) * k * gap, y: c.y + Math.sin(turn) * on + Math.cos(turn) * k * gap };
  };
  let best: { x: number; y: number } | undefined, along = 0, top = -Infinity;
  // A player invitation is also run for the preview. Keep that search
  // deterministic and avoid advancing the zoo's random clock.
  for (let n = 0; n < (invited?r.wet.length:10); n++) {
    const c = centre(s, invited?r.wet[n]:pick(s.state, r.wet)), d = Math.hypot(c.x - x0, c.y - y0), turn = Math.atan2(c.y - y0, c.x - x0); let v = (invited?0:rand(s.state) * 0.5) + Math.min(5, d) * 0.24;
    if (d < 1.2) continue;
    for (let i = 0; i < crew.length; i++) { const p = slot(c, turn, i); if (!afloat(s, a, p.x, p.y)) v -= 1.6 / crew.length; }
    if (v > top) { top = v; best = c; along = turn; }
  }
  if (!best) return false;
  // Whoever is on the left stays on the left, so nobody has to cross over.
  const side = (b: Animal) => (b.y - y0) * Math.cos(along) - (b.x - x0) * Math.sin(along); crew.sort((p, q) => side(p) - side(q) || p.id - q.id);
  let went = false;
  crew.forEach((b, i) => {
    let p = slot(best!, along, i); for (let pull = 0.7; pull > 0 && !afloat(s, a, p.x, p.y); pull -= 0.35) p = slot(best!, along, i, pull); if (!afloat(s, a, p.x, p.y)) p = best!;
    const off = setOut(s, b, sp, 'fish', p.x, p.y); if (b === a) went = off;
  });
  return went;
}

/** Out of the water at an open stretch of bank, clear of the others there. */
export function goAshore(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], plan: Plan): boolean {
  if (!r.shore.length) return false; const long = bodyFor(s, a).fore * 2;
  let best = -1, top = -Infinity;
  for (let n = 0; n < 9; n++) {
    const t = pick(s.state, r.shore), c = centre(s, t); let v = rand(s.state) * 0.4 - Math.hypot(c.x - a.x, c.y - a.y) * 0.14 - s.d.cover[t] * 1.2;
    for (const b of peers) if (b !== a) v -= clamp(1.4 - Math.hypot((b.plan === plan ? b.tx : b.x) - c.x, (b.plan === plan ? b.ty : b.y) - c.y) / (long + 0.3), 0, 1);
    if (v > top) { top = v; best = t; }
  }
  const c = centre(s, best); return setOut(s, a, sp, plan, c.x, c.y);
}

/** A seal can come to rest beside a neighbor. Reserve bank space as soon
 * as it starts the approach. Never treat two outcrops separated by glass
 * as a single beach. Previewing an invitation must not consume random rolls. */
export function haulOut(s:Sim,a:Animal,sp:SpeciesDef,peers:readonly Animal[]){
  const ex=s.d.byId.exhibit(a.exhibit);
  if(!ex||ex.tank)return false;
  const at=tileAt(s,a.x,a.y),long=bodyFor(s,a).fore*2;
  const sites=beachAccess(s,ex).banks.map(t=>{
    const c=centre(s,t);
    let cost=Math.hypot(c.x-a.x,c.y-a.y)*.45+(t===at?0:.15)+s.d.cover[t]*.6;
    for(const b of peers)if(b!==a){
      const coming=b.plan==='haul'&&(b.act==='walk'||b.act==='swim');
      const d=Math.hypot((coming?b.tx:b.x)-c.x,(coming?b.ty:b.y)-c.y);
      if(d<Math.max(.66,.48*long+bodyFor(s,b).fore))cost+=8;
      else if(b.plan==='haul'&&b.species===a.species)cost-=Math.max(0,3-d)*.42;
    }
    return {...c,cost};
  });
  sites.sort((p,q)=>p.cost-q.cost);
  return sites.some(({x,y})=>setOut(s,a,sp,'haul',x,y));
}
