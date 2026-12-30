import type { GameState, GuestGroup, GuestNeed } from '../core/types.ts';
import { people, visitorMood } from './admissions.ts';
import { angry, type Cost, type Loss } from './guest-feedback.ts';

export const URGENT=14;
export const needsNow=['thirst','energy','bladder','hunger'] as const;
export const isNeed=(key:Problem):key is GuestNeed=>key==='thirst'||key==='energy'||key==='bladder'||key==='hunger';
export type Problem=Cost|'transit'|'unknown';
export type Segment='everyone'|'angry'|'out'|'visiting';
export const goingHome=(g:GuestGroup)=>g.state==='leave' || !!g.visit?.headingOut;
export const guestFace=(g:GuestGroup)=>angry(g)?-1:g.mood>=70?1:0;
export function longWait(g:GuestGroup,tick:number){
  return g.journey && g.journey.car<0 && tick-g.journey.since>=60;
}
export function worstLoss(g:GuestGroup){
  let main:Loss|undefined;
  if(g.visit?.losses)for(const r of g.visit.losses)if(!main||r[1]>main[1])main=r;
  return main;
}

export function comfort(st:GameState){
  const all=st.guests;
  let n=0,upset=0,happy=0,leaving=0,angryOut=0,waiting=0,aboard=0;
  const waitingByLine=new Map<number,number>();
  for(const g of all){
    const size=people(g);
    n+=size;
    if(angry(g))upset+=size;else if(g.mood>=70)happy+=size;
    if(goingHome(g)){leaving+=size;if(angry(g))angryOut+=size;}
    const j=g.journey;
    if(j){
      if(j.car<0){waiting+=size;waitingByLine.set(j.line,(waitingByLine.get(j.line)??0)+size);}
      else aboard+=size;
    }
  }
  return {n,upset,happy,other:n-upset-happy,leaving,angryOut,waiting,aboard,waitingByLine,
    score:visitorMood(all),exit:visitorMood(all.filter(goingHome))};
}

export interface Concern {
  key:Problem;
  guests:number;
  upset:number;
  groups:GuestGroup[];
  points:number;
  source?:number;
  tile?:number;
}

/** Count people, not simulated parties. A party can be both thirsty
 * and tired, but only once per row even with multiple complaints. */
export function breakdown(st:GameState,segment:Segment,history=false){
  const problems=new Map<Problem,Concern>(), total:GuestGroup[]=[];
  let impacted=0, n=0;
  for (const g of st.guests) {
    const sad=angry(g);
    if (segment==='angry'&&!sad || segment==='out'&&!goingHome(g) ||
        segment==='visiting'&&(goingHome(g)||g.state==='arrive'||g.state==='flee')) continue;
    total.push(g);
    const size=people(g), v=g.visit, line=v?.line;
    n+=size;
    let listed=false;
    function add(key:Problem, id?:number, tile=v?.at, points=0) {
      let row=problems.get(key);
      if (!row)problems.set(key,row={key,guests:0,upset:0,groups:[],points:0});
      if(row.groups.at(-1)===g)return;
      if(!listed){impacted+=size;listed=true;}
      if (!row.groups.length || g.mood<row.groups[0].mood) {
        row.tile=tile;row.source=id;
        row.groups.unshift(g);
      } else row.groups.push(g);
      row.guests+=size;
      if(sad)row.upset+=size;
      row.points+=points*size;
    }
    if(history){
      for(const [key,points,tile,id] of v?.losses??[])add(key,id,tile,points);
    }else{
      if (longWait(g,st.tick))add('transit',g.journey!.line,g.journey!.from);
      if (line && st.tick-line>=60)add('line',g.goal.id);
      if (v?.refused)add('ticket');
      if (g.state==='flee')add('danger');
      for(const key of needsNow)if(g[key]<URGENT)add(key);
      if(!listed&&sad){
        const prior=worstLoss(g);
        if(prior)add(prior[0],prior[3],prior[2],prior[1]);
        else if(v?.missed)add(v.missed.need);
        else add('unknown');
      }
    }
  }
  const rows=[...problems.values()].sort((a,b)=>b.upset-a.upset||
    (history?b.points-a.points:b.guests-a.guests)||b.guests-a.guests);
  return {rows,n,impacted,score:visitorMood(total)};
}
