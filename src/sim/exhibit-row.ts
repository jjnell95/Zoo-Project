import { mapGallery } from '../core/gallery.ts';
import { bankWalls } from './shared-fence.ts';
import { fillCorners, type Corner } from './walk-corners.ts';
// A walk between two rows of habitats. Assemble the player's single-room
// drawings as a regular blueprint so copy, rotation, pricing and undo all
// use the same rules as a hand-built district.
import { BARRIERS, BUILDINGS, SPECIES } from '../content/index.ts';
import { PRINT_SIDE, type Blueprint, type PrintStand } from '../core/blueprint.ts';
import { cleanText } from '../core/text.ts';
import type { BarrierId, EdgingId, PathId, Sim, SpeciesId } from '../core/types.ts';
import { soundPrint, turnPrint } from './blueprint.ts';
import { homeSpecies } from './coastal.ts';
import { habitatPrint, habitatSize, newEnclosure, type Enclosure } from './habitat-print.ts';
import { sharedFences } from './habitats.ts';
import { MOST_WORDS } from './signs.ts';
import { edgeOn } from './stamp.ts';

export const ROW_LIMIT=10;
export interface Plot {
  design:Enclosure;
  side:0|1;
  mirror?:boolean;
}
export interface ExhibitRow {
  plots:Plot[];
  name:string;
  wide:boolean;
  /** A solid planted wall in place of the side walk between wet and dry rooms. */
  bank?:BarrierId;
  corners?:Corner;
  straight:boolean;
  align:0|1|2;
  surface:PathId;
  edging:EdgingId|null;
}

export function newRow(first:Enclosure):ExhibitRow{
  return {name:'Exhibit walk',wide:false,straight:!first.drawing&&first.shape==='soft',align:1,
    surface:first.surface,edging:first.edging,plots:[{design:structuredClone(first),side:0}]};
}
export function rowHabitat(s:Sim,id:SpeciesId):Enclosure{
  return {...newEnclosure(s,id),...habitatSize(id,'box'),shape:'box',walk:'front',wide:false};
}

/** These use coordinates or individual fence sections. They stay
 * exactly as drawn in every automatic arrangement of the walk. */
export const positioned=(p:Enclosure)=>!!(p.drawing||p.sections||p.paint||p.arrangement||p.elevations||p.feedingSpot||p.course);

/** Never redraw a player's custom outline to gain a shared panel. */
export function facing(row:ExhibitRow,p:Enclosure):Enclosure{
  const square=row.straight&&!positioned(p);
  return {...p,...(square?{shape:'box' as const}:{}),walk:'front',wide:false,followFence:false,surface:row.surface,edging:row.edging};
}

type Size={w:number;h:number;tank:boolean};
const size=(p:Blueprint):Size=>({w:p.w,h:p.h,tank:!!p.rooms[0].salinity});

function sideSize(plots:Size[],sides:number[],side:number,bank?:BarrierId){
  let width=0,depth=0,links=0,previous:Size|undefined;
  for(let k=0;k<plots.length;k++)if(sides[k]===side){
    const q=plots[k];
    // Ordinary fences need a connector path between unlike habitats.
    if(!bank&&previous&&previous.tank!==q.tank){width++;links+=Math.min(previous.h,q.h)-1;}
    width+=q.w;depth=Math.max(depth,q.h-1);previous=q;
  }
  return {width,depth,links};
}

/** Try every split with the first habitat on the north side, keeping
 * the user's order along each edge of the path. At most 512 choices. */
export function balanceRow(row:ExhibitRow){
  const plots=row.plots.map(({design:p})=>{
    const tank=homeSpecies(p.species,!p.shore).water==='aquatic';
    return {w:p.width,h:p.depth+1+Number(tank&&p.filter),tank};
  });
  if(plots.length<2||plots.length>ROW_LIMIT)return;
  let best=Infinity;
  for(let i=1;i<2**(plots.length-1);i++){
    const side=plots.map((_,k)=>k&&i&(1<<(k-1))?1:0);
    const a=sideSize(plots,side,0,row.bank),b=sideSize(plots,side,1,row.bank);
    const w=Math.max(a.width,b.width),h=a.depth+b.depth+1+Number(row.wide);
    const extra=Math.max(0,w-PRINT_SIDE)+Math.max(0,h-PRINT_SIDE);
    // A narrow bounding box that spends its room on connector paths
    // leaves less useful space than two slightly unequal banks.
    const value=extra*10000+w*h+Math.abs(a.width-b.width)*.42+w*1.7+(a.links+b.links)*3;
    if(value<best){
      best=value;row.plots.forEach((p,i)=>p.side=side[i]);
    }
  }
}

export interface RowLayout {
  print:Blueprint;
  panels:number[];
  sharedWalk:number;
  joins:number;
  retaining:number;
  omitted:number;
  corners:number;
  homes:{x:number;y:number;area:number;need:number;print:Blueprint}[];
}

export function layoutRow(s:Sim,row:ExhibitRow):RowLayout|string{
  if(!row.plots.length)return 'Add an exhibit to begin.';
  if(row.plots.length>ROW_LIMIT)return 'A walk can have up to '+ROW_LIMIT+' exhibits.';
  const homes:RowLayout['homes']=[];
  for(const {design,side,mirror} of row.plots){
    const layout=habitatPrint(s,facing(row,design));
    if(!layout||!soundPrint(layout.print))return 'Check the shape and furnishings for '+SPECIES[design.species].name+'.';
    const print=turnPrint(layout.print,side?2:0,!!side!==!!mirror);
    homes.push({x:0,y:0,area:layout.area,need:layout.need,print});
  }
  const sizes=homes.map(q=>size(q.print)),side=row.plots.map(p=>p.side);
  const a=sideSize(sizes,side,0,row.bank),b=sideSize(sizes,side,1,row.bank);
  const w=Math.max(a.width,b.width),h=a.depth+b.depth+1+Number(row.wide);
  if(w>PRINT_SIDE||h>PRINT_SIDE)return 'This walk is '+w+' × '+h+'. Fit within '+PRINT_SIDE+' × '+PRINT_SIDE+' by changing sides or reducing an exhibit.';
  const print=blankDistrict(row.name,w,h);
  const pave=(x:number,y:number)=>{print.path[x+w*y]=row.surface;print.edging![x+w*y]=row.edging;};
  for(let x=0;x<w;x++)for(let y=a.depth;y<h-b.depth;y++)pave(x,y);
  let joins=0;
  for(const [d,line] of [a,b].entries()){
    let x=Math.floor((w-line.width)*row.align*.5),last:Size|undefined;
    const y=d?h-b.depth-1:a.depth;
    for(const [i,q] of homes.entries())if(side[i]===d){
      const z=sizes[i];
      if(!row.bank&&last&&last.tank!==z.tank){
        const reach=Math.min(last.h,z.h)-1;
        for(let k=1;k<=reach;k++)pave(x,y+(d?k:-k));
        joins++;x++;
      }
      q.x=x;q.y=d?y:y+1-z.h;
      x+=z.w;last=z;
    }
  }

  return combineHomes(s,row,print,homes,joins);
}

export function blankDistrict(name:string,w:number,h:number):Blueprint{
  return {name:cleanText(name,MOST_WORDS)||'Exhibit walk',w,h,soil:Array(w*h).fill(null),path:Array(w*h).fill(null),
    edging:Array(w*h).fill(null),rooms:[],fence:[],stands:[],plants:[]};
}

/** Combine individual designs at their final positions. A neighbour
 * can border several groups. Check each pair of residents separately. */
export function combineHomes(s:Sim,row:Pick<ExhibitRow,'bank'|'corners'>,print:Blueprint,
  homes:RowLayout['homes'],joins=0):RowLayout|string{
  const {w,h,path,soil:surfaces}=print,sizes=homes.map(q=>size(q.print));
  const walls=new Map<number,{from:number;id:BarrierId}>(),panels:number[]=[];
  const seats:{stand:PrintStand;start:number;end:number}[]=[];
  let sharedWalk=0,retaining=0;
  const walked=new Set<number>();
  const materials=new Map<number,BarrierId[]>();
  for(const [index,{x,y,print:p}] of homes.entries()){
    const at=(i:number)=>x+i%p.w+w*(y+Math.floor(i/p.w));
    for(let i=0;i<p.soil.length;i++){
      const t=at(i);
      if(p.soil[i])surfaces[t]=p.soil[i];
      if(p.path[i]){
        if(walked.has(t))sharedWalk++;
        walked.add(t);
      }
    }
    for(const [e,id] of p.fence){
      const edge=edgeOn(print,p,e,x,y),other=walls.get(edge);
      if(!other){walls.set(edge,{from:index,id});continue;}
      // The panel has two residents. Keep an authored material when
      // either side already supplies one strong enough for both groups.
      const wetBank=sizes[other.from].tank!==sizes[index].tank;
      const pair=other.from*homes.length+index;
      let safe=materials.get(pair);
      if(!safe){
        const occupants=[p,homes[other.from].print].flatMap(room=>{
          const r=room.rooms[0];
          return (r.community??[r.species!]).map(q=>homeSpecies(q,!!r.salinity));
        });
        if(wetBank){
          if(!row.bank||!bankWalls(s,occupants.map(o=>o.id)).includes(row.bank))
            return 'These residents need a path between them. Choose Separate paths under Land and water.';
          safe=[row.bank];
        }else safe=sharedFences(s,occupants[0],occupants.slice(1))
          .sort((l,r)=>l.cost-r.cost).map(q=>q.id);
        materials.set(pair,safe);
      }
      const best=[other.id,id].filter(q=>safe.includes(q)).sort((l,r)=>BARRIERS[l].cost-BARRIERS[r].cost)[0]??safe[0];
      if(!best)return 'These residents need different walls. Move one group across the walk.';
      if(wetBank)retaining++;
      other.id=best;panels.push(edge);
    }
    for(const q of p.plants)print.plants.push({...q,x:q.x+x,y:q.y+y});
    for(const b of p.stands){
      const stand={...b,x:x+b.x,y:y+b.y};
      if(BUILDINGS[b.def].onPath)seats.push({stand,start:x,end:x+p.w});
      else print.stands.push(stand);
    }
    if(p.rise){
      const rise=print.rise??=Array((w+1)*(h+1)).fill(0);
      p.rise.forEach((v,i)=>{
        const t=x+i%(p.w+1)+(w+1)*(y+Math.floor(i/(p.w+1)));
        rise[t]=Math.max(rise[t],v);
      });
    }
    const r=p.rooms[0];
    print.rooms.push({...r,at:at(r.at),...(r.gallery?{gallery:mapGallery(r.gallery,at)}:{}),...(r.aviary?{aviary:{...mapGallery(r.aviary,at),closed:r.aviary.closed}}:{}),...(r.feedingSpot!==undefined?{feedingSpot:at(r.feedingSpot)}:{}),
      ...(r.gate!==undefined?{gate:edgeOn(print,p,r.gate,x,y)}:{})});
  }
  print.fence=[...walls].map(([e,q])=>[e,q.id]);

  // Furniture is one tile wide. Signs keep priority on narrow walks.
  const taken=new Set<number>();
  let omitted=0;
  seats.sort((a,b)=>Number(b.stand.def==='exhibit_sign')-Number(a.stand.def==='exhibit_sign'));
  for(const {stand,start,end} of seats){
    let best=-1,dist=Infinity;
    for(let x=start;x<end;x++){
      const t=x+w*stand.y,d=Math.abs(stand.x-x);
      if(path[t]&&!taken.has(t)&&d<dist){best=x;dist=d;}
    }
    // A bench or lamp can move to a free bay along the same path.
    // A sign must stay in front of the habitat it describes.
    if(best<0&&stand.def!=='exhibit_sign')for(let x=0;x<w;x++){
      const t=x+w*stand.y,d=Math.abs(stand.x-x);
      if(path[t]&&!taken.has(t)&&d<dist){best=x;dist=d;}
    }
    if(best<0){omitted++;continue;}
    taken.add(best+w*stand.y);
    print.stands.push({...stand,x:best});
  }
  const corners=fillCorners(s,print,homes,row.corners);
  if(!soundPrint(print))return 'Check the fence and path furniture against each habitat.';
  return {print,panels,sharedWalk,joins,retaining,omitted,homes,corners};
}
