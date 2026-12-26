import type { App } from './app.ts';
import { h } from './dom.ts';
import { face } from './icons.ts';
import { SPECIES } from '../content/index.ts';
import { FELT } from '../sim/suitability.ts';
import type { CarePreview, Change } from '../sim/preview-care.ts';

const difference=(row:Change)=>row.after-row.before;
const rating=(n:number,small:boolean)=>small?n.toFixed(1):String(Math.round(n));

/** Keep conflicting reactions visible even in a very large exhibit.
 * Always show the species name: red and green alone aren't enough. */
export function careCard(app:App,exhibits:CarePreview[]){
  const all=exhibits.flatMap(e=>e.rows.map(r=>({...r,exhibit:e.exhibit})));
  if(!all.length)return null;
  if(all.length>3){
    all.sort((a,b)=>Math.abs(difference(b))-Math.abs(difference(a)));
    const opposite=all.findIndex(row=>difference(row)*difference(all[0])<0);
    if(opposite>=3)[all[2],all[opposite]]=[all[opposite],all[2]];
  }
  const header=exhibits.length>1 ? 'Suitability in '+exhibits.length+' exhibits' :
    exhibits[0].plan?'Planned suitability':'Suitability';
  return h('div',{class:'care-effect'},
    h('b',null,header, all.length===1 && all[0].reason && ' · '+all[0].reason),
    all.slice(0,3).map(r=>{
      const d=difference(r),trend=Math.abs(d)<=FELT?0:d>0?1:-1;
      const fine=Math.abs(d)<.95 && !!trend;
      const old=rating(r.before,fine),now=rating(r.after,fine);
      const label=SPECIES[r.species].name;
      const where=exhibits.length>1?' · '+app.sim().d.byId.exhibit(r.exhibit)?.name:'';
      const tone=trend===0?'same':trend>0?'up':'down';
      const word=trend===0?'unchanged':trend>0?'improves':'drops';
      return h('div',{class:'care-row '+tone,'aria-label':label+where+' suitability '+word+' to '+now+'%'},
        app.portrait('species',r.species),
        h('span',null,label+where),
        trend && old!==now ? h('small',null,old+'% →') : null,
        h('strong',null,now+'%'),face(trend));
    }),
    all.length>3?h('small',null,'And '+(all.length-3)+' more'):null);
}
