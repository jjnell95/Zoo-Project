import type { Rot, TerrainId } from '../core/types.ts';
import { clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { TERRAIN, TERRAIN_IDS, waterDepth } from '../content/index.ts';
import type { Drawing } from './footprint.ts';

// A pool is grown inside a footprint. Store fractional coordinates in
// the designer so the same plan fits a new site or a smaller enclosure.
// Blueprints, existing exhibits and scenarios only need ordinary terrain.
export const WATER_SHAPES={
  lagoon:'Lagoon',bay:'Cove',river:'Winding river',bow:'Oxbow',island:'Island',narrows:'Twin pools',
} as const;
export const POOL_BEDS={
  beach:'Sloping beach',deep:'Diving pool',shallows:'Wading flats',even:'Even depth',
} as const;
export const POOL_BANKS={
  keep:'Keep soil mix',sand:'Sandy shore',stone:'Rocky bank',marsh:'Wet meadow',ice:'Glacial shore',
} as const;
export interface Pool {
  x:number;y:number;turn:Rot;seed:number;
  shape:keyof typeof WATER_SHAPES;
  bed:keyof typeof POOL_BEDS;
  bank:keyof typeof POOL_BANKS;
  water:'fresh'|'salt';
}

export function newPool(water:Pool['water']):Pool{
  return {x:.5,y:.5,turn:0,seed:0,shape:'lagoon',bank:'keep',bed:'beach',water};
}
export function recommendedPool(mix:Partial<Record<TerrainId,number>>){
  const parts=(Object.entries(mix) as [TerrainId,number][]).sort((a,b)=>b[1]-a[1]);
  const wet=parts.filter(([k])=>TERRAIN[k].water);
  const water=wet.length?TERRAIN[wet[0][0]].water!:'fresh';
  return {water,dry:parts.find(([k])=>!TERRAIN[k].water)?.[0]??'sand',share:wet.reduce((n,[,v])=>n+v,0)};
}
const code=(id:TerrainId)=>TERRAIN_IDS.indexOf(id)+1;
const water=(v:number)=>v?TERRAIN[TERRAIN_IDS[v-1]].water:undefined;

/** Four saltwater squares leave room to turn diagonally past a clam
 * bed. Prefer an approach opening away from its corner of the tile. */
export function clamCorners(i:number,w:number,x=.25,y=.25){
  const dx=x<.5?1:-1,dy=y<.5?w:-w;
  const corners:number[][]=[];
  for(const a of [dx,-dx])for(const b of [dy,-dy]){
    if(a===1?i%w<w-1:i%w>0)corners.push([i,i+a,i+b,i+a+b]);
  }
  return corners;
}

/** Low scores are on the axis of the waterway. All variation is spatial
 * so changing a percentage adds to the existing pool without moving it. */
function cost(p:Pool,w:number,h:number,i:number){
  const x=i%w,y=Math.floor(i/w),a=2*((x+.5)/w-p.x),b=2*((y+.5)/h-p.y);
  const u=[a,b,-a,-b][p.turn],v=[b,-a,-b,a][p.turn],seed=p.seed;
  const roll=hash2(seed,178,91),phase=roll*6.28;
  const wobble=Math.cos(5*v+phase)*.066+Math.sin(5*u-3*v+phase*2)*.036;
  const grain=hash2(x,y,seed+195)*.081;
  const drift=(roll>.5?1:-1)*.31*Math.sin(u*3.57+.38);
  switch(p.shape){
    case 'bay':return Math.hypot(u+.316,v*1.11)+.44*u+.119*Math.sin(4*v+phase)+grain;
    case 'lagoon':return Math.hypot(u*.87,v*1.08)+wobble+grain;
    case 'river':return Math.abs(v-drift-.056*Math.sin(8*u-phase))+.048*u*u+grain;
    case 'bow':return Math.abs(Math.hypot(u,v*1.09)-.607)+.63*Math.max(0,-v+.25)+wobble*.57+grain;
    case 'island':return Math.abs(Math.hypot(u,v)-.628+wobble*.69)+grain;
    case 'narrows':return Math.min(Math.hypot(Math.abs(u)-.476,v-u*.292),
      .239+Math.abs(v-u*.163)*1.61+Math.max(0,Math.abs(u)-.455))+wobble*.59+grain;
  }
}

function neighbors(i:number,w:number,h:number,visit:(j:number)=>void){
  if(i%w)visit(i-1);
  if(i%w<w-1)visit(i+1);
  if(i>=w)visit(i-w);
  if(i<w*(h-1))visit(i+w);
}

export function poolStats(d:Drawing){
  const {tiles,w,h}=d,visited=new Uint8Array(w*h);
  let dry=0,shoal=0,deep=0,wet=0,edges=0,components=0,largest=0,salt=0,swimRun=0;
  const vertical=new Uint16Array(w),horizontal=new Uint16Array(h);
  for(let i=0;i<tiles.length;i++){
    if(!tiles[i])continue;
    if(!water(tiles[i])){dry++;continue;}
    const depth=waterDepth(TERRAIN_IDS[tiles[i]-1]);
    if(water(tiles[i])==='salt')salt++;
    wet++;if(depth<.2)shoal++;else if(depth>.55)deep++;
    if(depth>.2){
      const x=i%w,y=Math.floor(i/w);
      const open=(j:number)=>!!tiles[j]&&waterDepth(TERRAIN_IDS[tiles[j]-1])>.2;
      vertical[x]=y&&open(i-w)?vertical[x]+1:1;
      horizontal[y]=x&&open(i-1)?horizontal[y]+1:1;
      swimRun=Math.max(swimRun,vertical[x],horizontal[y]);
    }
    neighbors(i,w,h,j=>{if(tiles[j]&&!water(tiles[j]))edges++;});
    if(visited[i])continue;
    const queue=[i];visited[i]=1;
    for(const k of queue)neighbors(k,w,h,j=>{
      if(!visited[j]&&water(tiles[j])){visited[j]=1;queue.push(j);}
    });
    components++;largest=Math.max(largest,queue.length);
  }
  return {area:dry+wet,dry,wet,shoal,deep,edges,components,largest,salt,swimRun};
}

// The plants which depend on water may be far from the requested
// pool. Reserve a single channel to each connected patch. Build one
// breadth-first tree, preferring routes closer to the chosen profile
// among equal-length crossings. Keep the water budget exact.
function linkPatches(w:number,h:number,start:number,open:Uint8Array,wet:Uint8Array,score:Float64Array,count:number){
  const prev=new Int32Array(w*h).fill(-1),distance=new Int32Array(w*h);
  const weight=new Float64Array(w*h);
  const queue=[start],found=new Uint8Array(w*h);
  prev[start]=start;
  for(const i of queue)neighbors(i,w,h,j=>{
    if(!open[j])return;
    const next=distance[i]+1,rank=weight[i]+(wet[j]?0:.61+Math.max(0,score[j]));
    if(prev[j]===-1){queue.push(j);distance[j]=next;}
    else if(distance[j]!==next||weight[j]<=rank)return;
    prev[j]=i;weight[j]=rank;
  });
  const anchor=queue.find(i=>wet[i]);
  let linked=true;
  for(const i of queue){
    if(!wet[i]||found[i])continue;
    const patch=[i];found[i]=1;
    for(const k of patch)neighbors(k,w,h,j=>{
      if(open[j]&&wet[j]&&!found[j]){patch.push(j);found[j]=1;}
    });
    if(i===start)continue;
    const channel:number[]=[];
    for(let j=prev[i];!wet[j];j=prev[j]){
      channel.push(j);
      if(j===start)break;
    }
    if(channel.length>count){linked=false;break;}
    for(const j of channel){wet[j]=1;found[j]=1;}
    count-=channel.length;
  }
  return {count,linked,anchor};
}

// Grow along the cheapest available frontier. Filling tiles by global
// distance alone can leave isolated puddles in a concave footprint.
function flood(w:number,h:number,loose:number[],open:Uint8Array,occupied:Uint8Array,
               score:Float64Array,count:number){
  const order=loose.sort((a,b)=>score[a]-score[b]||a-b);
  if(!count||!order.length)return;
  // A narrow dry path, a building or a hill can split the area that
  // can be flooded. Begin on the best side which fits the water.
  const seen=new Uint8Array(open.length);
  const patches:{start:number;capacity:number;held:number}[]=[];
  for(const i of order){
    if(seen[i])continue;
    seen[i]=1;
    const patch=[i];
    let held=0;
    for(const k of patch){
      held+=occupied[k];
      neighbors(k,w,h,j=>{
        if(open[j]&&!seen[j]){patch.push(j);seen[j]=1;}
      });
    }
    patches.push({start:i,capacity:patch.length-held,held});
  }
  const merit=(p:typeof patches[number])=>p.held+Math.min(count,p.capacity);
  patches.sort((a,b)=>merit(b)-merit(a));
  if(patches[0].held){
    const root=patches[0],trial=occupied.slice();
    const result=linkPatches(w,h,root.start,open,trial,score,count);
    if(result.linked){
      occupied.set(trial);
      count=result.count;
    }else{
      // A small pool can run out of room trying to reach both the
      // requested centre and the living plants. Begin growing from
      // the closest protected patch instead of leaving it stranded.
      root.start=result.anchor!;
      count=linkPatches(w,h,root.start,open,occupied,score,count).count;
    }
  }
  const queued=new Uint8Array(open.length),queue:number[]=[];
  const offer=(i:number)=>{
    if(!open[i]||queued[i])return;
    queued[i]=1;
    let at=queue.length;
    while(at>0){
      const parent=(at-1)>>1;
      if(score[i]>=score[queue[parent]])break;
      queue[at]=queue[parent];at=parent;
    }
    queue[at]=i;
  };
  for(const {start} of patches){
    if(!count)break;
    offer(start);
    while(queue.length&&count){
      const next=queue[0],last=queue.pop()!;
      if(queue.length){
        let i=0;
        while(i*2+1<queue.length){
          let child=i*2+1;
          if(child+1<queue.length&&score[queue[child+1]]<score[queue[child]])child++;
          if(score[last]<=score[queue[child]])break;
          queue[i]=queue[child];i=child;
        }
        queue[i]=last;
      }
      if(!occupied[next]){occupied[next]=1;count--;}
      neighbors(next,w,h,offer);
    }
  }
}

type Options={
  locked?:Uint8Array;
  dry?:TerrainId;
  allow?:(i:number,v:number)=>boolean;
};

/** Keep every stroke and anchored object, and move the old dry soils
 * under the receding water. A dry-only exhibit uses its main terrain
 * when a pond shrinks. Live terrain additionally respects occupancy,
 * gates, raised ground and the roots of individual plants. */
export function shapePool(d:Drawing,p:Pool,share:number,{locked,dry='sand',allow}:Options={}){
  const {w,h,tiles:base}=d,tiles=base.slice(),size=w*h;
  const score=new Float64Array(size),open=new Uint8Array(size);
  const fixed=new Uint8Array(size),wet=new Uint8Array(size);
  const loose:number[]=[];
  const land=code(dry),sea=code(p.water);
  let n=0,protectedWet=0;
  for(let i=0;i<size;i++){
    if(!base[i])continue;
    n++;
    const was=water(base[i]),hard=locked?.[i]||allow&&!allow(i,was?land:sea);
    if(hard){
      fixed[i]=1;
      if(!was)continue;
      protectedWet++;
      wet[i]=1;
      if(was!==p.water)continue;
    }
    open[i]=1;
    score[i]=cost(p,w,h,i);
    loose.push(i);
  }
  const wanted=clamp(Math.round(share*n),0,Math.max(0,n-1));
  flood(w,h,loose,open,wet,score,Math.max(0,wanted-protectedWet));
  // Keep the original proportions of snow, rock, sand etc. when moving
  // the water from one side of the enclosure to the other.
  const soil=loose.filter(i=>!fixed[i]&&wet[i]&&!water(base[i])).map(i=>base[i]);
  const low=code(p.water==='fresh'?'fresh_ford':'salt_shelf');
  const high=code(p.water==='fresh'?'fresh_pool':'salt_pool');
  const bank:Record<Exclude<Pool['bank'],'keep'>,TerrainId[]>={
    sand:['sand','sand','wind_sand','dunes'],
    stone:['shale','scree','limestone','black_sand'],
    marsh:['marsh','silt','hummocks','mud'],
    ice:['snow','blue_ice','glacier','moraine'],
  };
  let k=0;
  for(let i=0;i<size;i++){
    if(!base[i]||fixed[i])continue;
    let shore=0,other=0;
    neighbors(i,w,h,j=>{
      if(base[j]){if(wet[j]!==wet[i])shore++;else other++;}
    });
    const shake=hash2(i,p.seed,212);
    let value=base[i];
    if(wet[i]){
      const rim=shore>0&&(shore>1||shake<.71);
      switch(p.bed){
        case 'even':value=sea;break;
        case 'shallows':value=rim||other<3||shake<.44?low:sea;break;
        case 'deep':value=shore>=2&&shake<.81?low:shore?sea:high;break;
        case 'beach':value=rim?low:other>=2&&!shore&&shake>.19?high:sea;break;
      }
    }else{
      if(water(value))value=soil[k++]??land;
      if(shore&&p.bank!=='keep'){
        const edges=bank[p.bank];
        value=code(edges[Math.floor(shake*edges.length)]);
      }
    }
    if(!allow||allow(i,value))tiles[i]=value;
  }
  return {w,h,tiles,fixed,wanted};
}

