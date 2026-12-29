import type { GuestGroup, GuestNeed } from '../core/types.ts';
import { blankTrail, EXIT_CAUSES, type TrailExit, stamped, TRAIL_INK, trailTotal, type Trail, type TrailCard } from '../core/trails.ts';
import { people } from '../sim/admissions.ts';
import type { TrailStop } from '../sim/trail-planner.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { num } from './text.ts';

const states={done:'Completed',left:'Heading home',busy:'Crowded rail',cut:'Lost the path',closed:'Stop closed',active:'On the trail'};
function progress(card:TrailCard){
  const total=trailTotal(card);
  return card.state==='done'&&total===card.stops.length?'All sightings!':states[card.state]+' · '+total+'/'+card.stops.length+' seen';
}
export function trailCard(app:App,card:TrailCard){
  const s=app.sim();
  const t=s.state.trails?.find(t=>t.id===card.id);
  const where=(id:number)=>s.d.byId.exhibit(id)?.name??'Former exhibit';
  return h('div',{class:'gt-card',style:'--ink:'+TRAIL_INK[card.color]},
    h('div',null,icon('signpost'),h('b',null,card.name),t&&btn('Map',()=>app.manageGuests('trails',undefined,t.id),{kind:'quiet',title:'Trail map and report'})),
    h('small',null,progress(card)),
    h('div',{class:'gt-punch'},card.stops.map((id,i)=>{
      const got=stamped(card,i),text=i<card.next?got?'Seen':'Missed':i===card.next&&card.state==='active'?'Next':'Unvisited';
      const label=(i+1)+'. '+where(id)+' · '+text;
      return h('button',{'aria-label':label,title:label,class:got?'hit':i<card.next?'miss':'',disabled:!s.d.byId.exhibit(id),onclick:()=>app.show({type:'exhibit',id})},got?icon('paw'):i<card.next?'×':i+1);
    })),
    card.state==='active'&&h('small',null,'Next stop · '+where(card.stops[card.next])));
}

const reasons:Record<TrailExit,[string,string]>={
  time:['Ran out of time','Move this stop earlier or shorten the trail.'],
  needs:['Unmet needs','Check food, drink and restroom coverage along the way.'],
  tired:['Tired','Check seating on the walk here.'],
  money:['Low funds','Check admission and food prices.'],
  upset:['Unhappy','Follow a family and check their comments.'],
  busy:['Crowds','Try another viewing side or reduce sign-ups.'],
  closed:['Closed','Check for residents and paused visits.'],
  cut:['No path','Connect a clear view to the gate.'],
  left:['Left','Follow a family to see how their day goes.']
};

export function trailReport(t:Trail,rows:TrailStop[],onSite:GuestGroup[],previous:boolean,
    switchMonth:()=>void,locate:(q:TrailStop)=>void,follow:(g:GuestGroup)=>void,
    current:number|undefined,investigate:(i:number,reason:TrailExit,service?:GuestNeed)=>void){
  const data=(previous?t.previous:t.current)??blankTrail(t.stops);
  const metric=(n:number,name:string)=>h('div',null,h('b',null,num(n)),h('small',null,name));
  const active=onSite.filter(g=>g.trail?.state==='active');
  const groups=[...active,...onSite.filter(g=>g.trail?.state!=='active')];
  const total=active.reduce((n,g)=>n+people(g),0);
  const exits=h('div',{class:'gt-exits','aria-live':'polite'});
  const lost=data.stops.map(row=>Object.values(row.loss??{}).reduce((n,q)=>n+q,0));
  const rowsOnMap:HTMLButtonElement[]=[];
  function explain(i:number){
    const here=data.stops[i].loss;
    const causes=EXIT_CAUSES.filter(k=>here?.[k]).sort((a,b)=>here![b]!-here![a]!);
    rowsOnMap.forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
    fill(exits,h('b',null,'Stop '+(i+1)+' · '+num(lost[i])+' left before finishing this stop'),
      causes.map(k=>{
        const action=(label:string,need?:GuestNeed)=>h('button',{class:'gt-loss',onclick:()=>investigate(i,k,need)},icon('map'),label);
        return h('div',{class:'gt-cause'},h('strong',null,reasons[k][0]+' · '+num(here![k]!)),
          k==='needs'?[action('Food','hunger'),action('Drinks','thirst'),action('Restrooms','bladder')]:
          k==='tired'?action('Rest','energy'):action(k==='money'?'Admission':k==='time'?'Walk':rows[i]?.e?'Inspect stop':'Locate'));
      }),
      causes.length>0&&h('small',null,'These losses were recorded '+(previous?'last month':'this month')+'. The map shows today’s paths and services.'),
      h('small',null,causes.length?reasons[causes[0]][1]:'Choose any stop to check early departures.'));
  }
  const selected=current!==undefined&&rows[current]?current:lost.indexOf(Math.max(...lost));
  explain(selected);
  const group=h('select',{'aria-label':'Trail party'},groups.map(g=>h('option',{value:g.id},g.name+' · '+progress(g.trail!))));
  return [
    h('div',{class:'gt-row gt-month'},h('b',null,'Trail report'),['This month','Last month'].map((month,i)=>
      h('button',{'aria-pressed':String(previous===(i===1)),onclick:()=>{if(previous!==(i===1))switchMonth();}},month))),
    h('div',{class:'gt-metrics'},metric(data.joined,'Joined'),metric(data.finished,'Finished'),metric(data.allSeen,'Saw all'),metric(total,'Active now')),
    h('div',{class:'gt-scroll gt-stats'},h('table',null,
      h('thead',null,h('tr',null,['Stop','Arrived','Watched','Saw','Left'].map(text=>h('th',{scope:'col'},text)))),
      h('tbody',null,data.stops.map((v,i)=>{
        const q=rows[i],rate=v.watched?Math.round(v.seen*100/v.watched):0;
        const button=h('button',{title:'Locate this stop and check early departures','aria-pressed':String(i===selected),onclick:()=>{explain(i);locate(q);}},
          h('b',null,i+1),h('span',null,q.e?.name??'Missing exhibit'));
        rowsOnMap.push(button);
        return h('tr',null,h('th',{scope:'row'},button),
          h('td',null,num(v.arrived)),h('td',null,num(v.watched)),
          h('td',null,num(v.seen),v.watched>0&&h('div',{class:'vs-track',title:rate+'% saw an animal'},h('i',{style:'width:'+rate+'%'}))),h('td',null,num(lost[i])));
      })))),
    h('small',null,'Each event counts in the month it happens. Saw counts people who finished watching and spotted an animal.'),
    exits,
    groups.length>0?h('div',{class:'gt-row'},group,btn('Follow',()=>follow(groups[group.selectedIndex]),{icon:'eye',kind:'main',title:'Find this party in the zoo'})):
      h('small',null,'No trail parties here now. '+(t.offer==='pause'?'Sign-ups are paused.':'Let the park run to welcome new guests.')),
  ];
}
