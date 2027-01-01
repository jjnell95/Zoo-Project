import { cleanText } from './text.ts';
import { VISITING, type Visits } from './visiting.ts';

export const MAX_TRAILS=24, MAX_TRAIL_STOPS=10, TRAIL_TITLE=32;
export const TRAIL_INK={fern:'#347455',lagoon:'#147b93',plum:'#805397',ochre:'#ae6815',rose:'#b34857',indigo:'#455fac'};
export type Ink=keyof typeof TRAIL_INK;
export const INKS=Object.keys(TRAIL_INK) as Ink[];
export const TRAIL_MARKS=['stops','paw','leaf','fin','none'] as const;
export type TrailMarks=typeof TRAIL_MARKS[number];
export interface TrailPlan {name:string;color:Ink;stops:number[];offer:Visits;markers?:TrailMarks}
export const TRAIL_END=['left','busy','closed','cut'] as const;
export type TrailEnd=typeof TRAIL_END[number];
export const EXIT_CAUSES=[...TRAIL_END,'time','needs','tired','money','upset'] as const;
export type TrailExit=typeof EXIT_CAUSES[number];
export type TrailCounts=Record<TrailEnd,number>&{
  joined:number;finished:number;allSeen:number;
  stops:{arrived:number;watched:number;seen:number;loss?:Partial<Record<TrailExit,number>>}[];
};
export interface Trail extends TrailPlan {id:number;resume?:Exclude<Visits,'pause'>;current?:TrailCounts;previous?:TrailCounts}
// A printed card stays with the party when a trail is retired or reissued.
export interface TrailCard extends Omit<TrailPlan,'offer'|'markers'> {
  id:number; next:number; marks:number; state:'active'|'done'|TrailEnd;
}
export const sameOrder=(a:readonly number[],b:readonly number[])=>a.length===b.length&&a.every((id,i)=>id===b[i]);
export const stamped=(card:TrailCard,i:number)=>!!(card.marks&(1<<i));
export const trailTotal=(card:TrailCard)=>card.stops.reduce((n,_,i)=>n+Number(stamped(card,i)),0);
export const blankTrail=(stops:readonly number[]):TrailCounts=>({
  joined:0,finished:0,allSeen:0,left:0,busy:0,closed:0,cut:0,
  stops:stops.map(()=>({arrived:0,watched:0,seen:0}))
});
export const copyTrail=({id,name,color,offer,stops,resume,markers}:Trail):Trail=>({id,name,color,offer,stops:stops.slice(),...(markers?{markers}:{}),...(resume?{resume}:{})});

const count=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const validId=(n:number)=>count(n)&&n>0&&n<2e9;
const cardFields=['name','color','stops'];
const planFields=[...cardFields,'offer','markers'];
const markerStyle=(q:TrailPlan)=>q.markers===undefined||TRAIL_MARKS.includes(q.markers);
const keys=(q:object,fields:string[])=>Object.keys(q).every(k=>fields.includes(k));
function title(q:Pick<TrailPlan,'name'|'color'|'stops'>){
  return !!q&&typeof q.name==='string'&&q.name.length>0&&q.name===cleanText(q.name,TRAIL_TITLE)&&INKS.includes(q.color)&&
    Array.isArray(q.stops)&&q.stops.length>=2&&q.stops.length<=MAX_TRAIL_STOPS&&q.stops.every(validId)&&new Set(q.stops).size===q.stops.length;
}
export function validPlan(value:unknown):value is TrailPlan{
  const q=value as TrailPlan;
  return title(q)&&VISITING.includes(q.offer)&&markerStyle(q)&&keys(q,planFields);
}
function losses(value:unknown){
  if(value===undefined)return true;
  if(!value||typeof value!=='object'||Array.isArray(value)||!keys(value,[...EXIT_CAUSES]))return false;
  return Object.values(value).every(count);
}
function record(q:TrailCounts|undefined,n:number){
  if(q===undefined)return true;
  const fields=[...TRAIL_END,'joined','finished','allSeen'] as const;
  return !!q&&fields.every(k=>count(q[k]))&&q.allSeen<=q.finished&&keys(q,[...fields,'stops'])&&
    Array.isArray(q.stops)&&q.stops.length===n&&q.stops.every(r=>r&&count(r.arrived)&&count(r.watched)&&count(r.seen)&&r.seen<=r.watched&&losses(r.loss)&&keys(r,['arrived','watched','seen','loss']));
}
export function validTrails(value:unknown):value is Trail[]{
  const qs=value as Trail[];
  return Array.isArray(qs)&&qs.length<=MAX_TRAILS&&qs.every(q=>title(q)&&validId(q.id)&&VISITING.includes(q.offer)&&markerStyle(q)&&
    (q.resume===undefined||q.offer==='pause'&&['regular','featured','quiet'].includes(q.resume))&&
    keys(q,[...planFields,'id','current','previous','resume'])&&record(q.current,q.stops.length)&&record(q.previous,q.stops.length))&&
    new Set(qs.map(q=>q.id)).size===qs.length;
}
export function validCard(value:unknown):value is TrailCard{
  const q=value as TrailCard;
  return title(q)&&validId(q.id)&&keys(q,[...cardFields,'id','next','marks','state'])&&
    count(q.next)&&q.next<=q.stops.length&&count(q.marks)&&q.marks<(1<<q.next)&&
    (q.state==='done'?q.next===q.stops.length:q.next<q.stops.length&&(q.state==='active'||TRAIL_END.includes(q.state)));
}
