import type { GuestMemory, LeaveSheet } from './sheet-memory.ts';
import type { App } from './app.ts';
import type { OpenReport } from './guest-mood.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import { MAX_TRAILS } from '../core/trails.ts';
import { SPECIES } from '../content/index.ts';
import { stepOpen } from '../sim/paths.ts';
import { fromGate, limited, periods, tripTo, type RouteStop, type VisitLevel } from '../sim/guest-reach.ts';
import { comfort } from '../sim/guest-comfort.ts';
import { h,fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn,iconBtn } from './parts.ts';
import { num,plural } from './text.ts';
import { marker } from './trail-map.ts';
import { guestMap } from './guest-map.ts';
import './guest-routes.css';

const colors:Record<VisitLevel,string>={cut:'#fa7868',empty:'#ffbf50',seen:'#7bcb8e',busy:'#67ddee',limited:'#abb5b0'};
const labels:Record<VisitLevel,string>={cut:'No view',empty:'No sightings',seen:'Seen',busy:'Busy',limited:'Limited'};
const filters:[string,(q:RouteStop)=>boolean][]=[
  ['All occupied exhibits',()=>true],['No sightings',q=>!q.saw],['No clear route',q=>q.rail<0],
  ['Farther from gate',q=>q.rail>=0&&q.cost>75],['Busy',q=>q.level==='busy'],['Quiet or paused',q=>limited(q.e)]
];
const choices={off:'Off',some:'Some · 28%',many:'Many · 68%'};
function picker(names:string[],label:string,value:number,change:(value:number)=>void){
  const el=h('select',{'aria-label':label},names.map((text,i)=>h('option',{value:i},text)));
  el.value=String(value);
  el.onchange=()=>change(Number(el.value));
  return el;
}
function advice(q:RouteStop){
  if(q.rail<0)return 'Connect a path with an unobstructed view to the entrance. Check closed lookouts and fences.';
  if(limited(q.e))return 'You limited new visits here. Explorer maps respect that choice.';
  if(q.failed>q.saw)return 'Guests arrive but often miss the animals. Compare viewing sides to find out why.';
  if(q.level==='busy')return 'This exhibit has at least twice the average sightings. Offer a second view or try Quiet.';
  if(!q.saw&&q.groups)return 'Guests are already making a visit. A sighting counts when the stop ends.';
  if(!q.saw)return 'No successful visits yet. Try explorer maps or make this a stop on a named trail.';
  return 'The line shows a possible route to the nearest clear view. Guests can choose another side.';
}

export function guestRoutes(app:App,depart:LeaveSheet,r:VisitorReport,status:HTMLElement,open:OpenReport,m:GuestMemory,focus?:number){
  const s=app.sim(),st=s.state, previous=m.spot.reach;
  let selected=previous?.id??focus,filter=previous?.filter??0,period=previous?.period??0;
  m.page=()=>{m.spot.reach={id:selected,filter,period};};
  const results=fromGate(s,r.gate);
  let report=results(period);
  const map=guestMap(s,{paths:r.paths},()=>{});
  const summary=h('div',{class:'gr-summary'});
  const info=h('div',{class:'gm-detail gr-selected'});
  const options=h('div',{class:'gm-detail gr-offers'});
  const group=picker(filters.map(f=>f[0]),'Filter guest routes',filter,v=>{filter=v;selected=undefined;render();});
  const when=picker(periods,'Sighting period',period,v=>{period=v;report=results(period);render();});
  const centers=new Map(report.rows.map(({e})=>[e.id,marker(s,e)]));
  const survey=comfort(st);
  const number=(id:number)=>survey.waitingByLine.get(id)??0;
  const waits=(st.transport??[]).filter(l=>number(l.id)>0).sort((a,b)=>number(b.id)-number(a.id));
  const link=(id:number)=>{depart();app.transport(id);};
  const legend=h('div',{class:'gm-key'},(Object.keys(labels) as VisitLevel[]).map(k=>
    h('span',{title:k==='busy'?'At least twice the average sightings':k==='limited'?'Quiet or paused by the director':''},
      h('i',{style:'--swatch:'+colors[k]}),labels[k])));
  function settings(){
    const offer=st.explorerMaps??'off';
    fill(options,h('div',{class:'gm-at'},h('b',null,icon('map'),'Explorer maps'),h('small',null,'Free at the gate')),
      h('div',{class:'gm-acts',role:'group','aria-label':'Offer explorer maps'},
        (Object.keys(choices) as (keyof typeof choices)[]).map(key=>{
          const b=btn(choices[key],()=>{
            const q=app.run({type:'explorerMaps',offer:key},'click');
            if(!q.ok){status.textContent=q.reason??'Check the current park.';return;}
            settings();options.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true});
            status.textContent=key==='off'?'No new maps. Parties already walking can finish.':'New arrivals can now choose a less visited first stop.';
          },{kind:offer===key?'main':undefined});
          b.setAttribute('aria-pressed',String(key===offer));return b;
        })),
      h('small',null,'Offer a less visited first stop to this share of new groups without a trail. Only open views that fit the walk qualify. Quiet and paused exhibits stay off the map.'));
  }
  const choose=(q:RouteStop)=>{selected=q.e.id;if(!filters[filter][1](q)){filter=0;group.value='0';}render();};
  function render(){
    const {rows,n,reached,total}=report;
    const byId=new Map(rows.map(q=>[q.e.id,q]));
    const here=(t:number)=>byId.get(s.d.exhibitAt[t]);
    const match=filters[filter][1],visible=rows.filter(match);
    const pick=visible.find(q=>q.e.id===selected)??visible[0];
    selected=pick?.e.id;
    const trip=tripTo(s,pick?.rail??-1);
    fill(summary,h('div',null,h('b',null,'Guest routes'),h('span',null,num(total)+' successful stops')),
      h('strong',null,reached+' / '+n+' seen'));
    group.options[0].textContent='All occupied · '+n;
    for(let i=1;i<filters.length;i++)group.options[i].textContent=filters[i][0]+' · '+rows.filter(filters[i][1]).length;
    map.overlay({
      label:'Guest routes. Select a habitat or use the list to see an example route from the gate.',
      color:()=>'#eed5a1',
      plot:{hide:new Set(byId.keys()),pick:t=>{const p=here(t);if(p)choose(p);},title:t=>{
        const p=here(t);return p?p.e.name+' · '+plural(p.saw,'sighting')+' · '+labels[p.level]:'';
      }},
      draw(g,x,y,k){
        g.save();
        for(const p of rows){
          g.fillStyle=match(p)?colors[p.level]:'#657f70';
          for(const t of p.e.tiles)g.fillRect(Math.floor(x(t)-k/2),Math.floor(y(t)-k/2),Math.ceil(k+.1),Math.ceil(k+.1));
        }
        g.font='bold 20px Signika, sans-serif';g.textBaseline='middle';g.textAlign='center';g.fillStyle='#14312d';
        for(const p of visible){
          const t=centers.get(p.e.id)!;
          if(p!==pick&&k*Math.sqrt(p.e.tiles.length)>43){
            const txt=String(p.saw);
            if(txt.length<=3||k>10)g.fillText(txt,x(t),y(t));
          }
        }
        const foot=new Path2D(),ride=new Path2D();
        for(let i=1;i<trip.points.length;i++){
          const a=trip.points[i-1],b=trip.points[i],path=stepOpen(s,a,b)?foot:ride;
          path.moveTo(x(a),y(a));path.lineTo(x(b),y(b));
        }
        g.lineCap='round';
        for(const p of [ride,foot]){
          g.setLineDash(p===ride?[10,14]:[]);
          g.lineWidth=10;g.strokeStyle='#182c31';g.stroke(p);
          g.lineWidth=5;g.strokeStyle=p===ride?'#c8b8ff':'#fffbb0';g.stroke(p);
        }
        if(pick&&pick.rail>=0){
          const t=pick.rail;g.fillStyle='#fffbc2';g.lineWidth=4;g.strokeStyle='#0e3930';
          g.beginPath();g.arc(x(t),y(t),9,0,Math.PI*2);g.fill();g.stroke();
        }
        g.restore();
      }
    },pick?centers.get(pick.e.id)!:-1);
    if(!pick){
      fill(info,h('p',null,n?'No matching exhibit. Change the filter to compare other views.':'Add an animal to an exhibit to start tracking visits.'));
      return;
    }
    const select=h('select',{'aria-label':'Exhibit on route'},visible.map(q=>
      h('option',{value:q.e.id},q.e.name+' · '+num(q.saw))));
    select.value=String(selected);
    const change=(q:RouteStop)=>{choose(q);info.querySelector('select')?.focus({preventScroll:true});};
    select.onchange=()=>change(byId.get(Number(select.value))!);
    const next=iconBtn('right','Next exhibit on map',()=>change(visible[(visible.indexOf(pick)+1)%visible.length]));
    next.disabled=visible.length===1;
    const e=pick.e,species=pick.herd[0].species;
    const ride=waits.find(l=>trip.rides.has(l.id))??waits[0];
    const trail=pick.rail>=0&&(st.trails?.length??0)<MAX_TRAILS;
    fill(info,h('div',{class:'gr-switch'},select,next),
      h('div',{class:'gm-name'},app.portrait('species',species),
        h('div',null,h('h3',null,SPECIES[species].name),h('small',null,plural(pick.herd.length,'animal'),' · ',
          pick.rail<0?'No clear view':plural(trip.steps,'step')+(trip.hops?' + '+plural(trip.hops,'ride'):''),' · ',labels[pick.level]))),
      h('div',{class:'gm-line'},h('span',null,'Successful / missed'),h('strong',null,num(pick.saw)+' / '+num(pick.failed))),
      h('div',{class:'gm-line'},h('span',null,'On the way / watching now'),h('strong',null,num(pick.onWay)+' / '+num(pick.watching))),
      h('p',null,advice(pick)),
      h('div',{class:'gm-acts'},btn('Viewing sides',()=>open('exhibits',e.id),{icon:'eye'}),
        pick.rail>=0&&btn('Garden walk',()=>open('garden',e.id),{icon:'leaf'}),
        trail&&btn('Start trail here',()=>open('trails',e.id),{icon:'signpost'}),
        iconBtn('crosshair','Show exhibit in zoo',()=>{depart();app.show({type:'exhibit',id:e.id});})),
      ride&&h('button',{class:'gm-list-link gr-queue',onclick:()=>link(ride.id)},icon('map'),
        h('span',null,trip.rides.has(ride.id)?'On this route':'Busiest line',' · ',ride.name,' · ',num(number(ride.id)),' waiting'),icon('right')));
  }
  render();settings();
  return h('div',{class:'gm-plan gr-routes'},h('div',{class:'gm-figure'},summary,map.el,legend,
      h('small',null,'Each guest counts once per completed stop. Dashes mark a ride. Choose Both months to include last month and this month so far.')),
    h('div',{class:'gm-side'},options,h('div',{class:'gr-filters'},group,when),info));
}
