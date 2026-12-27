import type {Animal,Sim,SpeciesId} from '../core/types.ts';
import {SPECIES,TERRAIN_IDS,soilType} from '../content/index.ts';
import {flat, groundY} from '../core/grid.ts';
import {bodyFor,setOut,settle} from './animal-mind.ts';
import {maskFor,standable,tileAt,type Region} from './animal-nav.ts';

const weight:Partial<Record<SpeciesId,number>>={
  european_badger:4.2,crested_porcupine:2.4,cape_porcupine:2.5,brush_tailed_porcupine:1.85,sand_cat:1.4,
  sloth_bear:2.66,american_badger:4.4,honey_badger:2.6,aardvark:2.8,armadillo:2,prairie_dog:2.6,
  kiwi:5.1,mole_rat:4.4,echidna:3.9,ground_pangolin:3.2,raccoon:.66,crab_raccoon:.78,
  meerkat:1.9,wombat:1.8,fennec:1.2,pangolin:1.35,
};
export const diggingWeight=(id:SpeciesId)=>weight[id]??0;
const soil=TERRAIN_IDS.map(id=>soilType(id));
const soft=new Set(['sand','redearth','mud','prairie','lawn','savanna','jungle','woodland','taiga']);

function loose(s:Sim,a:Animal,t:number){
  return s.d.exhibitAt[t]===a.exhibit&&soft.has(soil[s.state.world.terrain[t]])&&
    !s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.length&&standable(s,t,maskFor(SPECIES[a.species],false));
}

/** Scrape a patch of open soil. Prefer sand over turf, stay out of the
 * feeding area and leave space by another animal's forepaws. */
export function dig(s:Sim,a:Animal,r:Region,peers:readonly Animal[]){
  if(!diggingWeight(a.species))return false;
  const w=s.state.world,food=s.d.byId.exhibit(a.exhibit)?.foodAt;
  const gap=bodyFor(s,a).fore+.54;
  const sites=[];
  for(const t of r.dry){
    if(t===food||!loose(s,a,t))continue;
    const x=t%w.w+.5,y=Math.floor(t/w.w)+.5,reach=Math.hypot(x-a.x,y-a.y);
    if(peers.some(b=>b!==a&&(Math.hypot(b.x-x,b.y-y)<gap||
      (b.plan==='dig'&&Math.hypot(b.tx-x,b.ty-y)<gap))))continue;
    const ground=soil[w.terrain[t]],level=groundY(w,x,y);
    // A level ledge gives the hind feet purchase and leaves room for
    // loose earth to fly back, without a bank across the muzzle.
    const rise=Math.max(groundY(w,x-.83,y),groundY(w,x+.83,y),groundY(w,x,y-.83),groundY(w,x,y+.83))-level;
    const rank=Math.abs(reach-1.5)-(ground==='sand'||ground==='redearth'?2.1:0)+
      (flat(w,t%w.w,Math.floor(t/w.w))?0:7)+Math.max(0,rise)*4;
    sites.push({x,y,rank});
  }
  return sites.sort((p,q)=>p.rank-q.rank).slice(0,10).some(p=>setOut(s,a,SPECIES[a.species],'dig',p.x,p.y));
}

export function scratch(s:Sim,a:Animal){
  if(!diggingWeight(a.species)||!loose(s,a,tileAt(s,a.x,a.y))){
    a.plan=null;settle(s,a,'idle',8,16);return;
  }
  settle(s,a,'enrich',54,96);
}
