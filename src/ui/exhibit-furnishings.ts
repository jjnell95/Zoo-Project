import { livingPlan } from '../sim/natural-design.ts';
import { printCost } from '../sim/blueprint.ts';
import { money } from './text.ts';
import { fitFurnishings } from '../sim/habitat-print.ts';
import { designSpecies } from '../sim/coastal.ts';
import type { BuildingId, SpeciesId, Suitability } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import type { Enclosure } from '../sim/habitat-print.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { furnishings } from '../sim/habitats.ts';
import { likedToys } from '../sim/suitability.ts';
import { sketchLanes } from '../sim/lure-lane.ts';
import { distanceLabel } from './lure-course.ts';
import { sampleField } from './samples.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn } from './parts.ts';
import { icon } from './icons.ts';

const features=({toys,arrangement,paint}:Enclosure)=>({toys,arrangement,paint});
const edits=new WeakMap<Enclosure,{before:ReturnType<typeof features>;key:string;message:string}>();

export function furnishExhibit(app:App,p:Enclosure,layout:()=>Blueprint|undefined,update:()=>void,openCourse:()=>void,scores:()=>Map<SpeciesId,Suitability>) {
  const residents=designSpecies(p);
  const {shelters,toys}=furnishings(app.sim(),residents);
  const installed=()=>layout()?.stands.map(x=>x.def)??[];
  const active=()=>p.toys??installed().filter(id=>toys.includes(id));
  const choices=['auto' as const,...shelters,'none' as const];
  const current=p.shelter===null?'none':p.shelter??'auto';
  const menu=h('select',{'aria-label':'Shelter'},
    choices.map(id=>h('option',{value:id,selected:id===current},id==='auto'?'Automatic':id==='none'?'No shelter':BUILDINGS[id].name)));
  const view=sampleField('Shelter',menu,choices,id=>id==='auto'?icon('brush'):
    id==='none'?icon('minus'):app.portrait('building',id));
  const roofInfo=h('small',{class:'hp-roof-info'});
  const resize=btn('Fit furnishings',()=>{
    const room=fitFurnishings(app.sim(),p);
    if(room){Object.assign(p,room);refresh();}
    else note.textContent='Try another pool position or enlarge the enclosure under Enclosure.';
  },{icon:'wall',title:'Find the least extra space for your choices. Tries up to five more tiles in each direction.'});
  const note=h('small',{class:'hp-toy-note','aria-live':'polite'});
  const natural=h('div',{class:'hp-nature-text'});
  const summary=h('small',{'aria-live':'polite'});
  const key=()=>JSON.stringify(features(p));
  const undo=btn('Undo',()=>{
    const previous=edits.get(p);
    if(previous?.key===key())Object.assign(p,previous.before);
    refresh();
  },{icon:'undo',title:'Restore the previous planting, terrain and equipment'});
  const tryNature=btn('Nature first',()=>{
    const result=livingPlan(app.sim(),p);
    if(!result){
      summary.textContent=p.toys?'No extra activities fit. Auto lets Nature first replace equipment.':
        'No changes found that keep every species as comfortable.';
      return;
    }
    const {design,changes,removed}=result,before=structuredClone(features(p));
    const drawing=layout(),delta=drawing?printCost(result.layout.print)-printCost(drawing):0;
    Object.assign(p,features(design));
    const message=[changes.length?'Added '+changes.join(', '):'',removed.length?'Removed '+removed.join(', '):'',
      delta?money(Math.abs(delta))+(delta>0?' more':' less'):''].filter(Boolean).join(' · ');
    edits.set(p,{before,key:key(),message});
    update();sync();explain();
  },{icon:'tree',title:'Try foraging plants, pasture and bathing spots. Keep the group’s care scores and any equipment you picked.'});
  const grid=h('div',{class:'hp-toy-grid'});
  const auto=btn('Auto',()=>{delete p.toys;refresh();});
  const clear=btn('Clear',()=>{p.toys=[];refresh();});
  const count=h('b');
  const label=h('small');
  const reel=h('div',{class:'lc-action'},btn('Set chase course',openCourse,{icon:'ball'}),label);
  const word=(id:BuildingId)=>residents.filter(q=>likedToys(q.id).includes(id)).map(q=>q.name).join(', ');
  const buttons=toys.map(id=>{
    const d=BUILDINGS[id],mark=icon('check','sample-check');
    const animal=word(id);
    const button=h('button',{class:'sample-tile hp-toy','aria-label':d.name,title:d.blurb+' '+animal,
      onclick:()=>{
        const selected=active();
        p.toys=selected.includes(id)?selected.filter(k=>k!==id):[...selected,id];
        refresh(id);
      }},
      h('span',{class:'sample-sketch'},app.portrait('building',id)),
      h('span',{class:'sample-name'},d.name),mark);
    grid.append(button);
    return {id,button};
  });
  function explain(id?:BuildingId) {
    if(id)fill(note,h('b',null,word(id)+'. '),BUILDINGS[id].blurb);
    else if(!toys.length)fill(note,'No extra items are available for this group.');
    else fill(note,'Choose the items you want in the exhibit. Two different favorites give most animals enough to do.');
  }
  function sync(){
    const selected=active(),plan=layout(),b=plan?.stands.find(q=>q.def==='lure_reel');
    reel.hidden=!b;
    if(plan&&b){
      const paths=sketchLanes(plan,b);
      const d=b.course?paths.valid(b.course)&&b.course:paths.automatic();
      label.textContent=d?distanceLabel(d)+(b.course?'':' · Auto'):'Course blocked';
      label.classList.toggle('warn',!d);
    }
    const id=p.shelter===undefined?installed().find(q=>BUILDINGS[q].shelter):p.shelter;
    const roof=id&&BUILDINGS[id];
    const inPlace=installed().filter(q=>q===id).length;
    const wanted=[...p.shelter?[p.shelter]:[],...p.toys??[]];
    resize.hidden=!!p.drawing||!wanted.some(q=>!installed().includes(q));
    roofInfo.hidden=!roof;
    if(roof){
      const kind=roof.shelter==='reef'?'Underwater':roof.shelter==='great'?'Heated hall':
        roof.shelter==='open'?'Open shade':roof.shelter==='heated'?'Heated':roof.shelter==='nest'?'Nest':'Den';
      fill(roofInfo,h('b',null,kind+' · '+roof.w+' × '+roof.d+' tiles'),
        ' · '+(inPlace?inPlace+' in plan':'Needs space')+' · '+roof.name);
    }
    const previous=edits.get(p);
    if(previous?.key!==key())edits.delete(p);
    tryNature.disabled=!plan||!scores().size;
    undo.hidden=!edits.has(p);
    summary.textContent=edits.get(p)?.message??'Try natural activities in place of automatic equipment.';
    const items=residents.flatMap(({id,name})=>{
      const labels=scores().get(id)?.parts.find(v=>v.key==='enrichment')?.activities;
      return labels?.length?[h('small',null,residents.length>1?h('b',null,name+' · '):null,labels.join(' · '))]:[];
    });
    fill(natural,items);natural.hidden=!items.length;
    count.textContent='Enrichment · '+selected.length;
    auto.setAttribute('aria-pressed',String(!p.toys));
    clear.disabled=!selected.length&&!!p.toys;
    for(const {id,button} of buttons)button.setAttribute('aria-pressed',String(selected.includes(id)));
  }
  function refresh(id?:BuildingId) {edits.delete(p);update();sync();explain(id);}
  menu.onchange=()=>{
    const id=choices[menu.selectedIndex];
    p.shelter=id==='auto'?undefined:id==='none'?null:id;
    refresh();
    if(p.shelter)note.textContent=BUILDINGS[p.shelter].blurb;
    if(id==='none')note.textContent=residents[0].water==='aquatic'?'Underwater refuges are optional. Leave a clear swimming lane to the opening.':'An animal with no shelter can get cold or struggle to hide. Check suitability before building.';
  };
  sync();explain();
  return h('div',{class:'hp-furnish'},shelters.length?view:null,roofInfo,resize,
    h('div',{class:'hp-nature'},h('div',{class:'hp-more hp-toy-actions'},tryNature,undo),summary,natural),
    toys.length?h('div',{class:'hp-friend-head'},count,h('div',{class:'hp-more hp-toy-actions'},auto,clear)):null,reel,grid,note);
}
