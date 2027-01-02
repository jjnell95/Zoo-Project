import { isTankDepth, resizeSwim, tankDepth, type TankDepth } from '../core/tank-depth.ts';
import { isProgram, tourProgram, type MarineProgram } from '../core/marine.ts';
import { isTankLight } from '../core/tank-light.ts';
// Paint, zoo colors, fence stain, aquarium light, the words on a sign and the award on a trophy. All of it is free, for show, and one step of undo.
import { canDesign, isFacade } from '../content/architecture.ts';
import type { Building, Coat, Facade, Command, Exhibit, GameState, Outcome } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { isCourse, type Course } from '../core/lure.ts';
import { isCoat, isColors, isPaint, paintable, stainable, tidyCoat } from '../content/paints.ts';
import { idx } from '../core/grid.ts';
import { barrierAt, perimeter } from './exhibits.ts';
import { cleanText, type Edit, type SimCore } from './sim-core.ts';
import { isSign, MOST_WORDS } from './signs.ts';
import { awardIssue, isTrophy } from './trophies.ts';

export type LookCommand = Extract<Command, { type: 'paint' | 'zooColors' | 'stain' | 'tankDepth' | 'tankLight' | 'signWords' | 'showAward' | 'renovate' }>;
type LookPlan = Outcome & { build?: (ed: Edit) => void };
const no = (reason: string): LookPlan => ({ ok: false, cost: 0, reason });
/** Set a field that may be absent, and remember how it was. `find` looks the thing up again: undo may come long after. */
export function dress<T extends object, K extends keyof T>(find: () => T | undefined, key: K, v: T[K] | undefined): LookPlan {
  const put = (o: T | undefined, x: T[K] | undefined) => { if (!o) return; if (x === undefined) delete o[key]; else o[key] = x; };
  return { ok: true, cost: 0, build: ed => { const was = find()?.[key]; ed.log.push(() => put(find(), was)); put(find(), v); } };
}
export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Has this exhibit any fence that takes paint? */
export const hasWood = (c: SimCore, e: Exhibit) => perimeter(c, e).some(x => { const f = barrierAt(c.state.world, x); return f && stainable(f.id); });

export function planLook(c: SimCore, cmd: LookCommand): LookPlan {
  if (cmd.type === 'zooColors') {
    const colors = cmd.colors ?? undefined;
    if (colors !== undefined && !isColors(colors)) return no('There are no such colors.');
    return same(c.state.colors, colors) ? no('Those are the zoo’s colors already.') : dress<GameState, 'colors'>(() => c.state, 'colors', Array.isArray(colors) ? [...colors] : colors);
  }
  if(cmd.type==='tankDepth'){
    const find=()=>c.d.byId.exhibit(cmd.exhibit),e=find();
    if(!e?.tank)return no('Choose an aquarium tank.');
    if(!isTankDepth(cmd.depth))return no('Choose a water depth.');
    if(tankDepth(e)===cmd.depth)return no('This tank already has that depth.');
    const set=(depth?:TankDepth)=>{
      const room=find();
      if(!room?.tank)return;
      const before=tankDepth(room);
      if(depth===undefined)delete room.tankDepth;
      else room.tankDepth=depth;
      for(const a of c.d.animalsIn(room.id)){
        for(const k of ['z','pz','tz'] as const)a[k]=resizeSwim(a[k],before,tankDepth(room));
      }
      c.d.versions.exhibits++;
    };
    return {ok:true,cost:0,build:ed=>{
      const was=e.tankDepth;
      // Scaling there and back rounds. An undo on the spot wants the very numbers.
      for(const a of c.d.animalsIn(e.id))ed.animals.set(a.id,{...a});
      ed.log.push(()=>set(was));
      set(cmd.depth===tankDepth()?undefined:cmd.depth);
    }};
  }
  if (cmd.type === 'tankLight') {
    const find = () => c.d.byId.exhibit(cmd.exhibit), e = find();
    if (!e?.tank) return no('Choose an aquarium tank.');
    if (cmd.light !== null && !isTankLight(cmd.light)) return no('Choose an aquarium light.');
    const light = cmd.light ?? undefined;
    return e.tankLight === light ? no('This lighting is already in use.') : dress(find, 'tankLight', light);
  }
  if (cmd.type === 'stain') {
    const e = c.d.byId.exhibit(cmd.exhibit), stain = cmd.stain ?? undefined;
    if (!e) return no('That exhibit is not there any more.');
    if (stain !== undefined && !isPaint(stain)) return no('There is no such paint.');
    if (!hasWood(c, e)) return no(`The fence of ${e.name} does not take paint.`);
    return e.stain === stain ? no('That fence is that color already.') : dress<Exhibit, 'stain'>(() => c.d.byId.exhibit(cmd.exhibit), 'stain', stain);
  }
  const b = c.d.byId.building(cmd.building), find = () => c.d.byId.building(cmd.building);
  if (!b) return no('That building is already gone.');
  if (cmd.type === 'renovate') {
    if (!canDesign(b.def)) return no('That building cannot be remodeled.');
    if (cmd.facade !== null && !isFacade(cmd.facade)) return no('Check the building design.');
    if (cmd.coat !== null && !isCoat(cmd.coat)) return no('There is no such paint.');
    const facade = cmd.facade ? { ...cmd.facade } : undefined, coat = tidyCoat(cmd.coat);
    if (same(b.facade, facade) && same(b.paint, coat)) return no('It looks that way already.');
    return { ok: true, cost: 0, build: ed => {
      dress(find, 'facade', facade).build!(ed);
      dress(find, 'paint', coat).build!(ed);
    } };
  }
  if (cmd.type === 'paint') {
    if (!paintable(b.def)) return no(`There is nothing to paint on the ${BUILDINGS[b.def].name.toLowerCase()}.`);
    if (cmd.coat !== null && !isCoat(cmd.coat)) return no('There is no such paint.');
    const coat = tidyCoat(cmd.coat);
    return same(b.paint, coat) ? no('It is painted that way already.') : dress<Building, 'paint'>(find, 'paint', coat);
  }
  if (cmd.type === 'showAward') {
    if (!isTrophy(b.def)) return no('Only a trophy can show an award.');
    const award = cmd.award ?? undefined, issue = award !== undefined && awardIssue(c.state, award, b.id);
    if (issue) return no(issue);
    return b.award === award ? no('It shows that already.') : { ok: true, cost: 0, build: ed => { dress(find, 'award', award).build!(ed); ed.touched.tiles.add(idx(c.state.world, b.x, b.y)); } };      // a blank one is no sight
  }
  if (!isSign(b.def)) return no('There is no room for words on that.');
  const words = signWords(cmd.words);
  return b.words === words ? no('That is what it says already.') : dress<Building, 'words'>(find, 'words', words);
}
/** Plain text, short, or nothing at all. */
export const signWords = (v: unknown): string | undefined => (typeof v === 'string' && cleanText(v, MOST_WORDS)) || undefined;
/** What a new building brings along of its own looks, as far as it can wear it. */
export function finish(b: Building, cmd: { paint?: Coat; words?: string; facade?: Facade; course?:Course; program?:MarineProgram; award?: string }): Building {
  if(b.def==='show_stadium'&&isProgram(cmd.program))b.program=tourProgram(cmd.program);
  if(b.def==='lure_reel'){
    if(isCourse(cmd.course))b.course=[...cmd.course];else delete b.course;
  }
  const paint = isCoat(cmd.paint) && paintable(b.def) ? tidyCoat(cmd.paint) : undefined, words = isSign(b.def) ? signWords(cmd.words) : undefined;
  if (canDesign(b.def) && isFacade(cmd.facade)) b.facade = { ...cmd.facade };
  if (cmd.award && isTrophy(b.def)) b.award = cmd.award;
  if (paint) b.paint = paint; if (words) b.words = words; return b;
}
/** Paint and words from a save are known to be paint and words. What they are on may still have no use for them. */
export function mendLooks(all: Building[]): void {
  const shown = new Set<string>();
  for (const b of all) {
    if (b.award !== undefined) { if (!isTrophy(b.def) || shown.has(b.award)) delete b.award; else shown.add(b.award); }      // one trophy to an award
    if(b.course&&b.def!=='lure_reel')delete b.course;
    if (b.facade && !canDesign(b.def)) delete b.facade;
    if (b.paint && !(paintable(b.def) && tidyCoat(b.paint))) delete b.paint;
    if (b.words !== undefined) { const words = isSign(b.def) ? signWords(b.words) : undefined; if (words) b.words = words; else delete b.words; }
  }
}
