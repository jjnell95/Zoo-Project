import { groundDancer, displayGround } from '../core/display-ground.ts';
import { forageMenus } from '../core/foraging.ts';
// Grow into the gaps in an existing enclosure. Work in a local drawing
// but quote and build ordinary world-space props in a single edit.
import { BUILDINGS, PROP_IDS, PROPS, TERRAIN_IDS } from '../content/index.ts';
import type { Command, Exhibit, PropDef, PropId, Sim } from '../core/types.ts';
import { DIRS, edgeTiles, inside, tx, ty } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { growsOn, tankPlant, type Water } from '../core/roots.ts';
import { exhibitSpecies } from './adoption.ts';
import { wallsOf } from './animal-nav.ts';
import { homeSpecies } from './coastal.ts';
import { tileOf } from './derive.ts';
import { exhibitDrawing } from './exhibit-terrain.ts';
import { reserveCourse } from './lure-lane.ts';
import { fringe, plantingBeds, underplant, type Pattern } from './plant-beds.ts';
import { assess, previewCare } from './preview-care.ts';
import { facts, greenery, leafOf, plenty, suits } from './suitability.ts';
import { waterAt } from './world.ts';

export const KEEP_OPEN=1, PLANT_HERE=2;
type Style=Exclude<Pattern,'classic'>|'shore'|'forage';
export interface Garden {
  style?:Style;
  plant?:PropId;
  seed?:number;
  count?:number; // omitted for a mix limited by the least tolerant species
  clearing?:number;
}
type Order=Extract<Command,{type:'prop'}>;
type Site={i:number;j:number;key:number;at:number;water:Water;bank:boolean;glass:boolean;free:number};

// Resolve doors, food and chase lanes before ranking the remaining spaces.
// The two open ends of a tank refuge can both be used by a swimmer.
function reserved(s:Sim,e:Exhibit){
  const w=s.state.world;
  const skip=new Set<number>([e.foodAt,e.feedingSpot??-1]);
  if(e.gate>=0)for(const t of edgeTiles(w,e.gate))skip.add(t);
  for(const list of [s.state.staff,s.state.guests,s.state.animals])
    for(const who of list)skip.add(tileOf(w,who));
  const buildings=new Set(e.tiles.map(t=>s.d.buildingAt[t]));
  for(const id of buildings){
    const b=id&&s.d.byId.building(id);
    if(!b)continue;
    if(b.def==='lure_reel')reserveCourse(s,b,skip);
    if(BUILDINGS[b.def].shelter){
      for(const edge of wallsOf(w,b).front)for(const t of edgeTiles(w,edge))skip.add(t);
      if(e.tank){
        const back={...b,rot:((b.rot+2)%4) as typeof b.rot};
        for(const edge of wallsOf(w,back).front)for(const t of edgeTiles(w,edge))skip.add(t);
      }
    }
  }
  return skip;
}

export function exhibitGarden(s:Sim,e:Exhibit){
  const world=s.state.world,{x,y,w,h,index,base}=exhibitDrawing(s,e);
  const herd=s.d.animalsIn(e.id),residents=exhibitSpecies(e,herd).map(id=>homeSpecies(id,e.tank));
  const f=facts(s,e),old=assess(s,e);
  const diets=forageMenus(residents.map(sp=>sp.id));
  const safeCover=residents.reduce((cap,sp)=>{
    const g=greenery(f,sp);
    return Math.min(cap,(plenty(sp)-g.right-g.wrong)*f.tiles);
  },Infinity);
  const drawing={w,h,tiles:new Uint8Array(w*h)},free=new Uint8Array(w*h);
  const skip=reserved(s,e),sites:Site[]=[],paths=[0,0,0,0],surfaces=new Set<Water>();
  if(residents.some(q=>groundDancer(q.id))){
    const dry=new Set(e.tiles.filter(t=>!waterAt(world,t)&&!s.d.buildingAt[t]&&
      !s.d.propsAt.get(t)?.some(p=>PROPS[p.def].kind==='rock'||PROPS[p.def].height*p.scale>.32)));
    for(const t of displayGround(world.w,new Set(e.tiles),dry))skip.add(t);
  }
  for(const key of e.tiles){
    const i=tx(world,key)-x,j=ty(world,key)-y,at=index(key);
    const water=e.tank?e.salinity:waterAt(world,key);
    let bank=false,glass=false;
    for(let k=0;k<4;k++){
      const [dx,dy]=DIRS[k];
      if(!inside(world,x+i+dx,y+j+dy))continue;
      const q=key+dx+dy*world.w;
      if(s.d.exhibitAt[q]!==e.id){
        bank||=e.tank;
        if(world.path[q]){glass=true;paths[k]++;}
      }else if(!e.tank && !!waterAt(world,q)!==!!water)bank=true;
    }
    const soil=TERRAIN_IDS[world.terrain[key]];
    if(!world.owned[key]||world.path[key]||s.d.buildingAt[key]||skip.has(key)||
      !e.tank&&(soil==='game_trail'||soil==='wallow'||soil==='fresh_ford'||soil==='salt_shelf'))continue;
    const used=s.d.propsAt.get(key)??[];
    if(used.some(o=>PROPS[o.def].size===2)||used.length>=4)continue;
    free[at]=4-used.length;
    surfaces.add(water);
    sites.push({key,i,j,at,water,glass,bank,free:free[at]});
  }
  // Orient taller plants away from the longest viewing path, even after
  // a rotation or when planting an exhibit that shares a fence.
  const front=paths.reduce((best,n,i)=>n>paths[best]?i:best,2);
  for(const t of sites){
    const {i,j}=t;
    if(front===0){t.i=w-1-i;t.j=h-1-j;}
    else if(front===1){t.i=h-1-j;t.j=i;}
    else if(front===3){t.i=j;t.j=w-1-i;}
  }
  const fits=(p:PropDef,water:Water)=>e.tank?tankPlant(p,water):growsOn(p,water);
  const choices=PROP_IDS.map(id=>PROPS[id]).filter(p=>!p.relic&&p.kind!=='garden'&&leafOf(p)>0&&
    s.unlocked(p)&&[...surfaces].some(w=>fits(p,w))&&residents.every(sp=>suits(p,sp)));
  const food=choices.filter(p=>[...surfaces].some(w=>fits(p,w)&&diets.some(d=>d(p.id,!!w))));
  const absent=diets.filter(d=>!e.tiles.some(t=>s.d.propsAt.get(t)?.some(p=>d(p.def,e.tank||!!waterAt(world,t)))));
  function design(options:Garden={}){
    const {style='drifts',seed=0,plant,count,clearing}=options;
    const rnd=(k:number)=>hash2(k,seed+e.id,s.state.seed);
    const available=choices.filter(p=>!plant||p.id===plant);
    const beds=plantingBeds(sites,front%2?h:w,front%2?w:h,
      {garden:style==='forage'||style==='shore'?'drifts':style,clearing},rnd,e.tank);
    const painted=sites.filter(t=>drawing.tiles[t.at]===PLANT_HERE).sort((a,b)=>rnd(a.key)-rnd(b.key));
    const rest=style==='shore'?sites.filter(t=>t.bank).sort((a,b)=>rnd(a.key)-rnd(b.key)):beds.ordered;
    const ordered=[...painted,...rest.filter(t=>!drawing.tiles[t.at])];
    const cmd:Order={type:'prop',items:[]};
    let cover=0;
    const added=new Map<PropId,number>();
    // Prefer a plant each forager can use, then repeat a few
    // species in loose masses, with short companions beneath them.
    const waiting=(style==='forage'?diets:absent).slice();
    const max=count??Math.max(1,Math.round(sites.length*(e.tank?.76:.43)));
    const budget=()=>count===undefined?safeCover-cover:Infinity;
    const add=(p:PropDef,t:Site,second=false)=>{
      const k=t.key,r=rnd(75193+k),q=rnd(45072+k);
      cmd.items.push({def:p.id,x:tx(world,k)+(second?1-r:r),y:ty(world,k)+(second?1-q:q),
        scale:Math.round(85+30*rnd(15007+k+(second?543:0)))/100});
      added.set(p.id,1+(added.get(p.id)??0));
      cover+=leafOf(p);
      for(let i=waiting.length-1;i>=0;i--)if(waiting[i](p.id,!!t.water))waiting.splice(i,1);
    };
    for(const t of ordered){
      if(cmd.items.length>=max||budget()<=0)break;
      let pool=available.filter(p=>fits(p,t.water)&&(p.size===1||t.free===4)&&leafOf(p)<=budget()+1e-8);
      if(!plant){
        if(!t.bank&&!t.water)pool=pool.filter(p=>p.needs!=='bank');
        if(t.glass||style==='low')pool=pool.filter(p=>p.height<(t.glass?.51:.73)&&p.kind!=='tree');
        if(style==='forage')pool=pool.filter(p=>diets.some(d=>d(p.id,!!t.water)));
      }
      if(!pool.length)continue;
      const n=cmd.items.length;
      const diet=waiting.find(d=>pool.some(p=>d(p.id,!!t.water)));
      const offered=diet?pool.filter(p=>diet(p.id,!!t.water)):undefined;
      const pick=(list:PropDef[])=>list[Math.floor(rnd(t.key+7824)*list.length)];
      const near=t.bank?pool.filter(p=>fringe.has(p.id)):[];
      const trees=pool.filter(p=>p.kind==='tree'),low=pool.filter(p=>p.kind!=='tree');
      const block=Math.floor(t.i/3)+Math.floor(t.j/3)*world.w;
      const patch=trees.length&&(!low.length||rnd(28011+t.key)<.215)?trees:low;
      const p=offered?pick(offered):e.tank?beds.aquatic(t,pool,n,budget()):
        near.length&&rnd(t.key+809)>.16?pick(near):patch[Math.floor(rnd(9101+(rnd(137+t.key)<.73?block:t.key))*patch.length)];
      add(p,t);
      if(cmd.items.length>=max||t.free<2||rnd(1066+t.key)>(e.tank?.68:.39))continue;
      const companion=underplant(p,pool,t.key,rnd,budget());
      if(companion&&leafOf(companion)<=budget()+1e-8)add(companion,t,true);
    }
    const quote=s.preview(cmd);
    const plants=quote.planting??[];
    const changes=previewCare(s,cmd,quote).find(v=>v.exhibit===e.id)?.rows??
      [...old].map(([species,q])=>({species,before:q.score,after:q.score,reason:''}));
    const reason=!sites.length?'There are no open planting sites in this exhibit.':
      !available.length?'No suitable plants are available on this ground.':
      !cmd.items.length?count===undefined&&safeCover<Math.min(...available.map(leafOf))?
        'Cover is full. Choose a number to try denser planting.':'Leave more room or choose a different plant.':
        quote.reason;
    return {cmd,plants,added,cost:quote.cost,reason,changes,ok:quote.ok&&plants.length===cmd.items.length};
  }
  // A manual limit relaxes the cover target and can change the mix.
  // Price the resulting plans themselves so even stock from the shed
  // or a more expensive featured plant uses the right amount.
  function affordable(options:Garden,limit:number){
    let lo=0,hi=limit+1;
    while(hi-lo>1){
      const count=Math.floor((lo+hi)/2);
      if(design({...options,count}).ok)lo=count;else hi=count;
    }
    return lo;
  }
  return {x,y,w,h,index,base,herd,drawing,free,choices,food,design,affordable,capacity:sites.reduce((n,t)=>n+Math.min(2,t.free),0)};
}
