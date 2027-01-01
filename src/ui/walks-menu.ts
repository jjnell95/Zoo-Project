import { SPECIES } from '../content/index.ts';
import { trailStop, shortestTrail } from '../sim/trail-planner.ts';
import { walkLayout } from '../sim/guest-walk.ts';
import { galleryAt } from '../core/gallery.ts';
import { birdWalkAt } from '../core/aviary.ts';
import { MAX_TRAILS, MAX_TRAIL_STOPS, TRAIL_INK } from '../core/trails.ts';
import type { Exhibit } from '../core/types.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { districtMap } from './district-map.ts';
import { passportFor } from './trail-passport.ts';
import { discoverStops } from '../sim/discovery-walk.ts';
import { passportAnimal, passportMap, savePassport } from './passport-map.ts';
import './walks-menu.css';

export function walksMenu(app:App,close:()=>void){
  const s=app.sim(),book=passportFor(s),places=s.state.exhibits;
  const trails=[...s.state.trails??[]].sort((a,b)=>+(b.offer==='featured')-+(a.offer==='featured')||b.id-a.id);
  const base=districtMap(s),ids=places.map(e=>e.id);
  const custom:number[]=[];
  let selected=trails.length?0:-1;
  const count=h('span',{class:'wp-count'});
  const status=h('div',{class:'wp-status',role:'status'});
  const result=h('div',{class:'wp-view'});
  const rail=h('div',{class:'wp-rail'});
  const select=h('select',{'aria-label':'Choose a trail'},trails.map((t,i)=>h('option',{value:i},t.name)));
  const browse=btn('Trails',()=>choose(Math.max(0,last)),{icon:'signpost'});
  const create=btn('Plan a walk',()=>choose(-1),{icon:'plus'});
  let last=0;
  const mapLabel=(e:Exhibit)=>e.gallery?'Aquarium gallery':e.aviary?.raised?'Canopy walk':e.aviary?'Bird walk':'Viewing path';
  const residents=(e:Exhibit)=>s.d.animalsIn(e.id);
  const portrait=(e:Exhibit)=>{
    const a=passportAnimal(s,e);
    return a?app.portrait('species',a.species):icon(e.tank?'wave':'tree');
  };
  const tabs=h('div',{class:'wp-tabs'},trails.length>0&&browse,create);
  const list=h('div',{class:'wp-scroll wp-trails'});
  const options=trails.map((q,i)=>{
    const badge=h('span',{class:'wp-badge'});
    const el=h('button',{class:'wp-trail',style:'--ink-trail:'+TRAIL_INK[q.color],onclick:()=>choose(i)},
      icon(q.markers==='fin'?'wave':q.markers==='leaf'?'tree':'paw'),h('b',null,q.name),badge);
    list.append(el);
    return {el,badge};
  });
  const top=h('div',{class:'wp-top'},tabs,select,count);
  const main=h('div',{class:'wp-body'},rail,result);
  const manage=btn('Manage trails',()=>{close();app.manageGuests('trails');},{icon:'signpost',kind:'quiet'});
  const storage=h('small');
  const root=h('div',{class:'walk-index'},top,main,status,h('div',{class:'wp-foot'},storage,manage));
  select.onchange=()=>choose(+select.value);

  function progress(){
    fill(count,icon('paw'),book.count(ids)+' / '+ids.length+' stamps');
    storage.textContent='Park paused during walks. Stamps stay '+(book.persistent?'in this browser.':'in this session.');
    options.forEach(({badge},i)=>{
      const t=trails[i],seen=book.count(t.stops);
      fill(badge,seen===t.stops.length?icon('check'):seen+'/'+t.stops.length);
      badge.title=seen+' of '+t.stops.length+' stamps';
      select.options[i].textContent=t.name+' · '+seen+'/'+t.stops.length;
    });
    for(const el of root.querySelectorAll<HTMLElement>('[data-mark]')){
      const yes=book.has(+el.dataset.mark!);
      el.classList.toggle('stamped',yes);
      el.querySelector<HTMLElement>('.wp-seal')?.toggleAttribute('hidden',!yes);
    }
  }
  function stamp(id:number){
    const fresh=book.stamp(id);
    if(fresh){progress();updateTicket();if(selected<0&&filter.selectedIndex===3)lookup();}
    return fresh;
  }
  let updateTicket=()=>{};
  function showRoute(){
    status.textContent='';
    updateTicket=()=>{};
    const q=trails[selected],name=q?.name??'My walk',ink=q?TRAIL_INK[q.color]:TRAIL_INK.fern;
    const stops=q?.stops??custom;
    const rows=stops.map(id=>trailStop(s,id));
    const trip=walkLayout(s,rows);
    const map=trip&&passportMap(s,base,trip,ink);
    result.style.setProperty('--ink-trail',ink);
    const summary=h('span',{class:'wp-amount'});
    const heading=h('div',{class:'wp-heading'},h('h3',null,name),summary);
    const board=h('div',{class:'wp-map'});
    const details=h('div',{class:'wp-scroll wp-stops'});
    const open=(i:number)=>{
      if(!trip||!app.walkAsGuest(rows,undefined,stamp,i))status.textContent='Connect these stops with a continuous footpath to start the walk.';
    };
    if(map){
      board.append(map.canvas);
      map.pins.forEach(({x,y},i)=>{
        const title='Start at '+rows[i].e!.name;
        board.append(h('button',{class:'wp-pin','data-mark':stops[i],style:'left:'+x/8.6+'%;top:'+y/7.2+'%',title,'aria-label':title,onclick:()=>open(i)},i+1));
      });
    }else{
      board.append(h('div',{class:'wp-empty'},icon(stops.length?'path':'map'),
        h('b',null,stops.length?'A footpath is missing':'Choose your first stop'),
        h('span',null,stops.length?'Check viewing paths and make sure guests can walk between stops.':'Choose + beside an exhibit or find three new stops nearby. Add up to ten habitats.')));
    }
    rows.forEach(({id,e},i)=>{
      const tile=trip?.path[trip.stops[i].at];
      const type=tile===undefined?'Check access':galleryAt(s,tile)?'Underwater':birdWalkAt(s,tile)?.raised?'Canopy walk':'Viewing path';
      const name=e?.name??'Missing exhibit';
      const visit=h('button',{class:'wp-stop',title:'Start at '+name,onclick:()=>open(i),'data-mark':id,disabled:!trip},
        h('b',{class:'wp-no'},i+1),e?portrait(e):icon('search'),h('span',null,h('b',null,name),h('small',null,type)),
        h('i',{class:'wp-seal',title:'Stamped'},icon('check')));
      const remove=iconBtn('close','Remove '+name,()=>toggle(id));
      details.append(h('div',{class:'wp-row'},visit,!q&&remove));
    });
    const begin=btn('Start walk',()=>open(0),{icon:'play',kind:'main',cls:'walk-route'});
    const resume=btn('Next stamp',()=>open(Math.max(0,stops.findIndex(id=>!book.has(id)))),{icon:'paw'});
    const print=btn('Save passport',async()=>{
      if(!map||!trip)return;
      try{await savePassport(s,name,book,trip,map,ink);}catch{status.textContent='The passport picture could not be saved.';}
    },{icon:'save'});
    begin.disabled=print.disabled=!trip;
    updateTicket=()=>{
      const n=book.count(stops);
      resume.hidden=!trip||!n||n===stops.length||!book.has(stops[0]);
      fill(summary,n===stops.length&&n>0?icon('trophy'):icon('ticket'),
        n===stops.length&&n>0?'Complete':n+' / '+stops.length+' stamps');
    };
    const copy=btn('Copy stops',()=>{custom.splice(0,custom.length,...stops);choose(-1);},{icon:'pencil',title:'Edit a copy of this route'});
    const shorter=btn('Shorten',()=>{
      const better=shortestTrail(s,rows);
      if(!better){status.textContent='These stops are already in the shortest order for a return trip.';return;}
      custom.splice(0,custom.length,...better.stops);showRoute();
    },{icon:'path'});
    shorter.disabled=!trip||stops.length<3;
    const sign=btn('Plan trail',()=>{close();app.planTrail(custom.slice());},{icon:'signpost',title:'Review and name this walk for guests'});
    sign.disabled=!trip||stops.length<2||trails.length>=MAX_TRAILS;
    if(trails.length>=MAX_TRAILS)sign.title='Retire a guest trail to make room.';
    const actions=h('div',{class:'wp-actions'},begin,resume,print,q?copy:[shorter,sign]);
    fill(result,heading,h('div',{class:'wp-route'},board,stops.length>0&&details),actions);
    updateTicket();progress();
  }

  const search=h('input',{type:'search',placeholder:'Find an exhibit or animal','aria-label':'Find an exhibit or animal'});
  const filter=h('select',{'aria-label':'Show exhibits'},
    ['All exhibits','Boardwalks','Aquariums','Missing stamps'].map(label=>h('option',null,label)));
  const directory=h('div',{class:'wp-scroll wp-catalog'});
  const discover=btn('Find new stops',()=>{
    const extra=discoverStops(s,custom,id=>book.has(id));
    if(!extra.length){
      status.textContent=custom.length===MAX_TRAIL_STOPS?'Remove a stop before adding another.':'No more unstamped exhibits within walking distance.';
      return;
    }
    custom.push(...extra);lookup();showRoute();
  },{icon:'binoculars',title:'Add up to three nearby exhibits without stamps'});
  const editor=h('div',{class:'wp-editor'},search,filter,discover,directory);
  const catalog=places.map(e=>({e,key:[e.name,...residents(e).flatMap(a=>[a.name,SPECIES[a.species].name])].join(' ').toLowerCase()}))
    .sort((a,b)=>+!!(b.e.aviary||b.e.gallery)-+!!(a.e.aviary||a.e.gallery)||a.e.name.localeCompare(b.e.name));
  function toggle(id:number){
    const i=custom.indexOf(id);
    if(i>=0)custom.splice(i,1);
    else if(custom.length===MAX_TRAIL_STOPS){status.textContent='Remove a stop before adding another.';return;}
    else custom.push(id);
    for(const el of directory.querySelectorAll<HTMLButtonElement>('[data-add]')){
      if(Number(el.dataset.add)===id)setAction(el,id);
    }
    showRoute();
  }
  function setAction(el:HTMLButtonElement,id:number){
    const has=custom.includes(id),label=(has?'Remove from walk':'Add to walk')+' · '+s.d.byId.exhibit(id)?.name;
    el.title=label;el.setAttribute('aria-label',label);el.setAttribute('aria-pressed',String(has));
    el.replaceChildren(icon(has?'minus':'plus'));
  }
  function lookup(){
    const needle=search.value.trim().toLowerCase();
    const items=catalog.filter(({e,key})=>key.includes(needle)&&[true,!!e.aviary,e.tank,!book.has(e.id)][filter.selectedIndex]);
    fill(directory,items.length?items.map(({e})=>{
      const direct=h('button',{class:'walk-door',title:'Visit '+e.name,'data-mark':e.id,onclick:()=>{
        if(e.gallery||e.aviary){app.enterGallery(e.id);progress();updateTicket();if(filter.selectedIndex===3)lookup();}
        else if(!app.walkAsGuest([trailStop(s,e.id)],undefined,stamp))status.textContent='Add a viewing path to '+e.name+' first.';
      }},portrait(e),h('span',null,h('b',null,e.name),h('small',null,mapLabel(e))),h('i',{class:'wp-seal'},icon('check')));
      const add=iconBtn('plus','Add to walk',()=>toggle(e.id));
      add.dataset.add=String(e.id);setAction(add,e.id);
      return h('div',{class:'wp-row'},direct,add);
    }):h('small',null,'No exhibits match this search.'));
    progress();
  }
  search.oninput=filter.onchange=lookup;
  function choose(index:number){
    selected=index;
    if(index>=0)last=index;
    browse.setAttribute('aria-pressed',String(index>=0));create.setAttribute('aria-pressed',String(index<0));
    select.hidden=index<0;select.selectedIndex=index;
    for(const [i,{el}] of options.entries())el.setAttribute('aria-pressed',String(i===index));
    if(index===-1){rail.replaceChildren(editor);lookup();}
    else if(!rail.contains(list))rail.replaceChildren(list);
    showRoute();
  }
  choose(selected);
  return root;
}
