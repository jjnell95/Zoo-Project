// What the players made of code do with the post. The careful one turns down what would frighten the animals or bring trouble later,
// and does what it said it would. The novice says yes to everybody and remembers about half of it. The beginner has done the tour, and
// after that does nothing but what the post suggests.
import type { BarrierId, Exhibit, Letter, Sim, SpeciesId } from '../src/core/types.ts';
import { TICKS_PER_DAY as DAY, TICKS_PER_MONTH as MONTH } from '../src/core/types.ts';
import { BARRIER_IDS, BARRIERS, PROP_IDS, PROPS, SPECIES } from '../src/content/index.ts';
import { fairPrice } from '../src/sim/economy.ts';
import { entranceTile, FAR, field, viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { build, Builder, design, holding, mend, type Design } from './bots.ts';

const TROUBLE = ['no_papers', 'department_store', 'peanut_vendor', 'fort_panels', 'viewing_blind'], BIRDS: SpeciesId[] = ['peafowl', 'ostrich'];
export const taken = (b: Builder, kind: string) => b.s.state.letters?.find(l => l.state === 'taken' && l.kind === kind);

/** Animals somebody has said yes to, with nowhere to go yet. The kinds of letter that ask for something wait for something else. */
const HOLDS = ['farm_sale', 'old_camel', 'game_warden', 'rival_swap', 'no_papers'];
export const held = (s: Sim): Letter[] => (s.state.letters ?? []).filter(l => l.state === 'taken' && HOLDS.includes(l.kind)).sort((p, q) => p.task!.due - q.task!.due);
/** Close a yard for each of them, as good a one as this player builds, once there is `spare` left over after it. */
export function makeRoom(b: Builder, careful: boolean, spare: number): string[] {
  const { s } = b, empty = s.state.exhibits.filter(e => !e.tank && !s.d.animalsIn(e.id).length).length, lent: Sim = Object.create(s, { canBuy: { value: () => ({ ok: true }) } }), out: string[] = [];   // nobody has to buy an animal that is given
  for (const l of held(s).slice(empty)) {
    const id = l.data!.species as SpeciesId, sp = SPECIES[id], heads = Math.max(Number(l.data!.heads ?? 1), careful ? sp.groupMin : 1), need = sp.space + sp.spaceEach * (heads - 1), w = Math.ceil(Math.sqrt(need * 1.2)), h = Math.max(4, Math.ceil(need / w)), clear = (l: BarrierId[]) => l.filter(f => BARRIERS[f].view > 0.3).sort((p, q) => BARRIERS[p].cost - BARRIERS[q].cost)[0];
    const fence = clear(holding(s, [id])) ?? clear(BARRIER_IDS.filter(f => l.gain.includes(`behind ${BARRIERS[f].name.toLowerCase()} or better`)));   // or what the letter says will do
    const plain: Design | null = fence ? { party: [], w, h, tiles: w * h, ground: [], front: fence, back: fence, shelter: [], toys: [], plants: [], rocks: null, relief: 0, tank: false, cost: 2 * (w + h) * BARRIERS[fence].cost + 60, pull: 0 } : null;
    const d = (careful ? design(lent, b.depth, [{ species: id, n: heads }]) : null) ?? plain, cost = d ? d.cost - d.party.reduce((k, p) => k + p.n * SPECIES[p.species].cost, 0) : 0;
    if (!d || s.state.money < cost * 1.08 + Number(l.data!.cost ?? 0) + spare) break;
    out.push(`${id} yard ${build(b, { ...d, party: [] }) ? `${d.w}x${d.h} about $${Math.round(cost)}` : 'FAILED'}`);
  }
  return out;
}

/** Answer whatever is on the desk. `room` is false for a player who has other plans for the next yard, or wants no more of them. */
export function answerPost(b: Builder, careful: boolean, room = true): void {
  const named = b.s.scenario.goals.map(g => g.species).filter(Boolean);       // the board counts these, so none of them is for swapping
  const st = b.s.state, calm = st.animals.reduce((n, a) => n + a.composure, 0) / Math.max(1, st.animals.length);
  for (const l of [...(st.letters ?? [])]) {
    if (l.state !== 'open') continue;
    const o = b.s.preview({ type: 'answerLetter', id: l.id, accept: true }), wise = !TROUBLE.includes(l.kind) && o.cost * 5 <= st.money && (l.kind !== 'picnics' || calm > 70) && !named.includes(b.s.d.byId.animal(Number(l.data?.leaving))?.species);
    if (o.ok) b.do({ type: 'answerLetter', id: l.id, accept: (!careful || wise) && (room || !/ waits? until /.test(o.reason ?? '')) });
  }
  if (room) makeRoom(b, careful, careful ? 1200 : 300);
  keepPromises(b, careful);
}
function keepPromises(b: Builder, careful: boolean): void {
  const { s, w } = b, at = (t: number) => ({ x: t % w.w, y: Math.floor(t / w.w) }), hide = taken(b, 'hiding_place'), shed = Object.keys(s.state.post?.shed ?? {});
  if (taken(b, 'two_benches')) {
    // A bench where the walk has room beside it, and a tree in that room.
    let left = 2;
    for (let t = 0; t < w.path.length && left; t++) {
      const beside = [t - 1, t + 1, t - w.w, t + w.w].find(q => b.free(q) && !b.wet(q));
      if (!w.path[t] || s.d.buildingAt[t] || beside === undefined || !b.do({ type: 'building', def: 'bench', ...at(t), rot: 0 }).ok) continue;
      b.do({ type: 'prop', items: [{ def: 'birch', x: at(beside).x + 0.5, y: at(beside).y + 0.5 }] }); left--;
    }
  }
  if (hide && careful) {
    const e = s.d.byId.exhibit(Number(hide.data!.exhibit)), sp = e && s.d.animalsIn(e.id)[0] && SPECIES[s.d.animalsIn(e.id)[0].species];
    const plant = sp && PROP_IDS.map(id => PROPS[id]).filter(p => p.biomes.includes(sp.biome) && p.size === 1 && p.cover >= 0.35 && p.kind !== 'garden' && (p.needs ?? 'land') === 'land' && s.unlocked(p)).sort((p, q) => p.cost - q.cost)[0];
    // Two to a tile, on the tiles that are furthest along already.
    if (e && plant) for (const t of e.tiles.filter(q => !s.d.buildingAt[q] && !b.wet(q) && s.d.cover[q] < 0.5).sort((p, q) => s.d.cover[q] - s.d.cover[p]).slice(0, Number(hide.data!.need))) b.do({ type: 'prop', items: [0.2, 0.7].map(d => ({ def: plant.id, x: at(t).x + d, y: at(t).y + d })) });
  }
  // Whatever is in the shed goes to the yard that is shortest of planting.
  if (shed.some(id => id in PROPS)) for (const e of s.state.exhibits.filter(x => !x.tank && s.d.animalsIn(x.id).length)) {
    const sp = SPECIES[s.d.animalsIn(e.id)[0].species], id = PROP_IDS.find(p => shed.includes(p) && PROPS[p].biomes.includes(sp.biome));
    if (id && suitability(s, s.d.animalsIn(e.id)[0]).parts.some(p => p.key === 'foliage' && p.score < 75)) { b.do({ type: 'prop', items: e.tiles.filter((t, i) => i % 3 === 1 && !b.wet(t)).slice(0, s.state.post!.shed[id]).map(t => ({ def: id, x: at(t).x + 0.6, y: at(t).y + 0.6 })) }); break; }
  }
  if (!careful) return;
  const cheap = taken(b, 'cheap_month'), nervous = taken(b, 'pacing_study') ?? taken(b, 'calm_yard'), e = nervous && s.d.byId.exhibit(Number(nervous.data!.exhibit));
  if (cheap) b.do({ type: 'setAdmission', price: Number(cheap.data!.price) });
  const close = taken(b, 'frightened_child'), wanted = taken(b, 'new_blood'), yard = close && s.d.byId.exhibit(Number(close.data!.exhibit));
  if (yard) setBack(b, yard);
  const young = wanted && s.state.animals.find(a => a.species === wanted.data!.species && a.dam && s.preview({ type: 'transferAnimal', id: a.id }).ok);
  if (young) b.do({ type: 'transferAnimal', id: young.id });
  if (e) mend(b, e, 'foliage');
}
/** Take up the walk along a yard's fence and lay it again one tile farther off. Put back when it would cut the walks in two. */
export function setBack(b: Builder, e: Exhibit): boolean {
  const { s, w } = b, mine = new Set(e.tiles), beside = (t: number) => [t - 1, t + 1, t - w.w, t + w.w], near = new Set(e.tiles.flatMap(beside).filter(q => w.path[q] && !mine.has(q))), seen = () => s.state.exhibits.filter(x => s.d.animalsIn(x.id).length && viewSpots(s, x.id).some(t => field(s, entranceTile(s))[t] < FAR)).length;
  const had = seen(), further = [...near].flatMap(t => [t - w.w - 1, t - w.w + 1, t + w.w - 1, t + w.w + 1, ...beside(t)]).filter(t => !near.has(t) && !beside(t).some(q => mine.has(q)) && b.free(t));
  if (!near.size || !b.do({ type: 'bulldoze', tiles: [...near], what: 'paths' }).ok) return false;
  b.pave([...new Set(further)]);
  if (seen() >= had) return true;
  s.undo(); s.undo();
  return false;
}
/** Species somebody has written to ask for. */
export function askedFor(letters: Letter[] = []): SpeciesId[] {
  return letters.filter(l => l.state === 'taken').flatMap(l => (l.kind === 'reading_list' ? [l.data!.species as SpeciesId] : l.kind === 'school_bird' ? BIRDS : []));
}

/** Somebody who has done the tour and has no plans of their own: a yard of two zebras with the walk set back a tile, a keeper, and from then on whatever the post brings. */
export class Beginner {
  b: Builder; log: { tick: number; what: string }[] = []; private yard = 0;
  constructor(readonly s: Sim) {
    const b = this.b = new Builder(s, []), { x, y } = s.state.entrance, X = x + 3, Y = y - 9, w = b.w.w, inside = b.box(X, Y, 8, 6), go = (c: Parameters<Builder['do']>[0]) => { const o = b.do(c); if (!o.ok) throw new Error(`the tour: ${c.type}, ${o.reason}`); };
    go({ type: 'barrier', edges: b.rim(X, Y, 8, 6), barrier: 'split_rail' }); go({ type: 'terrain', tiles: inside, terrain: 'savanna' });
    go({ type: 'prop', items: b.box(X, Y, 8, 1).map(t => ({ def: 'elephant_grass' as const, x: t % w + 0.5, y: Y + 0.3 })) });
    for (const sex of ['m', 'f'] as const) go({ type: 'buyAnimal', species: 'zebra', sex, x: X + 4, y: Y + 3 });
    go({ type: 'path', tiles: b.box(x + 1, Y + 6, 10, 1), path: 'gravel' }); go({ type: 'hire', role: 'keeper', x, y: y - 2 });
    this.yard = s.d.exhibitAt[inside[0]]; this.log.push({ tick: 0, what: 'did the tour' });
  }
  /** Looks in every other day. Reads what has come, says yes to what would do no harm, and sees to one promise at a time. */
  step(): void {
    const { s, b } = this, st = s.state, note = (what: string) => this.log.push({ tick: st.tick, what }), stay = s.d.byId.exhibit(this.yard);
    if (st.tick % (2 * DAY)) return;
    if (st.tick === 14 * DAY && stay) { setBack(b, stay); note('moved the walk back a tile'); }
    if (st.tick % MONTH === 0) b.do({ type: 'setAdmission', price: Math.round(fairPrice(s) * 20) / 20 });
    for (const l of [...(st.letters ?? [])].filter(q => q.state === 'open')) {
      const o = s.preview({ type: 'answerLetter', id: l.id, accept: true }), wise = !TROUBLE.slice(0, 3).includes(l.kind) && o.cost * 5 <= st.money;
      if (!wise || o.ok) { b.do({ type: 'answerLetter', id: l.id, accept: wise }); note(`${wise ? 'yes' : 'no'} to ${l.kind}`); }
    }
    for (const what of makeRoom(b, true, 400)) note(what);
    if (st.tick % (10 * DAY) === 0) keepPromises(b, true);
  }
}
