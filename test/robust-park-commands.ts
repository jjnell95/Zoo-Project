// Orders for a running park that the older generators in robust-util.ts leave out: tank passages, dividers, trails, transport, shows, patrols and care.
import type { Command, Sim, SpeciesId } from '../src/core/types.ts';
import { BARRIER_IDS, BUILDINGS, BUILDING_IDS, PROP_IDS, SPECIES } from '../src/content/index.ts';
import { PAINT_IDS } from '../src/content/paints.ts';
import { STYLES } from '../src/content/architecture.ts';
import { ACT_IDS, GAPS } from '../src/core/marine.ts';
import { INKS } from '../src/core/trails.ts';
import { GALLERY_STYLES } from '../src/core/gallery.ts';
import { tileEdges } from '../src/core/grid.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import type { Dice } from './robust-util.ts';

export function parkCommand(s: Sim, r: Dice): Command {
  const st = s.state, w = st.world, rooms = st.exhibits, e = r.of(rooms), rot = () => r.int(4) as 0, X = (t: number) => t % w.w, Y = (t: number) => Math.floor(t / w.w);
  const b = (f: (d: string) => boolean) => { const l = st.buildings.filter(q => f(q.def)); return l.length ? r.of(l).id : 1; };
  const paths: number[] = []; for (let k = 0; k < 400 && paths.length < 8; k++) { const t = r.int(w.path.length); if (w.path[t]) paths.push(t); }
  const pt = () => paths.length ? r.of(paths) : 0;
  if (!e) return { type: 'guestLimit', limit: 100 };
  const herd = s.d.animalsIn(e.id), a = st.animals.length ? r.of(st.animals) : undefined;
  const edges = e.tiles.flatMap(t => tileEdges(w, X(t), Y(t))).filter(q => w.barrier[q]);
  switch (r.int(30)) {
    case 0: return { type: 'adoptPlans', exhibits: rooms.filter(q => !s.d.animalsIn(q.id).length).slice(0, 3).map(q => ({ id: q.id })) };
    case 1: { if (!a) break; const l = activitiesFor(s, a) as { key: string }[]; return { type: 'animalActivity', id: a.id, key: l.length ? r.of(l).key : 'dive' }; }
    case 2: return { type: 'breeding', id: a?.id ?? 1, partner: r.of(['pause', 'auto', herd.length ? r.of(herd).id : 1] as const) };
    case 3: return { type: 'callShow', building: b(d => d === 'show_stadium') };
    case 4: { const dirty = paths.filter(t => w.litter[t]); return { type: 'cleanPath', tile: dirty[0] ?? pt(), job: r.of(['empty', 'sweep']) }; }
    case 5: return { type: 'dive', exhibit: (r.of(rooms.filter(q => q.tank).concat(e))).id };
    case 6: case 7: { const xs = e.tiles.map(X), ys = e.tiles.map(Y), v = r.next() < .5, vals = v ? xs : ys, lo = Math.min(...vals), hi = Math.max(...vals), cut = lo + 1 + r.int(Math.max(1, hi - lo)); const spare = e.tiles.filter(t => (v ? X(t) : Y(t)) >= cut);
      return { type: 'divideExhibit', exhibit: e.id, spare, barrier: e.tank ? 'tank_glass' : r.of(BARRIER_IDS), ...(r.next() < .3 && herd.length ? { species: r.of(herd).species, adults: 1 + r.int(3) } : {}) }; }
    case 8: { const l = st.buildings.filter(q => q.feeding || q.show); return { type: 'eventDates', dates: l.slice(0, 1 + r.int(3)).map(q => ({ building: q.id, next: st.tick + 110 + r.int(4000) })) }; }
    case 9: { const some = [...new Set(edges)].filter(() => r.next() < .3); return { type: 'exhibitFence', exhibit: e.id, edges: some, materials: some.map(() => e.tank ? r.of(['tank_glass', 'tank_glass', 'glass_wall'] as const) : r.of(BARRIER_IDS)) }; }
    case 10: return { type: 'featureEvent', building: b(d => d === 'encounter' || d === 'show_stadium'), on: r.next() < .5 };
    case 11: return { type: 'feedingSpot', exhibit: e.id, tile: r.next() < .2 ? null : r.of(e.tiles) };
    case 12: case 13: { const inside = st.buildings.filter(q => s.d.exhibitAt[q.y * w.w + q.x] === e.id && s.d.buildingAt[q.y * w.w + q.x] === q.id), from = inside.length && r.next() < .6 ? r.of(inside) : undefined, t = r.of(e.tiles);
      return { type: 'furnish', exhibit: e.id, ...(from ? { from: from.id } : {}), def: from?.def ?? r.of(BUILDING_IDS.filter(d => BUILDINGS[d].place !== 'grounds')), x: X(t), y: Y(t), rot: rot(), ...(r.next() < .6 ? { clear: true } : {}) }; }
    case 14: case 15: { const tk = rooms.filter(q => q.tank), q = tk.length ? r.of(tk) : e; if (r.next() < .3) return { type: 'gallery', exhibit: q.id, gallery: null }; const t = r.of(q.tiles), row = r.next() < .5, step = row ? 1 : w.w, inn = new Set(q.tiles); let from = t, to = t; while (inn.has(from - step)) from -= step; while (inn.has(to + step)) to += step;
      return { type: 'gallery', exhibit: q.id, gallery: { from, to, style: r.of(GALLERY_STYLES) }, ...(r.next() < .7 ? { clear: true } : {}) }; }
    case 16: { const [def, need] = r.of([['bin', 'litter'], ['restroom', 'bladder'], ['drinking_fountain', 'thirst'], ['bench', 'energy'], ['snack_kiosk', 'hunger']] as const); return { type: 'guestFacilities', def, need, spots: paths.slice(0, 3).map(t => ({ x: X(t) + (r.next() < .5 && def !== 'bin' && def !== 'bench' ? 1 : 0), y: Y(t), rot: rot() })), ...(r.next() < .5 ? { clear: true } : {}) }; }
    case 17: return r.next() < .3 ? { type: 'crowd', size: r.of(['usual', 'busy', 'packed'] as const) } : { type: 'guestLimit', limit: r.of([0, 0, 50, 400]) };
    case 18: { if (!a) break; const l = st.buildings.filter(q => s.d.exhibitAt[q.y * w.w + q.x] === a.exhibit); return { type: 'invite', id: a.id, building: l.length ? r.of(l).id : 1 }; }
    case 19: { const l = st.buildings.filter(q => q.def === 'lure_reel'), id = l.length ? r.of(l).id : 1; return { type: 'lureCourse', building: id, course: r.next() < .2 ? null : [r.int(19) - 9, r.int(19) - 9] }; }
    case 20: { const tk = rooms.filter(q => q.tank), q = tk.length ? r.of(tk) : e, h = s.d.animalsIn(q.id); return { type: 'marineProgram', building: b(d => d === 'show_stadium'), program: r.next() < .15 ? null : { title: 'Tides', days: r.of(GAPS), stage: r.of(['pool', 'tank']), acts: Array.from({ length: 1 + r.int(6) }, () => r.of(ACT_IDS)), tank: r.next() < .5 ? 0 : q.id, cast: r.next() < .5 ? [] : h.slice(0, 2).map(q => q.id) } }; }
    case 21: { const g = st.staff.filter(p => p.role === 'groundskeeper'); return { type: 'pathPatrol', staff: g.length ? r.of(g).id : 1, stops: r.next() < .2 ? [] : paths.slice(0, 1 + r.int(4)), reach: r.of([3, 6, 12]) }; }
    case 22: { const l = rooms.filter(q => !s.d.animalsIn(q.id).length && q.intended); return l.length ? { type: 'planGroup', exhibit: l[0].id, species: l[0].intended as SpeciesId, composition: { females: 1 + r.int(3), males: 1, youngFemales: 0, youngMales: 0 } } : { type: 'staffTalk', building: b(d => d === 'encounter'), staff: 0 }; }
    case 23: { const l = st.transport ?? []; if (l.length && r.next() < .3) return { type: 'removeLine', id: r.of(l).id }; const old = l.length && r.next() < .5 ? r.of(l) : undefined; const stops = old ? old.stops.map(({ tile, name, bend }) => ({ tile, name, ...(bend ? { bend } : {}) })) : paths.slice(0, 2 + r.int(3)).map((tile, i) => ({ tile, name: 'Stop ' + i }));
      if (old && paths.length && r.next() < .6) stops[r.int(stops.length)] = { tile: pt(), name: 'Moved' };
      return { type: 'transport', plan: { kind: old?.kind ?? r.of(['monorail', 'gondola'] as const), name: 'Line ' + r.int(99), color: r.of(PAINT_IDS), open: r.next() < .9, stops, ...(old?.loop ? { loop: true } : {}) }, ...(old ? { id: old.id } : {}) }; }
    case 24: { const q = st.buildings.length ? r.of(st.buildings) : undefined, y = r.of(STYLES); return { type: 'renovate', building: q?.id ?? 1, facade: r.next() < .2 ? null : y.facade, coat: r.next() < .3 ? null : y.paint }; }
    case 25: { const near = new Set(e.tiles.flatMap(t => [t - 1, t + 1, t - w.w, t + w.w]).filter(t => t >= 0 && t < w.path.length && s.d.exhibitAt[t] !== e.id)), out = [...near], seed = out.length ? r.of(out) : 0, other = s.d.exhibitAt[seed], give = r.next() < .5, run = give ? e.tiles.filter(t => near.size && [t - 1, t + 1, t - w.w, t + w.w].some(q => s.d.exhibitAt[q] !== e.id) && (X(t) === X(e.tiles[0]) || Y(t) === Y(e.tiles[0]))) : out.filter(t => s.d.exhibitAt[t] === other && (X(t) === X(seed) || Y(t) === Y(seed)));
      return { type: 'resizeExhibit', exhibit: e.id, ...(!give && other ? { next: seed } : {}), take: give ? [] : run, give: give ? run : [] }; }
    case 26: { const l = st.props.filter(p => s.d.exhibitAt[Math.floor(p.y) * w.w + Math.floor(p.x)] === e.id).slice(0, 5); return { type: 'stylePlants', exhibit: e.id, items: l.map(p => ({ def: p.def, x: p.x, y: p.y, form: r.int(3) as 0, scale: .8 + r.int(5) / 10, rot: r.int(6) })) }; }
    case 28: case 29: { const q = st.buildings.filter(o => o.def !== 'entrance'), o = q.length ? r.of(q) : undefined; if (!o) break; const near = r.next() < .5; return { type: 'building', from: o.id, def: o.def, x: near ? o.x + r.int(5) - 2 : r.int(w.w), y: near ? o.y + r.int(5) - 2 : r.int(w.h), rot: rot() }; }
    case 27: { if (r.next() < .3) return { type: 'viewPlan', exhibit: e.id, plan: { pace: r.of(['regular', 'featured', 'quiet', 'pause']), ...(e.gallery && r.next() < .5 ? { inside: true as const } : r.next() < .5 ? { side: rot() } : {}) } }; if (r.next() < .2) return { type: 'turnCurrent', building: b(d => d.includes('current') || d.includes('kelp')), rot: rot() };
      const l = st.trails ?? [], old = l.length && r.next() < .5 ? r.of(l) : undefined, stops = [...new Set(Array.from({ length: 2 + r.int(4) }, () => r.of(rooms).id))]; return { type: 'trail', ...(old ? { id: old.id } : {}), plan: old && r.next() < .3 ? null : { name: 'Trail ' + r.int(500), color: r.of(INKS), stops, offer: r.of(['regular', 'featured', 'quiet', 'pause']) } }; }
  }
  return { type: 'guestLimit', limit: 0 };
}
