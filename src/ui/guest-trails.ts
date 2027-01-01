import { itemOf, lockReason } from './catalogue.ts';
import { planServices } from './service-plan.ts';
import { isAdult } from '../sim/animals.ts';
import { SPECIES } from '../content/index.ts';
import { INKS, MAX_TRAILS, MAX_TRAIL_STOPS, sameOrder, TRAIL_INK, TRAIL_TITLE, type Trail, type TrailMarks, type TrailPlan } from '../core/trails.ts';
import { cleanText } from '../core/text.ts';
import { TICKS_PER_SEC, type BuildingId, type GuestNeed } from '../core/types.ts';
import type { Visits } from '../core/visiting.ts';
import { alongTrail, coveragePercent, NEARBY, needs, type VisitorReport } from '../sim/guest-report.ts';
import { closingTime } from '../sim/park-reach.ts';
import { shortestTrail, suggestTrail, traceTrail, trailStop, type TrailStop } from '../sim/trail-planner.ts';
import type { App } from './app.ts';
import { fill, h, type Child } from './dom.ts';
import { guestMap } from './guest-map.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';
import { num, plural } from './text.ts';
import { marker, trailLayer } from './trail-map.ts';
import { trailReport } from './trail-report.ts';
import type { GuestMemory } from './sheet-memory.ts';

const services:Record<GuestNeed,string>={hunger:'Food',thirst:'Drinks',bladder:'Restrooms',energy:'Rest'};
const offers:Record<Visits,string>={regular:'Regular · 38%',featured:'Featured · 78%',quiet:'Quiet · 12%',pause:'Pause sign-ups'};
const markers:Record<TrailMarks,string>={stops:'Numbered stops',paw:'Paw prints',leaf:'Leaves',fin:'Reef fish',none:'No markers'};
const tips='Share of arriving parties who consider this trail. A family picks one walk that fits its day.';
const names=(q:TrailStop)=>q.e?.name??'Missing exhibit';
function select<T extends string>(label:string,choices:Record<T,string>,initial:T,change:(value:T)=>void){
  const input=h('select',{'aria-label':label},(Object.keys(choices) as T[]).map(value=>h('option',{value},choices[value])));
  input.value=initial;
  input.onchange=()=>change(input.value as T);
  return input;
}
function blocked(b:HTMLButtonElement,condition:boolean){
  b.disabled=condition;return b;
}

export function newTrail(trails:Trail[],anchor?:number):TrailPlan{
  let n=1;
  while(trails.some(t=>t.name.toLowerCase()==='discovery trail '+n))n++;
  return {name:'Discovery trail '+n,color:INKS[trails.length%INKS.length],stops:anchor?[anchor]:[],offer:'regular'};
}
export function guestTrails(app:App,depart:()=>void,status:HTMLElement,r:VisitorReport,active:number|undefined,
   choices:(key:GuestNeed)=>BuildingId[],refresh:()=>VisitorReport,m?:GuestMemory){
  const s=app.sim(),st=s.state,all=st.exhibits.map(e=>trailStop(s,e.id));
  const places=new Map(all.map(q=>[q.id,q])),get=(id:number)=>places.get(id)??trailStop(s,id);
  const bySpecies=new Map(all.map(q=>[q.id,[...new Set(s.d.animalsIn(q.id).map(a=>SPECIES[a.species]))]]));
  const themes:Record<string,[string,(q:TrailStop)=>boolean]>={
    near:['Near the gate',()=>true],
    water:['Aquariums',q=>!!q.e?.tank],
    shore:['Water’s edge',q=>bySpecies.get(q.id)?.some(p=>p.water==='swim')??false],
    forest:['Forest walk',q=>bySpecies.get(q.id)?.some(p=>['boreal','rainforest','temperate'].includes(p.biome))??false],
    safari:['Open plains',q=>bySpecies.get(q.id)?.some(p=>['savanna','prairie'].includes(p.biome))??false],
    time:['Prehistoric',q=>bySpecies.get(q.id)?.some(p=>p.group==='prehistoric')??false],
    family:['Young animals',q=>s.d.animalsIn(q.id).some(a=>!isAdult(s,a))]
  };
  const presets=Object.fromEntries(Object.entries(themes).filter(([k,[,match]])=>k==='near'||all.filter(q=>!q.issue&&match(q)).length>=2).map(([key,[name]])=>[key,name]));
  const desk=h('div',{class:'gt-desk gm-detail'}),head=h('div',{class:'gt-head'}),line=h('div',{class:'gt-line'}),
    checks=h('div',{class:'gt-coverage'}),root=h('div',{class:'gt-trails'});
  let map=guestMap(s,r,()=>{});
  const shelf=()=>st.trails??[];
  let stop:number|undefined;
  let saved:Trail|undefined,plan:TrailPlan,mode:'report'|'edit'='edit',previous=false,need:GuestNeed|undefined;
  let theme='near',size=4,filter='',confirm=false;
  function open(t?:Trail,anchor?:number){
    saved=t;plan=t?{name:t.name,offer:t.offer,color:t.color,stops:t.stops.slice(),markers:t.markers??'stops'}:newTrail(shelf(),anchor);
    mode=t?'report':'edit';previous=confirm=false;stop=undefined;need=undefined;filter='';
    draw();
  }
  function save(){
    const result=app.run({type:'trail',id:saved?.id,plan:{...plan,name:cleanText(plan.name,TRAIL_TITLE)}},'click');
    if(!result.ok){status.textContent=result.reason??'Check your stops.';return;}
    const t=shelf().find(t=>t.id===result.created?.[0]);
    open(t);status.textContent=t?.name+' saved. '+(t?.offer==='pause'?'New sign-ups are paused.':'');
  }
  function retire(){
    if(!saved)return;
    const result=app.run({type:'trail',id:saved.id,plan:null},'click');
    if(!result.ok){status.textContent=result.reason??'';return;}
    open(shelf()[0]);status.textContent='Trail retired. Guests with cards can finish their walk.';
  }
  function edit(stops:number[],text='',focus?:number){
    plan.stops=stops;mode='edit';confirm=false;filter='';draw();
    status.textContent=text;
    if(focus!==undefined)desk.querySelector<HTMLElement>('[data-stop="'+focus+'"]')?.scrollIntoView({block:'nearest'});
  }
  function toggle(id:number){
    if(plan.stops.includes(id))return edit(plan.stops.filter(n=>n!==id));
    if(plan.stops.length>=MAX_TRAIL_STOPS){status.textContent='This trail has ten stops. Remove a stop first.';return;}
    edit([...plan.stops,id],'',id);
  }
  function reorder(i:number,j:number){
    const order=plan.stops.slice();
    [order[i],order[j]]=[order[j],order[i]];
    edit(order,'',order[j]);
  }
  function locate(q:TrailStop){if(q.e)map.focus(marker(s,q.e));}
  function tileTitle(t:number){
    const q=places.get(s.d.exhibitAt[t]);
    if(!q)return 'Choose an exhibit';
    return names(q)+' · '+(q.issue??bySpecies.get(q.id)?.map(p=>p.name).join(', '));
  }
  function pick(tile:number){
    const q=places.get(s.d.exhibitAt[tile]);
    if(!q){status.textContent='Choose an exhibit inside its fence.';return;}
    if(mode==='edit'){toggle(q.id);return;}
    status.textContent=tileTitle(tile)+'. Choose Edit to change the trail.';
  }
  function suggest(){
    const anchor=plan.stops[0];
    const selected=suggestTrail(s,all.filter(themes[theme][1]),size,anchor);
    if(selected.length<2){status.textContent='This walk needs two open exhibits with animals and a path from the gate.';return;}
    if(!saved&&plan.name.startsWith('Discovery trail ')&&theme!=='near'&&!shelf().some(t=>t.name===presets[theme]))plan.name=presets[theme];
    edit(selected,plural(selected.length,'stop')+' suggested. Adjust any stop before saving.');
  }
  function routeMenu(){
    const savedPick=h('select',{'aria-label':'Your trails'},
      !saved&&h('option',{value:'0'},'New trail'),
      shelf().map(t=>h('option',{value:t.id},t.name+(t.offer==='pause'?' · Paused':''))));
    savedPick.value=String(saved?.id??0);savedPick.disabled=shelf().length===0;
    savedPick.onchange=()=>open(shelf().find(t=>t.id===Number(savedPick.value)));
    const tab=(label:string,page:typeof mode)=>h('button',{'aria-pressed':String(mode===page),disabled:page==='report'&&!saved,
      onclick:()=>{if(mode===page)return;if(page==='report')open(saved);else{mode=page;draw();}}},icon(page==='edit'?'pencil':'chart'),label);
    fill(head,h('div',{class:'gt-row'},icon('signpost'),savedPick,
      blocked(btn('New',()=>open(),{icon:'plus'}),shelf().length>=MAX_TRAILS)),
      h('div',{class:'gt-switch'},tab('Edit','edit'),tab('Report','report')));
  }
  function routeInfo(rows:TrailStop[],trip:ReturnType<typeof traceTrail>){
    const n=rows.length,steps=Number.isFinite(trip.cost),long=trip.ticks>closingTime(s);
    const hint=mode==='edit'?'Click exhibits to add or remove stops.':'Choose Edit to change this walk.';
    const issue=n<2?'Choose at least 2 exhibits':rows.some(q=>q.issue)?'Sign-ups on hold · Check marked stops':
      long?'Too long for a visit · Shorten this trail':plan.offer==='pause'?'New sign-ups paused':
      n>4||trip.ticks>=700?'Long outing · Allow for breaks':'Ready for guests';
    const time=Math.ceil(trip.ticks/TICKS_PER_SEC);
    fill(line,h('b',{class:n>=2&&!trip.ready?'gt-warn':''},icon(trip.ready?'check':'signpost'),issue),
      steps&&n>0?h('small',{title:'Estimated time at normal speed, including the return to the gate. Guests may take longer to stop for food or a show.'},
        plural(n,'stop'),' · ',plural(trip.walk,'step'),trip.rides?' + '+plural(trip.rides,'ride'):'',' · ~',Math.floor(time/60)?Math.floor(time/60)+'m ':'',time%60+'s'):h('small',null,hint));
    if(n&&rows.every(q=>q.tile>=0))line.append(btn('Walk as guest',()=>{
      if(!app.walkAsGuest(rows))status.textContent='The walkthrough needs a continuous footpath between exhibits.';
    },{icon:'eye'}));
    const tiles=new Set(trip.legs.flatMap(leg=>leg.points));
    if(!n||!tiles.size){need=undefined;fill(checks,h('small',null,'Choose up to ten exhibits. Guests can still break for food, rest and shows.'));return;}
    const service=need,ids=service?choices(service).filter(id=>{
      const item=itemOf('u:'+id);
      return item&&!lockReason(s,item);
    }):[];
    const gap=service&&[...tiles].some(i=>r.service[service].distance[i]>NEARBY);
    fill(checks,h('div',{class:'gt-needs'},needs.map(k=>{
      const near=[...tiles].filter(i=>r.service[k].distance[i]<=NEARBY).length;
      return h('button',{'aria-pressed':String(k===need),title:'Show paths within '+NEARBY+' steps of '+services[k].toLowerCase(),
        onclick:()=>{need=need===k?undefined:k;draw();}},
        services[k],h('b',{class:near<tiles.size?'gt-part':''},near===tiles.size?'All':coveragePercent(near,tiles.size)+'%'));
    })),h('div',{class:'gt-row'},h('small',null,service?'Teal dots are within '+NEARBY+' steps. Orange dots mark gaps.':hint+' Select a service to see gaps.'),
      service&&gap&&ids.length>0&&btn('Plan facilities',()=>facilities([...tiles],service,ids),{icon:'house'})));
  }
  function showTrail(){
    fill(root,head,h('div',{class:'gt-layout'},h('div',{class:'gt-plan'},line,map.el,checks),desk));
  }
  function facilities(points:number[],key:GuestNeed,ids:BuildingId[]){
    const area=alongTrail(r,points),view=guestMap(s,area,()=>{});
    const panel=planServices(app,area,key,ids,view,showTrail,text=>{
      r=refresh();map=guestMap(s,r,()=>{});
      // A facility can change the view line, including a lookout.
      all.forEach((q,i)=>{all[i]=trailStop(s,q.id);places.set(q.id,all[i]);});
      draw();showTrail();status.textContent=text;
    });
    fill(root,h('div',{class:'gm-plan'},h('div',{class:'gm-figure'},
      h('b',null,services[key]+' along '+plan.name),view.el,
      h('small',null,'Orange shows long walks. Yellow marks new coverage. Click sites to leave them out.')),
      panel));
  }
  function chooseStop(){
    const input=h('input',{type:'search',placeholder:'Find animal or exhibit',value:filter,'aria-label':'Find animal or exhibit'});
    const menu=h('select',{'aria-label':'Add exhibit'});
    function results(){
      const term=filter.trim().toLowerCase();
      const matches=all.filter(q=>!plan.stops.includes(q.id)&&[names(q),...bySpecies.get(q.id)!.map(p=>p.name)].some(name=>name.toLowerCase().includes(term)));
      fill(menu,h('option',{value:''},matches.length?'Add exhibit ('+matches.length+')':'No matches'),matches.map(q=>{
        const animals=bySpecies.get(q.id)!.map(p=>p.name).join(', ');
        return h('option',{value:q.id},names(q)+(animals?' · '+animals:'')+(q.issue?' · '+q.issue:''));
      }));
      menu.disabled=!matches.length;
    }
    input.oninput=()=>{filter=input.value;results();};
    input.onkeydown=e=>{if(e.key==='Enter'&&menu.options.length===2){e.preventDefault();toggle(Number(menu.options[1].value));}};
    menu.onchange=()=>{if(menu.value)toggle(Number(menu.value));};
    results();
    return h('div',{class:'gt-row gt-add'},input,menu);
  }
  function stopsList(rows:TrailStop[],trip:ReturnType<typeof traceTrail>){
    if(!rows.length)return h('div',{class:'gt-empty'},icon('flag'),h('b',null,all.length?'Start with a favorite exhibit':'Build two exhibits first'),
      h('small',null,all.length?'Click the map, search for an animal or try a suggested walk.':'A viewing path to each exhibit lets guests follow a trail from the gate.'));
    return h('div',{class:'gt-scroll'},rows.map((q,i)=>{
      const n=i+1,count=trip.legs[i].steps,animals=bySpecies.get(q.id)?.map(p=>p.name).join(', ');
      return h('div',{class:'gt-stop'+(q.issue?' blocked':''),'data-stop':q.id},
        h('button',{disabled:!q.e,onclick:()=>locate(q),title:n+'. '+names(q)+' · '+(animals||q.issue)},
          h('b',null,n),h('span',null,h('strong',null,names(q)),h('small',null,
            q.issue??(Number.isFinite(count)?(count?num(count)+' steps':'Same rail')+' · '+animals:'Check previous stop')))),
        blocked(iconBtn('up','Move stop '+n+' earlier',()=>reorder(i,i-1)),i===0),
        blocked(iconBtn('down','Move stop '+n+' later',()=>reorder(i,i+1)),i===rows.length-1),
        iconBtn('close','Remove stop '+n,()=>toggle(q.id)));
    }));
  }
  function editPage(rows:TrailStop[],trip:ReturnType<typeof traceTrail>){
    const best=shortestTrail(s,rows);
    const saveBtn=btn(saved?'Save changes':'Save trail',save,{kind:'main',icon:'save'});
    const box=h('input',{value:plan.name,maxlength:TRAIL_TITLE,'aria-label':'Trail name',placeholder:'Trail name'});
    const count=h('select',{'aria-label':'Suggested stop count'},Array.from({length:9},(_,i)=>h('option',{value:i+2},plural(i+2,'stop'))));
    count.value=String(size);count.onchange=()=>size=Number(count.value);
    function writable(){
      const name=cleanText(plan.name,TRAIL_TITLE);
      saveBtn.disabled=!name||rows.length<2||!!saved&&sameOrder(saved.stops,plan.stops)&&saved.name===name&&saved.offer===plan.offer&&saved.color===plan.color&&(saved.markers??'stops')===(plan.markers??'stops');
    }
    box.oninput=()=>{plan.name=box.value;writable();};
    writable();
    const colors=h('div',{class:'gt-colors'},INKS.map(color=>h('button',{
      'aria-label':color+' trail color','aria-pressed':String(plan.color===color),style:'--ink:'+TRAIL_INK[color],title:color,
      onclick:()=>{plan.color=color;draw();}},plan.color===color&&icon('check'))));
    const arrangement=saved&&!sameOrder(saved.stops,plan.stops);
    return [
      h('div',{class:'gt-settings'},box,colors),
      h('div',{class:'gt-row gt-options'},
        h('label',{title:tips},'Offer at entrance',select('Offer at entrance',offers,plan.offer,n=>{plan.offer=n;draw();})),
        h('label',{title:'Optional inlays on existing paths. Choose a motif to mark the way to each numbered stop.'},'Path markers',
          select('Path markers',markers,plan.markers??'stops',n=>{plan.markers=n;draw();}))),
      h('div',{class:'gt-suggest'},select('Trail theme',{...presets,near:rows.length?'From stop 1':'Near the gate'},theme,n=>theme=n),
        count,btn('Suggest',suggest,{title:'Replace the stops with a short walk. If possible, begin at your first stop.'})),
      rows.length<MAX_TRAIL_STOPS&&chooseStop(),
      stopsList(rows,trip),
      h('div',{class:'gt-row gt-edit-actions'},
        blocked(btn(best?'Shorten by '+num(trip.cost-best.cost):'Shorten route',()=>{if(best)edit(best.stops);},
          {title:best?'Save '+(trip.cost-best.cost)+' path steps by changing the order.':'No shorter order through the same rails.'}),!best),
        blocked(btn('Reverse',()=>edit(plan.stops.slice().reverse())),rows.length<2),
        blocked(btn('Clear',()=>edit([])),!rows.length)),
      arrangement&&h('small',null,'Changing stops starts a new report. Guests already out keep their cards.'),
      confirm?h('div',{class:'gt-row'},h('b',null,'Retire this trail?'),btn('Retire',retire,{kind:'warn'}),btn('Cancel',()=>{confirm=false;draw();})):
      h('div',{class:'gt-row gt-footer'},saved&&iconBtn('trash','Retire trail',()=>{confirm=true;draw();}),
        btn(saved?'Cancel':'Reset',()=>open(saved)),saveBtn)
    ];
  }
  function draw(){
    status.textContent='';
    const rows=plan.stops.map(get),trip=traceTrail(s,rows);
    const ink=TRAIL_INK[plan.color];
    desk.style.setProperty('--ink',ink);
    routeMenu();routeInfo(rows,trip);
    map.overlay(trailLayer(s,r,rows,trip,ink,pick,tileTitle,need),-1);
    const scroll=desk.querySelector('.gt-scroll')?.scrollTop??0;
    let page:Child;
    if(saved&&mode==='report'){
      const t=saved;
      page=[
        h('div',{class:'gt-row gt-summary',title:tips},h('b',null,icon('ticket'),offers[t.offer]),
          btn('Edit trail',()=>{mode='edit';draw();},{icon:'pencil'}),
          btn(t.offer==='pause'?'Resume':'Pause',()=>{plan.offer=t.offer==='pause'?(t.resume??'regular'):'pause';save();})),
        trailReport(t,rows,st.guests.filter(g=>g.trail?.id===t.id),previous,()=>{previous=!previous;stop=undefined;draw();},q=>{stop=rows.indexOf(q);locate(q);},g=>{
          depart();const ref={type:'guest',id:g.id} as const;
          app.show(ref,undefined,'passport');app.follow(ref);
        },stop,(index,reason,service)=>{
          const q=rows[index];stop=index;
          if(service||reason==='time'||!q.e){
            need=service;draw();
            const at=q.tile>=0?q.tile:q.e?marker(s,q.e):-1;
            if(at>=0)map.focus(at);
            status.textContent=!q.e?'This exhibit has been removed.':q.issue||
              (service&&need?services[service]+' coverage now · Stop '+(index+1):'Current walk · Stop '+(index+1));
            map.el.scrollIntoView({block:'nearest'});
            return;
          }
          depart();
          if(reason==='money')app.book('zoo','overview');
          else app.show({type:'exhibit',id:q.e.id},15,'guests');
        }),
      ];
    }else page=editPage(rows,trip);
    fill(desk,page);
    const list=desk.querySelector('.gt-scroll');
    if(list)list.scrollTop=scroll;
  }
  const was=m?.spot.trail;
  if(m){m.spot.trail=undefined;m.page=()=>{m.spot.trail={id:saved?.id,plan,mode,previous,layer:need,stop};};}
  if(was){
    saved=shelf().find(t=>t.id===was.id);
    plan=was.plan;mode=saved?was.mode:'edit';previous=was.previous;need=was.layer;stop=was.stop;draw();
    const q=stop!==undefined&&plan.stops[stop]?get(plan.stops[stop]):undefined;
    if(q?.e)map.focus(q.tile>=0?q.tile:marker(s,q.e));
  }else if(active&&places.has(active))open(undefined,active);
  else open(shelf().find(t=>t.id===active)??shelf()[0]);
  showTrail();
  return root;
}
