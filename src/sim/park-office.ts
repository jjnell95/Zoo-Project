// A growth plan only opens places at the gate. The ordinary simulation
// still supplies the demand, charges tickets and provides every service.
import { TICKS_PER_DAY, type GameState, type Sim } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { angry } from './guest-feedback.ts';
import { inGrounds, people, visitorMood } from './admissions.ts';
import { careNeeds, residentsByExhibit } from './care-plan.ts';
import { gaps } from './ruins.ts';
import { dueRepairs, failingFences, feebleFences, isPreventiveRepair } from './staff-jobs.ts';

export const STEADY_DAYS = 5;
export const FULL_ENOUGH = .85;
export const HAPPY_ENOUGH = 72;
// A strong average can conceal a whole platform of stranded visitors.
// Let a handful of unhappy guests in a small park go through normally.
export const ANGRY_PERCENT=5, ANGRY_MINIMUM=10;
export function growthStep(limit: number) {
  return limit < 250 ? 25 : limit < 1000 ? 100 : limit < 3000 ? 250 : limit < 12000 ? 500 : 1000;
}

export function startGrowth(st: GameState, target: number) {
  // A new plan starts where the park is today, even if a previous
  // ceiling was much higher. Respect a smaller existing head count cap.
  const limit = Math.min(target, st.growth?.limit ?? st.guestLimit ?? target, Math.max(100, inGrounds(st)));
  return { target, limit, steady: 0 };
}

export type Concern = 'gate' | 'safety' | 'care' | 'clean' | 'services';
export type Hold = { area: Concern; reason: string };

/** Read once per game day during gradual growth, or on demand when
 * opening the office. No route searches, dispatches, messages or edits. */
export function parkCheck(s: Sim) {
  const st = s.state, w = st.world, staff = st.staff;
  const here = inGrounds(st), mood = visitorMood(st.guests);
  const upset=st.guests.reduce((sum,g)=>sum+(angry(g)?people(g):0),0);
  const closed = st.buildings.some(b => b.def === 'entrance' && !b.open);
  const herds = residentsByExhibit(st.animals);
  const active = (type: string) => staff.filter(p => p.task.type === type && !p.dive?.served);
  const working = (type: string) => active(type).length;
  const patients = new Set(active('heal').map(p => p.task.id));
  const loose = st.animals.filter(a => !a.exhibit && a.escaped).length;
  const sick = st.animals.filter(a => a.sick);
  const waiting = sick.filter(a => !patients.has(a.id)).length;
  const critical = sick.some(a => a.health < 35);
  let hungry = 0, empty = 0, starving = 0, missed = 0, dirty = 0, filthy = 0, water = 0;
  for (const e of st.exhibits) {
    const residents = herds.get(e.id);
    if (!residents) continue;
    const needs = careNeeds(s, e, residents);
    if (needs.empty) empty++;
    if (needs.hungry) hungry++;
    if (needs.hungry && needs.empty) missed++;
    if (needs.low && needs.low.hunger < 10) starving++;
    if (needs.foul) water++;
    if (e.dirt >= 45) dirty++;
    if (e.dirt >= 75) filthy++;
  }

  let litter = 0, full = 0, bins = 0;
  for (let i = 0; i < w.litter.length; i++) if (w.litter[i] && w.path[i]) litter++;
  for (const b of st.buildings) if (BUILDINGS[b.def].role === 'bin') {
    bins++;
    if (b.litterLoad >= 100) full++;
  }
  const maintenance = staff.filter(p => p.role === 'groundskeeper').length;
  const panels=dueRepairs(s), repairs=panels.length;
  const early=panels.filter(p=>isPreventiveRepair(w,p)).length;
  const broken = gaps(s).length;
  const failing = failingFences(s).filter(p => herds.has(p.ea) || herds.has(p.eb)).length;
  const weak = feebleFences(s).length;

  // A single routine chore or a stable patient with a vet en route
  // needn't stop a large zoo. A real emergency always takes priority.
  const holds: Hold[] = [];
  const hold = (area: Concern, reason: string) => holds.push({ area, reason });
  if (closed) hold('gate', 'The entrance is closed.');
  if (loose) hold('safety', 'An animal is loose.');
  if (broken) hold('safety', 'A fallen fence needs rebuilding.');
  if (weak) hold('safety', 'An exhibit needs a stronger fence.');
  if (failing) hold('safety', 'A fence could give way.');
  if (starving) hold('care', 'An animal is extremely hungry. Check its feeding spot.');
  else if (missed) hold('care', 'A hungry animal has no food.');
  if (critical) hold('care', 'A sick animal is in poor health.');
  else if (waiting) hold('care', 'A sick animal is waiting for a veterinarian.');
  if (water) hold('care', 'A tank needs clean water.');
  if (filthy > Math.floor(herds.size / 40) || dirty > Math.max(2, herds.size * .15))
    hold('care', 'Exhibit cleaning is falling behind.');
  const capacity=Math.max(6,maintenance*2);
  if(repairs>capacity)hold('safety',!maintenance?'Hire a maintenance worker to repair fences.':repairs-early>capacity?'Fence repairs are piling up.':
    'Crews are catching up on preventive fence work.');
  if (litter > Math.max(3, maintenance) || full > Math.floor(maintenance / 4))
    hold('clean', 'The paths need more cleanup.');
  if (mood !== null && mood < HAPPY_ENOUGH) hold('services', 'Average mood is below ' + HAPPY_ENOUGH + ' out of 100.');
  else if(upset>=ANGRY_MINIMUM && upset*100>=ANGRY_PERCENT*here)
    hold('services','At least '+ANGRY_PERCENT+'% of guests are angry. Check Guest mood.');
  return {
    here, mood, upset, closed, holds, loose, sick: sick.length, waiting, hungry, empty, missed, starving, water, dirty, filthy,
    litter, full, bins, maintenance, repairs, early, broken, failing, weak,
    feeding: working('feed'), cleaning: working('clean') + working('filter'), treating: patients.size,
    tidying: working('sweep') + working('empty'), mending: working('repair'),
  };
}
export type ParkCheck = ReturnType<typeof parkCheck>;

export function tickGrowth(s: Sim) {
  const st = s.state, plan = st.growth;
  if (!plan || plan.limit >= plan.target || st.tick % TICKS_PER_DAY) return;
  const check = parkCheck(s);
  if (check.holds.length) { plan.steady = 0; return; }
  plan.steady = Math.min(STEADY_DAYS, plan.steady + 1);
  if (plan.steady < STEADY_DAYS || check.here < FULL_ENOUGH * plan.limit) return;
  plan.limit = Math.min(plan.target, plan.limit + growthStep(plan.limit));
  plan.steady = 0;
}
