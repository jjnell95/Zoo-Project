// The first morning on the job. A list of steps, each with a test on the state of the zoo: no scripts, no locked controls.
// A step is done when the zoo says so, however the player got there, so steps already done are passed over.
import type { Animal, Exhibit, OverlayId, Ref, Sim, SpeciesId } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/index.ts';
import { api } from './simapi.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { plural } from './text.ts';
import type { App, Category } from './app.ts';

/** What is on the screen, as far as the tour cares. `moved` counts the times the player has shifted the view. */
export interface Scene { overlay: OverlayId; dock: Category | null; selected: Ref | null; running: boolean; moved: number }
export interface CoachCtx extends Scene { sim: Sim; since: Counts }
/** Counts taken when the step began. */
export interface Counts { props: number; barriers: number; paths: number; buildings: number; moved: number }
export interface CoachStep {
  id: string; title: string; text: string; touch?: string;
  /** Where to look: a marked control, or a category of the catalogue and then the thing in it. */
  target?: string; cat?: Category; item?: string;
  done: (c: CoachCtx) => boolean;
  /** How far along it is, or what is in the way. */
  hint?: (c: CoachCtx) => string; button?: string;
}

const count = (sim: Sim, moved = 0): Counts => ({ props: sim.state.props.length, barriers: sim.d.versions.barriers, paths: sim.d.versions.paths, buildings: sim.state.buildings.length, moved });
const ROOM = 20;                                             // tiles. Less than this is a pen
const yards = (sim: Sim) => sim.state.exhibits.filter(e => !e.tank && e.tiles.length >= ROOM);
const housed = (sim: Sim, s: SpeciesId) => sim.state.animals.filter(a => a.species === s && a.exhibit > 0 && !a.escaped);
/** Share of a yard's tiles that are dry grassland, which is what a zebra asks for. */
export function grassShare(sim: Sim, tiles: readonly number[]): number { const ok = new Set(['savanna', 'prairie'].map(t => TERRAIN_IDS.indexOf(t as (typeof TERRAIN_IDS)[number]))); return tiles.length ? tiles.filter(t => ok.has(sim.state.world.terrain[t])).length / tiles.length : 0; }
export const plantsIn = (sim: Sim, tiles: readonly number[]) => tiles.reduce((n, t) => n + (sim.d.propsAt.get(t)?.length ?? 0), 0);
/** Path tiles right beside a yard. With `reach`, only those a visitor can walk to from the gate. */
function beside(sim: Sim, e: Exhibit, reach: boolean): number { const w = sim.state.world, near = new Set<number>(); for (const t of e.tiles) for (const n of [t - 1, t + 1, t - w.w, t + w.w]) if (w.path[n] && (!reach || api.connected(sim, n))) near.add(n); return near.size; }
const best = (sim: Sim, f: (e: Exhibit) => number) => Math.max(0, ...yards(sim).map(f));
const nervous = (sim: Sim): Animal | undefined => [...sim.state.animals].filter(a => a.exhibit > 0).sort((a, b) => a.composure - b.composure)[0];
const PLANTS = 6, STANDING = 3;                              // plants for a start, and path tiles beside the fence

export const STEPS: CoachStep[] = [
  { id: 'look', title: 'Your new office is a hayfield', text: 'Drag the ground to look around. The wheel brings you closer, and Q and E turn the view. The clock is stopped, so take your time.', touch: 'Drag the ground to look around. Two fingers bring you closer, and the round arrows turn the view. The clock is stopped, so take your time.', done: c => c.since.moved > 0 || !!c.dock || c.sim.state.exhibits.length > 0, button: 'I have looked' },
  { id: 'yard', title: 'Fence a yard', text: 'Open Fences and take split rail. Then drag from corner to corner, about 8 tiles by 6, beside the gravel walk but not touching it.', cat: 'barriers', item: 'b:split_rail', done: c => yards(c.sim).length > 0, hint: c => { const n = Math.max(0, ...c.sim.state.exhibits.map(e => e.tiles.length)); return n ? `That one is only ${plural(n, 'tile')}. Zebras need room to run. Draw a bigger one.` : c.sim.d.versions.barriers > c.since.barriers ? 'The loop is not closed yet. It becomes a yard when both ends meet.' : ''; } },
  { id: 'ground', title: 'Lay the right ground', text: 'A zebra knows grassland from lawn. Open Ground, take savanna grass and click inside the yard. One click covers it.', touch: 'A zebra knows grassland from lawn. Open Ground, take savanna grass and tap inside the yard. One tap covers it.', cat: 'ground', item: 't:savanna', done: c => best(c.sim, e => grassShare(c.sim, e.tiles)) >= 0.5, hint: c => { const n = best(c.sim, e => grassShare(c.sim, e.tiles)); return n > 0 ? `${Math.round(n * 100)}% covered. Half is enough.` : ''; } },
  { id: 'plant', title: 'Plant somewhere to hide', text: 'Open Plants and take elephant grass. Drag it along the far side of the yard, away from the walk: cover at the back, a view at the front.', cat: 'plants', item: 'r:elephant_grass', done: c => best(c.sim, e => plantsIn(c.sim, e.tiles)) >= PLANTS, hint: c => { const n = best(c.sim, e => plantsIn(c.sim, e.tiles)); return n > 0 ? `${n} in the yard. ${PLANTS} will do for a start.` : c.sim.state.props.length > c.since.props ? 'Those are outside the fence. Plant inside it.' : ''; } },
  { id: 'zebra', title: 'Bring in a pair of zebras', text: 'Open Animals, take the zebra and point at the yard. Before you pay, the tag says how the yard would suit them, whether the fence holds, and what they would complain about first.', touch: 'Open Animals, take the zebra and tap the yard. Before you pay, the bar below says how the yard would suit them, whether the fence holds, and what they would complain about first.', cat: 'animals', item: 'a:zebra', done: c => housed(c.sim, 'zebra').length >= 2, hint: c => housed(c.sim, 'zebra').length === 1 ? 'One is lonely. Bring in another.' : '' },
  { id: 'path', title: 'Give people somewhere to stand', text: 'Open Paths, take gravel and drag from the walk along one side of the yard. One side is plenty. Where a path goes people look, and the animals feel it.', cat: 'paths', item: 'p:gravel', done: c => c.sim.state.exhibits.some(e => c.sim.d.animalsIn(e.id).length > 0 && beside(c.sim, e, true) >= STANDING), hint: c => { if (c.sim.d.versions.paths === c.since.paths) return ''; const on = (reach: boolean) => Math.max(0, ...c.sim.state.exhibits.map(e => beside(c.sim, e, reach))), near = on(true); return near ? `${plural(near, 'tile')} beside the fence so far. Three will do.` : on(false) ? 'That path does not join the gravel walk, so nobody can get to it.' : 'Bring it closer. People need to stand beside the fence.'; } },
  { id: 'keeper', title: 'Hire a keeper', text: 'Open Staff, take the keeper and set them down on the walk. Nobody else feeds the animals or cleans the yard.', cat: 'staff', item: 'h:keeper', done: c => c.sim.state.staff.some(s => s.role === 'keeper') },
  { id: 'clock', title: 'Open the gate', text: 'Press play at the top. Visitors pay to come in, follow the path and look over the fence. The buttons beside it run the days faster.', target: 'speed', done: c => c.sim.state.exhibits.some(e => e.viewers + e.viewersLast > 0), hint: c => c.running ? 'The first of them are on their way to the fence.' : 'The clock is stopped.' },
  { id: 'overlay', title: 'See what the zebras feel', text: 'Every visitor near the fence presses on the animals. That is exposure. Open the overlays, down on the right, and choose it: pink ground is mobbed, teal is private.', touch: 'Every visitor near the fence presses on the animals. That is exposure. Open the overlays, the stacked sheets on the right, and choose it: pink ground is mobbed, teal is private.', target: 'overlay', done: c => c.overlay === 'exposure' },
  { id: 'ring', title: 'Every animal keeps its distance', text: 'Click a zebra. The dashed ring is its flight distance. Anybody inside it presses on the animal, and a line runs to each of them. The panel says how it is bearing up.', touch: 'Tap a zebra. The dashed ring is its flight distance. Anybody inside it presses on the animal, and a line runs to each of them. The panel says how it is bearing up.', done: c => c.selected?.type === 'animal' && c.overlay === 'exposure', hint: c => c.overlay === 'exposure' ? '' : 'Turn the exposure overlay back on to see the ring.' },
  { id: 'calm', title: 'Take the pressure off', text: 'Planting, hedges and distance soften the crowd. Change one thing for the most nervous animal, then watch its composure climb.', done: c => (c.sim.state.props.length > c.since.props || c.sim.d.versions.barriers !== c.since.barriers || c.sim.d.versions.paths !== c.since.paths || c.sim.state.buildings.length > c.since.buildings) && c.sim.state.animals.length > 0 && c.sim.state.animals.every(a => a.composure >= 60), hint: c => { const a = nervous(c.sim); return !a ? '' : api.calmAdvice(c.sim, a) || `${a.name} is calm at ${Math.round(a.composure)}. Summer brings bigger crowds: plant more at the back, or carry on.`; }, button: 'They look calm to me' },
  { id: 'end', title: 'That is the whole job', text: 'Hide the animals well and show them well. Goals, at the top left, is what the board wants next: more species and a bigger crowd. People will soon ask for a restroom and something to drink. The zoo saves itself as you go.', target: 'goals', done: () => false, button: 'Leave me to it' },
];

/** Runs the steps. Kept apart from the card so it can be tested with a bare state. */
export class CoachRun {
  at = 0; private since: Counts;
  constructor(private sim: Sim, private steps = STEPS) { this.since = count(sim); }
  step(): CoachStep | null { return this.steps[this.at] ?? null; }
  private ctx(now: Scene): CoachCtx { return { ...now, sim: this.sim, since: { ...this.since, moved: now.moved - this.since.moved } }; }
  hint(now: Scene): string { return this.step()?.hint?.(this.ctx(now)) ?? ''; }
  /** Skip past every step the zoo already satisfies. True when the step changed. */
  check(now: Scene): boolean {
    const was = this.at;
    while (this.step()?.done(this.ctx(now))) this.next(now.moved);
    return this.at !== was;
  }
  next(moved = 0) { this.at++; this.since = count(this.sim, moved); }
}

export class Coach {
  el = h('section', { class: 'coach', hidden: true, role: 'region', 'aria-label': 'First day', 'aria-live': 'polite' }); private hint = h('p', { class: 'coach-hint' }); private run: CoachRun | null = null; private lit: Element | null = null; private moved = 0; private from: { x: number; y: number; rot: number; zoom: number } | null = null; private still = 0;
  constructor(private app: App) {}
  start(sim: Sim) { this.stop(); if (sim.scenario.id !== 'first_yard' || this.app.prefs.coachDone || sim.state.outcome !== 'playing') return; this.run = new CoachRun(sim); this.from = null; this.moved = this.still = 0; this.run.check(this.scene()); this.draw(); }
  stop() { this.run = null; this.el.hidden = true; this.app.root.classList.remove('touring'); this.light(null); }
  active() { return !!this.run; }
  private scene(): Scene { const a = this.app; return { overlay: a.overlay(), dock: a.dockOpen(), selected: a.selected(), running: a.game.speed() > 0, moved: this.moved }; }
  private finish() { this.app.prefs.coachDone = true; this.app.prefsChanged(); this.stop(); }
  private light(target: string | null) { const el = target ? this.app.root.querySelector(`[data-coach="${target}"]`) : null; if (el === this.lit) return; this.lit?.classList.remove('lit'); this.lit = el; el?.classList.add('lit'); }
  /** The next thing to press: the category, then the item in it, then nothing once it is in hand. */
  private point() { const s = this.run?.step(); if (!s) return; if (!s.cat) { this.light(s.target === 'overlay' && this.app.root.querySelector('[data-coach="over-exposure"]') ? 'over-exposure' : s.target ?? null); return; } this.light(this.app.dockOpen() !== s.cat ? 'cat-' + s.cat : s.item && !this.app.tools.tool ? 'item-' + s.item : null); }
  private draw() {
    const run = this.run, s = run?.step(); if (!run || !s) { this.finish(); return; } const last = run.at === STEPS.length - 1, finger = this.app.touch() || matchMedia('(pointer: coarse)').matches;
    const on = () => { run.next(this.moved); run.check(this.scene()); this.draw(); };
    fill(this.el, h('header', null, h('span', { role: 'img', 'aria-label': `Step ${run.at + 1} of ${STEPS.length}` }, STEPS.map((_, i) => h('i', { class: i < run.at ? 'was' : i === run.at ? 'is' : '' }))), !last && iconBtn('close', 'End the tour', () => { this.finish(); this.app.toast('The tour is over. Settings can start it again.'); })), h('h2', null, s.title), h('p', null, finger && s.touch ? s.touch : s.text), this.hint,
      h('div', { class: 'btns' }, s.button ? btn(s.button, last ? () => this.finish() : on, { kind: last ? 'main' : 'plain' }) : null, !last && !s.button && btn('Skip this step', on, { kind: 'quiet' })));
    this.say(); this.el.hidden = false; this.app.root.classList.add('touring'); this.app.root.dataset.step = s.id;
    if (s.target && !this.app.root.querySelector<HTMLElement>(`[data-coach="${s.target}"]`)?.offsetParent && this.app.dockOpen()) this.app.dock(null);   // on a phone the catalog hides the view buttons
    this.point();
  }
  private say() { const t = this.run!.hint(this.scene()); if (this.hint.textContent !== t) this.hint.textContent = t; this.hint.hidden = !t; }
  /** The camera glides when a zoo opens, so nothing counts as looking around until it has come to rest. */
  private look() {
    const c = this.app.game.view.center(), f = this.from, far = f ? Math.abs(c.x - f.x) + Math.abs(c.y - f.y) : 0;
    if (!f || (this.still < 2 && far > 0.01)) { this.from = { ...c }; this.still = 0; return; }
    if (this.still < 2) { this.still++; return; }
    if (far > 2 || c.rot !== f.rot || Math.abs(c.zoom - f.zoom) > 0.5) { this.moved++; this.from = { ...c }; }
  }
  update() {
    if (!this.run) return; this.look();
    if (this.run.check(this.scene())) { this.app.sfx('good'); this.draw(); } else { this.say(); this.point(); }
  }
}
