import { hash2 } from '../core/rng.ts';
import { findSeats, SHOW_SEATS } from '../core/stands.ts';
import type { GuestGroup, Sim } from '../core/types.ts';

/** A party on the map can represent several identical families in the
 * accounts. Store a seat for every visible person, including the children. */
export function occupied(s:Sim,id:number) {
  const taken=new Set<number>();
  for(const g of s.state.guests){
    const a=g.visit?.aisle;
    if(a?.venue===id)for(const i of a.seats)taken.add(i);
  }
  return taken;
}

export function roomInStands(s:Sim,id:number,n:number){
  let places=SHOW_SEATS.length-n;
  for(const g of s.state.guests){
    if(g.visit?.aisle?.venue===id||g.goal.type==='building'&&g.goal.id===id&&(g.state==='walk'||g.state==='use')){
      places-=g.members.length;
      if(places<0)return false;
    }
  }
  return true;
}

export function allocateSeats(s:Sim,id:number,g:GuestGroup){
  return findSeats(occupied(s,id),g.members.length,Math.floor(hash2(g.id,id,27)*SHOW_SEATS.length));
}
