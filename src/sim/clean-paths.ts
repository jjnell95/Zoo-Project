import { BUILDINGS } from '../content/index.ts';
import type { Building, Command, Sim } from '../core/types.ts';
import { tx, ty } from '../core/grid.ts';
import { binRange, binsByPath } from './bin-reach.ts';
import { MAX_FACILITIES } from './guest-sites.ts';
import { services } from './guest-services.ts';
import type { VisitorReport } from './guest-report.ts';
import { FAR, entranceTile } from './paths.ts';

export function canOrder(s:Sim,tiles:readonly number[]):Extract<Command,{type:'guestFacilities'}>{
  const w=s.state.world;
  return {type:'guestFacilities',need:'litter',def:'bin',spots:tiles.map(t=>({x:tx(w,t),y:ty(w,t),rot:0}))};
}

/** Snapshot of the public paths while editing. Keep built coverage
 * separate from coverage lost temporarily to a closed or full can. */
export function cleanPaths(s:Sim,r:VisitorReport){
  const w=s.state.world,book=services(s),ranges=binsByPath(s);
  const cans=new Map<number,Building>();
  const team=s.state.staff.filter(p=>p.role==='groundskeeper');
  for(const {door,b} of book.bins)if(door>=0&&r.gate[door]!==FAR)cans.set(door,b);
  const covered=new Set<number>(),installed=new Set<number>(),dirty:number[]=[],full:number[]=[];
  const busy=new Set(team.filter(p=>p.task.type==='sweep'||p.task.type==='empty').map(p=>p.task.tile));
  const weights=new Float32Array(w.path.length);
  for(const t of r.paths){
    const near=ranges.get(t),bin=cans.get(t);
    if(near?.length)installed.add(t);
    if(near?.some(q=>q.bin.open&&q.bin.litterLoad<100))covered.add(t);
    if(w.litter[t])dirty.push(t);
    if(bin&&bin.litterLoad>=100)full.push(t);
    weights[t]=1+Math.min(16,r.load[t])*.5+Math.min(12,w.litter[t]/9);
  }
  // Busy snack counters and picnic tables are common starting points.
  for(const {service:{b,door,def},isolated} of r.doors){
    if(!b.open||isolated||!(def.relief?.hunger||def.relief?.thirst||def.dining==='table'))continue;
    for(const [t,d] of binRange(s,door))weights[t]+=Math.max(0,4-d);
  }
  const urgency=(t:number)=>w.litter[t]+(cans.get(t)?.litterLoad??0)+weights[t]*4;
  const trouble=[...new Set([...full,...dirty])].sort((a,b)=>Number(busy.has(a))-Number(busy.has(b))||
    urgency(b)-urgency(a)||a-b);
  const open=team.filter(p=>p.task.type==='none'||p.task.type==='patrol');

  /** The same short walking radius guests use. Count a tile just once
   * where the player has placed more than one bin. */
  function gain(tiles:Iterable<number>){
    const extra=new Set<number>();
    for(const i of tiles)for(const t of binRange(s,i).keys())
      if(r.gate[t]!==FAR&&!covered.has(t))extra.add(t);
    let guests=0,litter=0;
    for(const t of extra){guests+=r.load[t];if(w.litter[t])litter++;}
    return {extra,guests,litter};
  }

  /** Cover gaps first, favouring places where people eat or leave litter.
   * A maintenance call can restore an existing can, so avoid doubling up
   * just because some are full today. Re-score after each new location. */
  function suggest(limit:number,existing:readonly number[]=[]){
    const spots=existing.slice(),used=new Set([...installed,...gain(spots).extra]);
    if(limit<=spots.length||spots.length>=MAX_FACILITIES||used.size>=r.paths.length)return spots;
    const gate=entranceTile(s),stride=Math.ceil(r.paths.length/3500);
    const choices=new Map<number,number[]>();
    let count=0;
    for(const t of r.paths){
      if(!w.owned[t]||s.d.buildingAt[t]||t===gate||spots.includes(t))continue;
      if(++count%stride&&weights[t]===1)continue;
      const group=[...binRange(s,t).keys()].filter(i=>!used.has(i));
      if(group.length)choices.set(t,group);
    }
    while(spots.length<Math.min(MAX_FACILITIES,limit)&&choices.size){
      let pick=-1,high=0;
      for(const [t,group] of choices){
        let score=0;
        for(const n of group)if(!used.has(n))score+=weights[n];
        if(score>high){high=score;pick=t;}
      }
      if(pick<0)break;
      const group=choices.get(pick)!;
      choices.delete(pick);
      const test=s.preview(canOrder(s,[...spots,pick]));
      if(!test.ok){
        if(!s.state.freeBuild&&s.state.money<(spots.length+1)*BUILDINGS.bin.cost)break;
        continue;
      }
      spots.push(pick);
      for(const t of group)used.add(t);
    }
    return spots;
  }
  return {cans,team,open,dirty,full,covered,installed,busy,trouble,gain,suggest};
}

export type Cleanup=ReturnType<typeof cleanPaths>;
