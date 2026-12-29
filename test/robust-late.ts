// The orders that came after anyCommand was written: fixtures, dividers, galleries, transport, shows, trails and the timetable.
// Mostly plausible, near what stands there already. About one in eight has something wrong with it.
import { BARRIER_IDS, BUILDINGS, BUILDING_IDS, SPECIES_IDS } from '../src/content/index.ts';
import { PAINT_IDS } from '../src/content/paints.ts';
import { ACT_IDS, GAPS } from '../src/core/marine.ts';
import { GALLERY_STYLES } from '../src/core/gallery.ts';
import { tileEdges } from '../src/core/grid.ts';
import { FORMS } from '../src/core/plant-forms.ts';
import { INKS, TRAIL_MARKS } from '../src/core/trails.ts';
import { STATION_ROOFS } from '../src/core/transport.ts';
import type { AnimalGroup, Command, Sim, SpeciesId } from '../src/core/types.ts';
import { plannedSpecies } from '../src/sim/adoption.ts';
import { perimeterChoices } from '../src/sim/exhibit-fence.ts';
import type { Dice } from './robust-util.ts';

export const LATE = ['adoptPlans', 'animalActivity', 'breeding', 'callShow', 'dive', 'exhibitFence', 'feedingSpot', 'invite', 'lureCourse', 'marineProgram', 'planGroup', 'removeLine', 'renovate', 'transport', 'cleanPath', 'divideExhibit', 'eventDates', 'featureEvent', 'furnish', 'gallery', 'guestFacilities', 'guestLimit', 'pathPatrol', 'resizeExhibit', 'staffTalk', 'stylePlants', 'trail', 'turnCurrent', 'viewPlan', 'standingPlan'] as const;
const FENCES = BARRIER_IDS.filter(b => /glass|wall|rock/.test(b));
const CHASERS = BUILDINGS.lure_reel.likes as SpeciesId[];
const ODD = [NaN, Infinity, -1, 0, 1e9, 0.5];

export function lateCommand(s: Sim, r: Dice, activity: (id: number) => string[] = () => []): Command {
  const st = s.state, w = st.world, wrong = r.next() < 0.12, odd = () => r.of(ODD), type = r.of(LATE), n = w.path.length;
  const id = (l: readonly { id: number }[]) => (wrong && r.next() < 0.6 ? r.of([...ODD, 7]) : l.length ? r.of(l).id : 1);
  const role = (...roles: string[]) => id(st.buildings.filter(b => roles.includes(BUILDINGS[b.def].role) || roles.includes(b.def)));
  const waits = (e: { id: number }) => !s.d.animalsIn(e.id).length;
  const lanes = [...w.path.keys()].filter(t => w.path[t]), lane = () => (wrong && r.next() < 0.4 ? odd() : r.next() < 0.1 || !lanes.length ? r.int(n) : r.of(lanes));
  const room = st.exhibits.length ? r.of(st.exhibits) : undefined, exhibit = wrong && r.next() < 0.5 ? odd() : room?.id ?? 1, tiles = room?.tiles ?? [r.int(n)], inside = () => r.of(tiles);
  const rot = () => (wrong && r.next() < 0.3 ? odd() : r.int(4)) as 0, group = (): AnimalGroup => ({ females: r.int(3), males: r.int(3), youngFemales: r.int(2), youngMales: wrong ? odd() : r.int(2) });
  const rim = () => { const mine = new Set(tiles), out: number[] = []; for (const t of tiles) for (const e of tileEdges(w, t % w.w, Math.floor(t / w.w))) if (w.barrier[e]) out.push(e); return mine.size ? [...new Set(out)] : out; };
  /** One side of the exhibit, cut by a straight line. */
  const slice = () => { const across = r.next() < 0.5, at = inside(), k = (t: number) => (across ? t % w.w : Math.floor(t / w.w)); return tiles.filter(t => k(t) >= k(at)); };
  switch (type) {
    case 'adoptPlans': return { type, exhibits: st.exhibits.filter(e => (waits(e) ? r.next() < 0.6 : r.next() < 0.01)).map(e => ({ id: e.id })) };
    case 'animalActivity': { const a = id(st.animals), keys = activity(a); return { type, id: a, key: keys.length && !wrong ? r.of(keys) : r.of(['', 'swim', 'constructor']) }; }
    case 'breeding': { const a = r.of(st.animals), mates = st.animals.filter(b => b.species === a?.species && b !== a && b.sex !== a.sex); return { type, id: wrong ? odd() : a?.id ?? 1, partner: r.next() < 0.3 ? 'pause' : r.next() < 0.4 ? 'auto' : id(mates.length ? mates : st.animals) }; }
    case 'callShow': return { type, building: role('show') };
    case 'dive': return { type, exhibit: wrong ? odd() : id(st.exhibits.filter(e => e.tank)) };
    case 'exhibitFence': { const list = room ? perimeterChoices(s, room).sections.filter(q => q.allowed.length && r.next() < 0.5) : []; return { type, exhibit, edges: list.map(q => q.edge), materials: list.map(q => r.of(q.allowed)).slice(wrong ? 1 : 0) }; }
    case 'feedingSpot': return { type, exhibit, tile: r.next() < 0.2 ? null : wrong ? odd() : inside() };
    case 'invite': { const a = r.of(st.animals), near = st.buildings.filter(b => a && s.d.exhibitAt[b.y * w.w + b.x] === a.exhibit); return { type, id: wrong ? odd() : a?.id ?? 1, building: id(near.length ? near : st.buildings), ...(r.next() < 0.1 ? { activity: 'sticks' as const } : {}) }; }
    case 'lureCourse': if (!st.buildings.some(b => b.def === 'lure_reel')) { const t = inside(); return { type: 'building', def: 'lure_reel', x: t % w.w, y: Math.floor(t / w.w), rot: 0 }; } return { type, building: role('lure_reel'), course: r.next() < 0.2 ? null : [r.int(37) - 18, r.next() < 0.6 ? 0 : r.int(37) - 18] };
    case 'marineProgram': return { type, building: role('show'), program: r.next() < 0.1 ? null : { title: r.of(['', 'Tides', 'x'.repeat(200)]), days: r.of(GAPS), stage: r.of(['pool', 'tank'] as const), acts: Array.from({ length: 1 + r.int(7) }, () => r.of(ACT_IDS)), tank: r.next() < 0.5 ? 0 : id(st.exhibits.filter(e => e.tank)), cast: [] } };
    case 'planGroup': {      // it takes an exhibit that waits for somebody, so build one now and then
      const waiting = st.exhibits.filter(e => plannedSpecies(e).length && !s.d.animalsIn(e.id).length), e = waiting.length ? r.of(waiting) : undefined;
      if (!e || r.next() < 0.25) return { type: 'habitat', species: r.next() < 0.3 ? r.of(CHASERS) : r.of(SPECIES_IDS), x: r.int(w.w), y: r.int(w.h), variation: r.int(40), style: r.of(['box', 'natural', 'reserve'] as const) };
      return { type, exhibit: wrong ? odd() : e.id, species: r.of(plannedSpecies(e)), composition: group() };
    }
    case 'removeLine': return { type, id: id(st.transport ?? []) };
    case 'renovate': return { type, building: id(st.buildings), coat: null, facade: r.next() < 0.2 ? null : { roof: r.of(['gable', 'thatch', 'pagoda']), walls: r.of(['boards', 'brick', 'logs']), shade: r.of(['bare', 'stripes']), top: r.of(['bare', 'flags']), flowers: r.next() < 0.5, lights: false, sign: r.of(['', 'Tea & <b>cake</b>']) } };
    case 'transport': { const old = st.transport?.length && r.next() < 0.6 ? r.of(st.transport) : undefined, stops = old ? old.stops.slice() : Array.from({ length: 2 + r.int(3) }, () => ({ tile: lane(), name: 'Stop' })); if (old && r.next() < 0.5) { if (r.next() < 0.5) stops.push({ tile: lane(), name: 'New' }); else stops.splice(r.int(stops.length), 1); }
      return { type, ...(old ? { id: wrong ? odd() : old.id } : {}), plan: { kind: old?.kind ?? r.of(['monorail', 'gondola'] as const), name: 'Line', color: r.of(PAINT_IDS), stops, open: r.next() < 0.8, ...(r.next() < 0.3 ? { loop: true } : {}), roof: r.of(Object.keys(STATION_ROOFS) as (keyof typeof STATION_ROOFS)[]), frequency: r.of(['quiet', 'frequent'] as const) } }; }
    case 'cleanPath': return { type, tile: lane(), job: r.of(['empty', 'sweep'] as const) };
    case 'divideExhibit': return { type, exhibit, spare: slice(), barrier: r.next() < 0.7 && rim().length ? BARRIER_IDS[w.barrier[rim()[0]] - 1] : r.of(FENCES), ...(r.next() < 0.4 ? { species: r.of(SPECIES_IDS), adults: r.int(5) } : {}) };
    case 'eventDates': return { type, dates: st.buildings.filter(b => b.feeding || b.show).map(b => ({ building: b.id, next: wrong ? odd() : st.tick + 100 + r.int(900) })) };
    case 'featureEvent': return { type, building: role('teach', 'show'), on: r.next() < 0.6 };
    case 'furnish': { const mine = st.buildings.filter(b => room && s.d.exhibitAt[b.y * w.w + b.x] === room.id), from = mine.length && r.next() < 0.6 ? r.of(mine) : undefined, t = inside(), def = from && r.next() < 0.7 ? from.def : r.of(BUILDING_IDS.filter(b => BUILDINGS[b].place !== 'grounds')); return { type, exhibit, ...(from ? { from: from.id } : {}), def, x: wrong ? odd() : t % w.w, y: Math.floor(t / w.w), rot: rot(), clear: r.next() < 0.5 }; }
    case 'gallery': { const from = inside(), row = tiles.filter(t => (Math.floor(t / w.w) === Math.floor(from / w.w))), col = tiles.filter(t => t % w.w === from % w.w), l = r.next() < 0.5 ? row : col; return { type, exhibit, gallery: r.next() < 0.25 ? null : { from: l[0], to: wrong ? odd() : l[l.length - 1], style: r.of(GALLERY_STYLES) }, clear: r.next() < 0.7 }; }
    case 'guestFacilities': { const [def, need] = r.of([['bin', 'litter'], ['restroom', 'bladder'], ['drinking_fountain', 'thirst'], ['bench', 'energy']] as const); return { type, def, need, spots: Array.from({ length: 1 + r.int(4) }, () => { const t = lane(), d = r.int(3) - 1; return { x: (t % w.w) + d, y: Math.floor(t / w.w), rot: rot() }; }), clear: r.next() < 0.5 }; }
    case 'guestLimit': return { type, limit: wrong ? odd() : 1 + r.int(900) };
    case 'pathPatrol': return { type, staff: id(st.staff.filter(p => p.role === 'groundskeeper')), stops: Array.from({ length: r.int(5) }, lane), reach: wrong ? odd() : 1 + r.int(12) };
    case 'resizeExhibit': { const other = st.exhibits.length ? r.of(st.exhibits) : undefined, mine = new Set(tiles), beside = [...new Set(tiles.flatMap(t => [t - 1, t + 1, t - w.w, t + w.w]))].filter(t => t >= 0 && t < n && !mine.has(t)), next = other && other !== room && r.next() < 0.4 ? other.id : undefined; return { type, exhibit, ...(next ? { next } : {}), take: r.next() < 0.6 ? beside.filter(() => r.next() < 0.5) : [], give: r.next() < 0.4 ? slice().slice(0, 6) : [] }; }
    case 'staffTalk': return { type, building: role('encounter', 'teach'), staff: r.next() < 0.3 ? 0 : id(st.staff) };
    case 'stylePlants': { const items = tiles.flatMap(t => s.d.propsAt.get(t) ?? []).filter(() => r.next() < 0.3).slice(0, 12).map(p => ({ def: p.def, x: p.x, y: p.y, form: r.of(FORMS), scale: wrong ? odd() : 0.85 + r.next() * 0.3, rot: r.next() * 6 })); return { type, exhibit, items }; }
    case 'trail': { const old = st.trails?.length && r.next() < 0.6 ? r.of(st.trails) : undefined; if (old && r.next() < 0.15) return { type, id: old.id, plan: null }; const stops = [...st.exhibits].sort(() => r.next() - 0.5).slice(0, 2 + r.int(6)).map(e => e.id); if (wrong) stops.push(odd()); return { type, ...(old ? { id: old.id } : {}), plan: { name: r.of(['Cats', 'Water walk', '']), color: r.of(INKS), stops, offer: r.of(['regular', 'featured', 'quiet', 'pause'] as const), markers: r.of(TRAIL_MARKS) } }; }
    case 'turnCurrent': return { type, building: id(st.buildings.filter(b => /current|jet/.test(b.def))), rot: rot() };
    case 'standingPlan': return { type, herds: st.exhibits.filter(() => r.next() < 0.2).flatMap(e => [...new Set(s.d.animalsIn(e.id).map(a => a.species))].map(species => ({ exhibit: wrong && r.next() < 0.3 ? odd() : e.id, species, plan: r.next() < 0.2 ? null : { keep: wrong ? odd() : 1 + r.int(12), extra: r.of(['send', 'ask'] as const) } }))) };
    case 'viewPlan': return { type, exhibit, plan: { pace: r.of(['regular', 'featured', 'quiet', 'pause'] as const), ...(r.next() < 0.4 ? { side: rot() } : room?.gallery && r.next() < 0.5 ? { inside: true as const } : {}) } };
  }
}
