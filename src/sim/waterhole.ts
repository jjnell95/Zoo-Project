import type { Animal, Sim, SpeciesDef } from '../core/types.ts';
import { atBank } from '../core/fishing.ts';
import { DIRS, clamp, inside, tileEdges } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { fits, maskFor, standable, wetAt, type Body, type Region } from './animal-nav.ts';

// Some browsers meet their needs from leaves and need no pond for
// suitability, but still take a drink when the player adds one.
export const drinks=(sp:SpeciesDef)=>sp.water==='drink'||sp.water==='swim'||sp.id==='giraffe'||sp.id==='okapi';
const fresh = TERRAIN_IDS.map(id=>TERRAIN[id].water==='fresh');

/** Only water in this enclosure and on this side of a rail is reachable.
 * The destination stays on land. Once there the animal faces the pool. */
export function drinkingEdge(s:Sim,t:number,exhibit:number){
  const w=s.state.world;
  if(s.d.exhibitAt[t]!==exhibit||wetAt(s,t))return;
  const x=t%w.w,y=Math.floor(t/w.w),edges=tileEdges(w,x,y);
  for(let i=0;i<4;i++){
    const [dx,dy]=DIRS[i];
    if(w.barrier[edges[i]]||!inside(w,x+dx,y+dy))continue;
    const wet=t+dx+dy*w.w;
    if(s.d.exhibitAt[wet]===exhibit&&fresh[w.terrain[wet]])
      return {x:x+.5+dx,y:y+.5+dy,dx,dy};
  }
}

/** Related groups come to water in spells, more frequently in the heat.
 * A new drinker increases the chance of the others following, without
 * interrupting feeding, sleep or a young animal following its mother. */
export function drinkingWeight(s:Sim,a:Animal,sp:SpeciesDef,r:Region,peers:readonly Animal[],hot:boolean){
  if(!r.shore.length||!drinks(sp)||a.act==='drink')return 0;
  const base=hot?1.24:.58;
  if(sp.groupMin<2||sp.diet==='carnivore')return base;
  const gap=hot?883:1237;
  const phase=(s.state.tick+Math.floor(hash2(r.id,sp.cost,s.state.seed)*gap))%gap;
  const lead=peers.some(b=>b!==a&&b.species===a.species&&b.plan==='drink');
  if(phase<152)return lead?14:6;
  return lead?1.9:base*.74;
}

/** Sample a bounded section of bank. Prefer dry, unoccupied stretches
 * near the others, taking turns at small pools instead of piling up. */
export function drinkingPlaces(s:Sim,a:Animal,sp:SpeciesDef,r:Region,peers:readonly Animal[],body:Body,
  worth:(x:number,y:number)=>number) {
  const list=r.shore,mask=maskFor(sp,false),start=Math.floor(hash2(a.id,s.state.tick,r.id)*list.length);
  const sites:{x:number;y:number;rank:number}[]=[];
  for(let i=0;i<Math.min(24,list.length);i++){
    const t=list[(start+i)%list.length],edge=drinkingEdge(s,t,r.id);
    if(!edge||!standable(s,t,mask))continue;
    // A drinking animal stands with its forefeet on the sloping bank
    // and nose over the surface. Leave room to turn on a dry tile.
    // An eland's long forward reach includes the horns above the muzzle.
    const distance=clamp(body.fore*.71+(a.species==='eland'?.116:.244),.655,1.15);
    const x=edge.x-edge.dx*distance,y=edge.y-edge.dy*distance;
    if(!fits(s,x,y,Math.atan2(edge.dy,edge.dx),body))continue;
    let gap=Infinity,kin=4;
    for(const b of peers)if(b!==a){
      const walking=atBank(b)&&b.act!=='drink'&&b.act!=='fish';
      const d=Math.hypot((walking?b.tx:b.x)-x,(walking?b.ty:b.y)-y);
      gap=Math.min(gap,d);
      if(b.plan==='drink'&&b.species===a.species)kin=Math.min(kin,d);
    }
    if(gap<Math.max(.5,body.half*2+.15))continue;
    const rank=worth(x,y)+hash2(a.id,t,s.state.tick)*.26-kin*.24-Math.max(0,1.23-gap)*1.54;
    sites.push({x,y,rank});
  }
  return sites.sort((a,b)=>b.rank-a.rank);
}
