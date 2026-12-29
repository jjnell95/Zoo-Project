// Park transport uses elapsed simulation ticks. Vehicles, riders, the
// station clock and the camera all read the very same round trip.
import type { GameState, LinePlan, TransitLine, World } from './types.ts';
import { cleanText } from './text.ts';
import { isPaint } from '../content/paints.ts';
import { tx, ty } from './grid.ts';
import { along, bendOf, leavesMap, MAX_BEND, sectionOf, sections, track, type Track } from './track.ts';

export const MAX_LINES=12, MAX_STOPS=10, MAX_TRACK=256, MIN_SPAN=4, MAX_LINE_NAME=30;
export const STATION_ROOFS = {pavilion:'Jade pavilion',lodge:'Thatch lodge',canopy:'Glass canopy',market:'Market stripes'} as const;
export const FREQUENCIES = {quiet:'Half service',frequent:'Frequent'} as const;
export const TRANSIT = {
  monorail:{name:'Monorail', station:680, track:22, up:18, speed:.61, seats:16, dwell:9, interval:36},
  gondola:{name:'Gondola', station:420, track:12, up:12, speed:.41, seats:8, dwell:6, interval:23},
} as const;
export const platformAt=(s: Pick<GameState,'transport'>,t:number)=>s.transport?.find(l=>l.stops.some(p=>p.tile===t));
/** Candidate interchanges on a design. Once built, a path must also be open between the stops. */
export function adjoining(size:number,lines:LinePlan[],own:LinePlan,tile:number) {
  return lines.filter(l=>l!==own && l.stops.some(p=>span({w:size},tile,p.tile)===1));
}
export const span=(w:Pick<World,'w'>,a:number,b:number)=>Math.hypot(tx(w,a)-tx(w,b),ty(w,a)-ty(w,b));
export function lengthOf(w:World,p:LinePlan) {
  let sum=0;
  for(let i=0;i<sections(p);i++)sum+=track(w,p,i).length;
  return sum;
}
export function lineCost(w:World,p:LinePlan) {
  const stock=TRANSIT[p.kind];
  return p.stops.length*stock.station+Math.ceil(lengthOf(w,p)*stock.track);
}
function fleet(p:LinePlan,period:number){
  const regular=Math.max(1,Math.floor(period/TRANSIT[p.kind].interval));
  // Leave enough space for a complete train to pull out after its stop,
  // including on the shortest permitted shuttle.
  const cap=Math.max(1,Math.floor(period/(p.kind==='monorail'?17:12)));
  const perSide=p.frequency==='quiet'?Math.ceil(regular/2):
    p.frequency==='frequent'?Math.min(cap,Math.ceil(regular*1.5)):regular;
  return {cars:perSide*(p.loop?2:1),ratio:perSide/regular};
}
export function fleetSize(w:World,p:LinePlan){
  const n=p.stops.length,stock=TRANSIT[p.kind];
  if(n<2)return {cars:0,ratio:1,period:0};
  let period=0;
  for(let i=0;i<sections(p);i++){
    const {length}=track(w,p,i);
    period+=stock.dwell+Math.ceil(length/stock.speed);
  }
  if(!p.loop)period*=2;
  return {period,...fleet(p,period)};
}
export function lineUpkeep(w:World,p:LinePlan) {
  // Stations and track still need care even on half service.
  const load=p.frequency ? .45+.55*fleetSize(w,p).ratio : 1;
  return p.open ? Math.round(TRANSIT[p.kind].up*(p.stops.length+lengthOf(w,p)/18)*load) : 0;
}
export const sameRoute=(a:LinePlan,b:LinePlan)=>a.kind===b.kind&&a.frequency===b.frequency&&!!a.loop===!!b.loop&&a.stops.length===b.stops.length&&a.stops.every((p,i)=>p.tile===b.stops[i].tile && bendOf(a,i)===bendOf(b,i));
export const planOfLine = (p:LinePlan):LinePlan => ({
  kind:p.kind, name:p.name, color:p.color, open:p.open, ...(p.loop?{loop:true}:{}),
  ...(p.roof?{roof:p.roof}:{}), ...(p.frequency?{frequency:p.frequency}:{}), stops:p.stops.map(({tile,name,bend})=>({tile,name,...(bend?{bend}:{})})),
});
const label=(s:unknown)=>typeof s==='string' && s.length>0 && s.length<=MAX_LINE_NAME && cleanText(s,MAX_LINE_NAME)===s;
/** Validate the plan independently of today's buildings, for saves and edits. */
export function planError(w: World,p: LinePlan,partial=false):string | undefined {
  if (!p || !(p.kind==='monorail'||p.kind==='gondola') || !isPaint(p.color) || typeof p.open!=='boolean') return 'Choose a service and a line color.';
  if(p.roof!==undefined && (typeof p.roof!=='string' || !Object.hasOwn(STATION_ROOFS,p.roof)))return 'Choose a station roof.';
  if(p.frequency!==undefined && (typeof p.frequency!=='string' || !Object.hasOwn(FREQUENCIES,p.frequency)))return 'Choose a service frequency.';
  if(!label(p.name)) return 'Give the line a short name.';
  if(!Array.isArray(p.stops) || p.stops.length>MAX_STOPS) return 'A line can have up to '+MAX_STOPS+' stops.';
  if(!partial&&p.stops.length<2) return 'Choose at least two stops.';
  if(p.loop!==undefined && typeof p.loop!=='boolean') return 'Choose a shuttle or a loop.';
  if(!partial && p.loop && p.stops.length<3) return 'A loop needs at least three stops.';
  const sharp=(a:number,b:number,c:number)=>{
    const dot=(tx(w,a)-tx(w,b))*(tx(w,c)-tx(w,b))+(ty(w,a)-ty(w,b))*(ty(w,c)-ty(w,b));
    return dot>.83*span(w,b,a)*span(w,b,c);
  };
  for(let i=0; i<p.stops.length; i++) {
    const a=p.stops[i];
    if(!a || !Number.isInteger(a.tile) || a.tile<0 || a.tile>=w.w*w.h) return 'Keep the stop inside your zoo.';
    if(!label(a.name)) return 'Give each stop a short name.';
    if(a.bend!==undefined && (p.kind!=='monorail'||!Number.isInteger(a.bend)||Math.abs(a.bend)>MAX_BEND))
      return 'Choose a valid monorail curve.';
    for(let j=0;j<i;j++) if(span(w,a.tile,p.stops[j].tile)<(j===i-1?MIN_SPAN:1.6))
      return j===i-1?'Place the next stop at least four tiles away.':'Leave room between stations.';
    if(i>1 && sharp(a.tile,p.stops[i-1].tile,p.stops[i-2].tile)) return 'Avoid a hairpin turn. Services already run both ways.';
  }
  if(!partial && p.loop){
    const [first,second]=p.stops, last=p.stops.at(-1)!, before=p.stops.at(-2)!;
    if(span(w,first.tile,last.tile)<MIN_SPAN) return 'Leave at least four tiles between the first and last stops.';
    if(sharp(before.tile,last.tile,first.tile)||sharp(last.tile,first.tile,second.tile))
      return 'The loop makes a hairpin turn. Move an end stop or use a shuttle.';
  }
  for(let i=0;i<sections(p);i++){
    const s=track(w,p,i);
    if(leavesMap(w,s))return 'That curve leaves the map. Try a gentler bend.';
    const j=(i+1)%p.stops.length;
    if(j<sections(p) && (j!==0||!partial) && (s.sweep||bendOf(p,j))){
      const next=track(w,p,j);
      if(Math.cos(s.angle-s.sweep-next.angle)<-.83)return 'The bend makes a hairpin at stop '+(j+1)+'. Try a gentler curve.';
    }
  }
  if(lengthOf(w,p)>MAX_TRACK) return 'This route is too long. Start a second line at a nearby stop.';
}

/** Express links skip the intermediate stops in a guest's walking list.
 * They still sit through every halt on the way. */
export interface Run {
  from: number; to: number;           // indices in stops
  at: number; leave: number; end: number; // ticks from the beginning of the circuit
}
interface Trip {time:number; via:number}
export interface Schedule {
  runs:Run[]; reverse?:Run[]; period:number; cars:number; capacity:number; offsets:number[];
  trips:Trip[][]; tracks:Track[];
}
const timetables = new WeakMap<TransitLine, Schedule>();
export function timetable(w:World,p:TransitLine):Schedule {
  const have=timetables.get(p); if(have) return have;
  const train=TRANSIT[p.kind], n=p.stops.length;
  const tracks=Array.from({length:sections(p)},(_,i)=>track(w,p,i));
  const circuit=(dir:1|-1)=>{
    let at=0;
    const runs:Run[]=[];
    for(let i=0;i<(p.loop?n:2*(n-1));i++){
      const from=p.loop?(dir*i+n)%n:i<n-1?i:2*(n-1)-i;
      const to=p.loop?(from+dir+n)%n:from+(i<n-1?1:-1);
      const leave=at+train.dwell, end=leave+Math.ceil(tracks[sectionOf(p,from,to)].length/train.speed);
      runs.push({from,to,at,leave,end}); at=end;
    }
    return runs;
  };
  const runs=circuit(1), reverse=p.loop?circuit(-1):undefined, period=runs.at(-1)!.end;
  // A shuttle reverses at its terminals. On loops the two directions
  // have separate cars that never have to turn back or cross lanes.
  const {cars}=fleet(p,period);
  const offsets=Array.from({length:cars},(_,i)=>Math.floor(i*period/cars));
  const trips:Trip[][]=Array.from({length:n},()=>[]);
  for(const path of reverse?[runs,reverse]:[runs]){
    for(const [start,departure] of path.entries()){
      const options=trips[departure.from];
      for(let i=start;i<start+path.length;i++){
        const end=path[i%path.length];
        if(end.to===departure.from)break;
        const time=end.end+(i>=path.length?period:0)-departure.leave, was=options[end.to];
        if(!was || time<was.time) options[end.to]={time,via:departure.to};
        else if(time===was.time && was.via!==departure.to) was.via=-1;
      }
    }
  }
  const result={runs,reverse,period,cars,capacity:train.seats,offsets,trips,tracks};
  timetables.set(p,result); return result;
}
export const tripTime=(t:Schedule,i:number,j:number)=>i===j?0:t.trips[i][j].time;
const circuitOf=(t:Schedule,car:number)=>t.reverse&&(car%2)?t.reverse:t.runs;
export function runAt(t:Schedule,started:number,car:number,now:number) {
  const clock=((now-started+t.offsets[car])%t.period+t.period)%t.period;
  const run=circuitOf(t,car).find(s=>clock<s.end)!;
  return {run, clock, progress:Math.max(0,(clock-run.leave)/(run.end-run.leave))};
}
export function carAt(w:World,l:TransitLine,car:number,now:number) {
  const t=timetable(w,l), {run,progress,clock}=runAt(t,l.started,car,now);
  const index=sectionOf(l,run.from,run.to),s=t.tracks[index];
  const {x,y}=along(s,index===run.from?progress:1-progress);
  return {x,y,
    from:run.from,to:run.to,progress,waiting:Math.max(0,run.leave-clock)};
}
export function nextDeparture(w:World,l:TransitLine,index:number,now:number) {
  const t=timetable(w,l); let ticks=Infinity;
  for(const [car,offset] of t.offsets.entries()) for(const leg of circuitOf(t,car)) if(leg.from===index){
    ticks=Math.min(ticks,((leg.leave+l.started-now-offset)%t.period+t.period)%t.period);
  }
  return ticks;
}

/** Optional records from portable saves. Drop only the bad service, keep
 * the rest of the zoo, and never index an untrusted tile or vehicle number. */
export function mendLines(s:GameState) {
  const keep:TransitLine[]=[], ids=new Set<number>(), plots=new Set<number>();
  const good=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<1e9;
  if(Array.isArray(s.transport)) for(const l of s.transport.slice(0,MAX_LINES)) {
    if(planError(s.world,l) || !good(l.id)||!l.id||ids.has(l.id)||!good(l.riders)||!good(l.started)||l.started>s.tick) continue;
    if(l.stops.some(p=>plots.has(p.tile)||!s.world.path[p.tile])) continue;
    ids.add(l.id); l.stops.forEach(p=>plots.add(p.tile));
    keep.push({...planOfLine(l),id:l.id,started:l.started,riders:l.riders});
  }
  if(keep.length) s.transport=keep; else delete s.transport;
  for(const g of s.guests) if(g.journey) {
    const j=g.journey, l=keep.find(l=>l.id===j.line);
    if(!l?.open || j.from===j.to || !l.stops.some(p=>p.tile===j.from) || !l.stops.some(p=>p.tile===j.to) ||
       j.to!==g.path[0] || j.car>=timetable(s.world,l).cars || j.since>s.tick || j.arrive>s.tick+2000) g.journey = undefined;
  }
}
