// The tutorial, in "Your First Zoo": say hello to the lions, build an exhibit, adopt, make them happy, hire, please the guests.
// A step is done when the zoo says so, however the player got there. Nothing is locked, steps done early are passed over, and any step can be skipped.
// What the steps ask for goes by the animals the player really adopted, so somebody who picks kangaroos is sent for red earth and not for savanna grass.
import type { Animal, Exhibit, Ref, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { BUILDINGS, PROPS, SPECIES, TERRAIN_IDS } from '../content/index.ts';
import { bornHere } from '../sim/adoption.ts';
import { spoken, withA } from '../sim/animal-names.ts';
import { api } from './simapi.ts';
import { h, fill, isPhone } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';
import { favorites, itemOf, itemOfTool, lockReason, type Item } from './catalogue.ts';
import { cash, inline, join, plural } from './text.ts';
import type { App, Category } from './app.ts';

/** What is on the screen, as far as the tutorial cares. `tool` is the key of what is in hand, `waiting` that a finger has put it down and it needs a yes. */
export interface Scene { dock: Category | null; selected: Ref | null; running: boolean; naming: boolean; tool: string; waiting: boolean }
export interface CoachCtx extends Scene { sim: Sim; since: Counts }
/** Taken when the step began. */
interface Counts { tick: number; fences: number; given: number }
type Say<T> = T | ((c: CoachCtx) => T);
interface Spot { x: number; y: number; up?: number }
export interface CoachStep {
  id: string; title: Say<string>; text: Say<string>;
  /** Shown for a moment when the step has been done. */
  yay?: string;
  /** What to pick from the catalog, or else a marked control (or a selector) to press. */
  item?: (c: CoachCtx) => string | undefined; target?: Say<string | undefined>;
  done: (c: CoachCtx) => boolean;
  /** How far along it is, or what is in the way. */
  hint?: (c: CoachCtx) => string; button?: string;
  /** Where in the zoo to click next. */
  spot?: (c: CoachCtx) => Spot | undefined;
  /** What has to be there already. Without it the tutorial goes back to the step that sees to it, or passes this one over if that was skipped. */
  needs?: 'home' | 'pets';
}

/* ------------------------------------------------------------------ what the zoo looks like */
const ROOM = 30;                                             // tiles. Two zebras want 31
const TREES = 6, LINGER = 80, PATIENCE = 700;                // ticks: time to watch the guests, and the longest that anybody waits for a coin in the box
/** Whatever has this number or a higher one came after the player did. */
const first = (sim: Sim) => sim.state.wild ?? 0;
const own = (sim: Sim) => sim.state.exhibits.filter(e => !e.tank && e.id >= first(sim));
const folk = (sim: Sim, e: Exhibit | undefined): Animal[] => e ? sim.d.animalsIn(e.id).filter(a => !a.escaped) : [];
/** The exhibit the lesson is about: the player's own, the one with most animals in it, and the largest of those. */
export const homeOf = (sim: Sim): Exhibit | undefined => own(sim).filter(e => e.tiles.length >= ROOM).sort((a, b) => folk(sim, b).length - folk(sim, a).length || b.tiles.length - a.tiles.length)[0];
/** Who lives there, by the kind there are most of. */
export function petOf(sim: Sim): SpeciesId | undefined {
  const n = new Map<SpeciesId, number>(); for (const a of folk(sim, homeOf(sim))) n.set(a.species, (n.get(a.species) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
}
const pet = (c: CoachCtx) => petOf(c.sim) ?? 'zebra';
const many = (c: CoachCtx) => spoken(pet(c))[1];
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** The first thing of this sort that they like and that is for sale today. */
const liked = (c: CoachCtx, cat: Category): Item | undefined => favorites(c.sim, SPECIES[pet(c)]).find(i => i.cat === cat && !lockReason(c.sim, i));
const nameOf = (i: Item | undefined, or: string) => (i ? inline(i.name) : or);
/** Share of an exhibit that is ground they like. Water does not count: a lake is no floor. */
export function groundShare(sim: Sim, e: Exhibit, s: SpeciesDef): number {
  const good = new Set(Object.keys(s.terrain).filter(t => t !== 'fresh' && t !== 'salt').map(t => TERRAIN_IDS.indexOf(t as (typeof TERRAIN_IDS)[number])));
  return e.tiles.filter(t => good.has(sim.state.world.terrain[t])).length / e.tiles.length;
}
/** Plants the player has put in there: those they like and those they do not. */
export function planted(sim: Sim, e: Exhibit, id: SpeciesId): { good: number; bad: string[] } {
  const all = e.tiles.flatMap(t => sim.d.propsAt.get(t) ?? []).filter(p => p.id >= first(sim) && PROPS[p.def].kind !== 'rock'), bad = [...new Set(all.map(p => p.def))].filter(d => sim.liking(id, { prop: d }) < 0);
  return { good: all.filter(p => !bad.includes(p.def)).length, bad: bad.map(d => inline(PROPS[d].name)) };
}
/** Things of one sort standing in there, and whether they are any use to the ones who live there. */
function inside(sim: Sim, e: Exhibit, role: 'shelter' | 'enrich', id: SpeciesId): boolean[] {
  return sim.state.buildings.filter(b => BUILDINGS[b.def].role === role && sim.d.exhibitAt[b.y * sim.state.world.w + b.x] === e.id).map(b => sim.liking(id, { building: b.def }) > 0);
}
const pieces = (sim: Sim) => sim.state.world.barrier.reduce((n, b) => n + (b ? 1 : 0), 0);
const hires = (sim: Sim) => sim.state.staff.filter(s => s.role === 'keeper' && s.id >= first(sim)).length;
const COMFORT = new Set(['rest', 'bin', 'food', 'drink', 'restroom']);
/** The sorts of comfort the player has added for guests. */
export const comforts = (sim: Sim) => new Set(sim.state.buildings.filter(b => b.id >= first(sim) && COMFORT.has(BUILDINGS[b.def].role)).map(b => BUILDINGS[b.def].role));
/** Brought in by the player. A cub born to the lions was not. */
const adopted = (sim: Sim) => sim.state.animals.filter(a => a.id >= first(sim) && !bornHere(a));
const kinds = (sim: Sim) => new Set(adopted(sim).filter(a => a.exhibit > 0).map(a => a.species)).size;
const viewers = (e: Exhibit | undefined) => e ? e.viewers + e.viewersLast : 0, given = (e: Exhibit | undefined) => e ? e.donations + e.donationsLast : 0;
const seen = (sim: Sim, e: Exhibit) => api.viewSpots(sim, e.id).some(t => api.connected(sim, t));

/** The empty lot beside the lions. Nothing when something has been built on it. */
export function lotOf(sim: Sim): { x: number; y: number; w: number; h: number } | undefined {
  const { x, y } = sim.state.entrance, w = sim.state.world, r = { x: x + 5, y: y - 13, w: 13, h: 10 }; if (r.x + r.w > w.w || r.y < 0) return undefined;
  for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) { const t = j * w.w + i; if (w.path[t] || sim.d.exhibitAt[t] || sim.d.buildingAt[t]) return undefined; }
  return r;
}
/* Where the arrow points. */
const middle = (sim: Sim, e: Exhibit): Spot => { const w = sim.state.world.w, n = e.tiles.length, x = e.tiles.reduce((s, t) => s + t % w, 0) / n, y = e.tiles.reduce((s, t) => s + Math.floor(t / w), 0) / n; return { x: x + 0.5, y: y + 0.5 }; };
/** The emptiest corner of the exhibit, a little way in from the fence. */
function gap(sim: Sim, e: Exhibit): Spot {
  const w = sim.state.world.w, mine = new Set(e.tiles), full: Spot[] = [...sim.state.buildings.filter(b => mine.has(b.y * w + b.x)).map(b => ({ x: b.x + 0.5, y: b.y + 0.5 }))]; for (const t of e.tiles) for (const p of sim.d.propsAt.get(t) ?? []) full.push(p);
  let best = middle(sim, e), top = -1;
  for (const t of e.tiles) { if (![-1, 1, -w, w, w + 1, w - 1, 1 - w, -w - 1].every(d => mine.has(t + d))) continue; const x = t % w + 0.5, y = Math.floor(t / w) + 0.5, far = Math.min(4, ...full.map(p => Math.hypot(p.x - x, p.y - y))) - 0.05 * Math.hypot(x - best.x, y - best.y); if (far > top) { top = far; best = { x, y }; } }
  return best;
}
/** A free bit of path right beside the exhibit. */
function beside(sim: Sim, e: Exhibit): Spot | undefined {
  const w = sim.state.world, m = middle(sim, e), free = [...new Set(e.tiles.flatMap(t => [t - 1, t + 1, t - w.w, t + w.w]))].filter(t => w.path[t] && !sim.d.buildingAt[t] && api.connected(sim, t)).map(t => ({ x: t % w.w + 0.5, y: Math.floor(t / w.w) + 0.5 }));
  return free.sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
}
const head = (a: Animal | undefined): Spot | undefined => a && { x: a.x, y: a.y, up: 0.9 };
const within = (c: CoachCtx) => { const e = homeOf(c.sim); return e && middle(c.sim, e); }, room = (c: CoachCtx) => { const e = homeOf(c.sim); return e && gap(c.sim, e); }, kerb = (c: CoachCtx) => { const e = homeOf(c.sim); return e && beside(c.sim, e); };

/* ------------------------------------------------------------------ the steps */
const chosen = (c: CoachCtx): Animal | undefined => c.selected?.type === 'animal' ? c.sim.d.byId.animal(c.selected.id) : undefined;
/** The first one the player might greet: a grown lion with a mane. */
const star = (sim: Sim) => sim.state.animals.find(a => a.species === 'lion' && a.sex === 'm' && api.isAdult(sim, a)) ?? sim.state.animals[0];
const poor = (c: CoachCtx, key: string | undefined) => { const i = key ? itemOf(key) : undefined; return !!i && !c.sim.state.freeBuild && c.sim.state.money < i.price ? 'You need a bit more money for this. Wait for more guests, or skip this step.' : ''; };
/** Animals the player adopted that ended up anywhere but in the new exhibit. */
const astray = (c: CoachCtx) => adopted(c.sim).find(a => a.exhibit !== homeOf(c.sim)?.id);
/** Somebody who gets along with the ones that are there. */
const friend = (c: CoachCtx): SpeciesId | undefined => SPECIES[pet(c)].mixes.find(id => c.sim.canBuy(id).ok && !folk(c.sim, homeOf(c.sim)).some(a => a.species === id));

export const STEPS: CoachStep[] = [
  { id: 'hello', title: 'Welcome to your zoo!', text: 'You are the new director, and these lions are your first animals. Click one to say hello!', done: c => !!chosen(c) || !!c.dock || !!homeOf(c.sim), spot: c => head(star(c.sim)), hint: c => c.selected?.type === 'exhibit' ? 'This is their exhibit. Now click right on a lion!' : 'Drag the ground to look around. Roll the wheel to zoom.' },
  { id: 'bars', title: c => chosen(c) ? `This is ${chosen(c)!.name}` : 'Happy lions', text: 'The bars show how an animal is doing, and green is good. Lions love this exhibit, because it has everything a lion likes.', done: c => !chosen(c) || !!c.dock || !!homeOf(c.sim), target: '.inspect .meters', button: 'Next' },
  { id: 'fence', title: 'Build an exhibit', text: 'Now build one yourself on the empty lot next door. Pick the chain link fence, then drag from one corner of the lot to the other.', yay: 'Great fence!', item: () => 'b:chain_link', done: c => !!homeOf(c.sim),
    hint: c => { const n = Math.max(0, ...own(c.sim).map(e => e.tiles.length)); return n ? `That one has only ${plural(n, 'tile')}, and zebras need room to run. Drag a bigger one.` : pieces(c.sim) > c.since.fences ? 'There is still a gap. The fence has to go all the way around.' : c.tool === 'b:chain_link' ? 'Start at one corner, hold, and let go at the far corner.' : ''; } },
  { id: 'name', title: 'Give it a name', text: 'Type any name you like. Then press Adopt animals.', done: c => !c.naming, target: '.newex input', needs: 'home' },
  { id: 'adopt', title: 'Adopt two zebras', text: 'Pick the zebra and click inside your new exhibit. Then click again for a second one.', yay: 'Welcome, zebras!', item: () => 'a:zebra', needs: 'home', spot: within,
    done: c => { const l = folk(c.sim, homeOf(c.sim)); return l.length > 2 || (l.some(a => a.sex === 'm') && l.some(a => a.sex === 'f')); },
    hint: c => { const lost = astray(c), l = folk(c.sim, homeOf(c.sim)); return lost ? `${lost.name} is in the wrong place! Double-click to pick ${lost.sex === 'm' ? 'him' : 'her'} up, and click inside your new exhibit.` : l.length === 2 ? `Two ${l[0].sex === 'm' ? 'boys' : 'girls'}! Add a ${l[0].sex === 'm' ? 'female' : 'male'}, so they can have babies one day.` : l.length === 1 ? `Say hi to ${l[0].name}! Now ${l[0].sex === 'm' ? 'he' : 'she'} needs a friend.` : poor(c, 'a:zebra'); } },
  { id: 'ask', title: 'How do they like it?', text: c => `Click one of your ${many(c)} and find out.`, needs: 'pets', spot: c => head(folk(c.sim, homeOf(c.sim))[0]), done: c => { const a = chosen(c); return (!!a && a.exhibit === homeOf(c.sim)?.id) || fixed(c); } },
  { id: 'advice', title: 'Listen to your zookeeper', text: c => `The Exhibit bar is short: something is missing! Your zookeeper always knows what ${many(c)} want, so let's get it for them.`, needs: 'pets', target: '.inspect .says', done: c => fixed(c) || !!c.dock, button: "Let's go" },
  { id: 'ground', title: 'Paint the ground', text: c => `${cap(many(c))} love ${nameOf(liked(c, 'ground'), 'soft ground')}. Pick it and click inside the exhibit. One click covers it all!`, yay: 'They love it!', needs: 'pets', item: c => liked(c, 'ground')?.key, spot: within, done: c => fixed(c),
    hint: c => { const e = homeOf(c.sim), n = e ? groundShare(c.sim, e, SPECIES[pet(c)]) : 0; return n > 0 ? `${Math.round(n * 100)}% done. Half is enough.` : c.tool === liked(c, 'ground')?.key ? 'Watch their faces when you click!' : ''; } },
  { id: 'trees', title: 'Plant some trees', text: c => `Pick the ${nameOf(liked(c, 'plants'), 'plants they like')} and plant six inside the exhibit. Green faces mean your ${many(c)} like it, and red ones mean they do not!`, yay: 'Look at those happy faces!', needs: 'pets', item: c => liked(c, 'plants')?.key, spot: room,
    done: c => { const e = homeOf(c.sim); return !liked(c, 'plants') || (!!e && planted(c.sim, e, pet(c)).good >= TREES); },
    hint: c => { const e = homeOf(c.sim), p = e ? planted(c.sim, e, pet(c)) : { good: 0, bad: [] }; return p.bad.length ? `Red faces! ${cap(many(c))} do not like the ${join(p.bad)}. Press undo and try again.` : p.good ? `${p.good} of ${TREES} planted.` : poor(c, liked(c, 'plants')?.key); } },
  { id: 'shelter', title: 'A roof over their heads', text: c => `When it rains, ${many(c)} want to stay dry. Put a ${nameOf(liked(c, 'shelters'), 'shelter')} inside the exhibit.`, yay: 'So cozy!', needs: 'pets', item: c => liked(c, 'shelters')?.key, spot: room,
    done: c => { const e = homeOf(c.sim); return !liked(c, 'shelters') || (!!e && inside(c.sim, e, 'shelter', pet(c)).includes(true)); }, hint: c => { const e = homeOf(c.sim); return e && inside(c.sim, e, 'shelter', pet(c)).length ? `That one is not right for ${many(c)}. Try the one that glows.` : poor(c, liked(c, 'shelters')?.key); } },
  { id: 'toy', title: 'Something to play with', text: c => `Animals get bored, just like people. Give your ${many(c)} a ${nameOf(liked(c, 'toys'), 'toy')}.`, yay: 'Playtime!', needs: 'pets', item: c => liked(c, 'toys')?.key, spot: room,
    done: c => { const e = homeOf(c.sim); return !liked(c, 'toys') || (!!e && inside(c.sim, e, 'enrich', pet(c)).includes(true)); }, hint: c => { const e = homeOf(c.sim); return e && inside(c.sim, e, 'enrich', pet(c)).length ? `${cap(many(c))} do not play with that. Try the one that glows.` : poor(c, liked(c, 'toys')?.key); } },
  { id: 'keeper', title: 'Hire a zookeeper', text: c => `Somebody has to feed your ${many(c)} and clean up after them! Pick the zookeeper and click the path by the exhibit.`, yay: 'Dinner is on the way!', item: () => 'h:keeper', spot: c => kerb(c) ?? { ...c.sim.state.entrance, up: 0 }, done: c => hires(c.sim) > 0 },
  { id: 'comfort', title: 'Think of your guests', text: c => `Guests get tired, and they drop their trash. Put a bench and a trash can on the path by your ${many(c)}.`, yay: 'Your guests say thank you!', item: c => comforts(c.sim).has('rest') ? 'u:bin' : 'u:bench', spot: kerb, done: c => comforts(c.sim).size >= 2, hint: c => { const s = comforts(c.sim); return s.has('rest') ? 'Nice bench! Now a trash can.' : s.size ? 'Good. Now a bench.' : 'They stand right on the path.'; } },
  { id: 'guests', title: 'Here come the guests!', text: 'They stop to look at your animals, and when they like what they see, they put money in the donation box.', yay: 'Your first donation!', needs: 'pets', target: c => c.running ? undefined : 'speed',
    item: c => { const e = homeOf(c.sim); return !e || seen(c.sim, e) ? undefined : 'p:concrete'; }, spot: undefined,
    done: c => { const e = homeOf(c.sim), t = c.sim.state.tick - c.since.tick; return (given(e) > c.since.given && t >= LINGER) || (viewers(e) > 0 && t > PATIENCE); },
    hint: c => { const e = homeOf(c.sim); return !e ? '' : !seen(c.sim, e) ? 'Nobody can get to this exhibit yet. Build a path right up to the fence.' : !c.running ? 'The clock is stopped. Press play!' : viewers(e) ? `${plural(viewers(e), 'guest has', 'guests have')} come to look so far.${given(e) ? ` There is ${cash(given(e))} in the box!` : ''}` : 'Tired of waiting? The buttons at the bottom make time go faster.'; } },
  { id: 'more', title: 'One more animal', text: c => friend(c) ? `${cap(spoken(friend(c)!)[1])} and ${many(c)} are good friends, so they can share a home. Adopt ${withA(spoken(friend(c)!)[0])}, or any other animal you like!` : 'Every zoo needs more than two kinds of animals. Build another exhibit, and adopt any animal you like!', yay: 'What a zoo!', item: c => friend(c) && `a:${friend(c)}`, spot: c => friend(c) && c.tool === `a:${friend(c)}` ? within(c) : undefined, done: c => kinds(c.sim) > 1, hint: c => { const f = friend(c); return f ? poor(c, `a:${f}`) : ''; } },
  { id: 'end', title: 'You are ready!', text: 'The flag button shows your goals. Watch your messages too, because other zoos will write to you. Have fun, Director!', target: 'goals', done: () => false, button: 'Start playing' },
];
/** The ground is right, which is the first thing that anybody does for them. */
function fixed(c: CoachCtx): boolean { const e = homeOf(c.sim), p = petOf(c.sim); return !!e && !!p && (!liked(c, 'ground') || groundShare(c.sim, e, SPECIES[p]) >= 0.5); }

/** Runs the steps. Kept apart from the card so it can be tested with a bare state. */
export class CoachRun {
  at = 0; private since: Counts; private skipped = new Set<string>(); private cheer = '';
  constructor(private sim: Sim, private steps = STEPS) { this.since = this.count(); }
  private count(): Counts { return { tick: this.sim.state.tick, fences: pieces(this.sim), given: given(homeOf(this.sim)) }; }
  private ctx(now: Scene): CoachCtx { return { ...now, sim: this.sim, since: this.since }; }
  private say<T>(v: Say<T> | undefined, now: Scene): T | undefined { return typeof v === 'function' ? (v as (c: CoachCtx) => T)(this.ctx(now)) : v; }
  step(): CoachStep | null { return this.steps[this.at] ?? null; }
  title(now: Scene) { return this.say(this.step()?.title, now) ?? ''; }
  text(now: Scene) { return this.say(this.step()?.text, now) ?? ''; }
  hint(now: Scene) { return this.step()?.hint?.(this.ctx(now)) ?? ''; }
  item(now: Scene) { return this.step()?.item?.(this.ctx(now)); }
  target(now: Scene) { return this.say(this.step()?.target, now); }
  spot(now: Scene) { return this.step()?.spot?.(this.ctx(now)); }
  /** What to say about the step that has just been done. Said once. */
  yay() { const t = this.cheer; this.cheer = ''; return t; }
  /** Pass over every step the zoo already satisfies, and go back when what a step is about has gone. True when the step changed. */
  check(now: Scene): boolean {
    const was = this.at; this.since.given = Math.min(this.since.given, given(homeOf(this.sim)));   // the box is emptied once a month
    for (let n = 0; n < 4 * this.steps.length; n++) {
      const s = this.step(); if (!s) break;
      const back = this.lacks(s); if (back) { if (this.skipped.has(back)) { this.go(); continue; } const i = this.steps.findIndex(q => q.id === back); if (i >= 0 && i < this.at) { this.at = i; this.since = this.count(); break; } }
      if (!s.done(this.ctx(now))) break; if (this.at === was) this.cheer = s.yay ?? ''; this.go();
    }
    return this.at !== was;
  }
  /** The step that sees to what this one needs, when it is not there. */
  private lacks(s: CoachStep): string { return !s.needs ? '' : !homeOf(this.sim) ? 'fence' : s.needs === 'pets' && !petOf(this.sim) ? 'adopt' : ''; }
  /** The player has had enough of this step. */
  next() { const s = this.step(); if (s && !s.button) this.skipped.add(s.id); this.go(); }
  private go() { this.at++; this.since = this.count(); }
}

const SVG = 'http://www.w3.org/2000/svg', ARROW = '<svg viewBox="0 0 48 56"><path d="M15 4h18v24h12L24 52 3 28h12z"/></svg>';
export class Coach {
  el = h('section', { class: 'coach', hidden: true, role: 'region', 'aria-label': 'Tutorial', 'aria-live': 'polite' });
  /** What it draws over the ground: a line round the empty lot, and an arrow. */
  marks = h('div', { class: 'coach-marks', hidden: true, 'aria-hidden': 'true' }); private lot = document.createElementNS(SVG, 'polygon'); private arrow = h('i', { class: 'coach-arrow' });
  private words = h('p'); private hint = h('p', { class: 'coach-hint' }); private run: CoachRun | null = null; private lit: Element | null = null; private spot: Spot | undefined; private ground: ReturnType<typeof lotOf>; private clock = 0;
  constructor(private app: App) { const svg = document.createElementNS(SVG, 'svg'); svg.append(this.lot); this.arrow.innerHTML = ARROW; this.marks.append(svg, this.arrow); }
  start(sim: Sim) { this.stop(); if (sim.scenario.id !== 'first_yard' || this.app.prefs.coachDone || sim.state.outcome !== 'playing') return; this.run = new CoachRun(sim); this.run.check(this.scene()); this.run.yay(); this.draw(''); }
  stop() { this.run = null; this.el.hidden = this.marks.hidden = true; this.app.root.classList.remove('touring'); this.light(null); }
  active() { return !!this.run; }
  private scene(): Scene { const a = this.app, t = a.tools.tool; return { dock: a.dockOpen(), selected: a.selected(), running: a.game.speed() > 0, naming: a.naming(), tool: itemOfTool(t)?.key ?? (t ? t.kind : ''), waiting: a.tools.waiting() }; }
  private finish() { this.app.prefs.coachDone = true; this.app.prefsChanged(); this.stop(); }

  /** Make a control glow. */
  private light(target: string | null | undefined) {
    const all = target ? [...this.app.root.querySelectorAll<HTMLElement>(/^[.#]/.test(target) ? target : `[data-coach~="${target}"]`)] : [], el = all.find(e => e.offsetParent) ?? (target === 'goals' ? this.app.root.querySelector('.big-more') : null);   // on a phone the flag is behind More
    if (el === this.lit) { el?.classList.add('lit'); return; } this.lit?.classList.remove('lit'); this.lit = el; el?.classList.add('lit');
    if (el?.closest('.grid')) el.scrollIntoView({ block: 'nearest' });
  }
  /** The next thing to press: the button, then the tab, then the thing itself, and then the spot in the zoo. */
  private point() {
    const run = this.run; if (!run) return; const now = this.scene(), key = run.item(now), it = key ? itemOf(key) : undefined, ready = !!it && now.tool === key;
    this.light(now.waiting ? '.toolcard .yes' : ready ? null : it ? (now.dock === it.cat ? `item-${key}` : `cat-${it.cat}`) : run.target(now));
    this.spot = now.waiting || (it && !ready) ? undefined : run.spot(now); this.ground = run.step()?.id === 'fence' ? lotOf(this.app.sim()) : undefined;
  }
  private draw(yay: string) {
    const run = this.run, s = run?.step(); if (!run || !s) { this.finish(); return; } const { app } = this, last = run.at === STEPS.length - 1, now = this.scene();
    const on = () => { app.sfx('click'); run.next(); run.check(this.scene()); run.yay(); this.draw(''); };
    // The last thing is put away: it would build once more by accident. When it is time to watch or to click on somebody the catalog goes too, and on a phone whenever it is on another tab, so that the result can be seen.
    const key = run.item(now); if (now.tool && now.tool !== key) app.tools.set(null); if (now.dock && (!key || (isPhone() && now.dock !== itemOf(key)?.cat))) app.dock(null); if (key && now.selected) app.select(null);
    app.tools.over = homeOf(app.sim())?.id ?? 0;             // the faces in the catalog are theirs from now on, and not the lions'
    fill(this.el, h('header', null, h('span', { class: 'coach-dots', role: 'img', 'aria-label': `Step ${run.at + 1} of ${STEPS.length}` }, STEPS.map((_, i) => h('i', { class: i < run.at ? 'was' : i === run.at ? 'is' : '' }))), yay && h('b', { class: 'coach-yay' }, icon('check'), yay), !last && iconBtn('close', 'End the tutorial', () => { app.sfx('close'); this.finish(); app.toast('You can start the tutorial again from the main menu.'); })),
      h('div', { class: 'coach-in' }, app.portrait('staff', 'keeper', 'coach-who'), h('div', { class: 'coach-t' }, h('h2', null, run.title(now)), this.words, this.hint)),
      h('div', { class: 'btns' }, s.button ? btn(s.button, last ? () => { app.sfx('good'); this.finish(); } : on, { kind: 'main' }) : btn('Skip this step', on, { kind: 'quiet' })));
    this.say(); this.el.hidden = this.marks.hidden = false; app.root.classList.add('touring'); app.root.dataset.step = s.id; if (last) { app.prefs.coachDone = true; app.prefsChanged(); }
    this.look(s); this.point(); this.frame(0);
  }
  /** Have what the step is about in the picture. */
  look(s = this.run?.step()) {
    if (!s) return; const { app } = this, sim = app.sim(), lot = lotOf(sim), e = homeOf(sim);
    if (s.id === 'fence') { if (lot) app.fit(lot, true); } else if (s.needs && e) { const w = sim.state.world.w, xs = e.tiles.map(t => t % w), ys = e.tiles.map(t => Math.floor(t / w)), x = Math.min(...xs), y = Math.min(...ys); app.fit({ x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 }, !!s.item); }
  }
  private say() {
    const now = this.scene(), touch = this.app.touch() || matchMedia('(pointer: coarse)').matches, tap = (t: string) => touch ? t.replace(/\bDouble-click to pick/g, 'Tap Pick up to lift').replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap').replace('Roll the wheel to zoom', 'Use two fingers to zoom') : t;
    const w = tap(this.run!.text(now)), t = now.waiting ? 'Looking good? Press the green button!' : tap(this.run!.hint(now));
    if (this.words.textContent !== w) this.words.textContent = w; if (this.hint.textContent !== t) this.hint.textContent = t; this.hint.hidden = !t;
  }
  /** Five times a second: has the player done it? */
  update() { if (!this.run) return; if (this.run.check(this.scene())) { const yay = this.run.yay(); this.app.sfx('good'); this.draw(yay); } else { this.say(); this.point(); } }
  /** Every frame, because the picture moves: the line round the lot, and the arrow over the spot or going from corner to corner. */
  frame(dt: number) {
    if (!this.run || this.marks.hidden) return; this.clock += dt; const v = this.app.game.view, g = this.ground, busy = this.app.root.classList.contains('drawing');
    this.lot.setAttribute('points', g ? [[g.x, g.y], [g.x + g.w, g.y], [g.x + g.w, g.y + g.h], [g.x, g.y + g.h]].map(([x, y]) => { const p = v.project(x, y); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ') : '');
    let at = this.spot?.up ? this.run.spot(this.scene()) : this.spot; if (g && this.app.tools.tool?.kind === 'barrier' && !busy) { const t = Math.min(1, Math.max(0, (this.clock % 2.6 - 0.4) / 1.5)), k = t * t * (3 - 2 * t); at = { x: g.x + 0.5 + k * (g.w - 1), y: g.y + 0.5 + k * (g.h - 1) }; }
    this.arrow.hidden = !at || busy; this.arrow.classList.toggle('drag', !!g); if (!at) return;
    const p = v.project(at.x, at.y, at.up ?? 0); this.arrow.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  }
}
