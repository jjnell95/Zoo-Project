import { BUILDINGS } from '../content/index.ts';
import { MAX_DELAY, type Booking, type Interval } from '../core/events.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { showProblem } from '../sim/shows.ts';
import { WAGES } from '../sim/staff.ts';
import { calendar, events, spreadTalks, type ParkEvent, type Session } from '../sim/visitor-events.ts';
import type { VisitorReport } from '../sim/guest-report.ts';
import type { App } from './app.ts';
import { itemOf, lockReason } from './catalogue.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { dayDate, money, num, plural } from './text.ts';
import type { GuestMemory } from './sheet-memory.ts';

const title=({talk,home,b}:ParkEvent)=>talk?home?.name??'Feeding talk':b.show?.bill?.title??b.program?.title??'Stadium show';
const day=(n:number)=>Number((n/TICKS_PER_DAY).toFixed(1));
const percent=(t:number)=>100*Math.max(0,Math.min(1,t/TICKS_PER_MONTH))+'%';

/** Calendar and venue controls share one paused snapshot. A move is a
 * proposal until the player applies it, even when several dates change. */
export function guestEvents(app:App,depart:()=>void,status:HTMLElement,report:VisitorReport,focus?:number,m?:GuestMemory){
  const s=app.sim(),st=s.state,now=st.tick;
  const date=(t:number)=>dayDate(st,t,true);
  const was=m?.spot.event;
  let list=events(s),selected=focus??was?.selected??list[0]?.b.id;
  let dates:Booking[]=[],show=was?.show??'all';
  if(m){m.spot.event=undefined;m.page=()=>{m.spot.event={selected,show};};}
  const bars=h('div',{class:'ge-rows'}),detail=h('div',{class:'ge-detail'});
  const summary=h('div',{class:'ge-total','aria-live':'polite'});
  const actions=h('div',{class:'gm-acts ge-actions'});
  const filter=h('select',{'aria-label':'Events to show',onchange:()=>{
    show=filter.value;paint();
  }},[['all','All events'],['talk','Feeding talks'],['show','Marine shows'],['featured','In park guide'],['issues','Needs attention']].map(
    ([value,label])=>h('option',{value},label)));
  filter.value=show;
  const heading=h('div',{class:'ge-row ge-heading'},h('b',null,'Next 30 days'),h('div',null,
    Array.from({length:5},(_,i)=>h('span',null,date(now+6*i*TICKS_PER_DAY)))));
  const venue=(id:'show_stadium'|'encounter')=>{
    const item=itemOf('u:'+id)!;
    if(!item)return null;
    const reason=lockReason(s,item);
    const b=btn(BUILDINGS[id].name,()=>{depart();app.dock(item.cat,item.key);},{icon:'plus',title:reason||'Choose a site'});
    b.disabled=!!reason;return b;
  };
  const changes=h('div',{class:'ge-footer'});
  const compare=btn('Spread talks',()=>{
    dates=spreadTalks(list,now);
    if(!dates.length){
      status.textContent='No dates to move. Check guides, paths and talks already gathering an audience.';return;
    }
    show=filter.value='all';
    selected=dates[0].building;status.textContent='Review the marked dates. No bookings have changed yet.';paint();
  },{icon:'calendar',title:'Preview new dates for overlapping feeding talks. Leave shows and announced talks in place.'});
  function refresh(line:string){
    status.textContent=line;list=events(s);dates=[];paint();
  }
  const cancel=btn('Discard',()=>{dates=[];status.textContent='Kept the original calendar.';paint();},{kind:'quiet'});
  const apply=btn('Apply dates',()=>{
    const r=app.run({type:'eventDates',dates},'click');
    if(!r.ok){status.textContent=r.reason??'Check these dates.';return;}
    refresh('Updated '+plural(dates.length,'start date')+'.');
  },{icon:'check',kind:'main'});
  const candidate=(q:ParkEvent)=>dates.find(d=>d.building===q.b.id)?.next??q.next;
  const label=(q:ParkEvent)=>q.issue||(q.until?'In progress':q.announced?'Gathering':candidate(q)?date(candidate(q)):'On demand');
  const portrait=(q:ParkEvent)=>{
    const id=q.home&&s.d.animalsIn(q.home.id)[0]?.species;
    return id?app.portrait('species',id):app.portrait('building',q.b.def);
  };
  function booking(q:ParkEvent){
    if(q.locked)return h('small',null,q.locked);
    const left=q.earliest-now;
    const steps=new Set([left,...Array.from({length:MAX_DELAY/(TICKS_PER_DAY/2)},(_,i)=>(i+1)*TICKS_PER_DAY/2).filter(n=>n>=left)]);
    const planned=candidate(q);
    if(planned>=q.earliest)steps.add(planned-now);
    const pick=h('select',{'aria-label':'Next event date',onchange:()=>{
      const next=Number(pick.value);
      dates=dates.filter(d=>d.building!==q.b.id);
      if(next!==q.next)dates.push({building:q.b.id,next});
      status.textContent=dates.length?'Review the marked dates, then apply them.':'Kept the original date.';paint();
    }},planned<q.earliest?h('option',{value:planned,selected:true},date(planned)+' · As planned'):null,
    [...steps].sort((a,b)=>a-b).map(d=>h('option',{value:now+d,selected:now+d===planned},
      date(now+d)+' · In '+day(d)+' days')));
    return h('label',{class:'ge-option'},'Next start',pick);
  }
  function staffing(q:ParkEvent){
    if(!q.home||q.door<0)return null;
    const {id,name}=q.home;
    const roster=st.staff.filter(p=>p.role==='educator'&&!p.assigned.includes(id))
      .sort((a,b)=>Number(!!a.assigned.length)-Number(!!b.assigned.length)||
        Math.hypot(a.x-q.b.x,a.y-q.b.y)-Math.hypot(b.x-q.b.x,b.y-q.b.y));
    const intro=q.guide?q.guide.name+' is here.':q.local.length?'Assigned here · '+q.local.map(p=>p.name).join(', '):
      q.guides.length?plural(q.guides.length,'roaming guide'):'No guide covers this exhibit.';
    const menu=h('select',{'aria-label':'Tour guide'},
      roster.map(p=>h('option',{value:p.id},p.name+(p.assigned.length?' · '+p.assigned.length+' assigned':' · Roaming'))),
      h('option',{value:0},'Hire a guide · '+money(WAGES.educator)+'/month'));
    const hint=h('small');
    const act=btn('Assign',()=>{
      const staff=Number(menu.value);
      const r=app.run({type:'staffTalk',building:q.b.id,staff},'click');
      if(!r.ok){status.textContent=r.reason??'Check the exhibit.';return;}
      const who=s.d.byId.staff(staff||r.created?.[0]||0);
      refresh((who?.name??'Tour guide')+' assigned to '+name+'.');
    },{icon:'person'});
    const describe=()=>{
      const guide=roster.find(p=>String(p.id)===menu.value);
      act.querySelector('span')!.textContent=guide?'Assign':'Hire';
      hint.textContent=!guide?'Hire at the station and assign to this exhibit.':
        guide.assigned.length?'Add this exhibit to the guide’s existing route.':'Limit this roaming guide to '+name+'.';
    };
    menu.onchange=describe;describe();
    act.disabled=!!dates.length;
    return h('div',{class:'ge-guide'},h('strong',null,intro),h('div',null,menu,act),hint);
  }
  function panel(q:ParkEvent,clash?:ParkEvent){
    const {b}=q,desk=report.byId.get(b.id),id=b.id;
    const go=()=>{depart();app.show({type:'building',id});};
    const period=q.talk?h('label',{class:'ge-option'},'Repeat',
      h('select',{'aria-label':'Repeat feeding talk',disabled:!!dates.length,onchange:(e:Event)=>{
        const days=Number((e.target as HTMLSelectElement).value) as Interval;
        if(app.run({type:'talkInterval',building:b.id,days},'click').ok)refresh('This talk repeats every '+days+' days.');
      }},[7,14,30].map(v=>h('option',{value:v,selected:v===q.days},'Every '+v+' days')))):
      h('small',null,q.days===undefined?'Automatic shows every ten days.':q.days==='monthly'?'Same day every month. Missed dates resume next month.':q.days?'Performers rest for '+q.days+' days between shows.':'');
    const why=q.talk?'':showProblem(s,b,b.program,true);
    const call=btn('Call audience',()=>{
      if(app.run({type:'callShow',building:id},'click').ok)refresh('Doors open. Resume play to let guests arrive.');
    },{icon:'ticket',title:why||'Start gathering guests now'});
    call.disabled=!!dates.length||!!why;
    const meter=(value:number,name:string)=>h('div',null,h('b',null,num(value)),name);
    return [
      h('div',{class:'ge-title'},portrait(q),h('div',null,h('small',null,q.talk?b.feeding?.deck?'Giraffe browse deck':'Feeding talk':q.home?.name??'Marine show'),
        h('h3',null,title(q)),h('strong',null,label(q)))),
      h('div',{class:'gx-stats'},meter(q.sessions,'Sessions'),meter(b.used,'Attended'),
        meter((desk?.coming??0)+(desk?.waiting??0),'Due'),meter(desk?.using??0,'Seated')),
      clash&&h('div',{class:'ge-warning'},'Overlaps with '+title(clash)+'.'),
      booking(q),period,
      h('label',{class:'ge-feature'},h('input',{type:'checkbox',checked:!!b.inGuide,disabled:!!dates.length,
        onchange:(e:Event)=>{
          const on=(e.target as HTMLInputElement).checked;
          if(app.run({type:'featureEvent',building:id,on},'click').ok)refresh(on?'Added to the park guide. Families can plan a longer walk.':'Guests nearby can still join.');
        }}),h('span',null,h('b',null,'Feature in park guide'),
          h('small',null,'Let families plan ahead from across the zoo.'))),
      q.talk?staffing(q):why&&!q.announced&&!st.planning?h('small',{class:'ge-warning'},why):null,
      h('div',{class:'gm-acts'},btn('Go there',go,{icon:'crosshair'}),
        q.talk?null:btn(b.program?'Edit show':'Create show',()=>{depart();app.editShow(id);},{icon:'pencil'}),
        q.talk||q.announced||st.planning?null:call),
    ];
  }
  function paint(){
    const {month,conflicts,overlaps}=calendar(list,now,dates);
    const before=dates.length?calendar(list,now):undefined;
    const agenda=new Map<ParkEvent,Session[]>();
    for(const slot of month){
      const line=agenda.get(slot.event)??[];line.push(slot);agenda.set(slot.event,line);
    }
    const clash=(q:ParkEvent)=>{
      const first=agenda.get(q)?.find(a=>overlaps.has(a));
      return first&&overlaps.get(first);
    };
    const visible=list.filter(q=>show==='all'||(show==='featured'?q.b.inGuide:show==='issues'?q.issue||clash(q):show===(q.talk?'talk':'show')));
    const chosen=visible.find(q=>q.b.id===selected)??visible[0];
    if(chosen)selected=chosen.b.id;
    const scroll=bars.scrollTop;
    fill(bars,visible.length?visible.map(q=>{
      const name=title(q),changed=candidate(q)!==q.next;
      const row=h('button',{class:'ge-row ge-event'+(q.talk?'':' ge-sea')+(changed?' ge-move':''),
        'aria-pressed':String(chosen===q),'aria-label':name,onclick:()=>{selected=q.b.id;paint();}},
        h('span',{class:'ge-name'},portrait(q),h('span',null,h('b',null,name),h('small',null,
          changed?date(q.next)+' → ':q.b.inGuide?'Featured · ':q.talk?'Talk · ':'Show · ',label(q)))),
        h('span',{class:'ge-track'},(agenda.get(q)??[]).map(slot=>{
          const other=overlaps.get(slot),t=slot.start-now;
          return h('span',{class:'ge-slot'+(other?' ge-busy':''),title:name+' · '+date(slot.start)+(other?' · Overlaps '+title(other):''),
            style:'left:'+percent(t)+';right:'+percent(now+TICKS_PER_MONTH-slot.end)},other?'!':'');
        })));
      return row;
    }):h('div',{class:'ge-empty'},icon('calendar'),h('b',null,list.length?'No events in this view':'Start a program of guest events'),
      h('span',null,list.length?'Select All events to see the calendar.':'Build a feeding talk next to a viewing path or a show stadium near a marine tank.')));
    bars.scrollTop=scroll;
    fill(detail,chosen?panel(chosen,clash(chosen)):h('div',{class:'ge-empty'},app.portrait('building','encounter'),
      h('b',null,'Feeding talks'),h('p',null,'Build beside a path within five walking tiles of a view. Assign a tour guide to lead each talk.'),
      app.portrait('building','show_stadium'),h('b',null,'Marine shows'),h('p',null,'Place a stadium within eight tiles of a tank, choose a cast and rehearse your show.')));
    fill(summary,h('b',null,before&&before.month.length!==month.length?before.month.length+' → ':'',plural(month.length,'session')),
      h('span',null,before?before.conflicts+' → ':'',plural(conflicts,'overlap')));
    compare.disabled=!conflicts||!list.some(q=>q.talk&&!q.issue&&!q.locked);
    fill(actions,dates.length?[cancel,apply]:[compare]);
    fill(changes,dates.length?h('b',null,plural(dates.length,'date')+' to change'):null,actions);
  }
  paint();
  return h('div',{class:'ge-wrap'},
    h('div',{class:'ge-left'},h('div',{class:'ge-top'},filter,summary),
      h('div',{class:'ge-table'},heading,bars),
      h('div',{class:'ge-key'},h('span',null,'Feeding talk'),h('span',null,'Marine show'),h('span',null,'Overlap')),
      changes,h('div',{class:'gm-acts'},venue('encounter'),venue('show_stadium'))),
    detail);
}
