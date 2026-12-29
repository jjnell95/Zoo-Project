import { type Building, type GuestGroup, type GameState } from '../core/types.ts';

// Parties in a busy zoo can stand for several similar families.
// Gate limits, reports and payments must all count the same people.
export const people=(g:GuestGroup)=>g.members.length*(g.visit?.parties??1);
export const inGrounds=(s:GameState)=>s.guests.reduce((n,g)=>n+people(g),0);
export const watching=(g:GuestGroup)=>g.state!=='leave'&&g.state!=='arrive'&&g.state!=='flee';
export function visitorMood(list:readonly GuestGroup[]){
  let sum=0,count=0;
  for(const g of list)if(watching(g)){
    const n=people(g);
    sum+=n*g.mood;count+=n;
  }
  return count?Math.round(sum/count):null;
}
export const available=(s:GameState)=>s.guestLimit?Math.max(0,s.guestLimit-inGrounds(s)):Infinity;

/** How many parties can be out on the paths at once. Beyond it each of them stands for several like it.
 * More of them look like a bigger crowd and are one: longer lines, more litter and more faces at the fence. */
export const CROWDS={usual:170,busy:400,packed:800} as const;
export type CrowdSize=keyof typeof CROWDS;
export const mostParties=(s:GameState)=>CROWDS[s.crowd??'usual'];

/** Track actual queue outcomes this month separately from the number
 * of groups waiting now. A long line can clear before a manager sees it. */
export function lineOutcome(b:Building,g:GuestGroup,now:number,result:'served'|'left'|'full'|'price'){
  const start=g.visit?.line;
  if(!start&&result==='served')return;
  const record=b.lines??={wait:0,count:0,left:0,full:0,price:0};
  const size=people(g);
  if(start&&start<=now){
    record.wait+=(now-start)*size;
    record.count+=size;
  }
  if(result!=='served')record[result]+=size;
}
