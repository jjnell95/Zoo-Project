import type { AnimalGroup, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { canAdoptFamily, dependents, groupKeys, groupSize, suggestedGroup, validGroup } from '../sim/adoption.ts';
import { youngWord } from '../sim/animal-names.ts';
import { herdWord } from '../sim/suitability.ts';
import { sitter } from './animal-study.ts';
import type { App } from './app.ts';
import { h,fill } from './dom.ts';
import { btn, iconBtn, speciesName } from './parts.ts';
import { icon } from './icons.ts';
import { cap, money, plural } from './text.ts';

export function groupWords(id:SpeciesId,g:AnimalGroup){
  const young=dependents(g),baby=youngWord(id);
  return [g.females&&plural(g.females,'female'),g.males&&plural(g.males,'male'),
    young&&(young===1?'1 '+baby:young+' young')].filter(Boolean).join(' · ');
}

interface Options {
  initial:AnimalGroup;
  change:(g:AnimalGroup)=>void;
  done:()=>void;
  color?:number;
  suitability?:(g:AnimalGroup)=>number;
}

/** All edits are valid adoptions. The suggested group is only a starting
 * point, and leaving fewer than the social minimum is a visible choice. */
export function groupCounts(app:App,id:SpeciesId,opts:Options){
  const sp=SPECIES[id],max=sp.groupMax,kids=canAdoptFamily(id);
  let value=opts.initial;
  const current=h('b'),price=h('span'),advice=h('small');
  const total=h('div',{class:'gc-total','aria-live':'polite'},current,price);
  const range=sp.groupMin===max?String(max):sp.groupMin+' to '+max;
  const legend=h('span',null,max===1?'Solitary':cap(herdWord(id))+' of '+range);
  const done=btn('Done',opts.done,{icon:'check',kind:'main'});
  const title=h('div',{class:'gc-title'},h('div',null,h('b',null,sp.name),legend),done);
  function change(g:AnimalGroup){
    if(!validGroup(id,g))return;
    value=g;
    update();
    opts.change(g);
  }
  const rows=groupKeys.filter((k,i)=>i<2||kids).map((key,i)=>{
    const female=i%2===0,young=i>=2;
    const label=young?(female?'Female ':'Male ')+youngWord(id):female?'Adult female':'Adult male';
    const sex=female?'f':'m';
    const sample=h('button',{class:young?'gc-animal gc-young':'gc-animal','aria-label':'Preview '+label.toLowerCase(),
      title:'Preview '+label.toLowerCase(),onclick:()=>app.study(id,{sex,young,color:opts.color})},
      app.portrait('species',sitter(id,sex,young,opts.color)),icon('eye'));
    const pick=(d:number)=>{
      const next={...value,[key]:value[key]+d};
      // A solitary animal cannot be removed or joined by another adult.
      if(max===1&&d===1)next[female?'males':'females']=0;
      return next;
    };
    const minus=iconBtn('minus','Remove '+label.toLowerCase(),()=>change(pick(-1)));
    const plus=iconBtn('plus','Add '+label.toLowerCase(),()=>change(pick(1)));
    const number=h('b',{'aria-label':label});
    const choose=btn('Select',()=>change(pick(1)));
    const element=h('div',{class:'gc-row'},sample,
      h('span',{class:'gc-label'},icon(female?'female':'male'),label),
      max===1?choose:h('div',{class:'gc-steps'},minus,number,plus));
    return {element,draw(){
      element.classList.toggle('gc-used',!!value[key]);
      number.textContent=String(value[key]);
      minus.disabled=!validGroup(id,pick(-1));
      plus.disabled=!validGroup(id,pick(1));
      if(max===1){
        choose.setAttribute('aria-pressed',String(!!value[key]));
        choose.setAttribute('aria-label','Select '+label.toLowerCase());
        fill(choose,value[key]?icon('check'):null,h('span',null,value[key]?'Selected':'Select'));
      }
    }};
  });
  const buttons=h('div',{class:'gc-presets'},
    max>1&&btn('Starter group',()=>change(suggestedGroup(id))),
    kids&&btn('With young',()=>change(suggestedGroup(id,true)),{icon:'paw'}));
  function update(){
    rows.forEach(r=>r.draw());
    const n=groupSize(value),young=dependents(value),more=sp.groupMin-n;
    current.textContent=n+' '+speciesName(id,n);
    const score=opts.suitability?.(value);
    price.textContent=[score!==undefined&&Math.round(score)+'% suitability',
      !app.sim().state.freeBuild&&money(n*sp.cost)].filter(Boolean).join(' · ');
    advice.classList.toggle('gc-low',more>0);
    advice.textContent=more>0?'Add '+more+' more for the smallest social group.':
      max===1?'Choose one adult for this exhibit.':
      n===max?'This group is full. Remove an animal to make room for another.':
      kids&&(!value.females||young===value.females*sp.litter[1])?'Add an adult female to bring in '+(young?'more ':'')+'young.':
      kids?'Each mother can arrive with '+(sp.litter[1]===1?'one '+youngWord(id):'up to '+sp.litter[1]+' young')+'.':
      'Adopt adults together. Young can be born in the zoo.';
  }
  update();
  return h('div',{class:'gc-editor'},title,h('div',{class:'gc-list'},rows.map(r=>r.element)),total,advice,max>1&&buttons);
}
