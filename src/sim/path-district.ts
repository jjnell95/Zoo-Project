import { mapGallery } from '../core/gallery.ts';
import { pocketPlots } from './path-pockets.ts';
import { availableLand } from './available-land.ts';
import { connected } from './paths.ts';
import { edgeOn } from './stamp.ts';
import { inRange } from './exhibits.ts';
// Fit a group of custom exhibits to an existing avenue, bend or plaza.
// The result is one ordinary stamp. The live park stays untouched until
// the player accepts the exact site, price and residents shown.
import { PATH_IDS, SPECIES } from '../content/index.ts';
import { PRINT_SIDE, type Area, type Blueprint } from '../core/blueprint.ts';
import { DIRS, idx, inside, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { soundPrint, turnPrint } from './blueprint.ts';
import { blankDistrict, combineHomes, positioned, ROW_LIMIT, type ExhibitRow, type RowLayout } from './exhibit-row.ts';
import { habitatPrint, spaceForGroup, type Enclosure } from './habitat-print.ts';
import { siteAt, type Neighbor } from './neighbor-sites.ts';
import { bounds, extendLots, lotsOf, locations, packStreet, streetDrawing, streetMap,
  type DistrictMode, type Location, type Lot, type PlotSpace, type Street } from './path-plots.ts';
import { plannedCare } from './planned-care.ts';

export interface DistrictOptions {
  mode:DistrictMode;
  clear?:boolean;
  extra?:number;
  sharedFilters?:boolean;
  /** A point inside each chosen enclosure, in zoo coordinates. */
  anchors?:ReadonlyMap<number,number>;
}
export interface PathDistrict extends Neighbor {
  homes:{tiles:number;need:number;fit:number;fixed:boolean;filtered?:boolean}[];
  panels:number;
  services:number;
  used:number;
}
export interface DistrictSurvey {
  sites:PathDistrict[];
  problem?:string;
  available:number;
  frontage:number;
  needed:number;
}
interface Habitat {
  print:Blueprint;
  score:number;
}
interface Request extends PlotSpace {
  design:Enclosure;
  original:Blueprint;
  share:boolean;
  cache:Map<string,Habitat|string>;
}

function requests(s:Sim,row:ExhibitRow,{extra=0,mode,sharedFilters}:DistrictOptions){
  if(!row.plots.length||row.plots.length>ROW_LIMIT)return 'Choose one to '+ROW_LIMIT+' exhibits.';
  const requests:Request[]=[];
  for(const q of row.plots){
    // The path and its furniture already exist. Only the enclosures
    // and any filtration units belong in this new blueprint.
    const design={...q.design,wide:false,walk:'none' as const};
    const name=SPECIES[design.species].name;
    const draft=habitatPrint(s,design);
    if(!draft||!soundPrint(draft.print))return 'Check the design for '+name+'.';
    const minimum=Math.ceil(draft.need*(1+extra/100)-1e-7);
    const keep=mode==='keep'||positioned(design);
    if(keep&&draft.area<minimum)return name+' needs '+(minimum-draft.area)+' more tiles. Adjust the group or the design.';
    const type=draft.print.rooms[0].salinity?2:1;
    const share=!!sharedFilters&&!keep&&type===2&&design.filter;
    requests.push({design,minimum,type,share,filter:type===2&&design.filter&&!share,
      original:draft.print,preserve:keep?draft.print:undefined,mirror:q.mirror,cache:new Map()});
  }
  return requests;
}

function room(s:Sim,area:Area,lot:Lot,r:Request){
  const {w,h,tiles}=streetDrawing(area,lot,r.mirror);
  const box=w*h===lot.tiles.length;
  const key=r.preserve?'original':w+'x'+h+(box?'':tiles.join(''));
  let home=r.cache.get(key);
  if(home===undefined){
    home=make();
    r.cache.set(key,home);
  }
  return home;
  function make():Habitat|string{
    const name=SPECIES[r.design.species].name;
    let print=r.preserve;
    if(!print){
      const draft=habitatPrint(s,{...r.design,width:w,depth:h,shape:'box',filter:false,
        drawing:box?undefined:{w,h,tiles}});
      if(!draft||draft.area!==lot.tiles.length||draft.area<r.minimum||!soundPrint(draft.print))
        return 'Leave a wider space for '+name+'.';
      print=draft.print;
      const items=print.stands.map(b=>b.def);
      for(const b of r.original.stands){
        if(b.def==='filtration_plant')continue;
        const i=items.indexOf(b.def);
        if(i<0)return 'Leave space for the furnishings in '+name+'.';
        items.splice(i,1);
      }
    }
    const score=Math.min(...Array.from(plannedCare(s,print).values(),g=>g.score));
    return {print,score};
  }
}

function worldLots(s:Sim,street:Street,lots:Lot[]){
  const {area}=street,w=s.state.world;
  function at(t:number){return idx(w,area.x+tx(area,t),area.y+ty(area,t));}
  return lots.map(q=>({tiles:q.tiles.map(at)}));
}
function filterCoverage(s:Sim,street:Street,lots:Lot[]){
  const w=s.state.world,{area}=street;
  const homes=worldLots(s,street,lots);
  const reach=homes.map(t=>s.state.buildings.some(b=>
    b.def==='filtration_plant'&&b.open&&inRange(w,b,t)));
  for(const q of lots)if(q.outside.length){
    const b=bounds(area,q.outside);
    const filter={def:'filtration_plant' as const,x:b.x+area.x,y:b.y+area.y,rot:b.w===2?0 as const:1 as const};
    for(let i=0;i<homes.length;i++)reach[i]||=inRange(w,filter,homes[i]);
  }
  return reach;
}

/** Match the in-game radius to the nearest tile of each tank, not to
 * its centre. A working filter in the zoo or one from a pinned design
 * can already cover several new homes. Favour sites on an outer edge. */
function supply(s:Sim,street:Street,wants:Request[],lots:Lot[]){
  if(!wants.some(r=>r.share))return true;
  const {area,land,trees,front,fences}=street,w=s.state.world;
  const homes=worldLots(s,street,lots),served=filterCoverage(s,street,lots);
  const left=new Set(wants.flatMap((r,i)=>r.share&&!served[i]?[i]:[]));
  if(!left.size)return true;
  const room=land.slice();
  for(const lot of lots)for(const i of lot.tiles.concat(lot.outside))room[i]=0;
  while(left.size){
    let best=-Infinity,choice:number[]=[],tanks:number[]=[];
    for(let i=0;i<room.length;i++)if(room[i]&&!fences[i]){
      const x=tx(area,i),y=ty(area,i);
      for(const rot of [0,1] as const){
        if(rot?y===area.h-1:x===area.w-1)continue;
        const k=i+(rot?area.w:1);
        if(!room[k]||fences[k])continue;
        const f={def:'filtration_plant' as const,x:area.x+x,y:area.y+y,rot};
        const hits=Array.from(left).filter(t=>inRange(w,f,homes[t]));
        if(!hits.length)continue;
        const rim=Number(!x)+Number(!y)+Number(tx(area,k)===area.w-1)+Number(ty(area,k)===area.h-1);
        const rank=hits.length*100+rim*5-(trees[i]+trees[k])*2.2-Number(!!(front[i]||front[k]))*3;
        if(rank>best){best=rank;tanks=hits;choice=[i,k];}
      }
    }
    if(!choice.length)return false;
    lots[tanks[0]].outside=choice;
    for(const t of tanks)left.delete(t);
    for(const t of choice)room[t]=0;
  }
  return true;
}

function place(s:Sim,row:ExhibitRow,street:Street,requests:Request[],lots:Lot[]):PathDistrict|string{
  const {area}=street,w=s.state.world;
  const frame=bounds(area,lots.flatMap(q=>q.tiles.concat(q.outside)));
  const sheet=blankDistrict(row.name,frame.w,frame.h);
  const homes:RowLayout['homes']=[],info:PathDistrict['homes']=[];
  const path=new Set<number>();
  let clearing=0,used=0,services=0;
  for(const [i,lot] of lots.entries()){
    const r=requests[i],candidate=room(s,area,lot,r);
    if(typeof candidate==='string')return candidate;
    const print=turnPrint(candidate.print,lot.turn,r.mirror),n=lot.tiles.length;
    const b=bounds(area,r.preserve?lot.tiles.concat(lot.outside):lot.tiles);
    if(b.w!==print.w||b.h!==print.h)return 'Check the outline for '+SPECIES[r.design.species].name+'.';
    homes.push({x:b.x-frame.x,y:b.y-frame.y,print,area:n,need:r.minimum});
    info.push({tiles:n,need:r.minimum,fit:candidate.score,fixed:!!r.preserve});
    used+=n;
    services+=lot.outside.length;
    // On a flexible plot the back of the habitat may have grown around
    // the original filter. Keep its reserved access and bearing.
    if(!r.preserve&&lot.outside.length){
      const filter=bounds(area,lot.outside);
      sheet.stands.push({def:'filtration_plant',x:filter.x-frame.x,y:filter.y-frame.y,rot:filter.w===2?0:1});
    }
    for(const t of lot.outside)clearing+=street.trees[t];
    for(const t of lot.tiles){
      clearing+=street.trees[t];
      if(street.front[t])for(const [k,[x,y]] of DIRS.entries()){
        if(street.front[t]&1<<k)path.add(idx(w,area.x+tx(area,t)+x,area.y+ty(area,t)+y));
      }
    }
  }
  const district=combineHomes(s,{bank:row.bank},sheet,homes);
  if(typeof district==='string')return district;
  const q=siteAt(s,sheet,frame.x+area.x,frame.y+area.y,
    {direction:0,walls:0,clearing,paths:path.size,facing:0},row.bank);
  if(typeof q==='string')return q;
  const check=filterCoverage(s,street,lots);
  for(let i=0;i<requests.length;i++)if(requests[i].type===2)info[i].filtered=check[i];
  return {...q,retaining:q.retaining+district.retaining,walls:q.change.length+q.reuse.length,
    homes:info,panels:district.panels.length,services,used};
}

export function alongPaths(s:Sim,row:ExhibitRow,area:Area,options:DistrictOptions):DistrictSurvey{
  const sites:PathDistrict[]=[];
  const result:DistrictSurvey={sites,available:0,frontage:0,needed:0};
  const issue=(problem:string)=>({...result,problem});
  const street=streetMap(s,area,!!options.clear,!!row.bank);
  if(typeof street==='string')return issue(street);
  result.available=street.usable;result.frontage=street.frontage;
  const wants=requests(s,row,options);
  if(typeof wants==='string')return issue(wants);
  const clearNote=!options.clear&&street.growth?' You can also allow clearing.':'';
  for(const q of wants){
    result.needed+=q.preserve?q.preserve.soil.filter(Boolean).length:Math.max(16,q.minimum);
    if(q.filter)result.needed+=2;
  }
  if(!result.frontage)return issue('Mark free land beside an existing path.'+clearNote);
  if(result.needed>street.usable)
    return issue('Mark at least '+(result.needed-street.usable)+' more open tiles to fit every group.'+clearNote);
  if(result.frontage<wants.length)return issue('Include a longer stretch of path so every group gets a viewing side.');
  const pins=new Map<number,number>();
  for(const [m,t] of options.anchors??[]){
    const x=tx(s.state.world,t)-area.x,y=ty(s.state.world,t)-area.y;
    const request=wants[m];
    if(!request||!Number.isInteger(t))return issue('Choose one tile for each pin.');
    const name=SPECIES[request.design.species].name;
    if(!inside(area,x,y))return issue('Move the pin for '+name+' into the marked area or clear pins.');
    const i=idx(area,x,y);
    if(!street.land[i])return issue('Pin '+name+' to open land next to the path.'+clearNote);
    if(pins.has(i))return issue('Choose a different tile for each group.');
    pins.set(i,m);
  }
  const choicesFor=(q:Request,m:number,pockets=false)=>{
    const choices=pockets?pocketPlots(street,q):locations(street,q);
    if(!pins.size)return choices;
    return choices.filter(({at,shape})=>{
      for(const [t,k] of pins){
        if(shape.tiles.includes(t-at)!==(k===m)||shape.outside.includes(t-at))return false;
      }
      return true;
    });
  };
  const plots=wants.map((q,m)=>choicesFor(q,m));
  let triedPockets=false;
  const fitCorners=()=>{
    triedPockets=true;
    for(const [i,q] of wants.entries()){
      plots[i].push(...choicesFor(q,i,true));
      plots[i].sort((a,b)=>b.score-a.score);
    }
  };
  if(plots.some(q=>!q.length))fitCorners();
  const stuck=plots.findIndex(a=>!a.length);
  if(stuck>=0){
    const q=wants[stuck];
    if(options.anchors?.has(stuck))return issue('Try a site closer to the path for '+SPECIES[q.design.species].name+' or clear pins.');
    return issue('No place along this path for '+SPECIES[q.design.species].name+'. '+
      (q.filter?'Allow a strip behind the tank for its filter.':q.preserve?'Try a larger site for this outline.':'Mark a wider or deeper plot.')+clearNote);
  }
  const tried=new Set<string>();
  let message='',attempts=0;
  // Validate one instance of each promising size before relying on
  // it across the park. Moving an undersized building site down the
  // path will never create room for the same missing shelter.
  const checked=new Map<Location['shape'],boolean>();
  const accepts=(m:number,{shape}:Location)=>{
    const r=wants[m];
    if(r.preserve||options.mode!=='compact')return true;
    const old=checked.get(shape);
    if(old!==undefined)return old;
    const home=room(s,area,{tiles:shape.tiles,outside:shape.outside,turn:shape.turn},r);
    if(typeof home==='string')message||=home;
    const good=typeof home!=='string';
    checked.set(shape,good);return good;
  };
  for(let pass=0;pass<6&&!sites.length;pass++){
    if(pass===3){
      if(triedPockets)break;
      fitCorners();
    }
    for(const p of packStreet(street,wants,plots,pass%3,accepts,options.mode==='fill')){
      const key=p.chosen.map(q=>[q.at,q.shape.w,q.shape.h,q.shape.turn,q.shape.views.length?0:q.shape.tiles.join(',')].join('.')).join('/');
      if(tried.has(key))continue;
      tried.add(key);
      const lots=lotsOf(p);
      if(!supply(s,street,wants,lots)){
        message||='Leave two adjoining free tiles for a water filter or choose a site near a running filter.';
        continue;
      }
      if(options.mode==='fill')extendLots(street,wants,lots);
      if(++attempts>24)break;
      const offer=place(s,row,street,wants,lots);
      if(typeof offer==='string'){message||=offer;continue;}
      sites.push(offer);
      if(sites.length>=5)break;
    }
    if(attempts>=24)break;
  }
  if(!sites.length&&pins.size)return issue(message||'Give each pin more frontage or clear pins to try another layout.');
  if(!sites.length)return issue(message||'These groups need more space along the path. Widen the selection or remove a group.'+clearNote);
  const merit=(q:PathDistrict)=>{
    const comforts=q.homes.map(h=>h.fit);
    return q.frontage.filter(Boolean).length*1000+Number(q.linked)*300+
      Math.min(...comforts)*.8+q.panels*1.63+q.reuse.length*1.38-q.clearing*1.87+
      q.frontage.reduce((n,k)=>n+Math.min(6,k),0)+(options.mode==='fill'?q.used:0);
  };
  sites.sort((a,b)=>merit(b)-merit(a));
  return result;
}

/** Shortlist different stretches of the park without quoting a plan
 * at every tile. Running sums measure open land, fence contact and
 * viewing sides in each rectangle, even on the largest zoo map. */
export function pathAreas(s:Sim,row:ExhibitRow,point:{x:number;y:number},clear=false,size?:{w:number;h:number}){
  const w=s.state.world;
  const needed=row.plots.reduce((n,{design:p})=>n+Math.max(16,spaceForGroup(p.species,p.neighbors,p.groups)),0);
  const side=Math.max(13,Math.ceil(Math.sqrt(needed*1.96))+2);
  const a=Math.min(w.w,PRINT_SIDE,size?.w??side+2),b=Math.min(w.h,PRINT_SIDE,size?.h??side);
  const pad=w.w+1,layer=()=>new Int32Array(pad*(w.h+1));
  const free=layer(),front=layer(),walls=layer(),contact=layer();
  for(let y=0;y<w.h;y++){
    let land=0,look=0,edges=0,adjacent=0;
    for(let x=0;x<w.w;x++){
      const i=x+1+(y+1)*pad,q=availableLand(s,x,y);
      if(q&&(clear||!q.plants)){
        land++;edges+=q.contact;
        if(q.walk){
          const path=DIRS.some(([dx,dy],k)=>q.walk&1<<k&&connected(s,idx(w,x+dx,y+dy)));
          look+=path?4:1;
          adjacent++;
        }
      }
      free[i]=free[i-pad]+land;front[i]=front[i-pad]+look;
      walls[i]=walls[i-pad]+edges;contact[i]=contact[i-pad]+adjacent;
    }
  }
  function count(field:Int32Array,i:number){
    const j=i+b*pad;
    return field[j+a]-field[j]-field[i+a]+field[i];
  }
  const choices:(Area&{merit:number})[]=[];
  for(let y=0;y<=w.h-b;y++)for(let x=0;x<=w.w-a;x++){
    const i=x+y*pad,faces=count(contact,i);
    if(!faces)continue;
    const room=count(free,i),score=count(front,i),fences=count(walls,i);
    const away=Math.hypot(x+a*.5-point.x,y+b*.5-point.y);
    const short=Math.max(0,needed-room);
    const merit=Math.min(score,Math.max(28,row.plots.length*19))*.87+
      Math.min(room,needed*1.54)*.28+Math.min(24,fences)*.49-short*1.47-away*.85;
    choices.push({x,y,w:a,h:b,merit});
  }
  choices.sort((a,b)=>b.merit-a.merit);
  const areas:Area[]=[],spacing=size?.w===PRINT_SIDE ? .34 : .68;
  for(const {x,y} of choices){
    if(areas.some(q=>Math.abs(q.x-x)<a*spacing&&Math.abs(q.y-y)<b*spacing))continue;
    areas.push({x,y,w:a,h:b});
    if(areas.length===12)break;
  }
  if(a===PRINT_SIDE&&b===PRINT_SIDE&&areas.length<8){
    for(const x of [0,w.w-a])for(const y of [0,w.h-b]){
      if(!areas.some(q=>q.x===x&&q.y===y)&&count(contact,x+y*pad))areas.push({x,y,w:a,h:b});
    }
  }
  return areas;
}

/** Include the surrounding paving in the model and any saved copy.
 * The construction command itself never changes paths or furniture. */
export function districtPlan(s:Sim,site:PathDistrict):Blueprint{
  const p=site.preview,w=s.state.world,{x,y}=site.cmd;
  const left=Number(x>0&&p.w<PRINT_SIDE),top=Number(y>0&&p.h<PRINT_SIDE);
  const a=p.w+left+Number(x+p.w<w.w&&p.w+left<PRINT_SIDE);
  const b=p.h+top+Number(y+p.h<w.h&&p.h+top<PRINT_SIDE);
  const draft=blankDistrict(p.name,a,b);
  const tile=(t:number)=>idx(draft,tx(p,t)+left,ty(p,t)+top);
  for(let i=0;i<draft.path.length;i++){
    const t=idx(w,x-left+tx(draft,i),y-top+ty(draft,i));
    if(w.path[t])draft.path[i]=PATH_IDS[w.path[t]-1];
  }
  for(let t=0;t<p.soil.length;t++)if(p.soil[t])draft.soil[tile(t)]=p.soil[t];
  draft.plants=p.plants.map(q=>({...q,x:q.x+left,y:q.y+top}));
  draft.stands=p.stands.map(q=>({...q,x:q.x+left,y:q.y+top}));
  draft.fence=p.fence.map(([e,id])=>[edgeOn(draft,p,e,left,top),id]);
  draft.rooms=p.rooms.map(q=>({...q,at:tile(q.at),
    ...(q.gallery?{gallery:mapGallery(q.gallery,tile)}:{}),
    ...(q.feedingSpot!==undefined?{feedingSpot:tile(q.feedingSpot)}:{}),
    ...(q.gate!==undefined?{gate:edgeOn(draft,p,q.gate,left,top)}:{})}));
  if(p.rise){
    const z=draft.rise=Array((a+1)*(b+1)).fill(0);
    for(let i=0;i<p.rise.length;i++)z[i%(p.w+1)+left+(Math.floor(i/(p.w+1))+top)*(a+1)]=p.rise[i];
  }
  return soundPrint(draft)?draft:p;
}
