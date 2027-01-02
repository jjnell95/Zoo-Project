// Grow a continuous garden beside an existing walk. A brush stroke and
// a park-wide preview share this planner and buy ordinary scenery.
import { PROPS } from '../content/props.ts';
import { walks } from '../core/garden-walk.ts';
import { galleryAt } from '../core/gallery.ts';
import { birdWalkAt } from '../core/aviary.ts';
import { platformAt } from '../core/transport.ts';
import type { Command, PropId, Rot, Sim } from '../core/types.ts';
import type { Density, GardenMix } from '../core/plant-mix.ts';
import { DIRS, idx, inside, tileEdges, tx, ty } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { gardenAccess } from './garden-access.ts';
import { connected, entranceTile, FAR, serviceField } from './paths.ts';
import { sightlines } from './sightlines.ts';
import { waterAt } from './world.ts';

export const pathStyles=['sakura','brook','gold','pine','moon','fossil','orchid','lagoon'] as const;
export interface PathGarden {
  style:typeof pathStyles[number];
  density:Density;
  lanterns:boolean;
  low:boolean;
}

export const firstGarden:PathGarden={style:'sakura',density:'natural',lanterns:true,low:false};
export const pathMix=({style,density}:PathGarden):GardenMix=>{
  const g=walks[style];
  return {name:g.name+' paths',density,width:5,ids:[g.tree,g.small,g.middle,g.color,g.carpet,g.bloom]};
};

export function gardenPaths(s:Sim,center=entranceTile(s),radius=Infinity){
  const w=s.state.world,paths:number[]=[];
  if(center<0||!connected(s,center))return paths;
  const steps=serviceField(s,[center]);
  for(let t=0;t<steps.length;t++)if(w.path[t]&&steps[t]!==FAR&&steps[t]<=radius)paths.push(t);
  return paths;
}

interface Site { side:Rot; rank:number; wet:boolean }
type Order=Extract<Command,{type:'prop'}>;

/** Every part of a planted bed stays in its own tile. Drifts follow
 * world coordinates, so reversing a drag never reshuffles the flowers. */
export function pathGarden(s:Sim,paths:Iterable<number>,options:PathGarden){
  const {world:w,seed}=s.state, gate=entranceTile(s);
  const g=walks[options.style],keep=gardenAccess(s),sites=new Map<number,Site>();
  const density={light:.354,natural:.686,lush:1}[options.density];
  const cmd:Order={type:'prop',garden:true,items:[]};
  for(const t of paths){
    if(!w.path[t]||s.d.exhibitAt[t]||w.owned[t]!==1||!connected(s,t))continue;
    const a=tx(w,t),b=ty(w,t),barriers=tileEdges(w,a,b);
    for(let side=0;side<4;side++){
      const [dx,dy]=DIRS[side],x=a+dx,y=b+dy;
      if(!inside(w,x,y)||w.barrier[barriers[side]])continue;
      const i=idx(w,x,y);
      if(w.owned[i]!==1||w.path[i]||i===gate||s.d.buildingAt[i]||s.d.exhibitAt[i]||
        s.d.propsAt.get(i)?.length||keep(i)||birdWalkAt(s,i)||galleryAt(s,i)||platformAt(s.state,i))continue;
      const water=waterAt(w,i);
      if(water==='salt')continue;
      const prev=sites.get(i);
      if(prev&&prev.side<=side)continue;
      const drift=.22*(hash2(x>>1,y>>1,seed+641)-.5);
      if(hash2(x,y,seed+242)+drift>density*(water?.441:1)&&density<1)continue;
      if(water&&hash2(x,y,seed+240)>.55)continue;
      sites.set(i,{side:side as Rot,rank:hash2(x,y,seed+247),wet:!!water});
    }
  }
  const views=sites.size&&!options.low?sightlines(s):undefined;
  const candidates=new Set<number>();
  const near=(i:number,r:number,f:(t:number)=>boolean)=>{
    const x=tx(w,i),y=ty(w,i);
    for(let v=y-r;v<=y+r;v++)for(let u=x-r;u<=x+r;u++)
      if(inside(w,u,v)&&(x!==u||y!==v)&&f(idx(w,u,v)))return true;
    return false;
  };
  for(const [i,site] of sites){
    if(site.wet||options.low||views?.[i])continue;
    if(!near(i,1,t=>!!s.d.exhibitAt[t]||!!s.d.buildingAt[t]||
      !!s.d.propsAt.get(t)?.some(p=>PROPS[p.def].height>.97)))candidates.add(i);
  }
  const beds:number[]=[],canopy:number[]=[],lights:number[]=[],shore:number[]=[];
  for(const i of [...sites.keys()].sort((a,b)=>a-b)){
    const {side,wet,rank}=sites.get(i)!;
    const x=tx(w,i),y=ty(w,i),[dx,dy]=DIRS[side];
    const place=(def:PropId,along:number,out:number)=>{
      if(s.unlocked(PROPS[def]))cmd.items.push({def,x:x+.5+.25*(dx*out-dy*along),y:y+.5+.25*(dy*out+dx*along)});
    };
    const flip=hash2(x,y,seed+360)>.5?1:-1, tall=candidates.has(i);
    const area=hash2(Math.floor((x+1)/3),Math.floor((y+1)/3),seed+4);
    if(wet){
      place('floating_heart',flip,1);
      if(options.density==='lush')place('floating_heart',-flip,-1);
      shore.push(i);
    }else if(tall && rank>.31 && !near(i,1,t=>candidates.has(t)&&sites.get(t)!.rank>rank)){
      place(g.tree,0,0);
      canopy.push(i);
    }else{
      const color=area>.588?g.bloom:g.carpet;
      place(color,flip,-1);
      if(options.density!=='light')place(area>.804?g.carpet:color,-flip,-1);
      if(!tall){
        if(options.density!=='light')place(area>.388?g.carpet:g.bloom,-flip,1);
      }else if(options.lanterns&&rank<.22&&!near(i,2,t=>candidates.has(t)&&sites.get(t)!.rank<rank||
        !!s.d.propsAt.get(t)?.some(p=>p.def==='stone_lantern'))){
        place('stone_lantern',-flip,1);
        place(g.color,flip,1);
        lights.push(i);
      }else{
        const accent=rank<.275&&!near(i,1,t=>candidates.has(t)&&sites.get(t)!.rank<rank);
        place(accent?g.small:g.middle,flip,1);
        if(!accent&&options.density!=='light')place(g.color,-flip,1);
      }
      beds.push(i);
    }
  }
  return {cmd,beds,canopy,lights,shore};
}
