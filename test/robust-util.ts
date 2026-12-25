// Shared by the robustness tests: a strict audit of a running game, and a generator of commands that range from sensible to absurd.
import { derive, type DerivedCore } from '../src/sim/derive.ts';
import { scanRegions } from '../src/sim/exhibits.ts';
import { BARRIER_IDS, BUILDING_IDS, DIGS, EDGING_IDS, PATH_IDS, PROP_IDS, RELIC_IDS, RESEARCH, SPECIES, SPECIES_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { PAINT_IDS, SCHEME_IDS, paintable } from '../src/content/paints.ts';
import { isSign } from '../src/sim/signs.ts';
import { edgeTiles, hEdge, vEdge } from '../src/core/grid.ts';
import type { Command, PaintId, Sim, StaffRole } from '../src/core/types.ts';
import { dice } from './core-util.ts';

export type Dice = ReturnType<typeof dice>;

/** Something that only changes how the zoo looks: paint, zoo colors, a stained fence, words on a sign, a border. */
export function lookCommand(s: Sim, r: Dice): Command {
  const st = s.state, can = <T>(l: readonly T[]) => r.of(l), coat = (): PaintId | 'own' | null => (r.next() < 0.2 ? null : r.next() < 0.2 ? 'own' : can(PAINT_IDS)), signs = st.buildings.filter(b => isSign(b.def)), wearing = st.buildings.filter(b => paintable(b.def)), roll = r.int(5);
  if (roll === 0 && wearing.length) return { type: 'paint', building: can(wearing).id, coat: [coat(), coat()] };
  if (roll === 1 && st.exhibits.length) return { type: 'stain', exhibit: can(st.exhibits).id, stain: r.next() < 0.15 ? null : can(PAINT_IDS) };
  if (roll === 2 && signs.length) return { type: 'signWords', building: can(signs).id, words: can(['', 'Shh! Cubs asleep', 'Pandas & Co. \u{1F43C}', 'By the sea']) };
  if (roll === 3) return { type: 'zooColors', colors: r.next() < 0.2 ? null : r.next() < 0.5 ? can(SCHEME_IDS) : [can(PAINT_IDS), can(PAINT_IDS)] };
  const { path } = st.world, tiles: number[] = []; for (let t = r.int(path.length), n = 0; n < path.length && tiles.length < 9; n++, t = (t + 1) % path.length) if (path[t]) tiles.push(t);
  return { type: 'path', tiles, path: tiles.length ? PATH_IDS[path[tiles[0]] - 1] : 'brick', edging: r.next() < 0.15 ? null : can(EDGING_IDS) };
}
/** Path of the first number in a plain value that is not finite, or ''. */
export function badNumber(v: unknown, at = 'state', depth = 0): string {
  if (typeof v === 'number') return Number.isFinite(v) ? '' : `${at} is ${v}`;
  if (!v || typeof v !== 'object' || ArrayBuffer.isView(v) || depth > 9) return '';
  for (const [k, x] of Object.entries(v)) { const bad = badNumber(x, `${at}.${k}`, depth + 1); if (bad) return bad; }
  return '';
}
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { if (a.length !== b.length) return -2; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i; return -1; };

/** Everything that has to hold between any two commands or ticks. Returns what is wrong. */
export function audit(s: Sim): string[] {
  const { state: st } = s, d = s.d as DerivedCore, w = st.world, out: string[] = [], n = badNumber(st), tile = (p: { x: number; y: number }) => Math.floor(p.y) * w.w + Math.floor(p.x);
  if (n) out.push(n);
  for (const key of ['props', 'buildings', 'exhibits', 'animals', 'guests', 'staff', 'messages'] as const) {
    const ids = new Set<number>();
    for (const o of st[key]) { if (!Number.isInteger(o.id) || o.id < 1 || o.id >= st.nextId) out.push(`${key} id ${o.id} of ${st.nextId}`); if (ids.has(o.id)) out.push(`${key} id ${o.id} twice`); ids.add(o.id); }
  }
  for (const key of ['props', 'animals', 'guests', 'staff'] as const) for (const o of st[key]) if (!(o.x >= 0 && o.y >= 0 && o.x < w.w && o.y < w.h)) out.push(`${key} ${o.id} is off the map at ${o.x},${o.y}`);
  for (let e = 0; e < w.barrier.length; e++) if (w.barrierCond[e] > 100 || w.barrier[e] > BARRIER_IDS.length) out.push(`edge ${e} holds ${w.barrier[e]}/${w.barrierCond[e]}`);

  // Exhibits are exactly the enclosures on the ground.
  const scan = scanRegions(w);
  if (scan.regions.length !== st.exhibits.length) out.push(`${scan.regions.length} enclosures, ${st.exhibits.length} exhibits`);
  for (const e of st.exhibits) {
    const r = scan.regions[scan.label[e.tiles[0]]];
    if (!r || same(r.tiles, e.tiles) !== -1) out.push(`${e.name} is not the enclosure it stands on`);
    else if (r.tank !== e.tank) out.push(`${e.name} tank is ${e.tank}`);
    const [a, b] = e.gate < 0 ? [-1, -1] : edgeTiles(w, e.gate), ina = a >= 0 && d.exhibitAt[a] === e.id, inb = b >= 0 && d.exhibitAt[b] === e.id;
    if (ina === inb) out.push(`${e.name} has its gate at ${e.gate}`);
    if (d.exhibitAt[e.foodAt] !== e.id) out.push(`${e.name} is fed at ${e.foodAt}`);
    if (e.food < 0 || e.dirt < 0 || e.dirt > 100 || e.waterQuality < 0 || e.waterQuality > 100) out.push(`${e.name} food ${e.food} dirt ${e.dirt} water ${e.waterQuality}`);
  }
  for (const a of st.animals) {
    const here = d.exhibitAt[tile(a)];
    if (a.exhibit ? here !== a.exhibit || a.escaped : here !== 0 || !a.escaped) out.push(`${a.name} the ${a.species} lives in ${a.exhibit}, stands in ${here}, escaped ${a.escaped}`);
    for (const k of ['hunger', 'energy', 'composure', 'social', 'stimulation', 'health', 'happiness', 'suitability', 'exposure'] as const) if (a[k] < 0 || a[k] > 100) out.push(`${a.name} ${k} ${a[k]}`);
  }
  for (const p of st.staff) for (const id of p.assigned) if (!d.byId.exhibit(id)) out.push(`${p.name} is assigned to ${id}, which is gone`);

  for (const r of st.ruins ?? []) if (d.byId.exhibit(r.exhibit.id)) out.push(`${r.exhibit.name} is remembered as gone and stands`);
  for (const f of st.fallen ?? []) if (w.barrier[f.edge]) out.push(`section ${f.edge} is down as fallen and stands`);
  const fresh = derive(st);
  for (const k of ['exhibitAt', 'buildingAt', 'cover', 'tall', 'appeal', 'smooth'] as const) { const i = same(d[k], fresh[k]); if (i !== -1) out.push(`derived ${k} differs at ${i}: ${d[k][i]}, should be ${fresh[k][i]}`); }
  const plants = (m: DerivedCore['propsAt']) => [...m].sort((a, b) => a[0] - b[0]).map(([t, l]) => `${t}:${l.map(p => p.id).join()}`).join(' ');
  if (plants(d.propsAt) !== plants(fresh.propsAt)) out.push('derived propsAt differs');
  return out;
}
/** Money the ledgers, this month's and the filed ones, do not explain. Constant for ever. */
export function unexplained(s: Sim): number {
  const st = s.state, filed = st.history.reduce((n, m) => n + Object.values(m.ledger).reduce((a, b) => a + b, 0), 0);
  return Math.round((st.money - filed - Object.values(st.ledger).reduce((a, b) => a + b, 0)) * 100) / 100;
}

const ROLES: StaffRole[] = ['keeper', 'aquarist', 'vet', 'groundskeeper', 'educator'];
const ODD = [NaN, Infinity, -Infinity, -1, 0, 1e9, 2 ** 31, 1e300, 0.5, -0.0001];
const NAMES = ['', '   ', 'Duchess', '<img src=x onerror=alert(1)>', '~0', '~~', '__proto__', 'constructor', 'a'.repeat(500), '\u0000\n\t'];
/** One command. About one in six has something wrong with it. */
export function anyCommand(s: Sim, r: Dice): Command {
  const st = s.state, w = st.world, wrong = r.next() < 0.17, odd = () => r.of(ODD);
  const X = () => 1 + r.int(w.w - 2), Y = () => 1 + r.int(w.h - 2), id = (l: { id: number }[]) => (wrong && r.next() < 0.5 ? r.of([...ODD, 7]) : l.length ? r.of(l).id : 1);
  const bogus = (l: readonly string[]) => (wrong && r.next() < 0.4 ? r.of(['', 'unicorn', 'constructor', '__proto__', 'toString']) : r.of(l)) as never;
  const box = () => { const x = X(), y = Y(), bw = 1 + r.int(7), bh = 1 + r.int(7), t: number[] = []; for (let j = y; j < Math.min(w.h, y + bh); j++) for (let i = x; i < Math.min(w.w, x + bw); i++) t.push(j * w.w + i); if (wrong) t.push(odd(), t[0], t[0]); return t; };
  const run = () => { let x = X(), y = Y(); const t: number[] = [], across = r.next() < 0.5; for (let i = 0; i < 3 + r.int(14) && x < w.w && y < w.h; i++) { t.push(y * w.w + x); if (across) x++; else y++; } return t; };
  const ring = () => {
    const x = 1 + r.int(w.w - 9), y = 1 + r.int(w.h - 9), bw = 1 + r.int(8), bh = 1 + r.int(8), e: number[] = [];
    for (let i = x; i < x + bw; i++) e.push(hEdge(w, i, y), hEdge(w, i, y + bh));
    for (let j = y; j < y + bh; j++) e.push(vEdge(w, x, j), vEdge(w, x + bw, j));
    return r.next() < 0.25 ? e.filter(() => r.next() < 0.8) : wrong ? [...e, odd(), e[0]] : e;
  };
  const spot = () => { const e = st.exhibits.length && r.next() < 0.85 ? r.of(r.of(st.exhibits).tiles) : Y() * w.w + X(); return wrong && r.next() < 0.5 ? { x: odd(), y: odd() } : { x: (e % w.w) + r.next(), y: Math.floor(e / w.w) + r.next() }; };
  const roll = r.int(100);
  if (roll < 15) return { type: 'barrier', edges: ring(), barrier: r.next() < 0.3 ? 'tank_glass' : r.next() < 0.18 ? null : bogus(BARRIER_IDS) };
  if (roll < 20) return { type: 'terrain', tiles: box(), terrain: r.next() < 0.3 ? r.of(['fresh', 'salt']) : bogus(TERRAIN_IDS) };
  if (roll < 25) return { type: 'sculpt', tiles: box(), op: wrong ? bogus(['raise', 'lower', 'level']) : r.of(['raise', 'lower', 'level']), level: r.next() < 0.5 ? undefined : wrong ? odd() : r.int(9) };
  if (roll < 32) return { type: 'path', tiles: run(), path: r.next() < 0.15 ? null : bogus(PATH_IDS) };
  if (roll < 38) { const items = Array.from({ length: 1 + r.int(20) }, () => ({ def: r.next() < 0.03 ? r.of(RELIC_IDS) as never : bogus(PROP_IDS), ...spot() })); return { type: 'prop', items }; }
  if (roll < 46) { const p = spot(); return { type: 'building', def: bogus(BUILDING_IDS), x: wrong ? p.x : Math.floor(p.x), y: wrong ? p.y : Math.floor(p.y), rot: (wrong ? odd() : r.int(4)) as 0 }; }
  if (roll < 51) return { type: 'bulldoze', tiles: box(), what: r.of([undefined, 'all', 'props', 'buildings', 'paths']) };
  if (roll < 53) return { type: 'removeBuilding', id: id(st.buildings) };
  if (roll < 55) return { type: 'moveGate', exhibit: id(st.exhibits), edge: wrong ? odd() : r.int(w.barrier.length) };
  if (roll < 67) { const e = st.exhibits.length ? r.of(st.exhibits) : null, water = e?.tank, fit = SPECIES_IDS.filter(x => (SPECIES[x].water === 'aquatic') === !!water); return { type: 'buyAnimal', species: wrong ? bogus(SPECIES_IDS) : r.of(fit), sex: wrong ? bogus(['m', 'f']) : r.of(['m', 'f']), ...(e && !wrong ? { x: (e.tiles[r.int(e.tiles.length)] % w.w) + r.next(), y: Math.floor(e.tiles[r.int(e.tiles.length)] / w.w) + r.next() } : spot()) }; }
  if (roll < 71) return { type: 'moveAnimal', id: id(st.animals), ...spot() };
  if (roll < 73) return { type: 'transferAnimal', id: id(st.animals) };
  if (roll < 76) return st.staff.length > 14 ? { type: 'fire', id: id(st.staff) } : { type: 'hire', role: bogus(ROLES), x: wrong ? odd() : X(), y: wrong ? odd() : Y() };
  if (roll < 77) return { type: 'fire', id: id(st.staff) };
  if (roll < 80) return { type: 'assign', staff: id(st.staff), exhibits: Array.from({ length: r.int(5) }, () => id(st.exhibits)) };
  if (roll < 82) return { type: 'moveStaff', id: id(st.staff), ...spot() };
  if (roll < 85) return { type: 'rename', ref: r.next() < 0.2 ? 'zoo' : { type: r.of(['animal', 'exhibit', 'building', 'guest', 'staff']), id: id(r.of([st.animals, st.exhibits, st.staff, st.guests])) }, name: r.of(NAMES) };
  if (roll < 86) return { type: 'setAdmission', price: wrong ? odd() : r.next() * 6 };
  if (roll < 88) return { type: 'setPrice', building: id(st.buildings), price: wrong ? odd() : r.next() * 3 };
  if (roll < 90) return { type: 'setOpen', building: id(st.buildings), open: r.next() < 0.7 };
  if (roll < 91) return { type: 'setSalinity', exhibit: id(st.exhibits), salinity: wrong ? bogus(['fresh', 'salt']) : r.of(['fresh', 'salt']) };
  if (roll < 92) return { type: 'setMarketing', level: (wrong ? odd() : r.int(4)) as 0 };
  if (roll < 93) return { type: 'setResearchBudget', level: (wrong ? odd() : r.int(4)) as 0 };
  if (roll < 95) return { type: 'research', node: r.next() < 0.1 ? null : bogus(RESEARCH.map(n => n.id)) };
  if (roll < 97) return { type: 'expedition', site: bogus(DIGS.map(q => q.id)) };
  if (roll < 98) return { type: 'answerLetter', id: id(st.letters ?? []), accept: r.next() < 0.8 };
  if (roll < 99) return { type: 'loan', amount: wrong ? odd() : (r.next() - 0.5) * 9000 };
  return { type: 'continue' };
}
