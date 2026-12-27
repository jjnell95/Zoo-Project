import { BUILDINGS } from '../content/index.ts';
import type { BuildingId, Command, GuestNeed, Sim } from '../core/types.ts';
import { buildingTiles } from './derive.ts';
import { type VisitorReport, NEARBY } from './guest-report.ts';
import { serves } from './guest-services.ts';
import { byDoor, type GuestSite, MAX_FACILITIES } from './guest-sites.ts';
import { serviceField, serviceRange } from './paths.ts';

export type Facilities=Extract<Command,{type:'guestFacilities'}>;
export type ServiceChoice=GuestSite&{gain:number;help:number};
type Candidate={nearby:number[];options:{site:GuestSite;tiles:number[]}[]};

export interface ServicePlanOptions{
  count:number;
  clear?:boolean;
  budget?:number;
  omit?:ReadonlySet<number>;
  priority?:'people'|'paths';
}

/** Cover long walks and unserved paths. Score only the *additional*
 * coverage of each successive facility so that a crowded plaza cannot
 * win all the sites for the same group of people. */
export function servicePlan(s:Sim,r:VisitorReport,need:GuestNeed,id:BuildingId,o:ServicePlanOptions){
  const d=BUILDINGS[id],w=s.state.world,before=r.service[need];
  const limit=Math.min(MAX_FACILITIES,Math.max(0,Math.floor(o.count)));
  const budget=Math.min(o.budget??Infinity,s.state.freeBuild?Infinity:s.state.money);
  if(!d?.serveTicks||!serves(d,need)||!s.unlocked(d)||limit<1||budget<d.cost||before.covered===r.paths.length)return [];
  const demand=new Uint32Array(r.gate.length);
  for(const q of before.guests)if(q.at>=0)demand[q.at]+=q.size;
  const seen=new Set<number>(),occupied=new Set<number>(),choices:ServiceChoice[]=[];
  const paths=r.corridor?.network??r.paths,range=serviceRange(s,NEARBY);
  const trail=r.corridor?.tiles;
  const sites:Candidate[]=[];
  // Ordinary parks get every possible doorway. Bound the search on
  // unusually large plazas while retaining far-away and busy stretches.
  const stride=Math.max(1,Math.ceil(paths.length/4096));
  const avoid=new Set(r.doors.map(q=>q.service.door));
  for(let i=0;i<paths.length;i++){
    const t=paths[i];
    if(o.omit?.has(t)||avoid.has(t)||d.onPath&&s.d.buildingAt[t])continue;
    if(i%stride&&!demand[t]&&t!==before.farthest&&!trail?.has(t))continue;
    const nearby=range(t).filter(t=>before.distance[t]>NEARBY&&(!trail||trail.has(t)));
    if(!nearby.length)continue;
    const options=byDoor(s,id,t).filter(q=>!q.grading&&(o.clear||!q.props))
      .sort((a,b)=>a.trees-b.trees||a.props-b.props)
      .map(site=>({site,tiles:buildingTiles(w,site.cmd)}));
    if(options.length)sites.push({nearby,options});
  }
  let remaining=budget;
  while(choices.length<limit&&remaining>=d.cost){
    let high=-Infinity,selection:ServiceChoice|undefined,chosen:Candidate|undefined;
    for(const candidate of sites){
      const item=candidate.options.find(q=>q.site.cost<=remaining&&q.tiles.every(t=>!occupied.has(t)));
      if(!item)continue;
      const {site}=item;
      let gain=0,help=0,distance=0;
      for(const t of candidate.nearby)if(!seen.has(t)){
        gain++;help+=demand[t];
        distance+=Math.min(40,before.distance[t]-NEARBY);
      }
      if(!gain)continue;
      const service=o.priority==='paths'?gain:gain+Math.min(help*3,gain*4);
      const score=(service+distance*.002)/(1+site.props*.16+site.trees*.48);
      if(score>high){
        high=score;selection={...site,gain,help};chosen=candidate;
      }
    }
    if(!chosen||!selection)break;
    choices.push(selection);
    for(const t of chosen.nearby)seen.add(t);
    for(const t of buildingTiles(w,selection.cmd))occupied.add(t);
    remaining-=selection.cost;
  }
  return choices;
}

/** Recompute union coverage when a player removes or reinstates a stop. */
export function reviewServices(s:Sim,r:VisitorReport,need:GuestNeed,id:BuildingId,list:readonly GuestSite[]){
  const before=r.service[need],walk=serviceField(s,list.map(p=>p.door));
  let gain=0,closer=0,help=0,cost=0,props=0,trees=0;
  for(const t of r.paths)if(walk[t]<=NEARBY&&before.distance[t]>NEARBY)gain++;
  for(const p of before.guests){
    if(p.at<0||walk[p.at]>=before.distance[p.at])continue;
    closer+=p.size;
    if(walk[p.at]<=NEARBY&&before.distance[p.at]>NEARBY)help+=p.size;
  }
  for(const q of list){cost+=q.cost;props+=q.props;trees+=q.trees;}
  const spots=list.map(({cmd:{x,y,rot}})=>({x,y,rot}));
  const cmd:Facilities={type:'guestFacilities',def:id,need,spots,clear:props>0};
  return {gain,closer,help,cost,props,trees,cmd,walk,covered:before.covered+gain};
}
