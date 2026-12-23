// What the yard panel tells people to do, tried on the ground. The same yard is run on from the same moment with the tip carried out and without it.
// ADVICE=1 npm test -- ui-advice tries every kind of yard on more seeds and prints what each tip was worth. It takes ten minutes.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts'; import type { SpeciesId } from '../src/core/types.ts';
import { CALM_LINE, SEEN_LINE } from '../src/ui/pair.ts';
import { advice, build, EASED, FIRST_DAY, follow, LATER, mean, run, toured, twin, type Plot, type Reading } from './advice-yards.ts';

const RATTLED = 65;                                          // where the panel starts to worry about calm. Two parties in three still see an animal at its best
/* Two runs that differ in one stroke part company within a day, so the same yard under the same rules comes out some 5 points of calm and 6 of seen apart.
 * Over a few seeds that is 3 or so either way. A tip has to be worth more than that on average, and no yard may come out worse by more than that. */
const LUCK = 3, WORTH = 5;
interface Trial { yard: string; tip: string; short: 'calm' | 'seen'; without: Reading; with: Reading }
/** Settle in, ask the panel, do as it says, and average the second half of the two months that follow. */
function trials(yard: string, plot: Plot, seeds: number, days = 44): Trial[] {
  const out: Trial[] = []; for (let seed = 1; seed <= seeds; seed++) { const y = build(plot, seed); run(y, 26); const v = advice(y), a = twin(y); if (!follow(a, v) || !v.short) continue; const b = twin(y); out.push({ yard, tip: v.tip, short: v.short, with: run(a, days, 20), without: run(b, days, 20) }); } return out;
}
const gain = (t: Trial) => t.with[t.short] - t.without[t.short], other = (t: Trial) => t.short === 'calm' ? 'seen' : 'calm', line = (k: 'calm' | 'seen') => k === 'calm' ? RATTLED : SEEN_LINE;
/** What is wrong with the advice one yard was given, if anything. A reading that was over its line has to stay there; one that was under it already may not sink much lower. */
function harm(l: Trial[]): string {
  const up = mean(l.map(gain)), k = other(l[0]), was = mean(l.map(t => t.without[k])), is = mean(l.map(t => t.with[k])), told = `${l[0].yard}: ${[...new Set(l.map(t => t.tip))].join(' / ')}`;
  return up <= -LUCK ? `${l[0].short} came out ${(-up).toFixed(1)} worse. ${told}` : is <= (was < line(k) ? was - 2 * LUCK : line(k) - LUCK) ? `${k} fell from ${was.toFixed(0)} to ${is.toFixed(0)}. ${told}` : '';
}
/** Tips that differ only in their particulars count as one. */
const kind = (t: string) => t.replace(/^Bring in .*/, 'Bring in more.').replace(/north|south|east|west/g, 'some').replace(/some(, some)* and some/, 'other').replace(/^Plant .* thick/, 'Plant thick').replace(/^Put .* along the walk/, 'Put another fence along the walk').replace(/: .*|\. [A-Z].*/, '.');

const HERD = { zebra: { species: 'zebra', n: 3, w: 8, h: 5, fence: 'split_rail' }, wolf: { species: 'gray_wolf', n: 2, w: 8, h: 5, fence: 'steel_mesh' }, giraffe: { species: 'giraffe', n: 2, w: 8, h: 6, fence: 'chain_link' }, okapi: { species: 'okapi', n: 1, w: 6, h: 5, fence: 'chain_link' }, bear: { species: 'brown_bear', n: 1, w: 7, h: 5, fence: 'steel_mesh' }, flamingo: { species: 'flamingo', n: 8, w: 6, h: 4, fence: 'split_rail' }, shark: { species: 'reef_shark', n: 2, w: 8, h: 5, fence: 'tank_glass' } } satisfies Record<string, Plot>;
const SAMPLE: Record<string, Plot> = {
  'zebras, bare, at the rail': { ...HERD.zebra, know: FIRST_DAY }, 'zebras, ringed': { ...HERD.zebra, sides: 'swne', know: FIRST_DAY }, 'zebras in a thicket': { ...HERD.zebra, gap: 1, all: 3, know: FIRST_DAY }, 'zebras, planted at the rail': { ...HERD.zebra, back: 1, rail: 3 },
  'wolves in a big yard': { ...HERD.wolf, w: 12, h: 7, gap: 1, back: 1 }, 'giraffes behind a wall': { ...HERD.giraffe, front: 'stockade', gap: 1, back: 1 }, 'giraffes in a big yard, two back': { ...HERD.giraffe, w: 12, h: 8, gap: 2, back: 1 }, 'giraffes, two sides': { ...HERD.giraffe, sides: 'se', back: 1 },
  'an okapi at the rail': { ...HERD.okapi, back: 1 }, 'an okapi, two back': { ...HERD.okapi, gap: 2, back: 2 }, 'a bear at the rail': { ...HERD.bear, back: 1 }, 'a bear, a short walk': { ...HERD.bear, gap: 1, back: 1, span: 2 }, 'flamingos, ringed': { ...HERD.flamingo, sides: 'swne' }, 'sharks, ringed': { ...HERD.shark, sides: 'swne' },
};
test('no tip makes its yard worse, and the reading it is meant for goes up', () => {
  const all = Object.entries(SAMPLE).flatMap(([k, p]) => trials(k, p, 2)), by = new Map<string, Trial[]>(); for (const t of all) by.set(t.yard, [...(by.get(t.yard) ?? []), t]);
  assert.ok(by.size >= Object.keys(SAMPLE).length - 3, `the panel had advice for only ${by.size} of them`); assert.ok(new Set(all.map(t => kind(t.tip))).size >= 5, [...new Set(all.map(t => kind(t.tip)))].join(' / '));
  for (const l of by.values()) assert.equal(harm(l), '');
  for (const s of ['calm', 'seen'] as const) { const up = mean(all.filter(t => t.short === s).map(gain)); assert.ok(up >= WORTH, `tips for ${s} are worth ${up.toFixed(1)}`); }
});
test('what the tour teaches, the panel stands by for two months', () => {
  for (const [way, act] of Object.entries(EASED).slice(0, 3)) for (const seed of [1, 2]) {
    const t = toured(seed); assert.equal(t.run.step()?.id, 'ease'); act(t.y); const told: string[] = []; for (let k = 1; k <= 1200; k++) { t.tick(); if (k % 20) continue; const { tip } = advice(t.y); if (told.at(-1) !== tip) told.push(tip); }
    for (const tip of told) { assert.doesNotMatch(tip, /closer|nearer/i, `${way}: ${tip}`); if (/\b(thin|clear)\b/i.test(tip)) assert.match(tip, /farther out/, `${way}: ${tip}`); if (/^(Take up|Lay|Put)/.test(tip)) assert.match(tip, /farther out/, `${way}: ${tip}`); }
    assert.ok(told.length <= 5, `${way}: the panel changed its mind ${told.length} times: ${told.join(' / ')}`);
  }
});
test('the tour calls a change good when it is, and does not wait for ever when it is not', () => {
  const play = (way: keyof typeof EASED, seed: number) => { const t = toured(seed); EASED[way](t.y); let k = 0; t.run.check(t.scene()); assert.equal(t.run.step()?.id, 'better', way); while (t.run.step()?.id === 'better' && k < 2000) { t.tick(); k++; } assert.equal(t.run.step()?.id, 'pair'); return { k, better: t.run.better, said: t.run.text(t.scene(), false) }; };
  const good = [1, 2, 3].map(s => play('set back', s)); for (const g of good) { assert.ok(g.k < 400, `${g.k} ticks`); assert.ok(g.better!.now > g.better!.was); assert.match(g.said, /now settles near/); }
  const idle = play('another fence', 1); assert.equal(Math.round(idle.better!.now), Math.round(idle.better!.was), 'a fence at the back changes nothing at the front'); assert.ok(idle.k > 400 && idle.k < 600, `${idle.k} ticks`); assert.match(idle.said, /^That changed little/);
});
test('a player who does as the panel says, week after week, ends with a good yard and is told so', () => {
  for (const [plot, seed] of [[{ ...HERD.wolf, w: 9, h: 6, sides: 'swne' }, 1], [{ ...HERD.zebra, w: 9, h: 6, all: 3 }, 2]] as [Plot, number][]) {
    const y = build(plot, seed), was = run(y, 28, 14), done: string[] = []; for (let week = 0; week < 26; week++) { const v = advice(y); if (follow(y, v)) done.push(v.tip); run(y, 7); } const is = run(y, 14), v = advice(y);
    assert.ok(is.calm >= RATTLED && is.seen > was.seen + WORTH, `${plot.species}: ${JSON.stringify([was, is])} ${done.join(' / ')}`); assert.equal(v.short, null, `${plot.species}: still ${v.tip}`); assert.ok(done.length >= 2 && done.length <= 9, done.join(' / '));
  }
});
test('every kind of yard, at length', { skip: !process.env.ADVICE }, () => {
  const FENCES: [SpeciesId, Plot['fence']][] = [['zebra', 'split_rail'], ['gray_wolf', 'steel_mesh'], ['giraffe', 'chain_link'], ['okapi', 'chain_link'], ['brown_bear', 'steel_mesh'], ['flamingo', 'split_rail'], ['peafowl', 'chain_link'], ['reef_shark', 'tank_glass'], ['tiger', 'steel_mesh'], ['lion', 'steel_mesh'], ['red_panda', 'steel_mesh']];
  const LAID: Record<string, Partial<Plot>> = { 'at the rail': { back: 1 }, 'one back': { gap: 1, back: 1 }, 'two back': { gap: 2, back: 1 }, bare: {}, planted: { back: 1, rail: 2 }, thicket: { gap: 1, all: 3 }, 'thicket at the rail': { all: 3 }, ringed: { sides: 'swne' }, 'ringed, one back': { sides: 'swne', gap: 1, back: 1 }, 'two sides': { sides: 'se', back: 1 }, 'short walk': { gap: 1, back: 1, span: 2 }, walled: { gap: 1, back: 1, front: 'stone_wall' }, hedged: { back: 1, front: 'hedge' } }, by = new Map<string, Trial[]>(), bad: string[] = [];
  for (const [species, fence] of FENCES) for (const [laid, o] of Object.entries(LAID)) for (const more of [0, 4]) for (const know of [FIRST_DAY, LATER]) {
    if ((fence === 'tank_glass' && o.front) || (know === FIRST_DAY && SPECIES[species].research)) continue; const k = SPECIES[species], n = k.groupMin, need = k.space + k.spaceEach * (n - 1), h = Math.max(4, Math.min(8, Math.round(Math.sqrt(need * 0.75)))), w = Math.max(5, Math.ceil(need / h)), yard = `${species}, ${more ? 'big, ' : ''}${laid}${know === FIRST_DAY ? ', first day' : ''}`;
    const l = trials(yard, { species, n, w: w + more, h: h + more / 2, fence, know, ...o }, 4, 60); if (!l.length) continue; for (const t of l) by.set(kind(t.tip), [...(by.get(kind(t.tip)) ?? []), t]);
    if (l.length > 2 && harm(l)) bad.push(harm(l));
  }
  for (const [tip, l] of [...by].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(l.length).padStart(4)}  calm ${mean(l.map(t => t.without.calm)).toFixed(0)} > ${mean(l.map(t => t.with.calm)).toFixed(0)}  seen ${mean(l.map(t => t.without.seen)).toFixed(0)} > ${mean(l.map(t => t.with.seen)).toFixed(0)}  ${tip}`);
  assert.ok(CALM_LINE > RATTLED); assert.deepEqual(bad, []);
});
