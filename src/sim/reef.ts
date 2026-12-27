import { forageMenus } from '../core/foraging.ts';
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
import { plantTarget } from './plant-beds.ts';
import { leafOf } from './suitability.ts';
import type { Arrangement } from './habitats.ts';
import type { Enclosure } from './habitat-print.ts';
import type { Layout } from './arrange-exhibit.ts';

const beds = {
  head: {name:'Coral head',crown:['coral_knoll','elkhorn_coral','pillar_coral'],edge:['lettuce_coral','blue_sponge','sun_coral']},
  fan: {name:'Fan garden',crown:['sea_fan','sea_plume','black_coral'],edge:['sea_lace','feather_star','sea_whip']},
  rose: {name:'Anemone bed',crown:['rose_anemone','anemone'],edge:['button_polyps','anemone','bubble_coral']},
  shelf: {name:'Table reef',crown:['coral_bridge','table_coral','plate_coral'],edge:['giant_clam','staghorn_coral','organ_pipe']},
  meadow: {name:'Sea meadow',crown:['seagrass','turtle_grass','manatee_grass'],edge:['shoal_grass','feather_caulerpa','sea_lettuce']},
  kelp: {name:'Kelp forest',crown:['kelp','ribbon_kelp','bull_kelp','sugar_kelp'],edge:['dulse','oarweed','feather_boa_kelp']},
  sponge: {name:'Sponge bed',crown:['blue_sponge','sponge','vase_sponge','barrel_sponge'],edge:['feather_star','sea_lace','tree_worms']},
  rosewall: {name:'Coral cascade',crown:['carnation_coral','scroll_coral'],edge:['star_polyps','tree_worms','gracilaria']},
  grass: {name:'Sea grapes',crown:['sea_grapes','feather_caulerpa'],edge:['shoal_grass','gracilaria','sea_lettuce']},
  mangrove: {name:'Mangrove roots',crown:['mangrove_root'],edge:['manatee_grass','shoal_grass','sea_grapes']},
  vent: {name:'Deep vents',crown:['tube_worms','glass_sponge'],edge:['wire_coral','sea_pen','blue_sponge']},
  glass: {name:'Sponge forest',crown:['glass_sponge'],edge:['sea_pen','feather_star','sea_lace']},
  river: {name:'Ribbon grass',crown:['vallisneria'],edge:['willow_moss','hornwort']},
  amazon: {name:'Sword plants',crown:['amazon_sword','red_rotala'],edge:['hairgrass','willow_moss','fanwort']},
  driftwood: {name:'Sunken roots',crown:['sunken_root'],edge:['willow_moss','java_fern','hairgrass']},
  fern: {name:'Fern garden',crown:['java_fern','tiger_lotus'],edge:['hairgrass','willow_moss']},
  lotus: {name:'Lotus pool',crown:['tiger_lotus','fanwort'],edge:['red_rotala','hairgrass']},
  lake: {name:'Lake garden',crown:['waterweed','hornwort'],edge:['waterweed','willow_moss']},
} satisfies Record<string,{name:string;crown:PropId[];edge:PropId[]}>;
type Bed=keyof typeof beds;
export type ReefPatch={kind:Bed|'clear';wide:boolean};
export type Seascape='channel'|'lagoon'|'islets'|'forest'|'cove'|'ridges';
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
    const scale=(93+Math.round(hash2(x,y,p.variation+86)*22))/100;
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
  let leaf=mean(plantTarget)*p.foliage*layout.area;
  // Put the tall silhouette at the back. Keep shoals in the foreground
  // low so a visitor looking through the glass can still see the fish.
  const upright=palette.filter(b=>['kelp','fan','river','amazon'].includes(b.key));
  const tall=palette.filter(b=>upright.includes(b)||['mangrove','glass','driftwood'].includes(b.key));
  const low=palette.filter(b=>['meadow','grass','rose','fern','lake','lotus'].includes(b.key));
  const find=(key:Bed)=>palette.find(b=>b.key===key);
  const host=residents.some(r=>r.id==='clownfish')?find('rose'):undefined;
  let hosted=false;
  let rock=mean(sp=>sp.rocks)*p.rocks*layout.area/10;
  const {stone,undergrowth}=plantMenu(s,residents,q.soil);
  const rocks=(['sea_stars','urchin_pool','mussel_bed','boulder','slate','basalt_columns'] as PropId[]).filter(id=>stone.includes(id));
  const candidates=tiles.map(t=>{
    const x=tx(q,t)-f.x,y=ty(q,t)-f.y,u=(x+.5)/f.w,v=(y+.5)/f.h;
    const [a,b]=f.w>=f.h?[u,v]:[v,u];
    const mid=.5+.109*Math.sin(6.28*a+.21*p.variation);
    const d=Math.abs(b-mid);
    const radius=Math.hypot((u-.5)*.95,(v-.5)*1.08);
    const island=Math.min(Math.hypot(a-.21,b-.36),Math.hypot(a-.54,b-.69),Math.hypot(a-.84,b-.32));
    // A wavy woodland edge, a horseshoe bay with a mouth facing the
    // viewing path, or two curved spurs with a pass between them.
    const line=.447+.127*Math.sin(u*7.67+p.variation);
    const cove=Math.hypot((u-.51)*.916,(v-.617)*.78);
    const ridge=Math.min(Math.abs((b+.21*a)-.37),Math.abs((b-.21*a)-.57));
    const width=(p.clearing??.26)-.26;
    const score=order==='channel'?Math.abs(d-.269):order==='lagoon'?Math.abs(radius-.364):
      order==='forest'?v*.265+Math.abs(v-line+.26)*.24:
      order==='cove'?Math.abs(cove-.379):order==='ridges'?ridge:island;
    const clear=order==='channel'?d<.138+width*.46:order==='lagoon'?radius<.237+width*.42:
      order==='forest'?v>line+.168-width*.58:order==='cove'?cove<.264+width*.36||v>.627&&Math.abs(u-.48)<.261:
      order==='ridges'?ridge>.163-width*.21||Math.abs(a-.5)<.068+width*.18:island>.253-width*.18;
    const rank=score+hash2(x,y,p.variation+21)*.079;
    const block=Math.floor(a*4)+(b<mid?0:4);
    return {t,clear,rank,block,v};
  }).sort((a,b)=>a.rank-b.rank);
  let remaining=Math.floor(tiles.length*.71);
  const fill:Arrangement['plants']=[];
  for(const {t,clear,rank,block,v} of candidates){
    if(clear||!remaining){place(t,null);continue;}
    remaining--;
    const core=rank<(order==='islets'?.145:order==='forest'?.155:.092);
    if(rock>0&&rocks.length&&(!core||leaf<=0||hash2(t,4)<.15)){
      const id=rocks[Math.floor(hash2(t,14)*rocks.length)];
      place(t,id);rock-=PROPS[id].size;
    }else if(leaf>0){
      const grove=order==='forest'||order==='cove';
      const canopy=order==='forest'&&upright.length&&block%3!==1?upright:tall;
      const options=grove&&v<.384&&canopy.length?canopy:grove&&v>.547&&low.length?low:palette;
      const home=host&&!hosted;
      const bed=home?host:options[(block+p.variation)%options.length];
      // Slender species give an open-water swimmer a full backdrop
      // without consuming its allowance for cover in a few large roots.
      const light=bed.crown.filter(id=>leafOf(PROPS[id])<=.24);
      const id=grove&&!home&&v<.384&&light.length&&hash2(t,50)<.76?
        light[Math.floor(hash2(t,56)*light.length)]:choose(bed,t,home||core||grove&&v<.258);
      if(home)hosted=true;
      const cost=leafOf(PROPS[id]);
      const cluster=core&&canClump(PROPS[id])&&leaf>cost*3&&hash2(t,3)<.23;
      place(t,id,cluster);leaf-=cost*(cluster?3:1);
      if(!cluster&&canClump(PROPS[id]))fill.push(plants.at(-1)!);
    }else place(t,null);
  }
  // On a narrow or bent footprint the last bed can be cut short.
  // Add companions inside the existing beds, never in a clear lane.
  for(const m of fill){
    if(leaf<=0)break;
    const cost=leafOf(PROPS[m.id!])*2;
    if(leaf>=cost*.65){m.clump=true;leaf-=cost;}
  }
  // Retain the shape of this garden and every clear lane. If a menu
  // is missing, swap a duplicate for a similar plant on an existing
  // site. Never trade away a different resident's last food source.
  const menus=forageMenus(residents.map(sp=>sp.id));
  const choices=plants.slice(spots.length).filter(m=>m.id);
  const food=[...undergrowth,...stone].filter(k=>PROPS[k].size===1);
  for(const eats of menus){
    if(choices.some(m=>eats(m.id!,true)))continue;
    const sources=food.filter(id=>eats(id,true));
    let replace:typeof choices[number]|undefined,swap:PropId|undefined,best=Infinity;
    for(const m of choices){
      const id=m.id!,old=PROPS[id];
      if(host&&host.crown.some(k=>k===id))continue;
      if(menus.some(other=>other(id,true)&&!choices.some(p=>p!==m&&other(p.id!,true))))continue;
      for(const k of sources){
        const fresh=PROPS[k];
        if((old.kind==='rock')!==(fresh.kind==='rock')||m.clump&&!canClump(fresh))continue;
        const diff=Math.abs(leafOf(fresh)-leafOf(old))*(m.clump?3:1)+.2*Math.abs(fresh.height-old.height);
        const score=diff+.127*fresh.height+.063*hash2(Math.floor(m.x*f.w),Math.floor(m.y*f.h),p.variation+314);
        if(score<best){best=score;swap=k;replace=m;}
      }
    }
    if(replace&&swap)replace.id=swap;
  }
  return result;
}
