/** The maps read existing assignments. Only the selected, paused case
 * may run a dispatch preview. No reservations or writes to staff duty. */
import type { Exhibit, Sim, Staff } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { gateTiles, stepClear } from './staff-nav.ts';
import { helpFor, jobsFor, serves, treatmentTile, workTile, type Need } from './staff-jobs.ts';
import { routineDive, workRoute } from './staff.ts';
import { diveIssue, diveRoute } from './diving.ts';

export type Case = {type:Exclude<Need,'capture'>|'dive';id:number};
export type WorkPath = {
  from:number; tiles:number[]; target:number; ladder:boolean; offPath:number;
  mode:'Dive'|'Rim'|'Gate side'|'Over the fence'|'Ground'|'Gate'|'Path';
  obstructed?:number; diveNote?:string;
};
export function workPath(s:Sim,p:Staff,site?:Exhibit,proposal?:NonNullable<ReturnType<typeof workRoute>>):WorkPath{
  const w=s.state.world,gate=site&&gateTiles(s,site);
  const dive=proposal?undefined:p.dive;
  const target=proposal?.tile??p.task.tile;
  const from=dive?.outside??Math.floor(p.x)+w.w*Math.floor(p.y);
  const tiles=dive?[...dive.tiles]:[...(proposal?.way??p.path)];
  const ladder=!!(proposal?proposal.climbed:p.duty?.ladder);
  let obstructed:number|undefined,offPath=0,prev=from;
  for(const t of tiles){
    if(!dive&&obstructed===undefined&&!stepClear(s,prev,t,ladder))obstructed=t;
    if(!w.path[t])offPath++;
    prev=t;
  }
  const mode=dive?'Dive':site?.tank?'Rim':site&&s.d.exhibitAt[target]!==site.id?
    target===gate?.out?'Gate side':'Over the fence':gate&&tiles.includes(gate.in)?'Gate':offPath||!w.path[from]?'Ground':'Path';
  return {from,tiles,target,ladder,offPath,mode,obstructed};
}

export function workerPath(s:Sim,p:Staff){
  const {type,id}=p.task,site=type==='heal'?s.d.byId.animal(id)?.exhibit:
    ['feed','clean','filter','dive'].includes(type)?id:undefined;
  return workPath(s,p,site?s.d.byId.exhibit(site):undefined);
}

const idleTime=(p:Staff,tick:number)=>p.duty&&p.duty.skipTo>tick?p.duty.skipTo-tick:0;
const days=(ticks:number)=>Math.ceil(ticks/TICKS_PER_DAY*10)/10;

export function dispatchCheck(s:Sim,e:Exhibit,job:Case){
  const {type,id}=job,now=s.state.tick;
  const p=s.state.staff.find(p=>p.task.type===type&&p.task.id===id);
  const h=type==='dive'?undefined:helpFor(s,type,id);
  const role=h?.role??'aquarist';
  const all=s.state.staff.filter(q=>q.role===role);
  const covers=all.filter(q=>serves(q,e.id));
  const blocks=(q:Staff)=>q.duty?.skip.includes(type+':'+id)&&idleTime(q,now)>0;
  const count=covers.length;
  const owner=p??h?.who,base={role,count,team:all.length};
  if(!count&&!p)return {...base,state:all.length?'unassigned':'none',queued:0} as const;
  const gate=gateTiles(s,e);
  const subject=type==='heal'&&s.d.byId.animal(id);
  const goal=type==='filter'||type==='dive'?gate.out:subject?treatmentTile(s,subject):workTile(s,e,type==='feed'?e.foodAt:gate.in);
  const target={...job,tile:goal>=0?goal:gate.out>=0?gate.out:e.tiles[0]};
  // Keep the assigned walk even if the world has changed under it.
  // Preview one qualified worker at a time until a valid way is found.
  const first=owner??covers[0];
  const candidates=[first,...covers.filter(q=>q!==first)].sort((a,b)=>Number(blocks(a)||false)-Number(blocks(b)||false));
  let person=first,route:WorkPath|undefined;
  if(p)route=workPath(s,p,e);
  else for(const q of candidates){
    const plan=workRoute(s,q,target);
    if(plan){route=workPath(s,q,e,plan);person=q;break;}
  }
  const jobs=jobsFor(s,person,undefined,false),queued=jobs.filter(j=>j.type!=='talk').length;
  const retry=blocks(person)?days(idleTime(person,now)):0;
  if(route&&e.tank&&!person.dive&&role==='aquarist'&&type!=='filter'){
    const busy=s.state.staff.some(q=>q!==person&&q.dive&&q.task.id===e.id);
    const reason=diveIssue(s,e);
    route.diveNote=reason||
      (route.target!==gate.out?'Alternate rim access.':busy?'Another diver is inside.':
       type!=='dive'&&!routineDive(e)?'Urgent care stays at the rim.':
       !diveRoute(s,e,0,type==='feed')?'No clear diving lane.':
       p?.state==='work'?'Working from the rim.':'Service ladder and dive lane available.');
  }
  const state=p?p.state==='work'?'working':'coming':
    !route?'blocked':h?.state==='done'?'done':retry?'retry':h?.state==='soon'&&owner===person?'soon':'busy';
  return {...base,state,person,route,queued,retry,dueIn:p?.state==='work'?days(Math.max(0,p.until-now)):undefined};
}
