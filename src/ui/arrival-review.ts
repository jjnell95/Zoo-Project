import { SPECIES } from '../content/index.ts';
import { colorsFor } from '../core/animal-colors.ts';
import type { Command, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import { plannedNumber, plannedSpecies } from '../sim/adoption.ts';
import { groupForecast } from '../sim/suitability.ts';
import { sitter } from './animal-study.ts';
import type { App } from './app.ts';
import { fill, h } from './dom.ts';
import { icon } from './icons.ts';
import { btn, speciesName } from './parts.ts';
import { money, plural } from './text.ts';

export function awaiting(s:Sim,e:Exhibit){
  const live=s.d.animalsIn(e.id);
  return plannedSpecies(e).filter(id=>!live.some(a=>a.species===id));
}

type Order=Extract<Command,{type:'adoptPlans'}>;
export type Palette=Map<SpeciesId,number>;

/** One line per exhibit. Read the saved plan afresh when the player comes
 * back from editing a family, keeping selections and colour choices. */
export function arrivalReview(app:App,ids:number[],coats:Map<number,Palette>,skip:Set<number>,
  edit:(id:number)=>void,back:()=>void,settled:(animals:number[],homes:number[])=>void){
  const s=app.sim(),list=h('div',{class:'batch-list'});
  const summary=h('div',{class:'batch-total','aria-live':'polite'});
  const note=h('p',{class:'batch-note','aria-live':'polite'});
  let next:Order|undefined;
  const confirm=btn('Adopt selected',()=>{
    if(!next)return;
    const result=app.run(next);
    if(!result.ok||!result.created?.length){refresh();return;}
    const a=s.d.byId.animal(result.created[0])!;
    app.sfx('animal',{species:a.species});
    settled(result.created,next.exhibits.map(e=>e.id));
  },{kind:'main',icon:'paw'});
  const toggle=btn('Clear all',()=>{
    const clear=rows.every(row=>row.box.checked);
    for(const row of rows)row.box.checked=!clear;
    refresh();
  },{kind:'quiet'});
  const rows=ids.flatMap(id=>{
    const e=s.d.byId.exhibit(id);
    if(!e)return [];
    const pending=awaiting(s,e);
    if(!pending.length)return [];
    const colors=coats.get(id);
    const entry={id,colors:Object.fromEntries(pending.filter(sp=>colors?.has(sp)).map(sp=>[sp,colors!.get(sp)!]))};
    const quote=s.preview({type:'adoptPlans',exhibits:[entry]});
    const fits=groupForecast(s,e);
    const box=h('input',{type:'checkbox','aria-label':'Include '+e.name,checked:!skip.has(id),onchange:refresh});
    let n=0,score=100;
    const issues=new Set<string>();
    if(quote.reason)issues.add(quote.reason.replace(e.name+' · ',''));
    const animals=pending.map(sp=>{
      const color=colors?.get(sp),count=plannedNumber(sp,e.groups);
      const fit=fits.get(sp)!;
      score=Math.min(score,fit.score);
      const concern=fit.parts.find(p=>p.key==='space'&&p.advice)??
        fit.parts.filter(p=>p.advice&&p.score<70).sort((a,b)=>a.score-b.score)[0];
      if(concern)issues.add(concern.advice);
      n+=count;
      return count+' '+speciesName(sp,count)+(color!==undefined?' ('+colorsFor(sp)[color]?.name+')':'');
    });
    const first=pending[0],group=e.groups?.[first];
    const picture=sitter(first,group&&!group.males?'f':'m',false,colors?.get(first));
    const button=btn('Edit',()=>edit(id),{icon:'pencil',kind:'quiet'});
    button.setAttribute('aria-label','Edit '+e.name+' arrivals');
    const details=h('div',{class:'batch-details'},h('b',null,e.name),h('span',null,animals.join(' · ')),
      [...issues].map(issue=>h('small',null,issue)));
    const item=h('div',{class:'batch-row'},h('label',{class:'tick'},box,h('i',null,icon('check')),
        app.portrait('species',picture),details),
      h('div',{class:'batch-rating'},h('span',{title:'Lowest suitability among incoming groups',class:'hp-mark hp-'+(score>=85?'fit':score>=70?'fair':'poor')},
        icon('paw'),Math.round(score)+'%'),!s.state.freeBuild&&quote.cost>0&&h('b',null,money(quote.cost))),button);
    list.append(item);
    return [{entry,item,n,issues,box}];
  });
  function refresh(){
    const chosen=rows.filter(q=>q.box.checked);
    for(const {entry,item,box} of rows){
      if(box.checked)skip.delete(entry.id);else skip.add(entry.id);
      item.classList.toggle('batch-later',!box.checked);
    }
    fill(toggle,chosen.length===rows.length?'Clear all':'Select all');
    const count=chosen.reduce((total,q)=>total+q.n,0);
    const request:Order={type:'adoptPlans',exhibits:chosen.map(q=>q.entry)};
    const preview=count?s.preview(request):null;
    const concerns=chosen.filter(q=>q.issues.size).length;
    next=preview?.ok?request:undefined;
    confirm.disabled=!next;
    fill(summary,h('b',null,plural(count,'animal')+' · '+plural(chosen.length,'exhibit')),
      h('span',null,s.state.freeBuild?'Unlimited funds':money(preview?.cost??0)+' of '+money(s.state.money)));
    note.classList.toggle('batch-warning',!!preview&&(!preview.ok||!!concerns));
    fill(note,!preview?'Choose the exhibits to populate.':!preview.ok?preview.reason:
      concerns?'Check the care advice for '+plural(concerns,'selected exhibit')+' before adopting.':
      'Groups already here stay in place. Unchecked exhibits can wait.');
  }
  refresh();
  return h('div',{class:'batch-arrivals'},
    h('div',{class:'batch-head'},h('b',null,'Review arrivals'),toggle),list,
    h('div',{class:'batch-footer'},summary,note,
      h('div',{class:'arr-footer'},btn('Back to groups',back,{icon:'left'}),confirm)));
}
