import { BUILDINGS, SPECIES } from '../content/index.ts';
import { PRINT_SIDE, type Blueprint } from '../core/blueprint.ts';
import type { Sim, SpeciesId, Suitability } from '../core/types.ts';
import { soundPrint } from './blueprint.ts';
import { facing, layoutRow, positioned, rowHabitat, ROW_LIMIT, type ExhibitRow, type RowLayout } from './exhibit-row.ts';
import { gridFor, habitatPrint, type Enclosure } from './habitat-print.ts';
import { plannedCare } from './planned-care.ts';

export interface WalkBox {
  width:number;
  depth:number;
  /** Additional space over the whole group's requirements at maturity. */
  extra?:number;
  fixed?:readonly number[];
  keepSides?:boolean;
}
export interface WalkFit {
  row:ExhibitRow;
  layout:RowLayout;
  fits:boolean;
  fixed:number[];
  resized:number;
  before:{w:number;h:number};
}

interface Option { w:number; h:number; checked?:boolean; invalid?:boolean }
interface Plot {
  tank:boolean;
  filter:number;
  fixed:boolean;
  options:Option[];
  before:Blueprint;
  care?:Map<SpeciesId,Suitability>;
}
const areas=new Map<string,number>();
function area(p:Enclosure,w:number,h:number){
  if(p.shape==='box')return w*h;
  const key=p.shape+'-'+w+'-'+h;
  let n=areas.get(key);
  if(n===undefined){
    n=gridFor({...p,width:w,depth:h}).tiles.reduce((a,b)=>a+b,0);
    areas.set(key,n);
  }
  return n;
}

function plotIn(s:Sim,row:ExhibitRow,box:WalkBox,i:number):Plot|string{
  const design=row.plots[i].design,p=facing(row,design);
  const draft=habitatPrint(s,p);
  const name=SPECIES[p.species].name;
  if(!draft||!soundPrint(draft.print))return 'Check the shape and furnishings for '+name+'.';
  const before=draft.print,tank=!!before.rooms[0].salinity;
  const filter=Number(tank&&p.filter);
  const fixed=positioned(p)||!!box.fixed?.includes(i);
  const need=Math.ceil(draft.need*(100+(box.extra??0))/100);
  const options:Option[]=[];
  if(draft.area>=need)options.push({w:before.w,h:before.h-1,checked:true});
  if(fixed&&!options.length)return name+' needs '+(need-draft.area)+' more tiles. Edit this habitat or reduce extra space.';
  if(!fixed){
    // Leave at least five tiles for the gate, viewing frontage and
    // service lane. Limit automatic designs to about twice as long as
    // they are wide. The player can still keep a long, narrow design.
    for(let w=5;w<=28;w++)for(let d=Math.max(5,Math.ceil(need/w),Math.ceil(w*.48));d<=Math.min(28,w/.48);d++){
      if(w===p.width&&d===p.depth||area(p,w,d)<need)continue;
      options.push({w,h:d+filter});
    }
  }
  if(!options.length)return 'The planned group for '+name+' needs more room. Check group size and extra space.';
  return {options,fixed,tank,filter,before};
}

/** Generating every possible forest and testing every animal at every
 * size would waste most of the planning time. Validate only the sizes
 * used by the best remaining solution. A failure rules that one size
 * out of every subsequent split. */
function accepts(s:Sim,p:Enclosure,q:Plot,o:Option){
  if(o.checked)return !o.invalid;
  o.checked=true;
  const draft=habitatPrint(s,{...p,width:o.w,depth:o.h-q.filter});
  if(!draft||draft.area<draft.need||!soundPrint(draft.print))return false;
  // A full family can require more than one shelter. A toy or den
  // may fit in area alone but have no safe approach in the new shape.
  const stands=draft.print.stands.map(b=>b.def);
  for(const b of q.before.stands){
    const k=stands.indexOf(b.def);
    if(k<0)return false;
    stands.splice(k,1);
  }
  const care=plannedCare(s,draft.print);
  q.care??=plannedCare(s,q.before);
  for(const [id,was] of q.care){
    const now=care.get(id);
    if(!now||now.score<was.score-1e-6)return false;
    if(was.parts.some(a=>!a.advice&&now.parts.find(b=>b.key===a.key)?.advice))return false;
  }
  return true;
}

/** For each depth limit find the narrowest enclosure. The amount of
 * side path between wet and dry neighbours depends on the selected wall. */
function choices(q:Plot,shared:boolean){
  const limit=shared&&!q.fixed?2*q.before.stands.filter(b=>BUILDINGS[b.def].onPath).length:0;
  const best:(Option|undefined)[]=Array(PRINT_SIDE);
  for(const o of q.options){
    if(o.invalid||o.w<limit)continue;
    const prior=best[o.h];
    if(!prior||o.w<prior.w)best[o.h]=o;
  }
  for(let h=1;h<PRINT_SIDE;h++){
    const last=best[h-1],thisOne=best[h];
    if(last&&(!thisOne||thisOne.w>=last.w))best[h]=last;
  }
  return best;
}

interface Band {mask:number;w:number;h:number}
function outlines(mask:number,plots:Plot[],options:ReturnType<typeof choices>[],bank?:ExhibitRow['bank']){
  if(!mask)return [{mask,w:0,h:0}];
  const selected=plots.map((_,i)=>i).filter(i=>(mask>>i)&1);
  let links=0;
  for(let i=1;i<selected.length;i++)if(!bank&&plots[selected[i-1]].tank!==plots[selected[i]].tank)links++;
  const out:Band[]=[];
  let min=PRINT_SIDE+1;
  for(let h=1;h<PRINT_SIDE;h++){
    let w=links;
    for(const i of selected){
      const q=options[i][h];
      if(!q){w=Infinity;break;}
      w+=q.w;
    }
    if(w<min){out.push({mask,w,h});min=w;}
  }
  return out;
}

function footprint(row:ExhibitRow,plots:Plot[]){
  const bands=[{w:0,h:0,tank:false},{w:0,h:0,tank:false}];
  row.plots.forEach(({side},i)=>{
    const b=bands[side],q=plots[i];
    if(!row.bank&&b.w&&b.tank!==q.tank)b.w++;
    b.w+=q.before.w;b.h=Math.max(b.h,q.before.h-1);b.tank=q.tank;
  });
  return {w:Math.max(bands[0].w,bands[1].w),h:bands[0].h+bands[1].h+1+Number(row.wide)};
}

/** Compare the two rows of rooms along the path. The north and south
 * rows are interchangeable, so pin the first room to its current side.
 * Score the smallest overflow first when the requested space is too tight.
 * That gives the player a real alternative to widen or rotate. */
function pick(plots:Plot[],row:ExhibitRow,box:WalkBox){
  const single=plots.map(q=>choices(q,false)),full=(1<<plots.length)-1;
  const shared=row.wide?single:plots.map(q=>choices(q,true));
  // Each sign, lamp, bench and bin needs one free path tile. If a
  // single path would be too short, also check wider frontages.
  const furniture=plots.reduce((n,q)=>n+q.before.stands.filter(b=>BUILDINGS[b.def].onPath).length,0);
  const current=row.plots.reduce((n,q,i)=>q.side?n:n|(1<<i),0);
  const path=1+Number(row.wide);
  let best:{north:Band;south:Band;fits:boolean;options:typeof single}|undefined;
  let lowest=Infinity;
  for(let i=current&1;i<=full;i+=2){
    if(box.keepSides&&i!==current)continue;
    let moves=0;
    for(let k=i^current;k;k&=k-1)moves++;
    const paired=!!i&&i!==full&&!row.wide;
    for(const options of paired?[single,shared]:[single]){
      const a=outlines(i,plots,options,row.bank),b=outlines(i^full,plots,options,row.bank);
      if(!a.length||!b.length)continue;
      for(const north of a)for(const south of b){
        const h=north.h+south.h+path;
        if(h>PRINT_SIDE)break;
        const w=Math.max(north.w,south.w);
        if(paired&&w<furniture)continue;
        const over=Math.max(0,w-box.width)+Math.max(0,h-box.depth);
        const score=over*10000+w*h+Math.abs(north.w-south.w)*.29+w*.17+.01*moves;
        if(score<lowest){best={north,south,fits:!over,options};lowest=score;}
      }
    }
  }
  if(!best)return;
  const {north,south,fits,options}=best;
  return {fits,picks:plots.map((_,i)=>{
    const band=north.mask&(1<<i)?north:south;
    return {side:band===north?0 as const:1 as const,option:options[i][band.h]!};
  })};
}

export function fitWalk(s:Sim,row:ExhibitRow,box:WalkBox):WalkFit|string{
  if(![box.width,box.depth].every(n=>Number.isInteger(n)&&n>=1&&n<=PRINT_SIDE)||
    !Number.isFinite(box.extra??0)||(box.extra??0)<0)return 'Choose a space up to '+PRINT_SIDE+' tiles each way.';
  if(!row.plots.length||row.plots.length>ROW_LIMIT)return 'Choose up to '+ROW_LIMIT+' exhibits.';
  const plots:Plot[]=[];
  for(let i=0;i<row.plots.length;i++){
    const q=plotIn(s,row,box,i);
    if(typeof q==='string')return q;
    plots.push(q);
  }
  const before=footprint(row,plots);
  const fixed=plots.flatMap((q,i)=>q.fixed?[i]:[]);
  for(;;){
    const result=pick(plots,row,box);
    if(!result)return 'No layout fits the exhibits and path furniture within '+PRINT_SIDE+' × '+PRINT_SIDE+'. Try double width or unlock a size.';
    let invalid=false,resized=0;
    const proposed=structuredClone(row);
    result.picks.forEach(({side,option:o},i)=>{
      const plot=proposed.plots[i],q=plots[i];
      plot.side=side;
      if(q.fixed)return;
      if(!accepts(s,facing(row,plot.design),q,o)){
        o.invalid=true;invalid=true;return;
      }
      const depth=o.h-q.filter;
      if(o.w!==plot.design.width||depth!==plot.design.depth)resized++;
      plot.design.width=o.w;plot.design.depth=depth;
    });
    if(invalid)continue;
    const layout=layoutRow(s,proposed);
    if(typeof layout==='string')return layout;
    if(layout.omitted)return 'Path furniture needs more room. Try a double width path.';
    return {row:proposed,layout,fits:result.fits,before,fixed,resized};
  }
}

/** Only propose species still missing from the walk. A zoo can have
 * hundreds of wishes. Try at most one walk's worth in wishlist order. */
export function walkWishes(s:Sim,row:ExhibitRow){
  const planned=new Set(row.plots.flatMap(({design:p})=>[p.species,...p.neighbors??[]]));
  return (s.state.design?.wishlist??[]).filter(id=>!planned.has(id)&&s.canBuy(id).ok)
    .slice(0,ROW_LIMIT-row.plots.length);
}

export function fillWalk(s:Sim,row:ExhibitRow,box:WalkBox){
  let best=fitWalk(s,row,box);
  if(typeof best==='string'||!best.fits)return best;
  const before=best.before;
  // Fit each addition against the original sizes. Compacting one draft
  // must never lower the welfare baseline for the next.
  const trial=structuredClone(row);
  for(const id of walkWishes(s,row)){
    const span=[0,0];
    for(const p of trial.plots)span[p.side]+=p.design.width;
    trial.plots.push({side:span[0]<=span[1]?0:1,design:rowHabitat(s,id)});
    const fit=fitWalk(s,trial,box);
    if(typeof fit==='string'||!fit.fits)trial.plots.pop();
    else best={...fit,before};
  }
  return best;
}
