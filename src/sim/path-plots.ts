// A path is already in the zoo. Look for several separate plots along
// it, even where the path turns or forks. All cells are local to the
// selected area until the final quote. No paving is part of the search.
import { PRINT_SIDE, type Area, type Blueprint } from '../core/blueprint.ts';
import { DIRS, idx, inside, tx, ty } from '../core/grid.ts';
import type { Rot, Sim } from '../core/types.ts';
import { availableLand } from './available-land.ts';
import { coverOf, turnPrint } from './blueprint.ts';
import { inspectDrawing } from './footprint.ts';
import { connected } from './paths.ts';

export type DistrictMode='compact'|'fill'|'keep';
export interface PlotSpace {
  // 1 is a dry foundation, 2 a tank. Filtration units stand outside.
  type:1|2; filter:boolean; minimum:number;
  preserve?:Blueprint;
  mirror?:boolean;
}
export interface Street {
  area:Area;
  bank:boolean;
  land:Uint8Array; home:Uint8Array; trees:Uint8Array; fences:Uint8Array;
  front:Uint8Array; linked:Uint8Array;
  nearly:number[][]; open:number; usable:number; frontage:number; growth:number;
}
const bitCount=(n:number)=>(n&1)+(n>>1&1)+(n>>2&1)+(n>>3&1);

export function streetMap(s:Sim,area:Area,clear:boolean,bank:boolean):Street|string{
  const w=s.state.world,{x,y,w:a,h:b}=area;
  if(![x,y,a,b].every(Number.isInteger)||a<1||b<1||a>PRINT_SIDE||b>PRINT_SIDE||
    !inside(w,x,y)||!inside(w,x+a-1,y+b-1))return 'Mark a plot up to '+PRINT_SIDE+' × '+PRINT_SIDE+' tiles inside the zoo.';
  const layer=()=>new Uint8Array(a*b);
  const land=layer(),home=layer(),trees=layer(),fences=layer(),front=layer(),linked=layer();
  const nearly:number[][]=[];
  let open=0,usable=0,frontage=0,growth=0;
  for(let i=0;i<a*b;i++){
    const u=tx(area,i),v=ty(area,i),p=x+u,q=y+v;
    const neighbors:number[]=[];
    nearly.push(neighbors);
    const lot=availableLand(s,p,q);
    if(!lot)continue;
    open++;
    growth+=lot.plants;
    if(!clear&&lot.plants)continue;
    if(!bank&&lot.home===3)continue;
    for(let k=0;k<4;k++){
      const [dx,dy]=DIRS[k];
      if(lot.walk&1<<k){
        if(connected(s,idx(w,p+dx,q+dy)))linked[i]|=1<<k;
      }
      if(inside(area,u+dx,v+dy))neighbors.push(idx(area,u+dx,v+dy));
      // No plot may swallow an existing fence. A boundary touching a
      // neighbour will be checked for both residents by the stamp.
      if(w.barrier[lot.edges[k]])fences[i]|=1<<k;
    }
    land[i]=1;trees[i]=lot.plants;home[i]=lot.home;front[i]=lot.walk;
    usable++;
    if(front[i])frontage++;
  }
  return {area,bank,land,home,trees,fences,front,linked,nearly,open,usable,frontage,growth};
}

/** One orientation of a design. Share these offsets across all of
 * its possible sites. The shape may have empty corners or a filter. */
interface Shape {
  w:number;h:number;turn:Rot;face:number;tiles:number[];outside:number[];
  views:number[];bars:number[];
}
export interface Location {
  shape:Shape;at:number;score:number;front:number;linked:number;
}
export interface Lot {
  tiles:number[];outside:number[];turn:Rot;
}

function shapes(street:Street,space:PlotSpace){
  const {area}=street;
  const shapes:Shape[]=[];
  function orient(turn:Rot,width:number,depth:number){
    const face=(2+turn)%4,hgt=depth+Number(space.filter);
    const w=turn%2?hgt:width,h=turn%2?width:hgt;
    if(w>area.w||h>area.h)return;
    const tiles:number[]=[],outside:number[]=[],views:number[]=[],bars:number[]=[];
    const p=space.preserve&&turnPrint(space.preserve,turn,space.mirror);
    if(p){
      const cover=coverOf(p);
      for(let i=0;i<cover.length;i++){
        const k=idx(area,tx(p,i),ty(p,i));
        if(p.soil[i])tiles.push(k);
        else if(cover[i])outside.push(k);
      }
    }else{
      const at=(x:number,y:number)=>{
        if(turn===0)return idx(area,x,y);
        if(turn===1)return idx(area,w-y-1,x);
        if(turn===2)return idx(area,w-x-1,h-y-1);
        return idx(area,y,h-x-1);
      };
      for(let x=0;x<width;x++)for(let y=0;y<depth;y++)tiles.push(at(x,y+Number(space.filter)));
      if(space.filter)outside.push(at((width>>1)-1,0),at(width>>1,0));
    }
    const home=new Set(tiles);
    for(const i of tiles){
      let mask=0;
      for(let k=0;k<4;k++){
        const [dx,dy]=DIRS[k];
        if(inside(area,tx(area,i)+dx,ty(area,i)+dy)&&home.has(i+dx+dy*area.w))mask|=1<<k;
      }
      bars.push(mask);
      if(!(mask&1<<face))views.push(i);
    }
    shapes.push({w,h,turn,face,tiles,outside,views,bars});
  }
  for(const turn of [0,1,2,3] as const){
    const p=space.preserve;
    if(p){orient(turn,p.w,p.h-Number(space.filter));continue;}
    // Scan proportionate rectangles on both axes. A spare row can
    // allow a full family shelter, even at the same animal capacity.
    for(let width=4;width<=28;width++){
      const depth=Math.max(4,Math.ceil(space.minimum/width),Math.ceil(width/2.4));
      if(depth>width*2.4||width*depth>space.minimum*1.48+13)continue;
      for(let h=depth;h<=Math.min(depth+1,28);h++)orient(turn,width,h);
    }
  }
  return shapes;
}

/** Enumerate only sites with a path at the viewing face. Don't require
 * the whole front to be straight. A bend may offer extra side panels. */
export function locations(street:Street,space:PlotSpace){
  const {area,land,trees,home,front,linked,bank,fences}=street;
  const result:Location[]=[];
  const cx=area.w/2,cy=area.h/2,prefer=space.minimum;
  for(const shape of shapes(street,space)){
    const {w,h,face,tiles,views,bars,outside}=shape;
    const proportion=Math.max(w/h,h/w);
    const sizeCost=(tiles.length-prefer)*1.06+6.2*(proportion-1);
    for(let y=0;y<=area.h-h;y++)next:for(let x=0;x<=area.w-w;x++){
      const at=idx(area,x,y);
      let look=0,arrive=0;
      for(const k of views){
        if(front[at+k]&1<<face)look++;
        if(linked[at+k]&1<<face)arrive++;
      }
      if(!look)continue;
      let clearing=0,walls=0,side=0;
      for(const k of outside){
        if(!land[at+k])continue next;
        clearing+=trees[at+k];
      }
      for(let j=0;j<tiles.length;j++){
        const i=at+tiles[j];
        if(!land[i]||!bank&&(home[i]&~space.type)||fences[i]&bars[j])continue next;
        clearing+=trees[i];
        if(home[i])walls++;
        if(front[i])side+=bitCount(front[i]);
      }
      const distance=Math.hypot(cx-x-w/2,cy-y-h/2);
      const score=(arrive?185:0)+Math.min(5,arrive)*1.7+Math.min(6,look)*1.2+
        walls*2.2+Math.min(5,side-look)*.8-clearing*1.89-sizeCost-distance*.33;
      result.push({shape,at,front:side,linked:arrive,score});
    }
  }
  result.sort((a,b)=>b.score-a.score);
  return result;
}

interface Packing {
  booked:Uint8Array;around:Uint8Array;
  chosen:Location[];merit:number;
}
interface Option {
  p:Packing;q:Location;merit:number;
}

function conflicts(p:Packing,q:Location,space:PlotSpace,bank:boolean){
  const {booked,around}=p,{shape,at}=q;
  let touches=0;
  for(const k of shape.outside)if(booked[at+k])return -1;
  for(const k of shape.tiles){
    const i=at+k;
    if(booked[i]||!bank&&(around[i]&~space.type))return -1;
    if(around[i])touches++;
  }
  return touches;
}

function reserve(street:Street,space:PlotSpace,m:number,{p,q,merit}:Option):Packing{
  const booked=p.booked.slice(),around=p.around.slice(),chosen=p.chosen.slice();
  chosen[m]=q;
  for(const k of q.shape.tiles){
    const i=q.at+k;
    booked[i]=space.type;
    for(const j of street.nearly[i])around[j]|=space.type;
  }
  for(const k of q.shape.outside)booked[q.at+k]=3;
  return {booked,around,chosen,merit};
}

const center=(area:Area,q:Location)=>[tx(area,q.at)+q.shape.w*.5,ty(area,q.at)+q.shape.h*.5];
function different(area:Area,a:Location,b:Location){
  const [ax,ay]=center(area,a),[bx,by]=center(area,b);
  return Math.abs(ax-bx)+Math.abs(ay-by)>=Math.max(2,Math.min(a.shape.w,a.shape.h)*.62);
}

/** Paths can divide a large selection into several little islands of
 * land. For a fill layout, place the first plots where everyone will
 * have space to grow. A shared walk can serve both its banks. */
function growingRoom(street:Street,spaces:PlotSpace[]){
  const {land,area,nearly,front}=street;
  const zone=new Int16Array(land.length).fill(-1),sizes:number[]=[];
  const minimum=spaces.reduce((n,q)=>n+q.minimum,0);
  let usable=0;
  for(let i=0;i<land.length;i++)if(zone[i]<0&&land[i]){
    const group=sizes.length;
    const patch=[i];zone[i]=group;
    let faces=0;
    for(const t of patch){
      if(front[t])faces++;
      for(const u of nearly[t])if(land[u]&&zone[u]===-1){
        zone[u]=group;patch.push(u);
      }
    }
    sizes.push(patch.length);
    if(faces)usable+=patch.length;
  }
  const stretch=Math.min(6,usable/Math.max(1,minimum));
  const id=(q:Location)=>zone[q.at+q.shape.tiles[0]];
  return (p:Packing,m:number)=>{
    const need=spaces[m].minimum;
    const booked=new Float32Array(sizes.length);
    const others:{x:number;y:number;group:number}[]=[];
    p.chosen.forEach((q,i)=>{
      if(!q)return;
      const group=id(q);
      booked[group]+=spaces[i].preserve?q.shape.tiles.length:spaces[i].minimum*stretch;
      const [x,y]=center(area,q);
      others.push({x,y,group});
    });
    const want=need*stretch;
    const room=sizes.map((n,i)=>{
      const reserved=booked[i],after=reserved+want;
      const fit=Math.min(n/Math.max(1,after),1);
      const free=Math.max(0,n-reserved);
      return fit*36+Math.min(1,free/want)*18+Number(!reserved)*19-
        Math.min(18,Math.abs(free-want)/Math.max(16,want)*7);
    });
    return (q:Location)=>{
      const group=id(q);
      const x=tx(area,q.at)+q.shape.w/2,y=ty(area,q.at)+q.shape.h/2;
      let separation=1;
      for(const o of others)if(o.group===group){
        separation=Math.min(separation,((x-o.x)**2+(y-o.y)**2)/Math.max(16,want*1.42));
      }
      return room[group]+19*separation;
    };
  };
}

/** Keep several compact alternatives alive when placing the next
 * group. Taking the single best site early can strand a larger room
 * at a corner where it has no frontage. Bound the work per placement. */
export function packStreet(street:Street,spaces:PlotSpace[],plots:Location[][],pass:number,
  accept:(m:number,q:Location)=>boolean,fill:boolean){
  const {area,bank}=street;
  const distribute=fill&&street.usable>spaces.reduce((n,q)=>n+q.minimum,0)*1.36?growingRoom(street,spaces):undefined;
  const order=spaces.map((_,i)=>i);
  const weight=(k:number)=>Math.log(1+plots[k].length)*9-Math.sqrt(spaces[k].minimum)*7;
  if(!pass)order.sort((a,b)=>weight(a)-weight(b));
  else if(pass===1)order.sort((a,b)=>plots[a].length-plots[b].length);
  else if(pass===2)order.sort((a,b)=>spaces[b].minimum-spaces[a].minimum);
  else order.reverse();
  let best:Packing[]=[{booked:new Uint8Array(street.land.length),around:new Uint8Array(street.land.length),chosen:[],merit:0}];
  for(const [step,m] of order.entries()){
    const last=step===order.length-1;
    const options:Option[]=[];
    for(const p of best){
      const some:Option[]=[],growth=distribute?.(p,m);
      const cap=step===0?28:last?4:9;
      for(const q of plots[m]){
        if(some.length>=cap&&q.score+(growth?92:16)<some[cap-1].merit-p.merit)break;
        const adjacent=conflicts(p,q,spaces[m],bank);
        if(adjacent<0)continue;
        // Empty path frontage can be more precious than land.
        const merit=p.merit+q.score+(growth?growth(q):Math.min(adjacent,8)*2)-(last?0:Math.max(0,q.front-3)*(pass%2?4:1.22));
        if(some.length===cap&&merit<=some[cap-1].merit)continue;
        if(!accept(m,q))continue;
        let insert=some.length;
        while(insert&&some[insert-1].merit<merit)insert--;
        // Retain alternatives at opposite ends of a long avenue.
        const similar=some.findIndex(o=>pass<2?!different(area,o.q,q):q.at===o.q.at&&q.shape.turn===o.q.shape.turn);
        if(similar>=0){
          if(similar<insert)continue;
          some.splice(similar,1);
        }
        some.splice(insert,0,{p,q,merit});
        if(some.length>cap)some.pop();
      }
      options.push(...some);
    }
    if(!options.length)return [];
    options.sort((a,b)=>b.merit-a.merit);
    best=[];
    // Vary earlier placements as well as the most recent one.
    const perParent=new Map<Packing,number>();
    for(const o of options){
      const n=perParent.get(o.p)??0;
      if(step&&n>=(last?2:5))continue;
      perParent.set(o.p,n+1);
      best.push(reserve(street,spaces[m],m,o));
      if(best.length===(last?12:28))break;
    }
  }
  return best;
}

export function lotsOf(p:Packing):Lot[]{
  return p.chosen.map(({at,shape})=>({turn:shape.turn,
    tiles:shape.tiles.map(k=>at+k),outside:shape.outside.map(k=>at+k)}));
}

export function bounds(area:Area,tiles:number[]){
  let left=area.w,top=area.h,right=-1,bottom=-1;
  for(const i of tiles){
    const x=tx(area,i),y=ty(area,i);
    if(x<left)left=x;if(x>right)right=x;
    if(y<top)top=y;if(y>bottom)bottom=y;
  }
  return {x:left,y:top,w:right-left+1,h:bottom-top+1};
}

/** Convert any plot back into design coordinates with the viewing
 * path at the bottom. Angled stretches and forks can leave stepped
 * shoulders. Keep the chosen front when an exhibit grows to the side. */
export function streetDrawing(area:Area,lot:Lot,mirror=false){
  const b=bounds(area,lot.tiles),{turn}=lot;
  const w=turn%2?b.h:b.w,h=turn%2?b.w:b.h;
  const tiles=new Uint8Array(w*h);
  for(const t of lot.tiles){
    const a=tx(area,t)-b.x,d=ty(area,t)-b.y;
    const x=turn===0?a:turn===1?d:turn===2?w-a-1:w-d-1;
    const y=turn===0?d:turn===1?h-a-1:turn===2?h-d-1:a;
    tiles[(mirror?w-x-1:x)+w*y]=1;
  }
  return {w,h,tiles};
}

const circle=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
/** Let the smaller habitats take their fair share of an awkward corner.
 * Each step needs one full side in common, never just a diagonal. Hand
 * drawings retain their precise outlines. Filter buildings keep their
 * reserved tiles even if another habitat wraps round them. */
export function extendLots(street:Street,spaces:PlotSpace[],lots:Lot[]){
  const {area,land,front,bank,home,nearly,trees,fences}=street;
  const owner=new Int8Array(land.length).fill(-1);
  for(const [m,lot] of lots.entries()){
    for(const t of lot.tiles)owner[t]=m;
    for(const t of lot.outside)owner[t]=-2;
  }
  const plots=lots.map(({tiles},m)=>{
    const b=bounds(area,tiles),edge=new Set<number>();
    for(const t of tiles)for(const q of nearly[t])if(land[q]&&owner[q]===-1)edge.add(q);
    const cx=b.x+(b.w-1)*.5,cy=b.y+(b.h-1)*.5;
    return {m,edge,left:b.x,right:b.x+b.w-1,top:b.y,bottom:b.y+b.h-1,cx,cy};
  }).filter(q=>!spaces[q.m].preserve);

  function surrounds(m:number,t:number){
    const x=tx(area,t),y=ty(area,t);
    let n=0,last=false,first=false;
    for(let k=0;k<8;k++){
      const [dx,dy]=circle[k],a=x+dx,b=y+dy;
      const used=inside(area,a,b)&&owner[idx(area,a,b)]===m;
      if(used&&!last)n++;
      if(!k)first=used;
      last=used;
    }
    if(last&&first)n--;
    if(n<2)return false;
    // Two separate arms could meet behind a tree or another exhibit.
    const lot=lots[m];
    lot.tiles.push(t);
    const enclosed=!!inspectDrawing(streetDrawing(area,lot)).issue;
    lot.tiles.pop();
    return enclosed;
  }
  const squares:number[][][]=[];
  for(let i=0;i<land.length;i++)squares.push([]);
  for(let y=0;y<area.h-1;y++)for(let x=0;x<area.w-1;x++){
    const t=idx(area,x,y),square=[t,t+1,t+area.w,t+area.w+1];
    if(square.every(i=>land[i]))for(const i of square)squares[i].push(square);
  }
  for(;;){
    let moved=0;
    plots.sort((a,b)=>lots[a.m].tiles.length/spaces[a.m].minimum-lots[b.m].tiles.length/spaces[b.m].minimum);
    for(const q of plots){
      const {m,edge,cx,cy}=q,type=spaces[m].type;
      let best=-Infinity,next:number[]=[];
      // Grow by parts of a 2 × 2 square with a common side. A new
      // tile always has room for the animal's shoulders to turn.
      for(const i of edge){
        if(owner[i]!==-1){edge.delete(i);continue;}
        patches:for(const square of squares[i]){
          let left=q.left,right=q.right,top=q.top,bottom=q.bottom,score=0;
          const add:number[]=[];
          for(const t of square){
            if(owner[t]===m)continue;
            if(owner[t]!==-1||fences[t]||!bank&&(home[t]&~type)||add.length===2)continue patches;
            if(t<i&&edge.has(t))continue patches;
            add.push(t);
            const x=tx(area,t),y=ty(area,t);
            left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
            let contacts=0,other=0;
            for(const v of nearly[t]){
              const k=owner[v];
              if(k===m)contacts++;
              else if(k>=0){other++;if(!bank&&spaces[k].type!==type)continue patches;}
            }
            if(!contacts)continue patches;
            const dx=Math.abs(x-cx),dy=Math.abs(y-cy);
            score+=contacts*3.1+other*.41+Number(!!front[t])*.54-Math.max(dx,dy)-.12*(dx+dy)-trees[t]*.66;
          }
          const w=right-left+1,h=bottom-top+1;
          if(w>28||h>28||w*h*.66>lots[m].tiles.length+add.length)continue;
          score=score/add.length-Math.max(w,h)*.38;
          if(score<=best||add.some(t=>surrounds(m,t)))continue;
          best=score;next=add;
        }
      }
      for(const t of next){
        owner[t]=m;
        lots[m].tiles.push(t);
        q.left=Math.min(q.left,tx(area,t));q.right=Math.max(q.right,tx(area,t));
        q.top=Math.min(q.top,ty(area,t));q.bottom=Math.max(q.bottom,ty(area,t));
        edge.delete(t);
        for(const i of nearly[t])if(land[i]&&owner[i]===-1)edge.add(i);
        moved++;
      }
    }
    if(!moved)return lots;
  }
}
