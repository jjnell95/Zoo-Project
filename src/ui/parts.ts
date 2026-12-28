// Pieces used by more than one panel.
import { h, Binds, type Child } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { mark, num, plural, money } from './text.ts';
import { api, type Tip } from './simapi.ts';
import type { App, Category, Client } from './app.ts';
import { allItems } from './catalogue.ts';
import type { Animal, Building, Exhibit, GuestGroup, Ref, Sim, SpeciesDef, SpeciesId, Staff, Suitability } from '../core/types.ts';
import { SPECIES, BUILDINGS } from '../content/index.ts';
import { frontTile, idx, inside } from '../core/grid.ts';
import { exhibitSpecies, plannedSpecies } from '../sim/adoption.ts';
import { carersOf, type Readiness } from '../sim/readiness.ts';
import { helpFor, JOB } from '../sim/staff-jobs.ts';

export interface BtnOpts { icon?: IconId; kind?: 'main' | 'plain' | 'quiet' | 'warn'; title?: string; cls?: string }
export const btn = (text: Child, onclick: (e: MouseEvent) => void, o: BtnOpts = {}) =>
  h('button', { class: `btn btn-${o.kind ?? 'plain'} ${o.cls ?? ''}`, title: o.title, onclick }, o.icon && icon(o.icon), text != null && text !== '' && h('span', null, text));
export const iconBtn = (id: IconId, label: string, onclick: (e: MouseEvent) => void, cls = '') => h('button', { class: `ib ${cls}`, title: label, 'aria-label': label, onclick }, icon(id));

/** The bar itself: green, then yellow, then red. */
export function gauge(b: Binds, get: () => number, cls = ''): HTMLElement {
  const fillIn = h('i'), box = h('span', { class: `gauge ${cls}`, 'aria-hidden': 'true' }, fillIn);
  b.css(fillIn, 'width', () => `${Math.max(0, Math.min(100, Math.round(get())))}%`); b.attr(fillIn, 'class', () => 'm-' + mark(get())); return box;
}
/** Keep an exact reading beside the bar so touch users can see it too. */
export function meter(b: Binds, label: string, get: () => number, o: { word?: () => string; cls?: string } = {}): HTMLElement {
  const box = h('div', { class: `meter has-word ${o.cls ?? ''}`, role: 'img' }, h('span', { class: 'meter-l' }, label), gauge(b, get), b.text(h('span', { class: 'meter-v' }), o.word ?? (() => num(get()))));
  b.attr(box, 'title', () => `${label}: ${num(get())} out of 100`); b.attr(box, 'aria-label', () => `${label}: ${o.word ? `${o.word()}, ` : ''}${num(get())} out of 100`); return box;
}
export const row = (b: Binds, label: Child, get: () => string, cls = '') => h('div', { class: `kv ${cls}` }, h('span', null, label), b.text(h('b'), get));
export const section = (title: Child, ...kids: Child[]) => h('section', { class: 'sec' }, title && h('h3', null, title), ...kids);
/** Five stars, filled in halves. */
export function stars(b: Binds, get: () => number): HTMLElement {
  const box = h('span', { class: 'stars', role: 'img' }, [0, 1, 2, 3, 4].map(i => { const x = h('i', null, icon('star', 'st-back'), icon('star', 'st-full'), icon('halfstar', 'st-half')); b.attr(x, 'class', () => { const v = Math.round(get() * 2) / 2 - i; return v >= 1 ? 'full' : v >= 0.5 ? 'half' : ''; }); return x; }));
  b.attr(box, 'aria-label', () => `${Math.round(get() * 2) / 2} out of 5 stars`); b.attr(box, 'title', () => `${Math.round(get() * 2) / 2} out of 5 stars`); return box;
}

export function stepper(b: Binds, label: string, get: () => string, dec: () => void, inc: () => void): HTMLElement {
  return h('div', { class: 'stepper', role: 'group', 'aria-label': label }, iconBtn('minus', `Lower ${label.toLowerCase()}`, () => { dec(); b.update(); }, 'sm'), b.text(h('output'), get), iconBtn('plus', `Raise ${label.toLowerCase()}`, () => { inc(); b.update(); }, 'sm'));
}

/** The buttons of a tab strip. Arrow keys go from one to the next. `more` adds attributes to each. */
export function tabStrip(defs: { id: string; name: Child }[], get: () => string, set: (id: string) => void, more?: (id: string) => Record<string, string>): HTMLElement[] {
  const all: HTMLElement[] = defs.map((d, i) => h('button', { role: 'tab', class: 'tab', 'aria-selected': String(get() === d.id), tabindex: get() === d.id ? '0' : '-1', ...more?.(d.id), onclick: () => set(d.id), onkeydown: (e: KeyboardEvent) => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return; e.preventDefault(); e.stopPropagation(); const to = defs[(i + n + defs.length) % defs.length].id, box = all[i].parentElement; set(to); box?.querySelector<HTMLElement>('[aria-selected=true]')?.focus(); } }, d.name)); return all;
}
/** Tab strip plus a body that is built when first shown. */
export function tabs(b: Binds, label: string, defs: { id: string; name: Child; make: (b: Binds) => Child }[], get: () => string, set: (id: string) => void, cls = ''): HTMLElement[] {
  const strip = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label }), kids = tabStrip(defs, get, id => { set(id); b.update(); }); strip.append(...kids);
  kids.forEach((t, i) => { b.attr(t, 'aria-selected', () => String(get() === defs[i].id)); b.attr(t, 'tabindex', () => get() === defs[i].id ? '0' : '-1'); });
  return [strip, b.swap(h('div', { class: `paper tab-body ${cls}`, role: 'tabpanel' }), get, bb => defs.find(d => d.id === get())?.make(bb))];
}

export const refLink = (app: App, ref: () => Ref, kids: Child, cls = '') => h('button', { class: `ref ${cls}`, onclick: () => app.show(ref()) }, kids);

/* ---- readings of the zoo that several panels need ---- */
export const speciesOf = (id: SpeciesId): SpeciesDef | undefined => SPECIES[id];
export const speciesName = (id: SpeciesId, n = 1) => { const s = speciesOf(id); return s ? (n === 1 ? s.name : s.plural) : id; };

/** The part costing the most points, or null when nothing is below 75. */
export function topComplaint(s: Suitability): Suitability['parts'][number] | null {
  let best: Suitability['parts'][number] | null = null, worst = 0;
  for (const p of s.parts) { const lost = (100 - p.score) * p.weight; if (p.advice && p.score < 75 && lost > worst) { worst = lost; best = p; } }
  return best;
}

/** One thing the zookeeper would do next, and the tab of the catalog that has the cure. */
/** `assign` is set when the cure is to give this exhibit one of the staff there are, on the exhibit's Staff tab. `fits` are the animals an empty exhibit would suit. */
export interface Advice { text: string; cat?: Category; item?: string; key: Tip['key']; assign?: boolean; fits?: SpeciesId[] }
const CURES: Partial<Record<Tip['key'], Category>> = { view: 'paths', terrain: 'ground', water: 'ground', foliage: 'plants', rocks: 'rocks', relief: 'height', space: 'barriers', shelter: 'shelters', climate: 'shelters', enrichment: 'toys', food: 'staff', health: 'staff', dirt: 'staff', calm: 'plants', fence: 'barriers', empty: 'animals' };
/** The first thing on that shelf the sentence speaks of, so that the picture beside it shows what is meant. */
function named(cat: Category, text: string): string | undefined {
  const t = text.toLowerCase(); let best: string | undefined, at = Infinity;
  for (const i of allItems()) { if (i.cat !== cat) continue; const k = t.indexOf(i.name.toLowerCase()); if (k >= 0 && k < at) { at = k; best = i.key; } } return best;
}
function plain(t: Tip, tank: boolean): Advice {
  const cat = t.key === 'empty' && tank ? 'ocean' : t.key === 'social' && t.species ? catOf(SPECIES[t.species]) : CURES[t.key], a: Advice = { text: t.text, key: t.key };
  // The sim says which cure it means. The words are never read for it.
  if (t.cure === 'hire') return { ...a, cat: 'staff', item: 'h:' + (t.role ?? (tank ? 'aquarist' : 'keeper')) };
  if (t.cure === 'assign') return { ...a, assign: true };
  if (t.cure === 'open') return a;       // nothing to buy
  if (t.cure === 'filter') return { ...a, cat: 'buildings', item: 'u:filtration_plant' };
  if (cat === 'staff') return a;
  if (t.fits?.length) return { ...a, cat: catOf(SPECIES[t.fits[0]]), item: 'a:' + t.fits[0], fits: t.fits };
  // The only fence a warning names is the one that failed, so open the whole shelf with the fences that hold marked.
  if (t.key === 'fence' || t.key === 'space' || t.key === 'view') return { ...a, cat };
  return t.key === 'empty' || !((t.key === 'terrain' && !t.species) || (t.key === 'water' && tank) || /\b(Take|Move|Clear|Separate)\b/.test(t.text)) ? { ...a, cat, item: t.key === 'social' && t.species ? 'a:' + t.species : cat && named(cat, t.text) } : a;   // no use offering more of something there is too much of
}
/** What the zookeeper would do next for one animal, the most useful thing first. Always at least one sentence. */
export const adviceFor = (sim: Sim, a: Animal): Advice[] => api.tips(sim, { type: 'animal', id: a.id }).map(t => plain(t, !!sim.d.byId.exhibit(a.exhibit)?.tank));
/** The same for everybody in an exhibit. */
export const adviceIn = (sim: Sim, exhibit: number): Advice[] => api.tips(sim, { type: 'exhibit', id: exhibit }).map(t => plain(t, !!sim.d.byId.exhibit(exhibit)?.tank));
/** The cure for a row of the list of what an exhibit still needs: the same buttons the advice has. */
export const adviceOf = (t: Tip, tank: boolean): Advice => plain(t, tank);

/* ---- is this exhibit ready for animals? ---- */
/** Which animal the player means to keep in an exhibit nobody lives in yet. The exhibit remembers it, in a save as well. */
export function planOf(sim: Sim, exhibit: number): SpeciesId | undefined {
  const e = sim.d.byId.exhibit(exhibit);
  return e && (e.intended ?? plannedSpecies(e)[0]);
}
export function catalogClient(sim: Sim, exhibit: number): Client | null {
  const e = sim.d.byId.exhibit(exhibit);
  if (!e) return null;
  const species = exhibitSpecies(e, sim.d.animalsIn(exhibit));
  return species.length ? { species, exhibit } : null;
}
export const planFor = (sim: Sim, exhibit: number, species: SpeciesId | null): void => { sim.apply({ type: 'planFor', exhibit, species }); };
const READY_EVERY = 12;                 // ticks a reading stays good while nothing is built, hired or adopted
const readings = new WeakMap<Sim, Map<number, { key: string; r: Readiness | null }>>();
/** The list for one exhibit and whoever is planned for it. Asked for by every row of a list five times a second, so a reading is kept until something changes. */
export function readyFor(sim: Sim, exhibit: number, residents = sim.d.animalsIn(exhibit).length): Readiness | null {
  let m = readings.get(sim); if (!m) readings.set(sim, m = new Map());
  const d = sim.d.versions, st = sim.state, plan = planOf(sim, exhibit) ?? '';
  // Opening a filter, changing salt water or renaming a carer need not
  // touch a map version. Successful commands and undo advance edits even
  // while paused. Tick-driven changes still use the short refresh window.
  const key = `${sim.edits} ${Math.floor(st.tick / READY_EVERY)} ${d.terrain} ${d.paths} ${d.barriers} ${d.props} ${d.buildings} ${d.exhibits} ${st.animals.length} ${residents} ${plan} ${st.staff.length}`;
  const was = m.get(exhibit); if (was?.key === key) return was.r;
  const r = api.readiness(sim, exhibit, plan || undefined); m.set(exhibit, { key, r }); return r;
}
/** The picture of a party of guests: whoever is first among them. */
export const guestFace = (g: GuestGroup | undefined) => (g?.members[0] ? `guest:${g.members[0].kind}:${g.members[0].look}:${g.id}` : 'guest');
export const catOf = (s: SpeciesDef): Category => s.group === 'marine' ? 'ocean' : s.group === 'prehistoric' ? 'dinos' : 'animals';

/** Can guests get to the front of it? True for anything that needs no path. */
export function frontOpen(sim: Sim, b: Building): boolean {
  const d = BUILDINGS[b.def], w = sim.state.world; if (!d.needsPath) return true;
  const f = frontTile(d, b.x, b.y, b.rot); return inside(w, f.x, f.y) && w.path[idx(w, f.x, f.y)] > 0;
}
export function headcount(animals: readonly Animal[]): { species: SpeciesId; animals: Animal[] }[] {
  const m = new Map<SpeciesId, Animal[]>(); for (const a of animals) { const l = m.get(a.species); if (l) l.push(a); else m.set(a.species, [a]); }
  return [...m].map(([species, list]) => ({ species, animals: list }));
}
/** A fractional meal still feeds an animal until only an inedible trace remains. */
export function mealsLeft(e: Exhibit, compact = false): string {
  if (e.food <= .05) return compact ? 'Empty' : 'No meals left';
  const count = e.food.toFixed(1);
  return count + (count === '1.0' ? ' meal left' : ' meals left');
}

/** Keep the live inspector short. Its alarm already gives hiring and assignment actions. */
export function careProgress(sim: Sim, e: Exhibit, need: 'feed' | 'clean', compact = false): string {
  const h = helpFor(sim, need, e.id), role = JOB[h.role];
  const name = compact ? h.who?.name.split(' ')[0] : h.who?.name;
  switch (h.state) {
    case 'none': return compact ? '' : `Hire a ${role} to look after this exhibit.`;
    case 'unassigned': return compact ? '' : `Assign a ${role} on the exhibit’s Staff tab.`;
    case 'blocked': return `${name} cannot reach the exhibit`;
    case 'busy': return compact ? 'Waiting for staff' : `Waiting for a ${role}`;
    case 'soon': return `${name} will ${need === 'feed' ? 'bring food' : 'clean'} soon`;
    case 'coming': return `${name} is on the way${compact ? '' : need === 'feed' ? ' with food' : ' to clean'}`;
    case 'working': return `${name} is ${need === 'feed' ? 'feeding' : 'cleaning'} now`;
    default: return '';
  }
}

/** Who feeds and cleans here: zookeepers, or marine biologists for a tank, assigned by name or roaming. `hired` counts everybody with that job, wherever they work. */
export function carers(sim: Sim, ex: Exhibit): { named: Staff[]; roaming: Staff[]; hired: number } {
  const c = carersOf(sim, ex.id);
  return { named: c.named, roaming: c.mine.filter(s => !s.assigned.length), hired: c.hired };
}
export const exhibitSize = (ex: Exhibit) => plural(ex.tiles.length, 'tile');
export function centreOf(sim: Sim, ex: Exhibit): { x: number; y: number } {
  const w = sim.state.world.w; let x = 0, y = 0; for (const t of ex.tiles) { x += t % w; y += (t / w) | 0; }
  return ex.tiles.length ? { x: x / ex.tiles.length + 0.5, y: y / ex.tiles.length + 0.5 } : { x: 0, y: 0 };
}
export function refPoint(sim: Sim, r: Ref): { x: number; y: number } | null {
  if (r.type === 'exhibit') { const e = sim.d.byId.exhibit(r.id); return e ? centreOf(sim, e) : null; }
  if (r.type === 'building') { const b = sim.d.byId.building(r.id); if (!b) return null; const d = BUILDINGS[b.def], odd = b.rot % 2; return { x: b.x + (odd ? d.d : d.w) / 2, y: b.y + (odd ? d.w : d.d) / 2 }; }
  const p = r.type === 'animal' ? sim.d.byId.animal(r.id) : r.type === 'guest' ? sim.d.byId.group(r.id) : sim.d.byId.staff(r.id);
  return p ? { x: p.x, y: p.y } : null;
}
export const afford = (sim: Sim, cost: number) => sim.state.freeBuild || sim.state.money >= cost;
export const loanLine = (sim: Sim) => `${money(sim.state.loan)} owed of ${money(sim.state.loanLimit)}`;
