// The first morning on the job. A list of steps, each with a test on the state of the zoo: no scripts, no locked controls.
// A step is done when the zoo says so, however the player got there.
import type { Sim, OverlayId, SpeciesId } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/index.ts';
import { api } from './simapi.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import type { App, Category } from './app.ts';

export interface CoachCtx { sim: Sim; overlay: OverlayId; dock: Category | null; base: CoachBase; since: CoachBase }
/** Counts taken when the tour, or the step, began. */
export interface CoachBase { exhibits: number; props: number; barriers: number; paths: number; buildings: number; moved: number }
export interface CoachStep { id: string; title: string; text: string; target?: string; done: (c: CoachCtx) => boolean; button?: string }

export const snapshot = (sim: Sim, moved = 0): CoachBase => ({ exhibits: sim.state.exhibits.length, props: sim.state.props.length, barriers: sim.d.versions.barriers, paths: sim.d.versions.paths, buildings: sim.state.buildings.length, moved });
const yards = (sim: Sim) => sim.state.exhibits.filter(e => !e.tank && e.tiles.length >= 16);
const housed = (sim: Sim, s: SpeciesId) => sim.state.animals.filter(a => a.species === s && a.exhibit > 0 && !a.escaped);
/** Share of a yard's tiles that are dry grassland, which is what a zebra asks for. */
export function grassShare(sim: Sim, tiles: readonly number[]): number { const ok = new Set(['savanna', 'prairie'].map(t => TERRAIN_IDS.indexOf(t as (typeof TERRAIN_IDS)[number]))); return tiles.length ? tiles.filter(t => ok.has(sim.state.world.terrain[t])).length / tiles.length : 0; }
export const plantsIn = (sim: Sim, tiles: readonly number[]) => tiles.reduce((n, t) => n + (sim.d.propsAt.get(t)?.length ?? 0), 0);

export const STEPS: CoachStep[] = [
  { id: 'look', title: 'Your new office is a hayfield', text: 'Drag to look around. The wheel, or two fingers, brings you closer. Q and E turn the view.', done: c => c.since.moved > 0, button: 'I have looked' },
  { id: 'yard', title: 'Fence a yard', text: 'Open Enclosures and take split rail. Choose Whole yard, then drag a box about 8 tiles by 6, close to the gravel walk but not touching it.', target: 'cat-barriers', done: c => yards(c.sim).length > 0 },
  { id: 'grow', title: 'Make it look like somewhere', text: 'A zebra knows grassland from lawn. Under Ground, paint most of the yard with savanna grass. Then scatter elephant grass along the back, where the path will not be.', target: 'cat-ground', done: c => yards(c.sim).some(e => grassShare(c.sim, e.tiles) >= 0.5 && plantsIn(c.sim, e.tiles) >= 4) },
  { id: 'zebra', title: 'Bring in a pair of zebra', text: 'Open Animals and pick the zebra. Point at the yard first: the card shows how it would suit them, and what they would complain about. Then click.', target: 'cat-animals', done: c => housed(c.sim, 'zebra').length >= 2 },
  { id: 'path', title: 'Give people somewhere to stand', text: 'Run a path from the gravel walk along one side of the yard. One side is plenty. Wherever a path goes, eyes go too.', target: 'cat-paths', done: c => c.sim.state.exhibits.some(e => e.tiles.length && c.sim.d.animalsIn(e.id).length > 0 && api.viewSpots(c.sim, e.id).length >= 3) },
  { id: 'keeper', title: 'Hire a keeper', text: 'Open Staff, pick Keeper and set them down on the path. Without one, nobody is fed and nothing is cleaned.', target: 'cat-staff', done: c => c.sim.state.staff.some(s => s.role === 'keeper') },
  { id: 'overlay', title: 'See what the zebra feel', text: 'Open the overlays and choose Exposure. The color is the crowd, as an animal standing there would feel it. Let the zoo run until some visitors arrive.', target: 'overlay', done: c => c.overlay === 'exposure' },
  { id: 'calm', title: 'Give them room', text: 'Click a zebra and read its composure. If it is nervous, plant taller cover at the back, put a hedge on the busy side, or take up the path tiles that press hardest. Change something, then watch it settle.', done: c => (c.sim.state.props.length > c.since.props || c.sim.d.versions.barriers !== c.since.barriers || c.sim.d.versions.paths !== c.since.paths || c.sim.state.buildings.length > c.since.buildings) && housed(c.sim, 'zebra').length > 0 && housed(c.sim, 'zebra').every(a => a.composure >= 60), button: 'They look calm to me' },
  { id: 'end', title: 'That is the whole job', text: 'Hide the animals well and show them well. The goals are on the left, and people will be along shortly wanting a soda and a restroom.', target: 'goals', done: () => false, button: 'Leave me to it' },
];

/** Runs the steps. Kept apart from the card so it can be tested with a bare state. */
export class CoachRun {
  at = 0; private base: CoachBase; private since: CoachBase;
  constructor(private sim: Sim, private steps = STEPS) { this.base = snapshot(sim); this.since = { ...this.base }; }
  step(): CoachStep | null { return this.steps[this.at] ?? null; }
  /** Skip past every step the zoo already satisfies. True when the step changed. */
  check(overlay: OverlayId, dock: Category | null, moved: number): boolean {
    const was = this.at; let s = this.step(); this.since.moved = moved - this.base.moved;
    while (s && s.done({ sim: this.sim, overlay, dock, base: this.base, since: this.since })) { this.next(moved); s = this.step(); }
    return this.at !== was;
  }
  next(moved = 0) { this.at++; this.base = { ...this.base, moved }; this.since = snapshot(this.sim); }
}

export class Coach {
  el = h('section', { class: 'coach', hidden: true, role: 'region', 'aria-label': 'First day', 'aria-live': 'polite' }); private run: CoachRun | null = null; private lit: Element | null = null; private moved = 0; private from = { x: 0, y: 0, rot: 0, zoom: 0 };
  constructor(private app: App) {}
  start(sim: Sim) { this.stop(); if (sim.scenario.id !== 'first_yard' || this.app.prefs.coachDone || sim.state.outcome !== 'playing') return; this.run = new CoachRun(sim); this.from = { ...this.app.game.view.center() }; this.moved = 0; this.run.check('none', null, 0); this.draw(); }
  stop() { this.run = null; this.el.hidden = true; this.light(null); }
  active() { return !!this.run; }
  private finish() { this.app.prefs.coachDone = true; this.app.prefsChanged(); this.stop(); }
  private light(target: string | null | undefined) { this.lit?.classList.remove('lit'); this.lit = target ? this.app.root.querySelector(`[data-coach="${target}"]`) : null; this.lit?.classList.add('lit'); }
  private draw() {
    const s = this.run?.step(); if (!s) { this.finish(); return; } const last = this.run!.at === STEPS.length - 1;
    fill(this.el, h('header', null, h('span', null, STEPS.map((_, i) => h('i', { class: i < this.run!.at ? 'was' : i === this.run!.at ? 'is' : '' }))), !last && iconBtn('close', 'Skip the tour', () => this.finish())), h('h2', null, s.title), h('p', null, s.text), h('div', { class: 'btns' }, s.button ? btn(s.button, () => { if (last) this.finish(); else { this.run!.next(this.moved); this.run!.check(this.app.overlay(), this.app.dockOpen(), this.moved); this.draw(); } }, { kind: last ? 'main' : 'plain' }) : null, !last && btn('Skip this step', () => { this.run!.next(this.moved); this.draw(); }, { kind: 'quiet' })));
    this.el.hidden = false; this.light(s.target);
  }
  update() {
    if (!this.run) return; const c = this.app.game.view.center();
    if (Math.abs(c.x - this.from.x) + Math.abs(c.y - this.from.y) > 2 || c.rot !== this.from.rot || Math.abs(c.zoom - this.from.zoom) > 0.5) { this.moved++; this.from = { ...c }; }
    if (this.run.check(this.app.overlay(), this.app.dockOpen(), this.moved)) { this.app.sfx('good'); this.draw(); }
  }
}
