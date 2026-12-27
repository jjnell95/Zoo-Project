// First impressions on adoption. These calculations use no simulation
// randomness, so moving the pointer cannot change a future animal.
import type { Animal, Exhibit, Sim, SpeciesDef } from '../core/types.ts';
import { BUILDINGS, PROPS, SPECIES } from '../content/index.ts';
import { clamp, inside, tileEdges } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { centre } from './derive.ts';
import { waterAt } from './world.ts';
import { bodyOf, fits, type Body } from './animal-nav.ts';

interface Point { x: number; y: number }

/** Have room around the animal as well as under it. Shrubs, leaves
 * and flowers are fine. A full canopy or a hut can hide a whole group. */
function cover(s: Sim, t: number) {
  const w=s.state.world,x=t%w.w,y=Math.floor(t/w.w);
  let cost=0;
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    if(!inside(w,i,j))continue;
    const k=i+j*w.w, b=s.d.buildingAt[k];
    if(b && BUILDINGS[s.d.byId.building(b)!.def].shelter)cost+=.65;
    for(const p of s.d.propsAt.get(k)??[]){
      const def=PROPS[p.def];
      if(k===t)cost+=def.height>.55 ? 3.6 : .25;
      else if(def.kind==='tree'&&def.height*p.scale>1)cost+=1.35;
    }
  }
  return Math.min(5,cost);
}

export type Landing=Pick<Animal,'x'|'y'|'species'>;
export function arrivalSpots(s: Sim, ex: Exhibit, def: SpeciesDef, aim: Point, tiles: number[], n: number, residents: readonly Landing[]) {
  const w=s.state.world;
  // Let swimmers arrive on the bank with their group. A player who
  // points directly at the pond can still place them in the water.
  const target= Math.floor(aim.x)+Math.floor(aim.y)*w.w;
  const bank=!ex.tank && def.water==='swim' && !waterAt(w,target);
  const open=tiles.map(t=>{
    const p=centre(w,t);
    const rim=tileEdges(w,p.x|0,p.y|0).some(e=>w.barrier[e]);
    const cost=Math.hypot(p.x-aim.x,p.y-aim.y)+(rim ? .92 : 0)+(bank&&waterAt(w,t)?5.5:0)+.49*hash2(t,ex.id,37);
    // Break up the rows without moving anyone off their tile.
    const spread=rim ? .095 : .315;
    p.x+=spread*(hash2(t,ex.id,21)-.5);
    p.y+=spread*(hash2(t,ex.id,23)-.5);
    return {p,cost,t};
  });
  // Avoid scoring every resident against a park-sized open range.
  const limit=Math.max(64,n*8);
  if(open.length>limit){
    open.sort((a,b)=>a.cost-b.cost);
    open.length=limit;
  }
  const spots:Point[]=[], own=bodyOf(def.id,def.size);
  if(!ex.tank)for(const candidate of open)candidate.cost+=cover(s,candidate.t);
  const reserve=(p:Point,b:Body)=>{
    // A gazelle needs more room next to an elephant than another gazelle.
    const separation=clamp(.7+.46*(own.fore+own.aft+b.fore+b.aft),1.48,3.1);
    for(const q of open)q.cost+=Math.max(0,separation-Math.hypot(p.x-q.p.x,p.y-q.p.y))*5;
  };
  for(const a of residents)reserve(a,bodyOf(a.species,SPECIES[a.species].size));
  while(spots.length<n){
    let best=0;
    for(let i=1;i<open.length;i++)if(open[i].cost<open[best].cost)best=i;
    const here=open.splice(best,1)[0].p;
    spots.push(here);
    reserve(here,own);
  }
  return spots;
}

/** Keep the animal's own bearing when there's room. Otherwise try
 * turning before it would have to jostle a neighbour or a fence. */
export function arrivalHeading(s: Sim, a: Animal) {
  const body=bodyOf(a.species,SPECIES[a.species].size),near=[];
  for(const q of s.d.animalsIn(a.exhibit)){
    if(q===a)continue;
    const other=bodyOf(q.species,SPECIES[q.species].size);
    const gap=body.half+other.half+.14;
    if(Math.hypot(q.x-a.x,q.y-a.y)>Math.max(body.aft,body.fore)+Math.max(other.aft,other.fore)+gap)continue;
    near.push({q,other,gap,c:Math.cos(q.heading),d:Math.sin(q.heading)});
  }
  let best=a.heading, most=0;
  for(let step=0;step<12;step++){
    const angle=a.heading+step*2.399963;
    if(!fits(s,a.x,a.y,angle,body))continue;
    let room=1;
    const u=Math.cos(angle),v=Math.sin(angle);
    for(const {q,other,gap,c,d} of near){
      for(const off of [-body.aft*.88,-body.aft*.42,0,body.fore*.5,body.fore]){
        const x=a.x+u*off-q.x,y=a.y+v*off-q.y;
        const t=clamp(x*c+y*d,-other.aft*.86,other.fore);
        room=Math.min(room,Math.hypot(x-c*t,y-d*t)/gap);
      }
    }
    if(room>most){best=angle;most=room;}
    if(room===1)break;
  }
  return Math.atan2(Math.sin(best),Math.cos(best));
}
