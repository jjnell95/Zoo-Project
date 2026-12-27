import { bankWalls } from './shared-fence.ts';
import { homeSpecies } from './coastal.ts';
import type { BarrierId, Command, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { BARRIERS, BARRIER_IDS } from '../content/index.ts';
import { edgeInfo, edgeTiles, hEdge, vEdge } from '../core/grid.ts';
import { rimEdges } from './exhibits.ts';
import { plannedSpecies } from './adoption.ts';
import { sharedFences } from './habitats.ts';
import { exhibitScene, roomTiles } from './blueprint.ts';

export type FenceOrder=Extract<Command,{type:'exhibitFence'}>;
export type Materials=Map<number,BarrierId>;
export interface Section {
  edge:number;
  path:boolean;
  gate:boolean;
  shared?:string;
  bank?:boolean;
  allowed:readonly BarrierId[];
}

/** Safety includes species in the group plan that have yet to move in.
 * A common wall must work for the animals living on both sides. */
function group(s:Sim,e:Exhibit){
  const ids=new Set<SpeciesId>(s.d.animalsIn(e.id).map(a=>a.species));
  if(!ids.size||e.community)for(const id of plannedSpecies(e))ids.add(id);
  return ids;
}
export function fenceChoices(s:Sim,e:Exhibit){
  const [first,...others]=[...group(s,e)].map(id=>homeSpecies(id,e.tank));
  if(!first)return BARRIER_IDS.filter(id=>{
    const b=BARRIERS[id];
    return !!b.tank===e.tank&&s.unlocked(b)&&!s.scenario.noBarriers?.includes(id);
  });
  return sharedFences(s,first,others).filter(b=>!!b.tank===e.tank).map(b=>b.id);
}
export function perimeterChoices(s:Sim,e:Exhibit){
  const options=fenceChoices(s,e),w=s.state.world;
  const allowed=new Map<number,BarrierId[]>([[0,options]]);
  const sections:Section[]=[];
  for(const edge of rimEdges(w,e.tiles,t=>s.d.exhibitAt[t]===e.id)){
    const other=edgeTiles(w,edge).find(t=>t>=0&&s.d.exhibitAt[t]!==e.id);
    const id=other===undefined?0:s.d.exhibitAt[other];
    const next=id?s.d.byId.exhibit(id):undefined;
    const bank=next&&next.tank!==e.tank;
    if(!allowed.has(id)){
      if(bank)allowed.set(id,bankWalls(s,[...group(s,e),...group(s,next)]));
      else{
        const both=next?fenceChoices(s,next):[];
        allowed.set(id,options.filter(q=>both.includes(q)));
      }
    }
    sections.push({edge,path:other!==undefined&&!!w.path[other],gate:edge===e.gate,shared:next?.name,...(bank?{bank:true}:{}),allowed:allowed.get(id)!});
  }
  return {options,sections};
}

/** The display uses local coordinates. The order refers to original
 * world edges even when the player turns the model to see the back. */
export function liveFence(s:Sim,e:Exhibit){
  const scene=exhibitScene(s,e);
  if(typeof scene==='string')return scene;
  const {print,area}=scene;
  const info=perimeterChoices(s,e),world=s.state.world;
  const localToWorld=new Map<number,number>();
  const sections=info.sections.map(q=>{
    const {x,y,horizontal}=edgeInfo(world,q.edge);
    const local=(horizontal?hEdge:vEdge)(print,x-area.x,y-area.y);
    localToWorld.set(local,q.edge);
    return {...q,edge:local};
  });
  function order(current:Materials):FenceOrder{
    const edges:number[]=[],materials:BarrierId[]=[];
    for(const [at,before] of print.fence){
      const after=current.get(at),edge=localToWorld.get(at);
      if(edge!==undefined&&after&&before!==after){edges.push(edge);materials.push(after);}
    }
    return {type:'exhibitFence',exhibit:e.id,edges,materials};
  }
  return {print,area,options:info.options,sections,order};
}

export function draftSections(p:Blueprint,allowed:readonly BarrierId[]):Section[]{
  return p.fence.map(([edge])=>({edge,allowed,gate:false,
    path:edgeTiles(p,edge).some(t=>t>=0&&!!p.path[t])}));
}

export function paintedFence(print:Blueprint,current:Materials):Blueprint{
  return {...print,fence:print.fence.map(([edge,id])=>[edge,current.get(edge)??id])};
}

/** The preset turns the side of a tank facing a path into a continuous
 * window. With no walk yet, leave the south and east open for future
 * visitors. Never restyle a neighbour's wall on the strength of a preset. */
export function tankBackdrop(print:Blueprint,sections:readonly Section[],current:Materials,back:BarrierId){
  const next=new Map(current);
  if(!BARRIERS[back].tank||BARRIERS[back].view||!print.rooms.length)return next;
  const paths=sections.some(q=>q.path);
  const inside=paths?null:new Set(roomTiles(print,print.rooms[0]));
  const exposed=sections.filter(q=>!q.shared);
  const front=exposed.filter(q=>paths?q.path:inside!.has(edgeTiles(print,q.edge)[0]));
  // In a tight corner both default sides can belong to another tank.
  // Keep at least one continuous window on an available side.
  const viewing=new Set(front.length?front:exposed.length?straightRun(print,exposed,exposed[0]):[]);
  for(const q of exposed){
    const id=viewing.has(q)?q.allowed.find(b=>b==='panorama')??q.allowed.find(b=>BARRIERS[b].view>=.55):back;
    if(id&&q.allowed.includes(id))next.set(q.edge,id);
  }
  return next;
}

/** Follow an unbroken straight run, stopping even at a one-tile gap. */
export function straightRun(print:Blueprint,sections:readonly Section[],target:Section){
  const hit=edgeInfo(print,target.edge),options=new Map(sections.map(s=>[s.edge,s]));
  const run=[target];
  for(const step of [-1,1]){
    for(let d=step;;d+=step){
      const x=hit.x+(hit.horizontal?d:0),y=hit.y+(hit.horizontal?0:d);
      if(x<0||y<0||x>=print.w+Number(!hit.horizontal)||y>=print.h+Number(hit.horizontal))break;
      const q=options.get((hit.horizontal?hEdge:vEdge)(print,x,y));
      if(!q)break;
      run.push(q);
    }
  }
  return run;
}

export function fenceStats(sections:readonly Section[],materials:Materials){
  let open=0,privacy=0,view=0,paths=0;
  for(const q of sections){
    const b=BARRIERS[materials.get(q.edge)!];
    if(!b)continue;
    privacy+=1-b.expose;
    if(q.path){paths++;view+=b.view;if(b.view>=.55)open++;}
  }
  return {paths,open,privacy:Math.round(100*privacy/Math.max(1,sections.length)),view:paths?Math.round(100*view/paths):0};
}
