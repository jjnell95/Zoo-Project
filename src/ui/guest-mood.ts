import type { GuestGroup,GuestNeed } from '../core/types.ts';
import { TICKS_PER_SEC } from '../core/types.ts';
import { people } from '../sim/admissions.ts';
import { breakdown, comfort, goingHome, isNeed, longWait, type Problem, type Segment } from '../sim/guest-comfort.ts';
import { angry, type Responses, type Cost } from '../sim/guest-feedback.ts';
import { FAR } from '../sim/paths.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import type { App } from './app.ts';
import { h,fill } from './dom.ts';
import { btn } from './parts.ts';
import { face } from './icons.ts';
import { guestSignal, PROBLEM } from './guest-signals.ts';
import { guestMap } from './guest-map.ts';
import type { GuestPage } from './guest-manager.ts';
import type { GuestMemory, LeaveSheet } from './sheet-memory.ts';
import { num,plural } from './text.ts';
import './guest-mood.css';

export type OpenReport=(page:GuestPage,id?:number,need?:GuestNeed)=>void;
const guidance:Record<Problem,string>={
  hunger:'Add food on this route. Check prices and lines before adding a second counter.',
  thirst:'Try an accessible free drinking fountain or refill station along the route.',
  bladder:'Add a restroom on this walk or check the line at its nearest open door.',
  energy:'Place benches or a quiet garden along long paths. Look for gaps between seats.',
  line:'Check the busiest service. Another nearby counter can split a long queue.',
  transit:'Check the line frequency and add a direct path if the platforms are linked only by rail.',
  view:'Check the viewing side, distance and obstructions. Leave a place for animals to retreat.',
  care:'Check illness, pacing, dirt and crowd pressure at the exhibit.',
  litter:'Check bin coverage and cleanup routes here.',
  scenery:'Plant beside long paths. Leave entrances and animal views clear.',
  table:'Give takeout customers a table near the counter.',
  price:'Compare the current price with what guests will pay. Check the prices report before changing it.',
  ticket:'Compare admission with the suggested price at the gate.',
  danger:'Check escapes, damaged barriers and animal security.',
  crowd:'Give this exhibit more viewing space or spread visits with explorer maps.',
  variety:'Give guests a route to different occupied exhibits.',
  unknown:'Check the group’s day. Earlier saves may only have comments and needs.',
};
const theme:Record<GuestNeed,string>={hunger:'Food',thirst:'Drinks',bladder:'Restrooms',energy:'Rest'};
const average=(n:number|null)=>n===null?'—':num(n)+'/100';
const final=(s?:Responses)=>s?.n?Math.round(s.mood/s.n)+'/100 · '+num(s.n)+' exits · '+num(s.angry)+' angry':'No exits recorded';

export function guestMood(app:App,depart:LeaveSheet,r:VisitorReport,open:OpenReport,m:GuestMemory,focus?:number){
  const s=app.sim(),st=s.state, summary=comfort(st), saved=m.spot.mood;
  let selected=saved?.id??focus;
  const direct=focus && !saved ? st.guests.find(g=>g.id===focus) : undefined;
  let segment:Segment=saved?.segment??(!focus && summary.upset?'angry':'everyone');
  let reason=saved?.reason,history=saved?.history??false;
  let past=saved?.past??(!st.guestSurvey?.month.n&&!!st.guestSurvey?.last.n),issue=saved?.issue;
  m.page=()=>{m.spot.mood={id:selected,reason,segment,history,surveyOpen:totals.open,past,issue};};
  const map=guestMap(s,{paths:r.paths},()=>{});
  const list=h('div',{class:'mc-list'}), info=h('div',{class:'gm-detail mc-info'});
  const audience=h('select',{'aria-label':'Guests to include'},
    h('option',{value:'everyone'},'Everyone on site · '+num(summary.n)),
    h('option',{value:'angry'},'Angry · '+num(summary.upset)),
    h('option',{value:'out'},'Heading home · '+num(summary.leaving)),
    h('option',{value:'visiting'},'Still visiting · '+num(r.groups.filter(g=>!goingHome(g)).reduce((n,g)=>n+people(g),0))));
  audience.value=segment;
  const when=h('select',{'aria-label':'Guest feedback period'},
    h('option',{value:'now'},'Current problems'),h('option',{value:'cost'},'Mood losses this visit'));
  when.value=history?'cost':'now';
  const metric=(value:number,label:string,mood:-1|0|1)=>h('div',{title:label+' guests on site'},face(mood),h('span',null,h('b',null,num(value)),label));
  const key=h('small'), about=h('small',{class:'mc-about'});
  const bar=h('div',{class:'mc-bar','aria-hidden':'true'},[summary.happy,summary.other,summary.upset].map(n=>h('i',{style:'flex:'+n})));
  const row=(a:string,b:string)=>h('div',{class:'gm-line'},h('span',null,a),h('strong',null,b));
  const queues=()=>btn('Check waits',()=>open('queues'),{icon:'map',kind:'main'});
  function remedy(keyId:Problem,spot:number,target:number) {
    const tile=spot>=0&&spot<st.world.path.length?spot:undefined;
    const exhibit=s.d.byId.exhibit(target),building=s.d.byId.building(target);
    if(isNeed(keyId))return btn(theme[keyId]+' map',()=>open('map',tile,keyId),{icon:'map',kind:'main'});
    switch(keyId){
      case 'ticket':return btn('Gate prices',()=>open('gate'),{icon:'ticket'});
      case 'transit':return queues();
      case 'line':case 'price':return btn('Facilities',()=>open('facilities',building?.id),{icon:'house'});
      case 'table':return btn('Plan seating',()=>open('picnic',tile),{icon:'map'});
      case 'litter':return btn('Cleanliness',()=>open('clean',tile),{icon:'trash'});
      case 'care':return btn('Care rounds',()=>{depart('report');app.manageCare(exhibit?.id);},{icon:'paw'});
      case 'danger':return btn('See problems',()=>{depart();app.list('problems');},{icon:'eye'});
      case 'view':return btn('Viewing sides',()=>open('exhibits',exhibit?.id),{icon:'eye'});
      case 'crowd':case 'variety':case 'scenery':return btn('Guest routes',()=>open('reach',exhibit?.id),{icon:'signpost'});
    }
  }
  const period=h('select',{'aria-label':'Exit month'},
    h('option',{value:'now'},'This month'),h('option',{value:'last'},'Last month'));
  period.value=past?'last':'now';
  const losses=h('select',{'aria-label':'Setbacks before leaving'}),answer=h('div',{'aria-live':'polite'});
  function survey(){
    const votes=past?st.guestSurvey?.last:st.guestSurvey?.month;
    const issues=(votes?.issues??[]).slice().sort((a,b)=>b[2]-a[2]||b[3]-a[3]);
    const active=issues.find(i=>i[0]===issue)??issues[0];
    issue=active?.[0];
    losses.hidden=!active;
    if(!active){
      fill(answer,h('p',null,votes?.n?'No setbacks recorded for these exits. Earlier saves begin tracking them when you resume.':'No exits recorded for this month.'));
      return;
    }
    fill(losses,issues.map(([reason,n])=>h('option',{value:reason},PROBLEM[reason]+' · '+num(n))));
    losses.value=active[0];
    const [key,n,unhappy,points,tile,source]=active;
    fill(answer,row('Angry at exit',num(unhappy)+' of '+num(n)+' affected'),
      row('Points lost per affected guest',(points/n).toFixed(1)),
      h('p',null,guidance[key]),
      h('div',{class:'gm-acts'},remedy(key,tile,source)),
      h('small',null,'Guests can have several setbacks and earn points back. Location links use the last recorded example.'));
  }
  period.onchange=()=>{past=period.value==='last';issue=undefined;survey();};
  losses.onchange=()=>{issue=losses.value as Cost;survey();};
  survey();
  const totals=h('details',{class:'gm-detail mc-counts',open:saved?.surveyOpen},
    h('summary',null,'How scores work · Exit surveys'),
    row('On site',average(summary.score)),row('Heading home',average(summary.exit)),
    row('Exits this month',final(st.guestSurvey?.month)),row('Last month',final(st.guestSurvey?.last)),
    row('Reputation survey',average(st.books?Math.round(st.books.mood):null)),
    h('section',{class:'mc-survey'},h('b',null,'Setbacks before leaving'),period,losses,answer),
    h('p',null,'Mood is a score per person. A group can represent several families. Happy starts at 70, angry is below 40.'),
    h('p',null,'The daily survey counts everyone on site once. A final vote at the exit has eight times the weight. Reputation changes gradually. Earlier saves start collecting exit surveys when you resume.'));
  audience.onchange=()=>{segment=audience.value as Segment;reason=undefined;selected=undefined;render();};
  when.onchange=()=>{history=when.value==='cost';reason=undefined;selected=undefined;render();};
  const focusNote=h('small',{class:'mc-note',hidden:true});
  function render():void{
    const report=breakdown(st,segment,history);
    if(direct && selected===direct.id && !reason){
      const prior=direct.visit?.losses?.length;
      if(!report.rows.some(row=>row.groups.includes(direct))){
        if(prior&&!history){history=true;when.value='cost';return render();}
        focusNote.textContent=direct.name+' · '+average(Math.round(direct.mood))+' · No current problem or recorded setback.';
        focusNote.hidden=false;
        selected=undefined;
      }
    }else focusNote.hidden=true;
    const active=report.rows.find(row=>row.key===reason)??report.rows.find(row=>row.groups.some(g=>g.id===selected))??report.rows[0];
    reason=active?.key;
    about.textContent=history?'Gross points lost since recording began. Good experiences can offset these losses.':
      'Severe needs and waits of 6 seconds or more at 1×. For an angry guest with no current problem, the largest recorded setback is shown.';
    key.textContent=num(report.impacted)+' of '+num(report.n)+' people listed · '+average(report.score)+' average. Needs can overlap.';
    const previous=list.scrollTop;
    fill(list,report.rows.map(q=>{
      const value=history?(q.points/q.guests).toFixed(1)+' pts each':num(q.upset)+' angry';
      const name=PROBLEM[q.key];
      return h('button',{'aria-pressed':String(q===active),'aria-label':name,onclick:()=>{
        reason=q.key;selected=undefined;render();
        list.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({preventScroll:true});
      }},h('span',null,h('b',null,name),h('small',null,value)),
        h('strong',null,num(q.guests)),h('i',{style:'width:'+q.guests/Math.max(1,report.n)*100+'%'}));
    }),!active&&h('p',{class:'empty'},history?'No losses recorded for this selection yet.':'No urgent problems for this selection.'));
    list.scrollTop=previous;
    const group=active?.groups.find(g=>g.id===selected)??active?.groups[0];
    selected=group?.id;
    const where=(g:GuestGroup)=>{
      const cost=history&&g.visit?.losses?.find(v=>v[0]===reason);
      return cost?cost[2]:g.visit?.at??-1;
    };
    const points=new Map<number,{g:GuestGroup;size:number}>();
    for(const g of active?.groups??[]){
      const tile=where(g);
      if(tile<0||tile>=st.world.path.length)continue;
      const p=points.get(tile);
      if(!p)points.set(tile,{g,size:people(g)});
      else{p.size+=people(g);if(g.mood<p.g.mood)p.g=g;}
    }
    const spot=group?where(group):-1;
    map.overlay({
      label:'Affected guests. Choose a dot or use the group list. Drag or use the arrow keys to pan.',
      color:()=>'#f2daa1',
      plot:{hide:new Set(),pick:t=>{const p=points.get(t);if(p){selected=p.g.id;render();}},
        title:t=>{const p=points.get(t);return p?plural(p.size,'guest')+' · '+p.g.name:'';}},
      draw(g,x,y){
        g.strokeStyle='#193931';g.lineWidth=3;
        for(const [tile,p] of points){
          g.fillStyle=angry(p.g)?'#ff7963':'#ffcf64';
          g.beginPath();g.arc(x(tile),y(tile),Math.min(18,7+Math.sqrt(p.size)),0,2*Math.PI);g.fill();g.stroke();
        }
      }
    },points.has(spot)?spot:-1);
    if(!active||!group){fill(info,h('p',null,'Select a different group or period to see recorded problems.'));return;}
    const keyId=active.key, job=group.goal.id;
    const cost=group.visit?.losses?.find(r=>r[0]===keyId);
    const currentQueue=keyId==='line'&&group.visit?.line&&st.tick-group.visit.line>=60;
    const target=cost&&(history||!currentQueue)?cost[3]:job;
    const line=group.journey&&st.transport?.find(l=>l.id===group.journey!.line);
    const select=h('select',{'aria-label':'Affected group'},active.groups.map(g=>h('option',{value:g.id},
      g.name+' · '+plural(people(g),'guest')+' · '+average(Math.round(g.mood)))));
    select.value=String(group.id);
    select.onchange=()=>{selected=+select.value;render();info.querySelector('select')?.focus({preventScroll:true});};
    const wait=group.journey?.car===-1?Math.floor((st.tick-group.journey.since)/TICKS_PER_SEC):0;
    const service=isNeed(keyId)?r.service[keyId]:undefined;
    const steps=service?.distance[spot]??FAR;
    const delayed=service&&!history?active.groups.reduce((n,g)=>n+(longWait(g,st.tick)?people(g):0),0):0;
    const advice=()=>{
      if(history||!service)return guidance[keyId];
      if(delayed&&delayed*4>=active.guests)
        return num(delayed)+' of '+num(active.guests)+' here have waited at least 6 s for transit. They can stop for service once back on foot. Check the line first.';
      if(group.journey)return 'This group can stop again after the ride. Check services along the path from the next platform.';
      if(goingHome(group)&&steps>6)return 'Guests heading home look for quick stops within six walking steps. Check the route back to the gate.';
      if(steps<=6)return 'There is a nearby service. Check prices, capacity and queues before building more.';
      return guidance[keyId];
    };
    const urgentQueue=!!delayed&&delayed*4>=active.guests;
    const check=group.visit?.day?.find(q=>q[0]==='need'&&q[3]===keyId);
    const earlier=check?.[5]==='price'?'Price was too high.':check?.[5]==='line'?'The line was full.':'';
    fill(info,h('div',{class:'gm-at'},h('b',null,PROBLEM[keyId]),h('strong',null,plural(active.guests,'guest'))),
      select,h('small',null,goingHome(group)?'Heading home · ':'',guestSignal(group,st.tick)||'No urgent need now'),
      !!service&&row('Closest open door',steps===FAR?'None in reach':plural(steps,'step')),
      !!line&&row(line.name,group.journey!.car<0?num(wait)+' s waiting at 1×':'On board'),
      !!cost&&row('Points lost to this cause',cost[1].toFixed(1)),
      h('p',null,earlier?earlier+' ':'',advice()),
      h('div',{class:'gm-acts'},urgentQueue&&queues(),remedy(keyId,keyId==='table'&&cost?cost[2]:spot,target),!urgentQueue&&line&&group.journey?.car===-1&&btn('Review line',()=>{depart();app.transport(line.id);},{icon:'map'}),
        btn('Find group',()=>{depart();app.show({type:'guest',id:group.id});},{icon:'crosshair'})));
  }
  render();
  return h('div',{class:'mc-panel'},
    h('div',{class:'mc-right'},
      h('section',{class:'gm-detail mc-head'},h('h3',null,'Guest mood'),
        h('div',{class:'mc-summary'},metric(summary.happy,'Happy',1),metric(summary.other,'Mixed',0),metric(summary.upset,'Angry',-1)),bar,
        h('small',null,num(summary.angryOut)+' angry on the way out · '+num(summary.waiting)+' waiting for transit')),
      focusNote,h('div',{class:'mc-filters'},audience,when),key,list,about,totals),
    h('div',{class:'mc-left'},map.el,h('small',null,history?'Last recorded location per group':'Guest positions on paths and platforms',' · Red marks angry groups'),info));
}
