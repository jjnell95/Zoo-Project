import type { Animal, Sim } from '../core/types.ts';
import { momentOf } from '../core/field-moments.ts';
import { BUILDINGS } from '../content/index.ts';
import { activitiesFor } from '../sim/animal-activities.ts';
import { enjoys } from '../sim/enrichment.ts';
import { grown } from '../sim/animal-memory.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { btn } from './parts.ts';

const lastChoice=new WeakMap<Animal,string>();

// A new calf or an adult birthday can change the choices without a build.
export function activityVersion(s:Sim,a:Animal){
  const ages=s.d.animalsIn(a.exhibit).filter(b=>b.species===a.species).map(b=>grown(s,b)?b.id:-b.id);
  return [s.edits,a.id,a.exhibit,a.escaped,...ages].join();
}

export function toysIn(s:Sim,a:Animal){
  return s.state.buildings.filter(t=>s.d.exhibitAt[t.y*s.state.world.w+t.x]===a.exhibit&&enjoys(a,t));
}

/** In the inspector each toy has its own portrait. In the close-up
 * keep the same options within easy reach in a single compact menu. */
export function activityPicker(app:App,a:Animal,hint?:(message:string)=>void){
  if(a.escaped||!a.exhibit)return null;
  const s=app.sim(),choices=activitiesFor(s,a,true);
  const toys=hint?toysIn(s,a):[];
  if(!choices.length&&!toys.length)return null;
  const menu=h('select',{'aria-label':'Animal activity'},
    choices.map(c=>h('option',{value:c.key},c.label)),
    toys.length?h('optgroup',{label:'Enrichment'},toys.map(t=>{
      const copies=toys.filter(b=>b.def===t.def);
      return h('option',{value:t.id},BUILDINGS[t.def].name+(copies.length>1?' '+(copies.indexOf(t)+1):''));
    })):null);
  // Lead with an animal's signature behaviour when opening the camera.
  const feature=hint&&[momentOf(a.species)?.[0],'breach','observe','flight','climb','walkBed','forage','current_jet']
    .find(k=>choices.some(c=>c.key===k));
  const selected=lastChoice.get(a)??feature;
  if(selected&&[...menu.options].some(q=>q.value===selected))menu.value=selected;
  menu.onchange=()=>{lastChoice.set(a,menu.value);hint?.('');};
  const offer=btn('Invite',()=>{
    const animal=s.d.byId.animal(a.id);
    if(!animal)return;
    const building=Number(menu.value);
    const o=app.run(building?{type:'invite',id:a.id,building}:{type:'animalActivity',id:a.id,key:menu.value},'click');
    if(!o.ok){hint?.(o.reason??'Try again in a moment.');return;}
    if(s.state.planning){
      const message='Open the zoo to watch '+animal.name+'.';
      if(hint)hint(message);else app.toast(message,'info',()=>app.opening());
      return;
    }
    if(hint)hint(app.game.speed()?'':'Press play to watch '+animal.name+'.');
    else app.closeUp(a.id);
  },{kind:'main',icon:'paw',title:'Invite '+a.name+' to an activity'});
  return h('div',{class:'activity-request'},menu,offer);
}
