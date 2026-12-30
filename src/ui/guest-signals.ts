import type { GuestGroup } from '../core/types.ts';
import { longWait, needsNow, worstLoss, type Problem, URGENT } from '../sim/guest-comfort.ts';

export const PROBLEM:Record<Problem,string>={
  thirst:'Very thirsty', energy:'Exhausted', bladder:'Needs a restroom', hunger:'Very hungry',
  transit:'Waiting for transit', line:'Service queue', ticket:'Ticket price', table:'Nowhere to sit for lunch',
  price:'Shop or service price',view:'Poor view', care:'Animal care', litter:'Litter', scenery:'Bare paths',
  crowd:'Crowded viewing', danger:'Frightened',variety:'Too little to see',unknown:'No recorded cause',
};
export function guestSignal(g:GuestGroup,tick:number){
  const issues:string[]=[];
  if(longWait(g,tick))issues.push(PROBLEM.transit);
  if(g.visit?.line&&tick-g.visit.line>=60)issues.push(PROBLEM.line);
  if(g.visit?.refused)issues.push(PROBLEM.ticket);
  if(g.state==='flee')issues.push(PROBLEM.danger);
  for(const n of needsNow)if(g[n]<URGENT)issues.push(PROBLEM[n]);
  if(issues.length)return issues.join(' · ');
  if(g.mood<40){
    const cost=worstLoss(g);
    if(cost)return 'Biggest setback · '+PROBLEM[cost[0]];
    if(g.visit?.missed)return 'Earlier · '+PROBLEM[g.visit.missed.need];
    return g.visit?.gripe||PROBLEM.unknown;
  }
  return '';
}
