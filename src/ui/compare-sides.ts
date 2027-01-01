import type { Rot } from '../core/types.ts';
import type { Missed } from '../core/visiting.ts';
import { compareSides, sightingStats, type Viewing } from '../sim/visiting.ts';
import { h } from './dom.ts';
import { btn } from './parts.ts';
import { num, plural } from './text.ts';

export const directions=['North','East','South','West'];
export const missing:Record<Missed,string>={empty:'No residents',hiding:'Animals hidden',far:'Too far away',
  plants:'Plants in the way',building:'Building in the way',fence:'Fence in the way'};

const percent=(rate:number|null)=>rate===null?'—':rate+'%';

/** Arrivals and completed visits use separate denominators. There may
 * be no compass data for some of the stops in an older save. */
export function sideHistory(row:Viewing,last:boolean,period:(last:boolean)=>void,prefer:(side?:Rot)=>void){
  const {e}=row,{total,unassigned,best,views,comparable,quieter,trailing}=compareSides(row,last);
  const plan=e.viewPlan?.side;
  const passage=(last?e.watchingLast:e.watching)?.gallery;
  function month(previous:boolean){
    const counts=sightingStats(previous?e.watchingLast:e.watching);
    const visitors=previous?e.viewersLast:e.viewers;
    return h('button',{'aria-pressed':String(previous===last),onclick:()=>period(previous)},
      h('span',null,previous?'Last month':'This month'),h('b',null,percent(counts.rate)),
      h('small',null,num(counts.saw)+' of '+num(counts.stops)+' saw animals'),
      h('small',null,num(counts.packed)+' of '+num(visitors)+' arrived in crowds'));
  }
  const periods=h('div',{class:'vs-months',role:'group','aria-label':'Sighting period'},month(false),month(true));
  const compare=h('table',{class:'vs-table','aria-label':last?'Viewing sides last month':'Viewing sides this month'},
    h('thead',null,h('tr',null,['Favor','Saw animals','Missed','Crowded','Spots now'].map(v=>h('th',{scope:'col'},v)))),
    h('tbody',null,views.map(v=>{
      const side=directions[v.side],title=v.spots?
        'Favor the '+side.toLowerCase()+' side for new visits':'No usable path here today';
      const name=h('button',{disabled:!v.spots,'aria-label':'Favor '+side,'aria-pressed':String(plan===v.side),
        title,onclick:()=>prefer(v.side)},side);
      const amount=(n:number)=>v.stops?num(n):'—';
      const meter=h('i',{'aria-hidden':true});
      meter.style.width=(v.rate??0)+'%';
      return h('tr',null,
        h('th',{scope:'row'},name),
        h('td',{class:'vs-rate'},v.stops?h('span',null,h('b',null,percent(v.rate)),num(v.saw)+' / '+num(v.stops)):'No reports',
          v.stops>0&&h('span',{class:'vs-track'},meter)),
        h('td',null,amount(v.missed)),
        h('td',{title:v.arrived?num(v.packed)+' arrived in a crowd out of '+num(v.arrived):'No arrivals'},
          v.arrived?num(v.packed):'—'),
        h('td',{title:plural(v.people,'guest')+' at the rail or on the way'},
          v.spots?num(v.free)+' / '+num(v.spots):'None'));
    })));
  const suggestion=!row.herd.length?'Add residents before favoring a side.':
    best?directions[best.side]+(quieter?' had fewer crowded arrivals and a strong sighting rate.':
      ' has the best sighting rate among sides with room.'):
    trailing.length?'Guests on the '+trailing.map(v=>directions[v.side].toLowerCase()).join(' and ')+(trailing.length>1?' sides':' side')+' saw animals less often. The other sides are similar.':
    comparable?'Sighting rates are similar. Guests can use any side with room.':
    total.stops?'Compare sides with room after three parties finish on each of two sides.':
    last?'No visits finished last month.':'No visits finished this month.';
  const explanation=total.main?missing[total.main]+' · '+num((last?e.watchingLast:e.watching)?.[total.main]??0)+' missed.':'';
  return h('div',{class:'vs-history'},periods,compare,
    h('small',null,'Spots now shows how many viewing spots have room, including groups on their way.'),
    passage&&h('small',null,(e.tank?'Passage · ':e.aviary?.raised?'Canopy walk · ':'Bird walk · ')+num(passage.entered)+' entered, '+num(passage.crossed)+' crossed, '+
      num(passage.saw)+' saw animals in '+plural(sightingStats(passage).stops,'completed stop')+'.'),
    unassigned>0&&h('small',null,plural(unassigned,'older visit')+' without a recorded side.'),
    h('div',{class:'vs-note'},h('b',null,suggestion),explanation&&h('small',null,explanation),
      e.viewPlan?.pace==='pause'&&h('small',null,'New stops are paused. A preference will take effect when visits resume.')),
    h('div',{class:'gm-acts'},
      best&&plan!==best.side&&btn('Prefer '+directions[best.side],()=>prefer(best.side),{kind:'main',icon:'check'}),
      plan!==undefined||e.viewPlan?.inside?btn('Use any side',()=>prefer()):!best&&h('small',null,'No side preferred')));
}
