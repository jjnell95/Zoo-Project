import { BUILDINGS } from '../content/index.ts';
import { idx, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { binRange } from './bin-reach.ts';
import { walkSites } from './garden-walk.ts';
import { serviceCapacity, type VisitorReport } from './guest-report.ts';
import { TABLE_REACH } from './guest-services.ts';
import { byDoor, type GuestSite, MAX_FACILITIES } from './guest-sites.ts';
import { judgingDistance, nearbyViews, nextDoor, serviceField } from './paths.ts';
import type { Facilities } from './service-plan.ts';

/** Match the hot-lunch decision, not the much wider rest map. Tables
 * can fill on the way, and a group can put an urgent need ahead of lunch. */
export function picnicReport(s:Sim,r:VisitorReport){
  const open=r.doors.filter(q=>!q.isolated&&q.service.b.open);
  const tables=open.filter(q=>q.service.def.dining==='table');
  const free=tables.filter(q=>q.parties+q.due<serviceCapacity(q.service));
  const reach=serviceField(s,tables.map(q=>q.service.door));
  const vacancies=free.length===tables.length?reach:serviceField(s,free.map(q=>q.service.door));
  const counters=open.filter(q=>q.service.def.dining==='takeout').map(({service})=>{
    const door=service.door;
    return {service,door,steps:reach[door],gap:reach[door]>TABLE_REACH,full:vacancies[door]>TABLE_REACH};
  }).sort((a,b)=>b.steps-a.steps||a.door-b.door);
  const gaps=counters.filter(q=>q.gap);
  const busy=counters.filter(q=>!q.gap&&q.full);
  return {counters,tables,gaps,busy};
}
type PicnicReport=ReturnType<typeof picnicReport>;
type Candidate={door:number;targets:{id:number;steps:number}[];sites?:GuestSite[]};

// Reserve sightlines as far as the guest scoring model can see. Trace
// each short offset once. Include both sides of exact corner crossings.
function sightlines(s:Sim){
  const w=s.state.world,used=new Uint8Array(w.path.length);
  const cache=new Map<number,number[]>();
  function through(dx:number,dy:number){
    const key=dx*32+dy;
    const prior=cache.get(key);
    if(prior)return prior;
    const offsets:number[]=[],sx=Math.sign(dx),sy=Math.sign(dy);
    let x=0,y=0;
    while(x!==dx||y!==dy){
      const a=(2*Math.abs(x)+1)*Math.abs(dy),b=(2*Math.abs(y)+1)*Math.abs(dx);
      if(a===b)offsets.push(y*w.w+x+sx,(y+sy)*w.w+x);
      if(a<=b)x+=sx;
      if(b<=a)y+=sy;
      offsets.push(y*w.w+x);
    }
    cache.set(key,offsets);
    return offsets;
  }
  for(const e of s.state.exhibits){
    function mark(x:number,y:number,range:number){
      for(const t of e.tiles){
        const i=tx(w,t),j=ty(w,t);
        if((x-i)**2+(y-j)**2>range*range)continue;
        const at=idx(w,x,y);
        for(const off of through(i-x,j-y))used[at+off]=1;
      }
    }
    for(const p of nearbyViews(s,e.id)){
      if(p.plain>0)mark(tx(w,p.tile),ty(w,p.tile),judgingDistance(false));
      if(p.via)mark(Math.floor(p.x),Math.floor(p.y),judgingDistance(true));
    }
  }
  return used;
}

/** Give newly served counters priority. Among ties prefer a shorter walk
 * with hot food. Search from the counters and preview only the best doors. */
export function picnicSites(s:Sim,p:PicnicReport,limit:number,focus?:number){
  const w=s.state.world,def=BUILDINGS.picnic_table;
  const amount=Math.min(MAX_FACILITIES,Math.floor(limit),s.state.freeBuild?Infinity:Math.floor(s.state.money/def.cost));
  const choices:GuestSite[]=[];
  if(amount<=0||!s.unlocked(def)||!p.gaps.length)return choices;
  const safe=walkSites(s),views=sightlines(s),available=new Map<number,Candidate>();
  for(const {door,service} of p.gaps){
    for(const [t,steps] of binRange(s,door,TABLE_REACH)){
      if(!available.has(t))available.set(t,{door:t,targets:[]});
      available.get(t)!.targets.push({id:service.b.id,steps});
    }
  }
  const seen=new Set<number>(),taken=new Set<number>();
  while(choices.length<amount){
    let high=0,chosen:Candidate|undefined,site:GuestSite|undefined;
    for(const item of available.values()){
      let score=0;
      for(const {id,steps} of item.targets)if(!seen.has(id))
        score+=100+TABLE_REACH-steps+(id===focus?(TABLE_REACH+101)*p.gaps.length:0);
      if(score<=high)continue;
      const t=item.door;
      if(!item.sites){
        if(!safe.path(t)){available.delete(t);continue;}
        const x=tx(w,t),y=ty(w,t),valid=new Set<number>();
        for(let d=0;d<4;d++){
          const a=nextDoor(s,x,y,d);
          if(a>=0&&!views[a]&&safe.open(a))valid.add(a);
        }
        if(!valid.size){available.delete(t);continue;}
        item.sites=byDoor(s,'picnic_table',t).filter(q=>!q.grading&&!q.props&&valid.has(idx(w,q.cmd.x,q.cmd.y)));
      }
      const option=item.sites.find(q=>!taken.has(idx(w,q.cmd.x,q.cmd.y)));
      if(!option){available.delete(t);continue;}
      high=score;chosen=item;site=option;
    }
    if(!chosen||!site)break;
    choices.push(site);taken.add(idx(w,site.cmd.x,site.cmd.y));
    for(const {id} of chosen.targets)seen.add(id);
    available.delete(chosen.door);
  }
  return choices;
}

export function picnicOrder(s:Sim,p:PicnicReport,sites:GuestSite[]){
  const spots=sites.map(({cmd:{x,y,rot}})=>({x,y,rot}));
  const cmd:Facilities={type:'guestFacilities',def:'picnic_table',need:'energy',spots};
  const walk=serviceField(s,sites.map(a=>a.door));
  const gain=p.gaps.filter(a=>walk[a.door]<=TABLE_REACH);
  const upkeep=sites.length*BUILDINGS.picnic_table.upkeep;
  return {cmd,walk,gain,upkeep};
}

