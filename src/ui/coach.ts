// The first morning on the job. A list of steps, each with a test on the state of the zoo: no scripts, no locked controls.
// A step is done when the zoo says so, however the player got there, so steps already done are passed over.
import type { Animal, Exhibit, GuestGroup, OverlayId, Ref, Sim, SpeciesId } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/index.ts';
import { api } from './simapi.ts';
import { h, fill } from './dom.ts';
import { btn, centreOf, iconBtn } from './parts.ts';
import { plural } from './text.ts';
import type { App, Category } from './app.ts';

/** What is on the screen, as far as the tour cares. `moved` counts the times the player has shifted the view. */
export interface Scene { overlay: OverlayId; dock: Category | null; selected: Ref | null; running: boolean; moved: number }
/** One animal that had visitors come too close: how calm it was, how low it went, and how many parties stood inside its ring. */
export interface Fright { animal: number; name: string; yard: number; from: number; low: number; parties: number; since: number }
/** Like against like: where that animal's composure heads with a party at the fence, as the yard is now, and with the same party at the same moment as the yard was. Composure itself will not do for this.
 *  It climbs back between parties whatever anybody builds, and a fright is by its nature the worst minute of the week. */
export interface Better { parties: number; was: number; now: number }
export interface CoachCtx extends Scene { sim: Sim; since: Counts; fright: Fright | null; better: Better | null; late: boolean }
/** Counts taken when the step began. */
export interface Counts { props: number; barriers: number; paths: number; buildings: number; moved: number; beside: number; spots: number; planted: number }
export interface Aid { name: string; cat: Category; item: string }
type Words = string | ((c: CoachCtx) => string);
export interface CoachStep {
  id: string; title: string; text: Words; touch?: Words;
  /** Where to look: a marked control, or a category of the catalogue and then the thing in it. */
  target?: string; cat?: Category; item?: string;
  done: (c: CoachCtx) => boolean;
  /** How far along it is, or what is in the way. */
  hint?: (c: CoachCtx) => string; button?: string;
  /** The tool wanted at this point of a step that takes two, put in the player's hand from the card. */
  tool?: (c: CoachCtx) => Aid;
}

const ROOM = 20;                                             // tiles. Less than this is a pen
const yards = (sim: Sim) => sim.state.exhibits.filter(e => !e.tank && e.tiles.length >= ROOM);
const housed = (sim: Sim, s: SpeciesId) => sim.state.animals.filter(a => a.species === s && a.exhibit > 0 && !a.escaped);
/** Share of a yard's tiles that are dry grassland, which is what a zebra asks for. */
export function grassShare(sim: Sim, tiles: readonly number[]): number { const ok = new Set(['savanna', 'prairie'].map(t => TERRAIN_IDS.indexOf(t as (typeof TERRAIN_IDS)[number]))); return tiles.length ? tiles.filter(t => ok.has(sim.state.world.terrain[t])).length / tiles.length : 0; }
/** What the player has planted there. Whatever grew or stood on the land before the zoo came does not count. */
export const plantsIn = (sim: Sim, tiles: readonly number[]) => { const wild = sim.state.wild ?? 0; return tiles.reduce((n, t) => n + (sim.d.propsAt.get(t)?.filter(p => p.id >= wild).length ?? 0), 0); };
/** Path tiles right beside a yard. With `reach`, only those a visitor can walk to from the gate. */
function beside(sim: Sim, e: Exhibit, reach: boolean): number { const w = sim.state.world, near = new Set<number>(); for (const t of e.tiles) for (const n of [t - 1, t + 1, t - w.w, t + w.w]) if (w.path[n] && (!reach || api.connected(sim, n))) near.add(n); return near.size; }
/** Places to stand and see into it. */
const spots = (sim: Sim, e: Exhibit) => api.viewSpots(sim, e.id).filter(t => api.connected(sim, t)).length;
const best = (sim: Sim, f: (e: Exhibit) => number) => Math.max(0, ...yards(sim).map(f));
const PLANTS = 6, STANDING = 3;                              // plants for a start, and path tiles beside the fence
const FALL = 8, RATTLED = 65;                                // points of composure lost that anybody can see, and a level that is low however it got there
const LINGER = 24;                                           // ticks to watch it fall before the tour talks about it
const RELIEF = 4, PARTIES = 2, GAIN = 5;                     // plants that count as trying something, visits that show what came of it, and points anybody can feel
const PATIENCE = 500;                                        // ticks. Nobody is kept longer than this waiting for a number to move

/** The animal the lesson is about: the one that took fright, else the one the player has chosen, else the most nervous. */
function subject(c: Pick<CoachCtx, 'sim' | 'selected' | 'fright'>): Animal | undefined {
  const { animals } = c.sim.state, of = (id?: number) => animals.find(a => a.id === id && a.exhibit > 0 && !a.escaped);
  return of(c.fright?.animal) ?? of(c.selected?.type === 'animal' ? c.selected.id : undefined) ?? [...animals].filter(a => a.exhibit > 0).sort((a, b) => a.composure - b.composure)[0];
}
const inside = (sim: Sim, a: Animal) => { const p = api.exposureOn(sim, a); return p.sources.filter(s => s.distance <= p.flight).length; };
const yardOf = (c: Pick<CoachCtx, 'sim' | 'selected' | 'fright'>): Exhibit | undefined => c.sim.d.byId.exhibit(subject(c)?.exhibit ?? 0);
const parties = (n: number) => plural(n, 'party', 'parties');
const count = (sim: Sim, e: Exhibit | undefined, moved = 0): Counts => ({ props: sim.state.props.length, barriers: sim.d.versions.barriers, paths: sim.d.versions.paths, buildings: sim.state.buildings.length, moved, beside: e ? beside(sim, e, true) : 0, spots: e ? spots(sim, e) : 0, planted: e ? plantsIn(sim, e.tiles) : 0 });
/** Where the animal stands this minute, in numbers. */
function reading(c: CoachCtx): string {
  const a = subject(c); if (!a) return 'There is no animal in the yard to watch.';
  const n = inside(c.sim, a), near = Math.min(...c.sim.state.guests.map(g => Math.hypot(g.x - a.x, g.y - a.y)));
  return `${a.name} is at composure ${Math.round(a.composure)}. ${n ? `${parties(n)} inside the ring.` : Number.isFinite(near) ? `Nobody is inside the ring. The nearest party is ${plural(Math.max(1, Math.round(near)), 'tile')} off.` : 'Nobody is inside the ring.'}`;
}
const looking = (sim: Sim, e: Exhibit) => sim.state.guests.filter(g => g.state === 'view' && g.goal.type === 'exhibit' && g.goal.id === e.id);
/** The ground as it was when the lesson came to it, to ask what the same party would have done from the old rail. A copy, so that what is built since does not show in it. */
interface Before { sim: Sim; spots: { tile: number; x: number; y: number }[] }
function remember(sim: Sim, e: Exhibit): Before {
  const { state, d } = sim, w = state.world;
  return { sim: { ...sim, state: { ...state, buildings: [...state.buildings], world: { ...w, barrier: w.barrier.slice() } }, d: { ...d, cover: d.cover.slice(), tall: d.tall.slice(), versions: { ...d.versions } } } as Sim, spots: api.viewSpotInfo(sim, e.id).filter(p => api.connected(sim, p.tile)) };
}
/** Where composure heads with these people and nobody else about. */
const bearing = (sim: Sim, a: Animal, guests: GuestGroup[]) => 100 - api.exposureOn({ state: { ...sim.state, guests }, d: sim.d } as Sim, a).total;
/** The same parties where they would have stood before: the nearest place to look from that there was. */
const asBefore = (b: Before, guests: GuestGroup[]) => guests.map(g => { const p = b.spots.some(q => q.tile === g.goal.tile) ? null : [...b.spots].sort((q, r) => Math.hypot(q.x - g.x, q.y - g.y) - Math.hypot(r.x - g.x, r.y - g.y))[0]; return p ? { ...g, x: p.x, y: p.y } : g; });
/** How the change turned out, in the numbers the player has been watching. */
const outcome = (c: CoachCtx) => { const b = c.better, n = subject(c)?.name ?? 'the animal'; return !b || !b.parties ? '' : b.now >= b.was + GAIN ? `With people at the fence ${n} now settles near ${Math.round(b.now)}. As the yard was, the same people would have made it ${Math.round(b.was)}.` : `That changed little. With people at the fence ${n} settles near ${Math.round(b.now)}, and before it was ${Math.round(b.was)}.`; };
/** The walk has been taken away from the fence, and whether there is another to see them from. */
const lifted = (c: CoachCtx, e: Exhibit) => beside(c.sim, e, true) < c.since.beside, relaid = (c: CoachCtx, e: Exhibit) => spots(c.sim, e) >= Math.max(STANDING, c.since.spots * 0.6);
/** Something was done about it: the walk is farther off and still there to be used, or there is more to hide behind, or the fence is another one. */
function eased(c: CoachCtx): boolean {
  const e = yardOf(c); if (!e) return false;
  return (lifted(c, e) && relaid(c, e)) || plantsIn(c.sim, e.tiles) >= c.since.planted + RELIEF || c.sim.d.versions.barriers !== c.since.barriers || c.sim.state.buildings.length > c.since.buildings;
}

/** People still stand right at the fence. */
const lone = (c: CoachCtx) => { const e = yardOf(c); return !!e && beside(c.sim, e, true) >= STANDING; };
const HALF = 'Visitors still have to see something. Click the ground inside the yard: the panel sets calm against seen. Too close and the animals suffer, too far and nobody comes.';

export const STEPS: CoachStep[] = [
  { id: 'look', title: 'Your new office is a hayfield', text: 'Drag the ground to look around. The wheel brings you closer, and Q and E turn the view. The clock is stopped, so take your time.', touch: 'Drag the ground to look around. Two fingers bring you closer, and the round arrows turn the view. The clock is stopped, so take your time.', done: c => c.since.moved > 0 || !!c.dock || c.sim.state.exhibits.length > 0, button: 'I have looked' },
  { id: 'yard', title: 'Fence a yard', text: 'Open Fences and take split rail. Then drag from corner to corner, about 8 tiles by 6, beside the gravel walk but not touching it.', cat: 'barriers', item: 'b:split_rail', done: c => yards(c.sim).length > 0, hint: c => { const n = Math.max(0, ...c.sim.state.exhibits.map(e => e.tiles.length)); return n ? `That one is only ${plural(n, 'tile')}. Zebras need room to run. Draw a bigger one.` : c.sim.d.versions.barriers > c.since.barriers ? 'The loop is not closed yet. It becomes a yard when both ends meet.' : ''; } },
  { id: 'ground', title: 'Lay the right ground', text: 'A zebra knows grassland from lawn. Open Ground, take savanna grass and click inside the yard. One click covers it.', touch: 'A zebra knows grassland from lawn. Open Ground, take savanna grass and tap inside the yard. One tap covers it.', cat: 'ground', item: 't:savanna', done: c => best(c.sim, e => grassShare(c.sim, e.tiles)) >= 0.5, hint: c => { const n = best(c.sim, e => grassShare(c.sim, e.tiles)); return n > 0 ? `${Math.round(n * 100)}% covered. Half is enough.` : ''; } },
  { id: 'plant', title: 'Plant somewhere to hide', text: 'Open Plants and take elephant grass. Drag it along the far side of the yard, away from the walk: cover at the back, a view at the front.', cat: 'plants', item: 'r:elephant_grass', done: c => best(c.sim, e => plantsIn(c.sim, e.tiles)) >= PLANTS, hint: c => { const n = best(c.sim, e => plantsIn(c.sim, e.tiles)); return n > 0 ? `${n} in the yard. ${PLANTS} will do for a start.` : c.sim.state.props.length > c.since.props ? 'Those are outside the fence. Plant inside it.' : ''; } },
  { id: 'zebra', title: 'Bring in a pair of zebras', text: 'Open Animals, take the zebra and point at the yard. Before you pay, the tag says how the yard would suit them, whether the fence holds, and what they would complain about first.', touch: 'Open Animals, take the zebra and tap the yard. Before you pay, the bar below says how the yard would suit them, whether the fence holds, and what they would complain about first.', cat: 'animals', item: 'a:zebra', done: c => housed(c.sim, 'zebra').length >= 2, hint: c => housed(c.sim, 'zebra').length === 1 ? 'One is lonely. Bring in another.' : '' },
  { id: 'path', title: 'Give people somewhere to stand', text: 'Open Paths, take gravel and drag from the walk right along the fence, down one side of the yard. Put people as close as they like to be. You will see in a moment what the zebras make of it.', cat: 'paths', item: 'p:gravel', done: c => c.sim.state.exhibits.some(e => c.sim.d.animalsIn(e.id).length > 0 && (beside(c.sim, e, true) >= STANDING || (e.viewers + e.viewersLast > 0 && spots(c.sim, e) >= STANDING))), hint: c => { if (c.sim.d.versions.paths === c.since.paths) return ''; const on = (reach: boolean) => Math.max(0, ...c.sim.state.exhibits.map(e => beside(c.sim, e, reach))), near = on(true); return near ? `${plural(near, 'tile')} beside the fence so far. Three will do.` : on(false) ? 'That path does not join the gravel walk, so nobody can get to it.' : 'Bring it closer. People need to stand beside the fence.'; } },
  { id: 'keeper', title: 'Hire a keeper', text: 'Open Staff, take the keeper and set them down on the walk. Nobody else feeds the animals or cleans the yard.', cat: 'staff', item: 'h:keeper', done: c => c.sim.state.staff.some(s => s.role === 'keeper') },
  { id: 'clock', title: 'Open the gate', text: 'Press play at the top. Visitors pay to come in, follow the path and look over the fence. The buttons beside it run the days faster.', target: 'speed', done: c => c.sim.state.exhibits.some(e => e.viewers + e.viewersLast > 0), hint: c => c.running ? 'The first of them are on their way to the fence.' : 'The clock is stopped.' },
  { id: 'overlay', title: 'See what the zebras feel', text: 'Every visitor near the fence presses on the animals. That is exposure. Open the overlays, down on the right, and choose it: pink ground is mobbed, teal is private.', touch: 'Every visitor near the fence presses on the animals. That is exposure. Open the overlays, the stacked sheets on the right, and choose it: pink ground is mobbed, teal is private.', target: 'overlay', done: c => c.overlay === 'exposure' },
  { id: 'ring', title: 'Every animal keeps its distance', text: 'Click a zebra. The dashed ring is its flight distance. Anybody inside it presses on the animal, and a line runs to each of them. The panel says how it is bearing up.', touch: 'Tap a zebra. The dashed ring is its flight distance. Anybody inside it presses on the animal, and a line runs to each of them. The panel says how it is bearing up.', done: c => c.selected?.type === 'animal' && c.overlay === 'exposure', hint: c => c.overlay === 'exposure' ? '' : 'Turn the exposure overlay back on to see the ring.' },
  { id: 'fright', title: 'Now watch the number', text: 'Keep your eye on composure in the panel. When a party steps up to the rail the ring fills, and the number falls. The buttons at the top run the days faster.', target: 'speed', done: c => c.fright ? c.sim.state.tick - c.fright.since > LINGER || (subject(c)?.composure ?? 0) > c.fright.low + 2 : c.late,
    hint: c => { const e = yardOf(c); return e && !api.viewSpots(c.sim, e.id).length ? 'No walk comes near the yard, so nobody will. Lay the gravel along the fence again.' : `${reading(c)}${c.running ? '' : ' The clock is stopped.'}`; } },
  { id: 'ease', title: 'Give them back their distance', tool: c => { const e = yardOf(c); return e && lifted(c, e) ? { name: 'Lay the gravel', cat: 'paths', item: 'p:gravel' } : { name: 'Lift the paving', cat: 'clear', item: 'c:paths' }; }, text: c => `${c.fright ? `${c.fright.name} went from ${Math.round(c.fright.from)} to ${Math.round(c.fright.low)}, with ${parties(c.fright.parties)} inside the ring.` : 'A crowd at the rail wears an animal down.'} Take Clear, set it to Paths and lift the gravel along the fence. Lay it again one tile farther out. Plants along the rail hide the animals from people more than people from the animals.`, done: eased,
    hint: c => { const e = yardOf(c); return e && lifted(c, e) && !relaid(c, e) ? 'The rail is clear. Now lay the gravel again, a tile from the fence, so that people still have somewhere to look from.' : reading(c); } },
  { id: 'better', title: 'See whether it worked', text: c => `Stay with ${subject(c)?.name ?? 'them'} while the next ${PARTIES} parties come by. The number will dip as they step up. What counts is how far, against what the same people would have done before.`, done: c => c.late || (!!c.better && c.better.parties >= PARTIES && c.better.now >= c.better.was + GAIN),
    hint: c => { const b = c.better, stopped = c.running ? '' : ' The clock is stopped.'; return !b?.parties ? `${reading(c)}${stopped}` : b.now < b.was + GAIN && b.parties >= PARTIES ? `${outcome(c)} ${lone(c) ? 'Lift the gravel and lay it one tile farther out. Distance does the most.' : 'Give them another tile.'}` : `${outcome(c)}${stopped}`; }, button: 'That will do' },
  { id: 'pair', title: 'The other half of the job', text: c => `${outcome(c)} ${HALF}`.trim(), touch: c => `${outcome(c)} ${HALF.replace('Click', 'Tap')}`.trim(), done: c => c.selected?.type === 'exhibit' },
  { id: 'end', title: 'That is the whole job', text: 'Calm and seen, both at once. Goals, at the top left, is what the board wants next: more species and a bigger crowd. People will soon ask for a restroom and something to drink. The zoo saves itself as you go.', target: 'goals', done: () => false, button: 'Leave me to it' },
];

/** Runs the steps. Kept apart from the card so it can be tested with a bare state. */
export class CoachRun {
  at = 0; fright: Fright | null = null; better: Better | null = null; private since: Counts; private high = new Map<number, number>(); private peak = new Map<number, number>(); private seen = new Set<number>(); private there = new Set<number>(); private built = ''; private old: Before | null = null; private sum = { was: 0, now: 0, n: 0 }; private began = 0;
  constructor(private sim: Sim, private steps = STEPS) { this.since = count(sim, undefined); }
  step(): CoachStep | null { return this.steps[this.at] ?? null; }
  private ctx(now: Scene): CoachCtx { return { ...now, sim: this.sim, since: { ...this.since, moved: now.moved - this.since.moved }, fright: this.fright, better: this.better, late: this.sim.state.tick - this.began > PATIENCE }; }
  /** Whom the lesson is about, while it is about somebody. */
  star(now: Scene): Animal | undefined { return /^(fright|ease|better)$/.test(this.step()?.id ?? '') && this.fright ? subject({ sim: this.sim, selected: now.selected, fright: this.fright }) : undefined; }
  /** The yard they live in. */
  yard(now: Scene): Exhibit | undefined { return yardOf({ sim: this.sim, selected: now.selected, fright: this.fright }); }
  aid(now: Scene): Aid | undefined { return this.step()?.tool?.(this.ctx(now)); }
  hint(now: Scene): string { return this.step()?.hint?.(this.ctx(now)) ?? ''; }
  text(now: Scene, touch: boolean): string { const s = this.step(), t = (touch ? s?.touch : undefined) ?? s?.text ?? ''; return typeof t === 'string' ? t : t(this.ctx(now)); }
  /** Skip past every step the zoo already satisfies. True when the step changed. */
  check(now: Scene): boolean {
    const was = this.at; this.watch(now);
    while (this.step()?.done(this.ctx(now))) this.go(now);
    return this.at !== was;
  }
  /** The player has had enough of this step. Without a change there is nothing to compare, so passing over the one passes over the other. */
  next(now: Scene) { const id = this.step()?.id; this.go(now); if (id === 'ease') this.go(now); }
  private go(now: Scene) {
    const id = this.step()?.id, { sim } = this; this.at++; if (id === 'fright' && !this.fright && this.began && sim.state.tick - this.began > PATIENCE) this.at += 2;   // nothing has frightened them, so there is nothing to put right
    const e = this.yard(now), to = this.step()?.id; this.since = count(sim, e, now.moved); this.began = sim.state.tick;
    if (to === 'fright') { this.fright = null; this.high.clear(); } else if (to === 'ease') this.old = e ? remember(sim, e) : null; else if (to === 'better') { this.better = null; this.seen.clear(); this.built = ''; }
  }
  /** Follow the animals while the lesson is about them: first for one that loses its nerve, then for how that one does once something has changed. */
  private watch(now: Scene) {
    const { sim } = this, id = this.step()?.id, tick = sim.state.tick;
    if (id !== 'better') for (const x of sim.state.animals) this.peak.set(x.id, Math.max(this.peak.get(x.id) ?? 0, x.composure));
    if (id === 'fright') {
      const f = this.fright, a = f ? sim.d.byId.animal(f.animal) : undefined; if (f && a) { f.low = Math.min(f.low, a.composure); f.parties = Math.max(f.parties, inside(sim, a)); return; }
      const lost = sim.state.animals.filter(x => x.exhibit > 0 && !x.escaped).filter(x => { const h = Math.max(this.high.get(x.id) ?? 0, x.composure); this.high.set(x.id, h); return (h - x.composure >= FALL || x.composure < RATTLED) && inside(sim, x) > 0; });
      const it = lost.find(x => now.selected?.type === 'animal' && now.selected.id === x.id) ?? lost.sort((x, y) => x.composure - y.composure)[0];
      if (it) this.fright = { animal: it.id, name: it.name, yard: it.exhibit, from: (this.high.get(it.id)! - it.composure >= FALL ? this.high : this.peak).get(it.id)!, low: it.composure, parties: inside(sim, it), since: tick };
    } else if (id === 'better') {
      const a = subject({ sim, selected: now.selected, fright: this.fright }), e = a && sim.d.byId.exhibit(a.exhibit), v = sim.d.versions, built = [v.paths, v.props, v.barriers, v.buildings].join(), { old, sum } = this; if (!a || !e || !old) return;
      const here = looking(sim, e); if (built !== this.built) { this.built = built; this.better = null; this.seen.clear(); this.there = new Set(here.map(g => g.id)); sum.was = sum.now = sum.n = 0; }   // changed again: count afresh, and only those who come from now on
      const come = here.filter(g => !this.there.has(g.id)); if (!come.length) return; const was = bearing(old.sim, a, asBefore(old, come)); if (was > 99) return;   // too far off to matter from either rail
      for (const g of come) this.seen.add(g.id); sum.was += was; sum.now += bearing(sim, a, come); sum.n++; this.better = { parties: this.seen.size, was: sum.was / sum.n, now: sum.now / sum.n };
    }
  }
}

export class Coach {
  el = h('section', { class: 'coach', hidden: true, role: 'region', 'aria-label': 'First day', 'aria-live': 'polite' }); private words = h('p'); private hint = h('p', { class: 'coach-hint' }); private who = btn('Show', () => { const a = this.run?.star(this.scene()); if (a) this.app.show({ type: 'animal', id: a.id }); }, { icon: 'crosshair', cls: 'coach-who' }); private aid = btn('', () => this.hand()); private run: CoachRun | null = null; private lit: Element | null = null; private moved = 0; private from: { x: number; y: number; rot: number; zoom: number } | null = null; private still = 0;
  constructor(private app: App) {}
  start(sim: Sim) { this.stop(); if (sim.scenario.id !== 'first_yard' || this.app.prefs.coachDone || sim.state.outcome !== 'playing') return; this.run = new CoachRun(sim); this.from = null; this.moved = this.still = 0; this.run.check(this.scene()); this.draw(); }
  stop() { this.run = null; this.el.hidden = true; this.app.root.classList.remove('touring'); this.light(null); }
  active() { return !!this.run; }
  private scene(): Scene { const a = this.app; return { overlay: a.overlay(), dock: a.dockOpen(), selected: a.selected(), running: a.game.speed() > 0, moved: this.moved }; }
  private finish() { this.app.prefs.coachDone = true; this.app.prefsChanged(); this.stop(); }
  private light(target: string | null) { const all = target ? [...this.app.root.querySelectorAll<HTMLElement>(`[data-coach="${target}"]`)] : [], el = all.find(e => e.offsetParent) ?? all[0] ?? null; if (el === this.lit) return; this.lit?.classList.remove('lit'); this.lit = el; el?.classList.add('lit'); }
  /** The next thing to press: the category, then the item in it, then nothing once it is in hand. */
  private point() {
    const s = this.run?.step(); if (!s) return; const a = this.run!.aid(this.scene()), cat = a?.cat ?? s.cat, item = a?.item ?? s.item;
    if (!cat) { this.light(s.target === 'overlay' && this.app.root.querySelector('[data-coach="over-exposure"]') ? 'over-exposure' : s.target ?? null); return; }
    this.light(this.app.dockOpen() !== cat ? 'cat-' + cat : item && !this.app.tools.tool ? 'item-' + item : null);
  }
  /** Put the tool this step wants in the player's hand, with the yard and the end of the walk that leads to it both in the picture. */
  private hand() { const now = this.scene(), a = this.run?.aid(now), e = this.run?.yard(now); if (!a) return; this.app.dock(a.cat, a.item); if (!e) return;
    const sim = this.app.sim(), w = sim.state.world, at = centreOf(sim, e), off = (t: number) => Math.hypot(t % w.w + 0.5 - at.x, (t / w.w | 0) + 0.5 - at.y); let walk = -1; w.path.forEach((p, t) => { if (p && (walk < 0 || off(t) < off(walk)) && api.connected(sim, t)) walk = t; });
    this.app.go(walk < 0 ? at.x : (at.x + walk % w.w + 0.5) / 2, walk < 0 ? at.y : (at.y + (walk / w.w | 0) + 0.5) / 2);
  }
  private draw() {
    const run = this.run, s = run?.step(); if (!run || !s) { this.finish(); return; } const last = run.at === STEPS.length - 1;
    const on = () => { run.next(this.scene()); run.check(this.scene()); this.draw(); };
    fill(this.el, h('header', null, h('span', { role: 'img', 'aria-label': `Step ${run.at + 1} of ${STEPS.length}` }, STEPS.map((_, i) => h('i', { class: i < run.at ? 'was' : i === run.at ? 'is' : '' }))), !last && iconBtn('close', 'End the tour', () => { this.finish(); this.app.toast('The tour is over. Settings can start it again.'); })), h('h2', null, s.title), this.words, this.hint,
      h('div', { class: 'btns' }, this.who, s.tool && this.aid, s.button ? btn(s.button, last ? () => this.finish() : on, { kind: last ? 'main' : 'plain' }) : null, !last && !s.button && btn('Skip this step', on, { kind: 'quiet' })));
    this.say(); this.el.hidden = false; this.app.root.classList.add('touring'); this.app.root.dataset.step = s.id; if (last) { this.app.prefs.coachDone = true; this.app.prefsChanged(); }
    if (!s.cat) { if (this.app.tools.tool) this.app.tools.set(null); if (this.app.dockOpen()) this.app.dock(null); }   // time to watch and to click on things: a tool in hand would build instead, and the catalog lies over the visitors
    if (s.tool && this.app.root.clientWidth < 720) this.app.select(null);   // on a phone the panel would lie over the ground there is work to do on, and the card has the number
    this.point();
  }
  private say() {
    const now = this.scene(), t = this.run!.hint(now), w = this.run!.text(now, this.app.touch() || matchMedia('(pointer: coarse)').matches);
    const a = this.run!.star(now), away = !!a && !(now.selected?.type === 'animal' && now.selected.id === a.id), look = a ? `Show ${a.name}` : ''; this.who.hidden = !away; if (this.who.lastElementChild!.textContent !== look) this.who.lastElementChild!.textContent = look;
    const aid = this.run!.aid(now)?.name ?? ''; if (this.aid.textContent !== aid) this.aid.textContent = aid;
    if (this.words.textContent !== w) this.words.textContent = w; if (this.hint.textContent !== t) this.hint.textContent = t; this.hint.hidden = !t;
  }
  /** The camera glides when a zoo opens, so nothing counts as looking around until it has come to rest. */
  private look() {
    const c = this.app.game.view.center(), f = this.from, far = f ? Math.abs(c.x - f.x) + Math.abs(c.y - f.y) : 0;
    if (!f || (this.still < 2 && far > 0.01)) { this.from = { ...c }; this.still = 0; return; }
    if (this.still < 2) { this.still++; return; }
    if (far > 2 || c.rot !== f.rot || Math.abs(c.zoom - f.zoom) > 0.5) { this.moved++; this.from = { ...c }; }
  }
  update() {
    if (!this.run) return; this.look(); const calm = !this.run.fright, turned = this.run.check(this.scene()), a = this.run.star(this.scene()), on = this.app.selected();
    if (calm && a && on?.type === 'animal' && on.id !== a.id) this.app.select({ type: 'animal', id: a.id });   // the player is watching for a fright, and it is the other one that has had it
    if (turned) { this.app.sfx('good'); this.draw(); } else { this.say(); this.point(); }
  }
}
