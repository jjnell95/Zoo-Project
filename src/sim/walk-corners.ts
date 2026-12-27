// Only the cut-outs in an exhibit's own footprint can become verge beds.
// Leave open land beyond the shorter row for another exhibit to join.
import { BUILDINGS, PROPS } from '../content/index.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { growsOn } from '../core/roots.ts';
import type { PropId, Sim, TerrainId } from '../core/types.ts';
import { standTiles } from './blueprint.ts';
import type { RowLayout } from './exhibit-row.ts';

export const CORNERS={
  open:'Open corners',meadow:'Wildflowers',wood:'Woodland',shore:'Shore plants',
  marsh:'Wet meadow',seats:'Bench bays',view:'Lookouts',
};
export type Corner=keyof typeof CORNERS;
const mixes:Record<Exclude<Corner,'open'|'seats'|'view'>,[TerrainId,PropId[]]>={
  wood:['alder_litter',['maidenhair','royal_fern','wild_strawberry','trillium']],
  meadow:['fescue',['red_clover','lavender','poppy','lupine']],
  marsh:['flood_meadow',['sedge','iris','marsh_marigold','soft_rush','cardinal_flower']],
  shore:['coastal_turf',['sea_oats','sea_lavender','dune_grass','glasswort']],
};

export function fillCorners(sim:Sim,p:Blueprint,homes:RowLayout['homes'],mode:Corner='open'){
  if(mode==='open')return 0;
  const blocked=new Set(p.stands.flatMap(b=>standTiles(p,b)));
  const seats=p.stands.filter(b=>b.def==='bench').map(q=>idx(p,q.x,q.y));
  let places=0;
  for(const {x,y,print:q} of homes){
    // Walk in from the guest side. Filters and solid banks block further
    // progress. No diagonal leaps or paths marooned behind a fence.
    const dir=q.path[0]?1:-1;
    const start=dir===1?y:y+q.h-1;
    const near:number[]=[];
    for(let i=x;i<x+q.w;i++){
      for(let d=1;d<=Math.min(4,q.h-1);d++){
        const t=idx(p,i,start+dir*d);
        if(p.soil[t]||p.path[t]||blocked.has(t))break;
        near.push(t);
      }
    }
    if(mode==='seats'||mode==='view'){
      for(const t of near){
        p.path[t]=p.path[idx(p,tx(p,t),start)];
        if(p.edging)p.edging[t]=p.edging[idx(p,tx(p,t),start)];
      }
      if(mode==='seats'&&sim.unlocked(BUILDINGS.bench)){
        near.sort((a,b)=>dir*(ty(p,b)-ty(p,a)));
        for(const t of near){
          const a=tx(p,t),b=ty(p,t);
          if(seats.some(v=>Math.hypot(tx(p,v)-a,ty(p,v)-b)<2.5))continue;
          seats.push(t);p.stands.push({x:a,y:b,def:'bench',rot:dir===1?2:0});
        }
      }
    }else{
      const [soil,mix]=mixes[mode];
      const palette=mix.filter(k=>PROPS[k].size===1&&growsOn(PROPS[k],null)&&sim.unlocked(PROPS[k]));
      if(!palette.length)continue;
      for(const t of near){
        const a=tx(p,t),b=ty(p,t),count=hash2(a,b,821)<.46?3:2;
        p.soil[t]=soil;
        const side=Math.floor(hash2(a,b,553)*4);
        for(let i=0;i<count;i++){
          const def=palette[Math.floor(hash2(a,b,13+i)*palette.length)];
          const cell=(side+[0,2,1][i])%4;
          p.plants.push({def,x:a+(cell===0||cell===3?.25:.75),y:b+(cell<2?.25:.75),
            scale:.89+.21*hash2(t,i,993),rot:6.28*hash2(t,i,33)});
        }
      }
    }
    places+=near.length;
  }
  return places;
}
