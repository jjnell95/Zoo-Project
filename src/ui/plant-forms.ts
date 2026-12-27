import { FORMS, type PlantForm } from '../core/plant-forms.ts';
import type { PropId } from '../core/types.ts';
import { PROPS } from '../content/index.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';

const names:Partial<Record<PropId,[string,string,string]>>={
  sea_fan:['Rose fan','Golden fan','Violet fan'],
  brain_coral:['Honey','Salmon','Lime']
};

/** Compare the actual three models, including their silhouette.
 * Keep the buttons when changing size or rotating a plant. */
export function plantForms(app:App,id:PropId,choose:(form?:PlantForm)=>void){
  const group='Choose a form of '+PROPS[id].name;
  const vary='Vary the form of each one';
  const mixed=h('button',{onclick:()=>choose(),title:vary,'aria-label':'Vary form'},icon('scatter'),'Vary');
  const buttons=FORMS.map(i=>{
    const label=names[id]?.[i]??PROPS[id].name+' · Form '+(i+1);
    return h('button',{onclick:()=>choose(i),title:label,'aria-label':label},
      app.portrait('prop',id+':'+i));
  });
  const el=h('div',{class:'plant-forms',role:'group','aria-label':group},
    h('b',null,'Form'),mixed,buttons);
  function select(form?:PlantForm){
    mixed.setAttribute('aria-pressed',String(form===undefined));
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(form===i)));
  }
  return {id,el,select};
}
