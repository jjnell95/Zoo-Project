// What the game says about seeing into an exhibit has to be one story: the Guests row of the readiness list, the line on the Guests tab, the Views layer, and what parties write down after they have stood there.
// Small zoos are drawn by lot, with every kind of fence, planting, buildings, lookouts open and shut, and paths that lead nowhere. LAYOUTS=400 npm test -- views-truth looks at more of them.
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnGroup } from '../src/sim/guests.ts';
import { shutLookout } from '../src/sim/paths.ts';
import { readiness, VIEW_SAYS } from '../src/sim/readiness.ts';
import { bestView, viewField, viewLine, viewsOf } from '../src/sim/views.ts';
import { footprint, idx } from '../src/core/grid.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS } from '../src/content/index.ts';
import type { BarrierId, Building, Exhibit, Sim, SpeciesId } from '../src/core/types.ts';
import { box, build, field, herd, must, pave, yard } from './fixture-people.ts';

const LAYOUTS = Number(process.env.LAYOUTS ?? 70), TICKS = 420;
const tanks = BARRIER_IDS.filter(b => BARRIERS[b].tank);
const land = BARRIER_IDS.filter(b => !BARRIERS[b].tank);
/** Numbers by lot, the same every time. */
const lot = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
interface Lot { s: Sim; e: Exhibit; deck?: Building; about: string }
function draw(n: number): Lot {
  const r = lot(n * 7919 + 1), of = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)], s = field(), { x, y } = s.state.entrance, W = s.state.world.w; s.state.admission = 0;
  const gap = of([0, 0, 0, 0, 1, 1, 2, 5]), w = 4 + Math.floor(r() * 5), h = 4 + Math.floor(r() * 5), ex = x + 1 + gap, ey = y - 18;
  // Keep every aquarium wall in the suite, regardless of its share of the catalog.
  const fixed = tanks[n-LAYOUTS];
  const fence: BarrierId = fixed ?? (r() < 0.5 ? of(['stockade', 'hedge', 'stone_wall'] as const) : of(land)), about = [`#${n}`, `${w}x${h}`, fence, `gap ${gap}`];
  pave(s, x, y - 23, 1, 24);
  const e = yard(s, ex, ey, w, h, fence, 'savanna');
  // One side in another fence, the one along the path or a different one.
  if (!fixed && r() < 0.3) { const b = of(['glass_wall', 'moat', 'hedge', 'stockade', 'bamboo_screen'] as const), side = r() < 0.5 ? 0 : 1, V = W * (s.state.world.h + 1), at = side ? ex + w : ex; must(s, { type: 'barrier', edges: Array.from({ length: h }, (_, j) => V + (ey + j) * (W + 1) + at), barrier: b }); about.push(`${b} on the ${side ? 'far' : 'near'} side`); }
  assert.equal(e.tank, !!fixed);
  const plant = e.tank ? 'kelp' : 'banana';
  if (r() < 0.35) { const deep = 1 + Math.floor(r() * w), long = r() < 0.5 ? h : 1 + Math.floor(r() * h); must(s, { type: 'prop', items: box(s, ex, ey, deep, long).flatMap(t => [0.25, 0.75].flatMap(a => [0.25, 0.75].map(b => ({ def: plant as 'kelp'|'banana', x: t % W + a, y: Math.floor(t / W) + b })))) }); about.push(`green ${deep}x${long}`); }
  if (gap > 1 && r() < 0.5) { for (let j = ey - 1; j < ey + h; j += 2) s.apply({ type: 'building', def: 'cafeteria', x: x + 1, y: j, rot: 1 }); about.push('shops between'); }
  let deck: Building | undefined;
  if (r() < 0.55) {
    // On the far side with a path of its own round the top.
    const def = of(['overlook_deck', 'viewing_blind'] as const), far = of([1, 1, 2, 3]), dx = ex + w + far - 1; const door = dx + footprint(BUILDINGS[def], 3)[0]; pave(s, x, ey - 5, door + 1 - x, 1); pave(s, door, ey - 5, 1, 8);
    const o = s.apply({ type: 'building', def, x: dx, y: ey + 1, rot: 3 }); if (o.ok) { deck = s.d.byId.building(o.created![0]); if (r() < 0.6) must(s, { type: 'setOpen', building: deck!.id, open: false }); about.push(`${def} ${deck!.open ? 'open' : 'closed'}, ${far} off`); }
  }
  if (r() < 0.25) { s.apply({ type: 'path', tiles: box(s, ex, ey + h, 2, 1), path: 'gravel' }); about.push('stray tiles'); }
  if (r() < 0.2) { const cut = y - 9 + Math.floor(r() * 5); must(s, { type: 'bulldoze', tiles: [idx(s.state.world, x, cut)], what: 'paths' }); about.push(`cut ${y - cut} from the gate`); }
  const who = e.tank ? 'clownfish' : of(['zebra', 'capybara', 'prairie_dog', 'elephant', 'giraffe', 'lion'] as SpeciesId[]); herd(s, who, ex + w / 2 - 0.5, ey + h / 2 - 0.5, 3); about.push(who);
  return { s, e, deck, about: about.join(', ') };
}
/** Everybody who stood at the fence for a while: how many made something out, and why the others did not. */
function stand(s: Sim, e: Exhibit, ticks = TICKS): { saw: number; why: Record<string, number> } {
  const done = new Set<string>(), out = { saw: 0, why: {} as Record<string, number> }, from = s.state.tick;
  for (let i = 0; i < ticks; i++) {
    if (i % 12 === 0 && i < ticks / 2 && s.state.guests.length < 40) spawnGroup(s);
    s.step(); if (i % 50 === 0) s.state.world.barrierCond.fill(100);      // nobody is there to mend the fence
    for (const g of s.state.guests) for (const [did, tick, id, , n, why] of g.visit?.day ?? []) {
      const k = `${g.id} ${did} ${tick} ${n}`; if (id !== e.id || tick <= from || done.has(k)) continue; done.add(k);
      if (did === 'saw') out.saw++; else if (did === 'nosee') out.why[why] = (out.why[why] ?? 0) + 1;
    }
  }
  return out;
}
const rowOf = (s: Sim, e: Exhibit) => readiness(s, e.id)!.rows.find(r => r.key === 'viewing')!;

test('the list, the Guests tab, the Views layer and the guests tell one story about every layout', () => {
  const met: Record<string, number> = {}, bad: string[] = []; let again = 0, gone = 0;
  for (let n = 0; n < LAYOUTS + tanks.length; n++) {
    const { s, e, deck, about } = draw(n), row = rowOf(s, e), line = viewLine(s, e.id), f = viewField(s, e.id), looks = viewsOf(s, e.id), best = bestView(s, e.id), blocked = /^(Plants are|A building is|The fence is)/.exec(line)?.[0];
    const kind = Object.entries(VIEW_SAYS).find(([, t]) => t === row.text)?.[0] ?? 'fair', no = (what: string) => bad.push(`${about}: ${what}. Row: ${row.text} Line: ${line}`); met[kind] = (met[kind] ?? 0) + 1;
    // The panel. A line about the best spot goes with a row that is done, and the row is glad only when nothing is in the way there.
    if (row.done !== !!line) no('the row and the line');
    if (row.done && !!blocked !== (kind === 'fair')) no('the row and the best spot');
    if (kind === 'ok' && f.why[best!.spot.tile] || kind === 'fair' && f.why[best!.spot.tile] !== (blocked === 'The fence is' ? 2 : 1)) no('the line and the layer');
    // The layer. Where the row says something blocks the view, the tiles by the fence say the same.
    if (kind === 'none' && looks.length && !looks.every(l => l.spot.quality <= 0.04)) no('nowhere to stand, and the layer shows places');
    if (['fence', 'plants', 'building'].includes(kind) && !looks.some(l => l.why === kind) && looks.some(l => l.why || l.q > 0.5)) no(`a wall that is not in the layer, best ${best!.q}`);
    if ((kind === 'shut') !== (!row.done && !!shutLookout(s, e.id))) no('the closed lookout');
    // The guests.
    let r = stand(s, e), lost = 0, told = ''; const tally = () => { lost = Object.values(r.why).reduce((a, b) => a + b, 0); told = JSON.stringify(r); }; tally();
    const odd = () => row.done ? !r.saw && !r.why.hiding && !r.why.far : r.saw > (kind === 'none' ? 0 : lost);
    // The list speaks of the place and guests of the moment, and a herd can keep to one corner all morning. So look again for longer before calling it a contradiction.
    if (odd()) { again++; r = stand(s, e, 1500); tally(); }
    if (s.d.byId.exhibit(e.id) !== e || !s.d.animalsIn(e.id).length) { gone++; continue; }      // some fences do not hold an elephant
    if (odd()) no(`${row.done ? 'they should see in' : 'most should see nothing'}, and ${told}`);
    // Where two things are in the way they may name the one and the list the other. But both have to be there.
    const real: Record<string, boolean> = { plants: /green/.test(about), building: /shops/.test(about), fence: BARRIER_IDS.some(id => about.includes(id) && BARRIERS[id].view <= 0.7) };
    for (const k in real) if (!real[k] && (kind === k || r.why[k])) no(`there is no such ${k}, ${told}`);
    // What the row asks for has to help.
    if (kind === 'shut') { const t = draw(n); must(t.s, { type: 'setOpen', building: deck!.id, open: true }); if (!rowOf(t.s, t.e).done) no('opened, and the row still is not done'); const q = stand(t.s, t.e, 1200); if (!q.saw && !q.why.hiding) no(`opened, and ${JSON.stringify(q)}`); }
  }
  if (process.env.LAYOUTS) console.log(`${LAYOUTS} land and ${tanks.length} aquarium layouts ${JSON.stringify(met)}, ${bad.length} contradictions, ${again} watched for longer, ${gone} broken open`);
  assert.deepEqual(bad, [], `${JSON.stringify(met)}`);
  for (const k of ['ok', 'fair', 'fence', 'plants', 'shut', 'cut', 'none']) assert.ok(met[k], `no layout was about ${k}: ${JSON.stringify(met)}`);
});
