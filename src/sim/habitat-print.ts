import { MAX_LEVEL } from './world.ts';
import { homeSpecies, pinniped } from './coastal.ts';
// The habitat designer creates ordinary, portable blueprints. It draws an
// empty enclosure. Animals are adopted into that enclosure after placement.
import type { BarrierId, EdgingId, GroupPlans, PathId, Sim, SpeciesId } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { DIRS, idx, inside, tileEdges } from '../core/grid.ts';
import { applySections, type SectionPattern } from './fence-sections.ts';
import { cleanText } from '../core/text.ts';
import { BARRIERS, SPECIES } from '../content/index.ts';
import { MOST_WORDS } from './signs.ts';
import { resizeDrawing, trimDrawing, type Drawing } from './footprint.ts';
import { canAdoptFamily, validGroups } from './adoption.ts';
import { clearForFood, turnPoint } from './blueprint.ts';
import { isCommunity, starterArea } from './community.ts';
import { dimensions, habitatFor, sharedFences, suitableFences, type Furnishings } from './habitats.ts';
import { SIDES, viewingBand } from './viewing-band.ts';

export const SHAPES = {soft:'Rounded',box:'Rectangle',oval:'Oval',bend:'L-shaped'};
export const WALKS = {front:'Front path',corner:'Two sides',ring:'All around',none:'No path'};
export interface Enclosure extends Furnishings {
  species:SpeciesId; neighbors?:SpeciesId[]; family?:boolean; shape:keyof typeof SHAPES; width:number; depth:number; variation:number;
  drawing?:Drawing;
  feedingSpot?:{x:number;y:number};
  tankDepth?:import('../core/tank-depth.ts').TankDepth; tankLight?:import('../core/tank-light.ts').TankLight;
  /** Painted tiles carry TERRAIN_IDS index + 1. Zero follows the automatic layout. */
  paint?:Drawing;
  /** Elevation at each corner inside the fence, excluding path bands. */
  elevations?:Drawing;
  foliage:number; rocks:number; hills:boolean; pool:'left'|'right'|'center'; filter:boolean;
  fence?:BarrierId; window?:BarrierId; sections?:SectionPattern;
  walk:keyof typeof WALKS; surface:PathId; edging:EdgingId|null; wide:boolean; followFence?:boolean;
  name:string; sign:boolean; benches:boolean; lamps:boolean;
}

function outline(p:Pick<Enclosure,'shape'|'width'|'depth'>) {
  const {width:w,depth:d,shape}=p, cut=Math.max(1,Math.round(Math.min(w,d)/4.3));
  return (x:number,y:number)=>{
    switch(shape) {
      case 'box':return true;
      case 'soft':return Math.min(x,w-1-x)+Math.min(y,d-1-y)>=cut;
      case 'oval':return ((2*x+1-w)/w)**2+((2*y+1-d)/d)**2<=1;
      case 'bend':return x<Math.round(w*.57) || y>=Math.round(d*.4);
    }
  };
}
/** Editable grid including the empty margins around the chosen outline. */
export function gridFor(p:Enclosure):Drawing {
  const {width:w,depth:h}=p;
  if(p.drawing)return resizeDrawing(p.drawing,w,h);
  const contains=outline(p), tiles=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)tiles[y*w+x]=+contains(x,y);
  return {w,h,tiles};
}
export function spaceForGroup(id:SpeciesId,neighbors:readonly SpeciesId[]=[],groups?:GroupPlans) {
  return starterArea([id,...neighbors],groups);
}
export function habitatSize(species:SpeciesId,shape:Enclosure['shape'],large=false,neighbors:readonly SpeciesId[]=[],groups?:GroupPlans) {
  const sp=SPECIES[species], base=dimensions(sp,large?'reserve':'natural');
  const goal=Math.ceil(spaceForGroup(species,neighbors,groups)*(large?1.76:1.15));
  let {width,depth}=base;
  for(;;) {
    const within=outline({shape,width,depth});
    let n=0;
    for(let i=0;i<width;i++) for(let j=0;j<depth;j++)if(within(i,j))n++;
    if(n>=goal || Math.max(width,depth)>=28) return {width,depth};
    if(width>depth+1)depth++;else width++;
  }
}
function habitatName(name:string,suffix:string){
  if((name+suffix).length<=MOST_WORDS)return name+suffix;
  if(name.length<=MOST_WORDS)return name;
  const short=cleanText(name,MOST_WORDS),space=short.lastIndexOf(' ');
  return name[MOST_WORDS]!==' '&&space>=10?short.slice(0,space):short;
}

export function newEnclosure(s:Sim,species:SpeciesId):Enclosure {
  const shore=species==='walrus'||species==='south_american_sea_lion',sp=homeSpecies(species,!shore),safe=suitableFences(s,sp);
  const window=safe.find(b=>b.id==='glass_wall')?.id??safe.find(b=>b.id==='reinforced_glass')?.id;
  const fence=s.state.freeBuild&&sp.cat&&sp.relief?safe.find(b=>b.id==='rock_bluff')?.id:undefined;
  return {species,...(shore?{shore}:{}),shape:'soft',...habitatSize(species,'soft'),variation:0,
    garden:'drifts',clearing:.26,foliage:1,rocks:1,hills:true,pool:'right',filter:sp.water==='aquatic',window,fence,
    walk:'corner',surface:'paw_stones',edging:'stone',wide:false,
    name:habitatName(sp.name,shore?' Cove':sp.water==='aquatic'?' Lagoon':' Gardens'),
    sign:true,benches:true,lamps:false};
}

export function habitatPrint(s:Sim,p:Enclosure) {
  const drawing=p.drawing?trimDrawing(gridFor(p)):undefined;
  if(drawing===null)return null;
  const width=drawing?.w??p.width, depth=drawing?.h??p.depth, {species}=p;
  const sp=homeSpecies(species,!p.shore), tank=sp.water==='aquatic';
  if(p.shore&&![species,...p.neighbors??[]].every(pinniped))return null;
  const community=p.neighbors?.length?[species,...p.neighbors]:undefined;
  if(community&&(!isCommunity(community)||community.some(id=>!s.canBuy(id).ok)))return null;
  if(p.groups!==undefined&&!validGroups(p.groups,community??[species]))return null;
  const neighbors=p.neighbors?.map(id=>homeSpecies(id,tank));
  const walk=p.walk!=='none', band=p.wide?2:1, loop=p.walk==='ring', filter=tank && p.filter;
  const right=loop||p.walk==='corner';
  const left=loop?band:0,top=(loop?band:0)+(filter?1:0);
  const w=left+width+(right?band:0),h=top+depth+(walk?band:0);
  const plan=habitatFor(s,{type:'habitat',species,x:left+(width>>1),y:top+(depth>>1),style:'natural',variation:p.variation},
    {width,depth,garden:p.garden,clearing:p.clearing,margins:p.margins,shore:p.shore,elevations:p.elevations,arrangement:p.arrangement,paint:p.paint?resizeDrawing(p.paint,width,depth).tiles:undefined,include:drawing?(x,y)=>!!drawing.tiles[y*width+x]:outline(p),foliage:p.foliage,rocks:p.rocks,hills:p.hills,pool:p.pool,neighbors,
      groups:p.groups,course:p.course,water:p.water,poolPlan:p.poolPlan,feedingSpot:p.feedingSpot,shelter:p.shelter,toys:p.toys,canopy:p.canopy,undergrowth:p.undergrowth,stone:p.stone});
  const safe=sharedFences(s,sp,neighbors), allowed=(id?:BarrierId)=>safe.find(b=>b.id===id)?.id;
  const fence=allowed(p.fence)??plan.fence,window=allowed(p.window)??fence;
  if(!fence||!window) return null;
  const at=(x:number,y:number)=>idx({w},x,y);
  const home=new Set(plan.ground.map(t=>at(t.x,t.y)));
  const name=cleanText(p.name,MOST_WORDS)||sp.name;
  const print:Blueprint={w,h,name,soil:Array(w*h).fill(null),path:Array(w*h).fill(null),
    edging:Array(w*h).fill(null),fence:[],plants:plan.plants,stands:plan.structures,
    rooms:[{at:at(plan.ground[0].x,plan.ground[0].y),name,species,...(community?{community}:{}),...(p.groups?{groups:structuredClone(p.groups)}:{}),
      ...(p.family&&(community??[species]).some(canAdoptFamily)?{family:true}:{}),...(tank?{salinity:sp.salinity??'salt',...(p.tankDepth?{tankDepth:p.tankDepth}:{}),...(p.tankLight?{tankLight:p.tankLight}:{})}:{})}]};
  if(plan.hill.length){
    const rise=print.rise=Array((w+1)*(h+1)).fill(0);
    for(const t of plan.hill)rise[t.y*(w+1)+t.x]=Math.min(MAX_LEVEL,t.level);
  }
  if(filter) {
    const mid=left+Math.floor(width/2)-1;
    const x=drawing?plan.ground.filter(p=>p.y===top)
      .sort((a,b)=>Math.abs(a.x-mid)-Math.abs(b.x-mid))[0].x:mid;
    print.stands.push({def:'filtration_plant',rot:0,x:Math.min(x,left+width-2),y:0});
  }
  const pave=(x:number,y:number)=>{
    if(!inside(print,x,y) || home.has(at(x,y)))return;
    print.path[at(x,y)]=p.surface;
    print.edging![at(x,y)]=p.edging;
  };
  const contour=walk&&!loop&&p.followFence;
  if(loop||contour) {
    const route=viewingBand(print,home,loop?SIDES:right?['South','East']:['South'],band);
    for(const t of route)pave(t%w,Math.floor(t/w));
  }
  for(const {x,y,soil} of plan.ground) {
    print.soil[at(x,y)]=soil;
    const edges=tileEdges(print,x,y);
    for(const [dir,[dx,dy]] of DIRS.entries()) {
      if(inside(print,x+dx,y+dy) && home.has(at(x+dx,y+dy)))continue;
      // The two far corner arcs belong to the back fence. A slanted
      // corner otherwise alternates a tall glass panel and a short post.
      const rounded=!drawing&&(p.shape==='soft'||p.shape==='oval');
      const visible=contour?inside(print,x+dx,y+dy)&&!!print.path[at(x+dx,y+dy)]:
        dir===1?(!rounded||x===left+width-1||y-top>=depth/2):
        dir===2&&(!rounded||y===top+depth-1||x-left>=width/2);
      print.fence.push([edges[dir],visible?window:fence]);
    }
  }
  if(walk) {
    const front=top+depth,mid=left+(width>>1);
    if(!loop&&!contour){
      for(let i=0;i<band;i++){
        for(let x=left;x<w;x++)pave(x,front+i);
        if(right)for(let y=top;y<front;y++)pave(left+width+i,y);
      }
    }
    const put=(def:'lamp'|'exhibit_sign'|'bench'|'bin',x:number,y:number,rot:0|2=0)=>{
      const free=(x:number,y:number)=>inside(print,x,y) && print.path[at(x,y)] && !print.stands.some(b=>b.x===x && b.y===y);
      if(!free(x,y)) {
        if(!drawing&&!contour&&p.walk!=='front')return;
        // A narrow front walk can put the lamps on the bench and bin.
        // Follow a hand-drawn edge when the middle has a deep notch.
        let best=Infinity,bx=x,by=y;
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const distance=Math.abs(i-x)+Math.abs(j-y);
          if(distance<best && free(i,j)){best=distance;bx=i;by=j;}
        }
        if(!Number.isFinite(best))return;
        x=bx;y=by;
      }
      print.stands.push({def,x,y,rot,...(def==='exhibit_sign'?{words:cleanText(name,MOST_WORDS)}:{})});
    };
    if(p.sign)put('exhibit_sign',mid,front);
    if(p.benches){put('bench',mid-2,front);put('bin',mid+2,front);}
    if(p.lamps)for(let i=0;i<2;i++){
      const x=mid+(i?-1:1)*Math.max(1,Math.floor(width*.34));
      put('lamp',x,front+band-1);
      if(loop) put('lamp',x,top-1,2);
    }
  }
  const site=p.feedingSpot;
  if(site&&inside({w:width,h:depth},site.x,site.y)){
    const t=at(site.x+left,site.y+top);
    if(home.has(t)&&clearForFood(print,print.rooms[0],t))print.rooms[0].feedingSpot=t;
  }
  const frame={x:left,y:top,w:width,h:depth};
  if(p.sections)applySections(print,frame,p.sections,new Set(safe.map(b=>b.id)));
  return {print,frame,ceiling:plan.ceiling,area:home.size,fence:BARRIERS[fence],window:BARRIERS[window],need:spaceForGroup(species,p.neighbors,p.groups)};
}

/** Back from a trial of the rotated, mirrored blueprint into coordinates
 * on the original sketch. Changing the path layout won't move dinner. */
export function pinInSketch(s:Sim,p:Enclosure,draft:Blueprint,turn:0|1|2|3,flip:boolean,t:number){
  const layout=habitatPrint(s,p);
  if(!layout)return;
  const [u,v]=turnPoint(draft,((4-turn)%4) as 0|1|2|3,false,t%draft.w+.5,Math.floor(t/draft.w)+.5);
  const x=Math.floor(flip?layout.print.w-u:u)-layout.frame.x;
  const y=Math.floor(v)-layout.frame.y;
  const test=habitatPrint(s,{...p,feedingSpot:{x,y}});
  return test?.print.rooms[0].feedingSpot!==undefined?{x,y}:undefined;
}

/** Grow the axes independently so a new shelter can fit into a narrow
 * row of exhibits. Never shrink the room or stretch a hand-drawn fence.
 * The real layout tests doors, water and the other furnishings. */
export function fitFurnishings(s:Sim,p:Enclosure){
  if(p.drawing)return;
  const ask=[...p.shelter?[p.shelter]:[],...p.toys??[]];
  if(!ask.length)return;
  const options:{width:number;depth:number;area:number;change:number}[]=[];
  for(let width=p.width;width<=Math.min(28,p.width+5);width++){
    for(let depth=p.depth;depth<=Math.min(28,p.depth+5);depth++){
      options.push({width,depth,area:width*depth,change:Math.abs(width*p.depth-depth*p.width)});
    }
  }
  for(const {width,depth} of options.sort((a,b)=>a.area-b.area||a.change-b.change)){
    const fit=habitatPrint(s,{...p,width,depth});
    if(fit&&ask.every(id=>fit.print.stands.some(q=>q.def===id)))return {width,depth};
  }
}
