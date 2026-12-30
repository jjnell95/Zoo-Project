import type { Exhibit, Sim } from '../core/types.ts';
import { entranceTile, FAR, route, stepOpen, transfer } from './paths.ts';
import { sightingStats, viewingReport, type Viewing } from './visiting.ts';

export const periods=['Both months','This month','Last month'];
export type VisitLevel='cut'|'limited'|'empty'|'seen'|'busy';
export const limited=(e:Exhibit)=>e.viewPlan?.pace==='quiet'||e.viewPlan?.pace==='pause';
export const successful=(e:Exhibit,period=0)=>
  (period===2?0:e.watching?.saw??0)+(period===1?0:e.watchingLast?.saw??0);

export function visitLevel(e:Exhibit,saw:number,avg:number,access=true):VisitLevel{
  if(!access)return 'cut';
  if(limited(e))return 'limited';
  return saw===0?'empty':saw>=avg*2?'busy':'seen';
}
interface Stop extends Viewing {
  rail:number;cost:number;saw:number;failed:number;level:VisitLevel;
}

/** Compare *successful* observations, rather than treating a reservation
 * or even arriving at a rail as proof that people saw the animals.
 * The distance field is shared with the guest service report. */
export function fromGate(s:Sim,gate:Uint16Array) {
  const inhabited=viewingReport(s).filter(row=>row.herd.length);
  return (period=0)=>{
    const n=inhabited.length;
    const total=inhabited.reduce((sum,q)=>sum+successful(q.e,period),0);
    const rows:Stop[]=inhabited.map(row=>{
      const {e,seats}=row;
      const saw=successful(e,period);
      const failed=(period===2?0:row.missed)+(period===1?0:sightingStats(e.watchingLast).missed);
      let rail=-1, cost=FAR;
      // Seats of the same distance are already sorted by viewing quality.
      for(const p of seats)if(gate[p.tile]<cost){rail=p.tile;cost=gate[rail];}
      const level=visitLevel(e,saw,total/n,rail!==-1);
      return {...row,rail,cost,saw,failed,level};
    });
    rows.sort((a,b)=>a.saw-b.saw||Number(limited(a.e))-Number(limited(b.e))||
      a.groups-b.groups||b.cost-a.cost||a.e.id-b.e.id);
    const reached=rows.filter(q=>q.saw>0).length;
    return {n,rows,total,reached};
  };
}
export type RouteStop=Stop;
/** A sample journey on the public network, with a separate record
 * of the legs on which landscaping and services are possible. */
export function tripTo(s:Sim,rail:number){
  const gate=entranceTile(s), plan=route(s,gate,rail);
  const points=plan?[gate,...plan]:[];
  const rides=new Set<number>();
  let steps=0,hops=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i];
    const ride=transfer(s,a,b);
    if(ride&&!stepOpen(s,a,b)){hops++;rides.add(ride.line.id);}
    else steps++;
  }
  return {points,steps,hops,rides};
}
