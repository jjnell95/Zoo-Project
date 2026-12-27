import { BARRIER_IDS } from '../content/index.ts';
import { connected, findSpots, worth } from './paths.ts';
import { gapCapacity, gapChoices, type GapChoice } from './gap-choices.ts';
import { tileEdges, edgeTiles, tx, ty } from '../core/grid.ts';
import type { BarrierId, Exhibit, Sim } from '../core/types.ts';
import { roomReview } from './boundary-plan.ts';
import { division, inheritedPanels, neighbourPanels, type DivideOrder, type Partition } from './division.ts';
import { MIN_TILES } from './exhibits.ts';
import { buildingTrial } from './sim.ts';
import { guestViews } from './visiting.ts';

export interface DividerSite extends Partition {
  side:'North'|'South'|'East'|'West'|'Corner';
  corner?:string;
  depth:number;
  score:number;
}

export function divider(s:Sim,home:Exhibit){
  const plan=division(s,home),w=s.state.world;
  const {inside,locks,options,need,shape}=plan;
  const viewing=new Set(guestViews(s,home).map(p=>p.tile));
  const front=new Set(home.tiles.filter(t=>tileEdges(w,tx(w,t),ty(w,t)).some(edge=>
    edgeTiles(w,edge).some(q=>viewing.has(q)))));

  /** Grow a curved corner out to the spare area, skirting protected
   * elements. Never leave isolated pockets or half a building. Try a
   * few smaller sweeps if the longest would sever the rest of the home. */
  function corners(){
    const proposals:DividerSite[]=[];
    const free=home.tiles.filter(t=>!locks.has(t));
    const limit=Math.min(inside.size-need,Math.floor(inside.size*.55),free.length);
    if(limit<MIN_TILES||!options.length)return proposals;
    const xs=home.tiles.map(t=>tx(w,t)),ys=home.tiles.map(t=>ty(w,t));
    for(const ns of ['North','South'])for(const ew of ['West','East']){
      const x=(ew==='West'?Math.min:Math.max)(...xs),y=(ns==='North'?Math.min:Math.max)(...ys);
      const dist=(t:number)=>(tx(w,t)-x)**2+(ty(w,t)-y)**2;
      const order=free.slice().sort((a,b)=>dist(a)-dist(b));
      const step=Math.max(1,Math.floor(limit/12));
      let best:DividerSite|undefined;
      for(let size=limit;size>=MIN_TILES;size-=step){
        const spare=new Set(order.slice(0,size));
        const cut=shape(spare);
        if(typeof cut==='string')continue;
        const one=cut.keep.some(t=>front.has(t)),two=cut.spare.some(t=>front.has(t));
        const score=(one&&two?3000:one?1200:0)+Math.min(cut.keep.length,size)-cut.fence.length*.55;
        if(!best||score>best.score)best={...cut,score,side:'Corner',depth:size,corner:ns+' '+ew.toLowerCase()};
      }
      if(best&&!proposals.some(p=>p.spare.length===best!.spare.length&&p.spare.every((t,i)=>t===best!.spare[i])))
        proposals.push(best);
    }
    return proposals;
  }

  /** Rank straight cuts by access from both sides of the viewing path,
   * then useful area and number of panels. Skip a cut that would crowd
   * the mature group. A manual drawing can still be reviewed. */
  function suggestions(all=false,includeCorners=false){
    const out:DividerSite[]=[];
    if(!options.length||inside.size<need+MIN_TILES)return out;
    for(const side of ['West','East','North','South'] as const){
      const along=side==='West'||side==='East'?tx:ty;
      const direction=side==='East'||side==='South'?-1:1;
      const value=(t:number)=>direction*along(w,t);
      const tiles=[...inside].sort((a,b)=>value(a)-value(b));
      const spare=new Set<number>();
      for(let i=0;i<inside.size-need;i++){
        const t=tiles[i];if(locks.has(t))break;
        spare.add(t);
        if(value(t)===value(tiles[i+1]))continue;
        const cut=shape(spare);
        if(typeof cut==='string')continue;
        const one=cut.keep.filter(t=>front.has(t)).length,two=cut.spare.filter(t=>front.has(t)).length;
        const score=(one&&two?3000:one?1200:0)+Math.min(one,two)*3+Math.min(cut.keep.length,spare.size)-cut.fence.length*.45;
        const idea={...cut,side,score,depth:value(t)-value(tiles[0])+1};
        out.push(idea);
      }
    }
    if(includeCorners)out.push(...corners());
    out.sort((a,b)=>Number(!!a.corner)-Number(!!b.corner)||b.score-a.score);
    if(out.length>1)preferAccessible(out);
    if(all)return out;
    const seen=new Set<string>();
    return out.filter(p=>!seen.has(p.side)&&seen.add(p.side));
  }

  /** A viewing deck or a path a few steps back may see both groups,
   * even when neither has a path directly on its fence. The routes to
   * those views do not change when we build inside the old exhibit. */
  function preferAccessible(out:DividerSite[]){
    const world={...w,barrier:w.barrier.slice()};
    const model:Sim=Object.assign(Object.create(s),{state:{...s.state,world}});
    const sees=(tiles:number[])=>findSpots(model,{tiles}).spots.some(p=>worth(model,p)>.03&&connected(s,p.tile));
    const code=BARRIER_IDS.indexOf(options[0])+1;
    const prospects=gapChoices(s,inside.size-need,home.tank?'tank':'land');
    let best=-1,place=0;
    for(const [i,q] of out.entries()){
      for(const edge of q.fence)world.barrier[edge]=code;
      const one=sees(q.keep),two=one&&sees(q.spare);
      for(const edge of q.fence)world.barrier[edge]=0;
      const visible=two?4:one?2:0;
      if(visible+1<=best)continue;
      const outer=inheritedPanels(s,new Set(q.spare));
      const fits=prospects.some(p=>gapCapacity(p.id,q.spare.length)&&neighbourPanels(home,p.id,outer,options).length);
      const score=visible+Number(fits);
      if(score>best){best=score;place=i;}
      if(best===5)break;
    }
    if(place)out.unshift(...out.splice(place,1));
  }

  function candidates(spare:Set<number>){
    if(typeof shape(spare)==='string')return [];
    const outer=inheritedPanels(s,spare);
    return gapChoices(s,spare.size,home.tank?'tank':'land').flatMap(q=>{
      const panels=neighbourPanels(home,q.id,outer,options);
      return panels.length?[{...q,panels}]:[];
    });
  }

  /** Test the normal fence order away from the live zoo. This also
   * honours recalled rooms, staff access, active filters and stock. */
  function review(spare:Set<number>,panel:BarrierId,q?:Pick<GapChoice,'id'|'count'>){
    const parts=shape(spare);
    if(typeof parts==='string')return parts;
    if(!options.includes(panel))return 'Choose a fence suitable for the current residents.';
    const command:DivideOrder={type:'divideExhibit',exhibit:home.id,spare:parts.spare,barrier:panel,
      ...(q?{species:q.id,adults:q.count}:{})};
    const quote=s.preview(command);
    if(!quote.ok||quote.bad?.length)return quote.reason??'Leave a clear route for the divider.';
    const model=buildingTrial(s),result=model.apply(command);
    const kept=model.d.byId.exhibit(home.id);
    const extra=model.d.byId.exhibit(model.d.exhibitAt[parts.spare[0]]);
    if(!result.ok||!kept||!extra||extra.id===kept.id||kept.tiles.length!==parts.keep.length||
      extra.tiles.length!==parts.spare.length||parts.spare.some(t=>model.d.exhibitAt[t]!==extra.id)||
      kept.tank!==home.tank||extra.tank!==home.tank||model.d.animalsIn(extra.id).length)
      return 'Change the outline to create two complete exhibits.';
    return {parts,command,cost:quote.cost,kept,extra,oldRoom:roomReview(model,kept),newRoom:roomReview(model,extra)};
  }
  return {inside,home,locks,options,need,front,shape,suggestions,candidates,review};
}
export type DividePlan=ReturnType<typeof divider>;
export type DivideReview=Exclude<ReturnType<DividePlan['review']>,string>;
