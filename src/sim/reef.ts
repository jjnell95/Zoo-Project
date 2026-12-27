// A reef is a set of ordinary, editable planting decisions. Even the bare
// sand is deliberate. The automatic garden must not grow into a swim lane.
import { PROPS } from '../content/index.ts';
import type { PropId, Sim } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { canClump } from '../core/roots.ts';
import { roomTiles, standTiles } from './blueprint.ts';
import { designSpecies } from './coastal.ts';
import { plantMenu } from './exhibit-plants.ts';
import { idealLeaf, leafOf } from './suitability.ts';
import type { Arrangement } from './habitats.ts';
import type { Enclosure } from './habitat-print.ts';
import type { Layout } from './arrange-exhibit.ts';

const beds = {
  head: {name:'Coral head',crown:['coral_knoll','elkhorn_coral','pillar_coral'],edge:['lettuce_coral','blue_sponge','sun_coral']},
  fan: {name:'Fan garden',crown:['sea_fan','sea_plume','black_coral'],edge:['sea_lace','feather_star','sea_whip']},
  rose: {name:'Anemone bed',crown:['rose_anemone','anemone'],edge:['button_polyps','anemone','bubble_coral']},
  shelf: {name:'Table reef',crown:['coral_bridge','table_coral','plate_coral'],edge:['giant_clam','staghorn_coral','organ_pipe']},
  meadow: {name:'Sea meadow',crown:['seagrass','turtle_grass'],edge:['turtle_grass','mermaid_fan','sea_lettuce']},
  kelp: {name:'Kelp forest',crown:['kelp','ribbon_kelp'],edge:['dulse','bladderwrack','feather_boa_kelp']},
  sponge: {name:'Sponge bed',crown:['blue_sponge','sponge'],edge:['feather_star','sea_lace']},
  river: {name:'Ribbon grass',crown:['vallisneria'],edge:['willow_moss','hornwort']},
  lake: {name:'Lake garden',crown:['waterweed','hornwort'],edge:['waterweed','willow_moss']},
} satisfies Record<string,{name:string;crown:PropId[];edge:PropId[]}>;
type Bed=keyof typeof beds;
export type ReefPatch={kind:Bed|'clear';wide:boolean};
export type Seascape='channel'|'lagoon'|'islets';
export function reefPalette(s:Sim,p:Enclosure,layout:Layout){
  if(!layout.print.rooms[0].salinity)return [];
  const menu=plantMenu(s,designSpecies(p),layout.print.soil);
  const eligible=(id:PropId)=>menu.undergrowth.includes(id);
  return (Object.keys(beds) as Bed[]).map(key=>{
    const {name,crown,edge}=beds[key];
    const main=crown.filter(eligible);
    return {key,name,crown:main,edge:edge.filter(eligible),icon:main[0]};
  }).filter(b=>b.crown.length);
}
type Palette=ReturnType<typeof reefPalette>;
export function reefSites(layout:Layout,patch?:ReefPatch,tile=0) {
  const {print:q}=layout;
  if(!q.rooms[0].salinity)return [];
  const occupied=new Set(q.stands.flatMap(b=>standTiles(q,b)));
  const tiles=roomTiles(q,q.rooms[0]).filter(t=>!occupied.has(t));
  if(!patch)return tiles;
  if(!tiles.includes(tile))return [];
  return tiles.filter(t=>Math.hypot(tx(q,t)-tx(q,tile),ty(q,t)-ty(q,tile))<=(patch.wide?2.28:1.06));
}

export function plantReef(s:Sim,p:Enclosure,layout:Layout,tiles:number[],order:Seascape|{patch:ReefPatch;at:number}):Arrangement|string {
  const palette=reefPalette(s,p,layout);
  if(!palette.length||!tiles.length)return 'Choose a tank with suitable plants and open floor.';
  const {frame:f,print:q}=layout, replace=new Set(tiles);
  const spots=p.arrangement?.plants.filter(m=>!replace.has(idx(q,f.x+Math.floor(m.x*f.w),f.y+Math.floor(m.y*f.h))))??[];
  const plants:Arrangement['plants']=[...spots];
  const result={furnishings:p.arrangement?.furnishings.slice()??[],plants};
  const place=(t:number,id:PropId|null,clump=false)=>{
    const x=tx(q,t)-f.x,y=ty(q,t)-f.y;
    const point={x:(x+.5)/f.w,y:(y+.5)/f.h,id};
    const rot=hash2(x,y,p.variation+59)*Math.PI*2;
    const scale=.93+Math.round(hash2(x,y,p.variation+86)*22)/100;
    plants.push(id?{...point,rot,scale,...(clump&&canClump(PROPS[id])?{clump:true}:{})}:point);
  };
  const choose=(b:Palette[number],t:number,core:boolean)=>{
    const options=core||!b.edge.length?b.crown:b.edge;
    return options[Math.floor(hash2(t,34,p.variation)*options.length)];
  };
  if(typeof order!=='string'){
    const {patch,at}=order;
    const bed=palette.find(b=>b.key===patch.kind);
    if(patch.kind!=='clear'&&!bed)return 'Choose a planting for this water type.';
    for(const t of tiles){
      const core=t===at||patch.wide&&Math.hypot(tx(q,t)-tx(q,at),ty(q,t)-ty(q,at))<=1;
      place(t,bed?choose(bed,t,core):null,t===at);
    }
    return result;
  }

  // Work across the longer dimension, so a narrow drawn tank keeps
  // its route too. Only the planted shoulders are roughened with noise.
  const residents=designSpecies(p);
  const mean=(what:(sp:typeof residents[number])=>number)=>residents.reduce((n,sp)=>n+what(sp),0)/residents.length;
  // Reef dwellers shelter in dense beds. Leave much more open water
  // for roaming swimmers, including in a mixed community.
  const thicket=residents.every(sp=>sp.biome==='reef'&&sp.foliage>.21);
  let leaf=mean(idealLeaf)*p.foliage*layout.area*(thicket?2.15:1.18);
  let rock=mean(sp=>sp.rocks)*p.rocks*layout.area/10;
  const stone=plantMenu(s,residents,q.soil).stone;
  const rocks=(['sea_stars','urchin_pool','mussel_bed','boulder','slate','basalt_columns'] as PropId[]).filter(id=>stone.includes(id));
  const candidates=tiles.map(t=>{
    const x=tx(q,t)-f.x,y=ty(q,t)-f.y,u=(x+.5)/f.w,v=(y+.5)/f.h;
    const [a,b]=f.w>=f.h?[u,v]:[v,u];
    const mid=.5+.109*Math.sin(6.28*a+.21*p.variation);
    const d=Math.abs(b-mid);
    const radius=Math.hypot((u-.5)*.95,(v-.5)*1.08);
    const island=Math.min(Math.hypot(a-.21,b-.36),Math.hypot(a-.54,b-.69),Math.hypot(a-.84,b-.32));
    const score=order==='channel'?Math.abs(d-.269):order==='lagoon'?Math.abs(radius-.364):island;
    const clear=order==='channel'?d<.138:order==='lagoon'?radius<.237:island>.253;
    const rank=score+hash2(x,y,p.variation+21)*.089;
    const block=Math.floor(a*4)+(b<mid?0:4);
    return {t,clear,rank,block};
  }).sort((a,b)=>a.rank-b.rank);
  let remaining=Math.floor(tiles.length*.71);
  for(const {t,clear,rank,block} of candidates){
    if(clear||!remaining){place(t,null);continue;}
    remaining--;
    const core=rank<(order==='islets'?.145:.092);
    if(rock>0&&rocks.length&&(!core||leaf<=0||hash2(t,4)<.15)){
      const id=rocks[Math.floor(hash2(t,14)*rocks.length)];
      place(t,id);rock-=PROPS[id].size;
    }else if(leaf>0){
      const bed=palette[(block+p.variation)%palette.length];
      const id=choose(bed,t,core);
      const cost=leafOf(PROPS[id]);
      const cluster=core&&canClump(PROPS[id])&&leaf>cost*3&&hash2(t,3)<.23;
      place(t,id,cluster);leaf-=cost*(cluster?3:1);
    }else place(t,null);
  }
  return result;
}
