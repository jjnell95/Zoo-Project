// Pieces used by more than one panel.
import { h, Binds, type Child } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { mark, num, plural, money } from './text.ts';
import type { App, Category } from './app.ts';
import type { Animal, Building, Exhibit, Ref, Sim, SpeciesDef, SpeciesId, Staff, Suitability } from '../core/types.ts';
import { SPECIES, BUILDINGS } from '../content/index.ts';
import { frontTile, idx, inside } from '../core/grid.ts';

export interface BtnOpts { icon?: IconId; kind?: 'main' | 'plain' | 'quiet' | 'warn'; title?: string; cls?: string }
export const btn = (text: Child, onclick: (e: MouseEvent) => void, o: BtnOpts = {}) =>
  h('button', { class: `btn btn-${o.kind ?? 'plain'} ${o.cls ?? ''}`, title: o.title, onclick }, o.icon && icon(o.icon), text != null && text !== '' && h('span', null, text));
export const iconBtn = (id: IconId, label: string, onclick: (e: MouseEvent) => void, cls = '') => h('button', { class: `ib ${cls}`, title: label, 'aria-label': label, onclick }, icon(id));

/** Label, reading and a slant-cut bar. `good` false flips the colours for things that are bad when high. */
export function meter(b: Binds, label: string, get: () => number, o: { word?: () => string; ic?: IconId; low?: boolean; cls?: string } = {}): HTMLElement {
  const bar = h('i'), box = h('div', { class: `meter ${o.cls ?? ''}` },
    h('span', { class: 'meter-l' }, o.ic && icon(o.ic), label), b.text(h('span', { class: 'meter-v' }), o.word ?? (() => num(get()))), h('span', { class: 'bar', 'aria-hidden': 'true' }, bar));
  b.css(bar, 'width', () => `${Math.max(0, Math.min(100, Math.round(get())))}%`);
  b.attr(bar, 'class', () => 'm-' + mark(o.low ? 100 - get() : get()));
  return box;
}
export const row = (b: Binds, label: Child, get: () => string, cls = '') => h('div', { class: `kv ${cls}` }, h('span', null, label), b.text(h('b'), get));
export const section = (title: Child, ...kids: Child[]) => h('section', { class: 'sec' }, title && h('h3', null, title), ...kids);

export function stepper(b: Binds, label: string, get: () => string, dec: () => void, inc: () => void): HTMLElement {
  return h('div', { class: 'stepper', role: 'group', 'aria-label': label }, iconBtn('minus', `Lower ${label.toLowerCase()}`, () => { dec(); b.update(); }), b.text(h('output'), get), iconBtn('plus', `Raise ${label.toLowerCase()}`, () => { inc(); b.update(); }));
}

/** Tab strip plus a body that is built when first shown. */
export function tabs(b: Binds, label: string, defs: { id: string; name: string; make: (b: Binds) => Child }[], get: () => string, set: (id: string) => void, cls = ''): HTMLElement {
  const strip = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label });
  defs.forEach((d, i) => {
    const t = h('button', { role: 'tab', onclick: () => { set(d.id); b.update(); }, onkeydown: (e: KeyboardEvent) => {
      const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return; e.preventDefault(); e.stopPropagation();
      const j = (i + n + defs.length) % defs.length; set(defs[j].id); b.update(); (strip.children[j] as HTMLElement).focus(); } }, d.name);
    b.attr(t, 'aria-selected', () => String(get() === d.id)); b.attr(t, 'tabindex', () => get() === d.id ? '0' : '-1'); strip.appendChild(t);
  });
  const body = b.swap(h('div', { class: 'tab-body', role: 'tabpanel' }), get, bb => defs.find(d => d.id === get())?.make(bb));
  return h('div', { class: `tabbed ${cls}` }, strip, body);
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

/** Which part of the catalogue answers a complaint. */
export const REMEDY: Partial<Record<Suitability['parts'][number]['key'], Category>> = { terrain: 'ground', relief: 'ground', water: 'ground', foliage: 'plants', rocks: 'plants', shelter: 'buildings', enrichment: 'buildings', social: 'animals', space: 'barriers' };
/** The same for what is said about a nervous animal: whatever the sentence tells the player to put up or take away. */
export const remedies = (advice: string): Category[] => ([[/\bplant\b/i, 'plants'], [/hedge|stockade|screen/i, 'barriers'], [/hide box|blind/i, 'buildings'], [/move the path/i, 'clear']] as const).filter(([r]) => r.test(advice)).map(([, c]) => c).slice(0, 2);

/** Can visitors get to the front of it? True for anything that needs no path. */
export function frontOpen(sim: Sim, b: Building): boolean {
  const d = BUILDINGS[b.def], w = sim.state.world; if (!d.needsPath) return true;
  const f = frontTile(d, b.x, b.y, b.rot); return inside(w, f.x, f.y) && w.path[idx(w, f.x, f.y)] > 0;
}
export function headcount(animals: readonly Animal[]): { species: SpeciesId; animals: Animal[] }[] {
  const m = new Map<SpeciesId, Animal[]>(); for (const a of animals) { const l = m.get(a.species); if (l) l.push(a); else m.set(a.species, [a]); }
  return [...m].map(([species, list]) => ({ species, animals: list }));
}
/** Who looks after this exhibit: assigned by name, or roaming. */
export function carers(sim: Sim, ex: Exhibit): { named: Staff[]; roaming: Staff[] } {
  const role = ex.tank ? 'aquarist' : 'keeper', all = sim.state.staff.filter(s => s.role === role);
  return { named: sim.state.staff.filter(s => s.assigned.includes(ex.id)), roaming: all.filter(s => !s.assigned.length) };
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
