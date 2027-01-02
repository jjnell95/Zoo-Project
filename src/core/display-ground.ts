import type { SpeciesId } from './types.ts';

export const crane=(id:SpeciesId)=>id==='red_crowned_crane'||id==='sandhill_crane'||id==='crowned_crane';
/** Pairs that dance on dry land and need a clearing to do it in. */
export const groundDancer=(id:SpeciesId)=>crane(id)||id==='blue_footed_booby';

/** A three-tile clearing with space for a pair to turn towards each
 * other and spread their wings. Prefer level, open approaches inside the
 * outline and leave as much of the fringe as possible for planting. */
export function displayGround(w:number,outline:ReadonlySet<number>,dry:ReadonlySet<number>,bank?:ReadonlySet<number>){
  let score=-Infinity,clearing:number[]=[];
  const inside=(t:number,n:number)=>Math.abs(t%w-n%w)<=1&&outline.has(n);
  const open=(k:number)=>[k-1,k+1,k-w,k+w].filter(t=>inside(k,t)&&dry.has(t)).length;
  for(const t of dry)for(const d of [1,w]){
    const a=t-d,b=t+d;
    if(!inside(t,a)||!inside(t,b)||!dry.has(a)||!dry.has(b))continue;
    const stripe=[a,t,b];
    const room=stripe.reduce((n,k)=>n+open(k)+(bank?.has(k)?1:0),0);
    const fit=room+stripe.reduce((n,k)=>n+[k-1,k+1,k-w,k+w].filter(q=>inside(k,q)).length*3,0);
    if(fit>score){score=fit;clearing=stripe;}
  }
  return clearing;
}
