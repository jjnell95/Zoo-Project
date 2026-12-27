// Where a long rectangle will not fit, grow a shoulder of land at a
// time. Adjacent 2 × 2 squares overlap by a full side. A narrow cut
// between a curved path and a hand-planted tree may be quite usable.
import { DIRS, idx, inside, tx, ty } from '../core/grid.ts';
import type { Rot } from '../core/types.ts';
import { inspectDrawing } from './footprint.ts';
import { bounds, streetDrawing, type Location, type PlotSpace, type Street } from './path-plots.ts';

export function pocketPlots(street:Street,space:PlotSpace){
  const {land,area,home,bank,front,linked,fences,trees}=street,{w,h}=area;
  const sites:Location[]=[];
  if(space.preserve||space.filter)return sites;
  const neighbors=[-w,1,w,-1];
  const taken=new Set<string>(),squares:number[][]=Array(land.length);
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const t=idx(area,x,y),square=[t,t+1,t+w,t+w+1];
    if(square.some(i=>!land[i]||!bank&&(home[i]&~space.type))||
       fences[t]&6||fences[t+1]&4||fences[t+w]&2)continue;
    squares[t]=square;
  }
  const visited=new Int32Array(land.length),tag=new Int32Array(land.length);
  let token=0;
  const goal=Math.max(14,space.minimum);
  function grow(seed:number,bias:number){
    token++;
    const x0=tx(area,seed),y0=ty(area,seed);
    const open:number[]=[seed],ranks:number[]=[0],tiles:number[]=[];
    const offer=(i:number)=>{
      if(!squares[i]||visited[i]===token)return;
      visited[i]=token;
      const dx=tx(area,i)-x0,dy=ty(area,i)-y0;
      const cost=Math.max(Math.abs(dx),Math.abs(dy))+.37*Math.hypot(dx,dy)+
        (bias===0?0:bias===1?.76*dx:bias===2?-.76*dx:bias===3?.76*dy:-.76*dy);
      open.push(i);ranks.push(cost);
    };
    visited[seed]=token;
    while(open.length&&tiles.length<goal){
      let best=0;
      for(let i=1;i<open.length;i++)if(ranks[i]<ranks[best])best=i;
      const a=open[best];
      open[best]=open[open.length-1];ranks[best]=ranks[ranks.length-1];
      open.pop();ranks.pop();
      for(const t of squares[a])if(tag[t]!==token){tag[t]=token;tiles.push(t);}
      for(const d of neighbors)offer(a+d);
    }
    if(tiles.length<goal)return;
    const b=bounds(area,tiles),wide=Math.max(b.w,b.h),narrow=Math.min(b.w,b.h);
    if(wide>28||narrow<3||wide>narrow*3.1||b.w*b.h*.55>tiles.length)return;
    const at=idx(area,b.x,b.y),views=[0,0,0,0],links=[0,0,0,0];
    let walls=0,exposed=0,clearing=0,reach=0;
    for(const i of tiles){
      clearing+=trees[i];
      if(home[i])walls++;
      for(let k=0;k<4;k++){
        if(front[i]&1<<k){views[k]++;reach++;}
        if(linked[i]&1<<k)links[k]++;
        const [dx,dy]=DIRS[k];
        if(!inside(area,tx(area,i)+dx,ty(area,i)+dy)||tag[i+neighbors[k]]!==token)exposed++;
        else if(fences[i]&1<<k)return;
      }
    }
    if(!reach)return;
    const key=tiles.sort((a,b)=>a-b).join('.');
    if(taken.has(key))return;
    taken.add(key);
    let face=2;
    for(let k=0;k<4;k++)if(views[k]+links[k]*6>views[face]+links[face]*6)face=k;
    const turn=((face+2)%4) as Rot;
    if(inspectDrawing(streetDrawing(area,{tiles,outside:[],turn})).issue)return;
    const adjacent=links[face],margin=Math.max(0,exposed-4*Math.sqrt(tiles.length));
    const dist=Math.hypot(w/2-b.x-b.w/2,h/2-b.y-b.h/2);
    const score=(adjacent?185:0)+Math.min(5,adjacent)*1.7+Math.min(6,views[face])*1.2+
      walls*2.2-clearing*1.89-6.2*(wide/narrow-1)-dist*.33-margin*1.06-(tiles.length-goal)-2.4;
    sites.push({at,front:reach,linked:adjacent,score,shape:{turn,face,w:b.w,h:b.h,
      tiles:tiles.map(t=>t-at),outside:[],views:[],bars:[]}});
  }
  for(let seed=0;seed<squares.length;seed++){
    if(!squares[seed]?.some(i=>front[i]))continue;
    for(let k=0;k<5;k++)grow(seed,k);
  }
  return sites;
}
