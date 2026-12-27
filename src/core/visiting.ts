import type { Rot } from './types.ts';

export const VISITING=['regular','featured','quiet','pause'] as const;
export type Visits=typeof VISITING[number];
export type ViewPlan={pace:Visits;side?:Rot;inside?:true}; // north, east, south or west in the park
export const MISSED=['empty','hiding','far','plants','building','fence'] as const;
export type Missed=typeof MISSED[number];
const totals=['saw','packed',...MISSED] as const;
type Counts=Record<typeof totals[number],number>;
export const COMPASS=[0,1,2,3] as const;
export type SideRecord=Counts&{arrived:number;reports:number};
export type GalleryRecord=SideRecord&{entered:number;crossed:number};
export type ViewingRecord=Counts&{sides?:Partial<Record<Rot,SideRecord>>;gallery?:GalleryRecord};
export const emptyGallery=():GalleryRecord=>({...emptySide(),entered:0,crossed:0});
export const emptyVisits=():Counts=>({saw:0,packed:0,empty:0,hiding:0,far:0,building:0,fence:0,plants:0});
export const emptySide=():SideRecord=>({...emptyVisits(),arrived:0,reports:0});

/** A visit only enters the history once. Shift carries the report with
 * the fence, including its reflection. Joining two yards pools totals. */
export function copyVisits(a:ViewingRecord,b?:ViewingRecord,rot:Rot=0,flip=false):ViewingRecord{
  const result:ViewingRecord=emptyVisits();
  for(const key of totals)result[key]=a[key]+(b?.[key]??0);
  for(const i of COMPASS){
    const left=a.sides?.[i],right=b?.sides?.[i];
    if(!left&&!right)continue;
    const side=((rot+(flip?4-i:i))%4) as Rot;
    const row=emptySide();
    for(const key of [...totals,'arrived','reports'] as const)row[key]=(left?.[key]??0)+(right?.[key]??0);
    (result.sides??={})[side]=row;
  }
  if(a.gallery||b?.gallery){
    const passage=emptyGallery();
    for(const k of Object.keys(passage) as (keyof GalleryRecord)[])passage[k]=(a.gallery?.[k]??0)+(b?.gallery?.[k]??0);
    result.gallery=passage;
  }
  return result;
}

export function isViewPlan(value:unknown):value is ViewPlan{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const q=value as ViewPlan;
  return VISITING.includes(q.pace)&&(q.side===undefined||Number.isInteger(q.side)&&q.side>=0&&q.side<=3)
    &&(q.inside===undefined||q.inside===true&&q.side===undefined)
    &&Object.keys(q).every(k=>k==='pace'||k==='side'||k==='inside');
}
export function isViewingRecord(value:unknown):value is ViewingRecord{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const q=value as ViewingRecord;
  const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0;
  if(!totals.every(k=>valid(q[k])))return false;
  if(Object.keys(q).length!==totals.length+Number(q.sides!==undefined)+Number(q.gallery!==undefined))return false;
  if(q.sides!==undefined&&(!q.sides||typeof q.sides!=='object'||Array.isArray(q.sides)))return false;
  const sum=emptyVisits();
  const rows:SideRecord[]=[];
  for(const [key,row] of Object.entries(q.sides??{})){
    if(!/^[0123]$/.test(key)||!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==totals.length+2)return false;
    rows.push(row);
  }
  if(q.gallery!==undefined){
    const a=q.gallery;
    if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==totals.length+4||!valid(a.entered)||!valid(a.crossed))return false;
    rows.push(a);
  }
  for(const row of rows){
    if(!valid(row.reports)||!valid(row.arrived)||row.packed>row.arrived)return false;
    let stops=0;
    for(const key of totals){
      if(!valid(row[key]))return false;
      sum[key]+=row[key];
      if(sum[key]>q[key])return false;
      if(key!=='packed')stops+=row[key];
    }
    if(row.reports>stops)return false;
  }
  return true;
}
