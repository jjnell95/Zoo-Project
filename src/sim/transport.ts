// The paths guests choose include a wait at a platform and every scheduled
// stop. The actual arrival is determined by the vehicle they catch.
import type { GuestGroup, Sim, TransitLine } from '../core/types.ts';
import type { Visit } from './guest-memory.ts';
import { TRANSIT, carAt, runAt, timetable, tripTime } from '../core/transport.ts';
import { tx,ty } from '../core/grid.ts';

export interface Transfer { line: TransitLine; tile: number; cost: number; i: number; j: number }
/** A built network stays fixed until the path or line layout changes.
 * Only platforms need a lookup during a walk across thousands of tiles. */
export type Links = Map<number,Transfer[]> & { platform?: Uint8Array };

export function links(s:Sim):Links {
  const all:Links=new Map(), w=s.state.world;
  for(const line of s.state.transport??[]) {
    if(!line.open || line.stops.some(p=>!w.path[p.tile])) continue;
    const t=timetable(w,line);
    // A rider changing cars must wait at least as long as the stop.
    // Round up to whole walking tiles so splitting a through journey
    // can never reduce its total by rounding each short leg down.
    const wait=Math.max(TRANSIT[line.kind].dwell,t.period/(t.reverse?t.cars:2*t.cars));
    line.stops.forEach(({tile},i)=>{
      const routes:Transfer[]=[];
      line.stops.forEach((stop,j)=>{
        if(i!==j) routes.push({line,tile:stop.tile,i,j,cost:Math.ceil((tripTime(t,i,j)+wait)/4)});
      });
      // route() picks the first equal-cost link. Stay aboard as far as
      // possible to avoid extra queues and double-counting passengers.
      routes.sort((a,b)=>b.cost-a.cost);
      (all.platform ??= new Uint8Array(w.path.length))[tile] = 1;
      all.set(tile,routes);
    });
  }
  return all;
}

/** Flood walking paths in order of travel time. Hold the few longer
 * transit hops until their cost comes due. Each reachable tile enters
 * the walking queue once, even when several lines share a platform.
 * The field starts at 0xffff. Scheduled times are positive whole steps. */
export function travelField(f:Uint16Array,target:number|readonly number[],width:number,open:Uint8Array,
  network:Links,q:Int32Array,limit=0xffff,touched?:number[]){
  const far=0xffff,platform=network.platform;
  let head=0,tail=0,next=far;
  let rides:Map<number,number>|undefined;
  if(typeof target==='number'){
    f[target]=0;q[tail++]=target;
  }else for(const i of target)if(f[i]===far){f[i]=0;q[tail++]=i;}
  while(head<tail||next<far){
    // Insert every arrival for this layer before taking any more steps.
    // A faster walk may already have reached a scheduled destination.
    if(rides&&next<far&&(head===tail||next<=f[q[head]])){
      const due=next;
      next=far;
      for(const [tile,cost] of rides){
        if(f[tile]!==far)rides.delete(tile);
        else if(cost===due){f[tile]=cost;q[tail++]=tile;rides.delete(tile);}
        else if(cost<next)next=cost;
      }
      if(head===tail)continue;
    }
    const end=tail,d=f[q[head]]+1;
    if(d>limit||d===far)break;
    while(head<end){
      const i=q[head++],m=open[i];
      if(m&1&&f[i-width]===far){f[i-width]=d;q[tail++]=i-width;}
      if(m&2&&f[i+1]===far){f[i+1]=d;q[tail++]=i+1;}
      if(m&4&&f[i+width]===far){f[i+width]=d;q[tail++]=i+width;}
      if(m&8&&f[i-1]===far){f[i-1]=d;q[tail++]=i-1;}
      if(!network.size||platform&&!platform[i])continue;
      const stops=network.get(i);
      if(stops)for(const stop of stops){
        const t=stop.tile,cost=d-1+stop.cost;
        if(f[t]!==far||cost>limit||cost>=(rides?.get(t)??far))continue;
        (rides??=new Map()).set(t,cost);
        if(cost<next)next=cost;
      }
    }
  }
  if(touched)for(let i=0;i<tail;i++)touched.push(q[i]);
}
/** A car holds the individual figures visible in it. Only fare and
 * ridership totals include the other families they stand for. */
export type Seats = Map<number, number[]>;
export function takeSeats(seats: Seats, id: number, car: number, count: number) {
  let cars = seats.get(id);
  if (!cars) seats.set(id, cars = []);
  cars[car] = (cars[car] ?? 0) + count;
}

const passengers=(s:Sim,id:number,car:number,now:number)=>{
  let n=0;
  for(const g of s.state.guests) {
    const j=g.journey;
    if(j && j.line===id && j.car===car && j.arrive>now) n+=g.members.length;
  }
  return n;
};

export const passengerRides=(s:Sim)=>s.state.counters.rides ?? (s.state.transport??[]).reduce((sum,l)=>sum+l.riders,0);

export function boarding(s:Sim,g:GuestGroup,v:Visit,link:Transfer,seats?:Seats) {
  const {line,i,j}=link, now=s.state.tick, w=s.state.world, t=timetable(w,line);
  const journey=g.journey??={line:line.id,from:v.at,to:link.tile,car:-1,since:now,arrive:0};
  for(let car=0; car<t.cars; car++) {
    const {run,clock}=runAt(t,line.started,car,now);
    const via=t.trips[i][j].via;
    if(run.from!==i || via!==-1 && run.to!==via || clock>=run.leave) continue;
    const occupied = seats ? seats.get(line.id)?.[car] ?? 0 : passengers(s,line.id,car,now);
    if(occupied+g.members.length>Math.max(t.capacity,g.members.length)) continue;
    if(seats) takeSeats(seats,line.id,car,g.members.length);
    journey.car=car;
    journey.arrive=now+run.leave-clock+tripTime(t,i,j);
    const count=g.members.length*v.parties;
    // Retain past boardings when the player retires a route. Old saves
    // without the park total have the individual route counters instead.
    s.state.counters.rides=passengerRides(s)+count;
    line.riders+=count;
    return;
  }
}

/** Estimate time from this platform to the next, in ticks. The line
 * can be crowded in just one direction. Use real seat counts in boarding
 * order and account for cars arriving full of through passengers. */
export function platformTime(s:Sim, g:GuestGroup, link:Transfer) {
  const {line,i,j}=link, t=timetable(s.state.world,line), trip=t.trips[i][j];
  const headway=t.period/t.cars*(t.reverse && trip.via!==-1 ? 2 : 1);
  const waited=s.state.tick-g.journey!.since;
  let ahead=0;
  for (const other of s.state.guests) {
    if (other===g) break;
    const q=other.journey;
    if (!q || q.line!==line.id || q.car>=0 || q.from!==line.stops[i].tile) continue;
    const dir=t.trips[i][line.stops.findIndex(p=>p.tile===q.to)]?.via;
    if (dir!=null && (dir===-1 || trip.via===-1 || dir===trip.via)) ahead+=other.members.length;
  }
  const missed=Math.floor((ahead+g.members.length-1)/t.capacity);
  // After missing several vehicles, even the front of the queue
  // will consider the walk. Never trade a seat already taken.
  return trip.time+Math.max(headway*(.5+missed),waited-headway);
}

/** Keep the party's original goal and the remaining walk on the far side.
 * When a line is removed or diverted, return to a real platform, ready to
 * make a new choice. This also covers undo during a journey. */
export function ride(s:Sim,g:GuestGroup,v:Visit,link:Transfer|undefined,seats?:Seats):'waiting'|'aboard'|'there'|'cut' {
  const j=g.journey!, {world:w,tick:now}=s.state;
  const line=link?.line, riding=j.car>=0;
  const arrived=riding && now>=j.arrive;
  const closed=!line || line.id!==j.line || j.from!==v.at || j.to!==link.tile || g.path[0]!==j.to ||
    j.car>=timetable(w,line).cars || (riding && line.started>j.since);
  if(closed || arrived) {
    if(seats && riding && !arrived) takeSeats(seats,j.line,j.car,-g.members.length);
    g.journey = undefined;
    const tile=closed && !arrived ? j.from : j.to;
    v.at=tile;
    g.px=g.x=tx(w,tile)+.5; g.py=g.y=ty(w,tile)+.5;
    if(closed) return 'cut';
    g.path.shift();
    g.energy=Math.min(100,g.energy+Math.min(11,3+(now-j.since)*.073));
    g.mood=Math.min(100,g.mood+2);
    return 'there';
  }
  if(!riding) {
    boarding(s,g,v,link,seats);
    if(j.car<0) return 'waiting';
  }
  const at=carAt(w,line,j.car,now);
  g.x=at.x; g.y=at.y;
  return 'aboard';
}

/** Immediately get riders out of a car that no longer exists. An immediate
 * undo restores their exact seats. Once the clock has run they have walked
 * away or chosen new destinations and we must leave them alone. */
export function recall(s:Sim,line:number) {
  const {world:w,tick,guests}=s.state;
  const restore:(()=>void)[]=[];
  for(const g of guests) {
    const j=g.journey;
    if(j?.line!==line) continue;
    const {x,y,px,py}=g;
    restore.push(()=>Object.assign(g,{x,y,px,py,journey:j}));
    g.journey = undefined;
    g.x=g.px=tx(w,j.from)+.5; g.y=g.py=ty(w,j.from)+.5;
  }
  return ()=>{if(tick===s.state.tick) for(const undo of restore) undo();};
}
