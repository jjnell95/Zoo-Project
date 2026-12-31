import type { GuestGroup } from './types.ts';

export const GLIDERS=6;
export const GLIDER_SEATS=2*GLIDERS;
export const GLIDER_GROUPS=4;
/** The four fixed corners are clear of the swept wing tips. The
 * maximum family size is five with at least one rider aboard. */
export const GLIDER_RAILS=[[1.802,1.349],[1.575,1.575],[1.349,1.802],[1.815,1.815]].flatMap(([x,z])=>
  Array.from({length:GLIDER_GROUPS},(_,i)=>{
    const px=i%2?-x:x,pz=i<2?z:-z;
    return {x:px,y:.092,z:pz,heading:Math.atan2(-pz,-px),sit:false};
  })
);

/** Keep the two seats on a ray together when possible. The reservations
 * stay with the party, even when it passes out of the camera's view. */
export function openSeats(serving:GuestGroup[],first:number){
  const used=new Set<number>();
  for(const g of serving){
    const previous=g.visit?.gliders;
    if(!previous)return []; // let an earlier save finish its ride first
    for(const seat of previous)if(seat>=0)used.add(seat);
  }
  const pairs:number[]=[],singles:number[]=[];
  for(let i=0;i<GLIDERS;i++){
    const left=2*((first+i)%GLIDERS),right=left+1;
    if(!used.has(left)&&!used.has(right))pairs.push(left,right);
    else if(!used.has(left))singles.push(left);
    else if(!used.has(right))singles.push(right);
  }
  return pairs.concat(singles);
}

/** One entry per member, in walking order. Negative places are on a
 * stationary deck in the corner belonging to this party's service slot. */
export function seatFamily(size:number,slot:number,seats:number[],buyers:number[],count:number){
  const places=Array<number>(size);
  for(let i=0;i<count;i++)places[buyers[i]]=seats[i];
  let next=slot;
  for(let i=0;i<size;i++)if(places[i]===undefined){
    places[i]=-1-next;
    next+=GLIDER_GROUPS;
  }
  return places;
}
