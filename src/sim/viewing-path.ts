import type { EdgingId, Exhibit, PathId, Sim } from '../core/types.ts';
import { tx, ty } from '../core/grid.ts';
import { cutOff, judge, makesOut, nearbyViews, NOTICE } from './paths.ts';
import { sightings } from './exposure.ts';
import { link, pavingWeight } from './path-link.ts';
import { SIDES, viewingBand, type Side } from './viewing-band.ts';

export interface ViewingOptions {
  sides:Side[]; width:1|2; surface:PathId; edging:EdgingId|null;
  clear:boolean; gate:boolean; loop?:boolean; avoid:ReadonlySet<number>;
}
export interface Rail {id:number; tile:number; views:number[]}

function clarity(s:Sim,e:Exhibit,t:number){
  const w=s.state.world,x=tx(w,t)+.5,y=ty(w,t)+.5;
  const q=judge(s,x,y,e.tiles,false).q;
  if(q<=.04||!makesOut(s,x,y,e,false))return 0;
  // A resident by the window is a better welcome than a distant
  // glimpse of empty ground. Retain year-round views when it moves on.
  const seen=sightings(s,x,y).find(p=>p.animal.exhibit===e.id&&p.clarity>=NOTICE);
  return q+(seen?.clarity??0)*.8;
}

/** Prefer a good view along a whole side. A tie goes to existing paving. */
export function bestSide(s:Sim,e:Exhibit,o:ViewingOptions){
  const home=new Set(e.tiles),w=s.state.world;
  let best:Side='South',max=-1;
  for(const side of SIDES){
    let score=0;
    for(const t of viewingBand(w,home,[side],1)){
      if(o.avoid.has(t)||pavingWeight(s,t,o.surface,o.clear)<0)continue;
      score+=.01+clarity(s,e,t)+(w.path[t]?.16:0);
    }
    if(score>max){best=side;max=score;}
  }
  return best;
}

/** The first stop gets a custom promenade. Each extra stop gets a short
 * link to a visible rail, reusing paths where they make a reasonable walk.
 * A single order for new tiles keeps existing paving and its borders intact. */
export function viewingPath(s:Sim,exhibits:Exhibit[],o:ViewingOptions){
  const {surface,clear,avoid}=o,w=s.state.world;
  const available=(t:number)=>!avoid.has(t)&&pavingWeight(s,t,surface,clear)>0;
  const first=exhibits[0],band=new Set<number>(),skipped=new Set<number>();
  for(const t of viewingBand(w,new Set(first.tiles),o.sides,o.width)){
    (available(t)?band:skipped).add(t);
  }
  const planned=new Set(band),rails:Rail[]=[],legs:number[][]=[];
  let preferred:number[]=[];
  let issue=band.size?'':'Choose another side or clear a space beside the fence.';
  for(const [i,e] of exhibits.entries()){
    if(issue)break;
    const around=i?viewingBand(w,new Set(e.tiles),SIDES,1):band;
    // Include good existing paths just back from the fence.
    if(i)for(const v of nearbyViews(s,e.id))if(v.plain>.04&&w.path[v.tile])around.add(v.tile);
    const choices=[...around].filter(available).map(tile=>({tile,q:clarity(s,e,tile)}))
      .filter(v=>v.q>0).sort((a,b)=>b.q-a.q);
    const views=choices.map(v=>v.tile);
    const good=choices.filter(v=>v.q>=choices[0].q*.78).map(v=>v.tile);
    if(!i){
      preferred=good;
      rails.push({id:e.id,tile:views[0]??-1,views});
      if(!views.length&&exhibits.length>1)issue='Choose a side with a clear view of '+e.name+'.';
      continue;
    }
    if(!views.length){
      issue='No open view of '+e.name+'. Check its fence and planting.';
      break;
    }
    const prev=rails[i-1];
    const end=i===1?preferred:[prev.tile];
    // Avoid a distant glimpse when a clearer position is available.
    const join=(targets:number[],ends=end)=>link(s,targets,surface,clear,{ends,planned,avoid,direct:true});
    const leg=join(good)??join(views,i===1?prev.views:end);
    if(!leg){issue='No walking route to '+e.name+'. Try another side or a boardwalk.';break;}
    legs.push(leg.route);
    for(const t of leg.route)planned.add(t);
    prev.tile=leg.route[0];
    const tile=leg.route.at(-1)!;
    rails.push({id:e.id,tile,views:[tile]});
  }

  // Leave the outward walk free for oncoming guests. A loop has to
  // rejoin the first lookout without retracing or crossing another leg.
  let back:number[]|undefined;
  if(!issue&&o.loop&&rails.length>=2){
    const from=rails.at(-1)!.tile,to=rails[0].tile;
    const blocked=new Set([...avoid,...legs.flat()]);
    blocked.delete(from);blocked.delete(to);
    if(from===to)issue='These stops already share a viewing spot. Turn off the return loop.';
    else{
      const way=link(s,[to],surface,clear,{ends:[from],planned,avoid:blocked,direct:true});
      if(!way||way.route.length===2&&legs.some(leg=>leg.length===2&&leg.includes(from)&&leg.includes(to)))
        issue='No separate return path fits here. Turn off the return loop or change stops.';
      else{
        back=way.route;
        for(const t of back)planned.add(t);
      }
    }
  }
  // A tree or building may split the band. Join each isolated piece to
  // the gate or an already connected piece, never assume a diagonal works.
  let cut=cutOff(s,[...planned]);
  while(o.gate&&cut.length&&!issue){
    const joined=new Set(planned);
    for(const t of cut)joined.delete(t);
    const way=link(s,cut,surface,clear,{joined,planned,avoid});
    if(!way){issue='No route to the entrance. Change sides or try a boardwalk.';break;}
    for(const t of way.route)planned.add(t);
    const left=cutOff(s,[...planned]);
    if(left.length>=cut.length){issue='Part of the walk cannot reach the entrance.';break;}
    cut=left;
  }
  const tiles=[...planned].filter(t=>!w.path[t]);
  const cmd={type:'path' as const,tiles,path:surface,edging:o.edging};
  const bill=tiles.length?s.preview(cmd):{ok:true,cost:0};
  if(!issue&&(!bill.ok||bill.bad?.length))issue=bill.reason??'Part of this path cannot be built.';
  const views=new Set(rails.flatMap(r=>r.views));
  const walk=rails.map(({id,tile},i)=>({id,tile,via:legs[i-1]}));
  if(back)walk.push({id:first.id,tile:rails[0].tile,via:back});
  return {cmd,issue,cost:bill.cost,cleared:bill.parts?.cleared??0,band,skipped,planned,views,rails,legs,back,walk,cut};
}
