import { h, type Child } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';
import { SPECIES } from '../content/index.ts';
import { animalGroups, endangered, isNewArrival, wildlifeSearch } from '../core/wildlife.ts';
import { BIOME, STATUS } from './text.ts';
import type { SpeciesId } from '../core/types.ts';
import type { App } from './app.ts';
import { starterGroup } from '../sim/habitats.ts';

interface Sample {
  name: string;
  picture: ()=>Child;
  hint?: string;
  animal?: SpeciesId;
}

const groups=['All','Land','Marine','Prehistoric','Cryptids','New'] as const;
export const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f'’]/g,'').toLowerCase().replace(/[-_ ]+/g,' ').trim();

export function animalTerms(id:SpeciesId){
  const s=SPECIES[id],fresh=isNewArrival(id);
  return {group:s.group,fresh,terms:normalize([s.name,s.plural,s.latin,BIOME[s.biome],s.range,wildlifeSearch(s),...animalGroups(s),STATUS[s.status],endangered(s)?'endangered':''].join(' '))};
}

/** The native menu is the source of truth, including any species or materials
 * locked by the scenario. Open the same choices alongside the scale model. */
function compare(button:HTMLButtonElement,label:string,menu:HTMLSelectElement,samples:Sample[],wildlife=false) {
  const panel=button.closest<HTMLElement>('.pz-right');
  if(!panel || !samples.length)return;
  const scroller=panel.closest('.modal-body'),scroll=scroller?.scrollTop;
  const selected=menu.selectedIndex;
  const batch=wildlife?9:12;
  let page=Math.floor(Math.max(0,selected)/batch),group=0;
  const query=h('input',{type:'search',placeholder:'Name, biome or region','aria-label':'Search animals',autocomplete:'off'});
  const list=h('div',{class:'sample-grid'});
  const count=h('span',{role:'status'});
  const prev=iconBtn('left','Previous choices',()=>{page--;render();});
  const next=iconBtn('right','Next choices',()=>{page++;render();});
  const nav=h('div',{class:'sample-pages'},prev,count,next);
  const filters=groups.map((word,i)=>{
    const b=btn(word,()=>{group=i;page=0;render();});
    if(word==='New') {
      b.title='New arrivals';
      b.setAttribute('aria-label',b.title);
    }
    return b;
  });
  const index=samples.map(({animal:id},i)=>{
    if(!id)return {i,terms:'',group:'',fresh:false};
    return {i,...animalTerms(id)};
  });
  const back=btn('Back',()=>exit(),{icon:'left'});
  const sheet=h('div',{class:'sample-sheet'+(wildlife?' sample-animals':''),role:'group','aria-label':label+' choices'},
    h('div',{class:'sample-heading'},back,h('b',null,label)),
    wildlife&&[h('div',{class:'sample-search'},icon('search'),query),
      h('div',{class:'sample-tabs',role:'group','aria-label':'Animal group'},filters)],
    list,nav);
  function exit(i?:number){
    sheet.remove();
    button.setAttribute('aria-expanded','false');
    button.focus({preventScroll:true});
    if(i!=null&&selected!==i) {
      menu.selectedIndex=i;menu.dispatchEvent(new Event('change'));
    }
    if(scroller&&scroll!=null)scroller.scrollTop=scroll;
  }
  function render(){
    const words=normalize(query.value).split(' ');
    const hits=index.filter(k=>(!group||(groups[group]==='New'?k.fresh:(groups[group]==='Cryptids'?'cryptid':groups[group].toLowerCase())===k.group))&&words.every(w=>k.terms.includes(w)));
    page=Math.max(0,Math.min(page,Math.ceil(hits.length/batch)-1));
    const start=page*batch,end=Math.min(hits.length,start+batch);
    filters.forEach((el,i)=>el.setAttribute('aria-pressed',String(group===i)));
    list.replaceChildren(...hits.slice(start,end).map(({i})=>{
      const s=samples[i];
      const animal=s.animal&&SPECIES[s.animal];
      return h('button',{class:'sample-tile'+(animal?' sample-'+animal.group:''),title:animal?animal.latin:s.name,
        'aria-pressed':String(i===selected),onclick:()=>exit(i)},
        h('span',{class:'sample-sketch'},s.picture()),
        h('span',{class:'sample-name'},s.name),
        animal&&animal.group==='cryptid'?h('small',null,'Folklore'):s.hint&&h('small',null,s.hint),i===selected&&icon('check','sample-check'));
    }));
    if(!hits.length)list.append(h('p',null,'No matches. Try another name or group.'));
    count.textContent=hits.length>batch?(start+1)+' to '+end+' of '+hits.length:hits.length+(wildlife?' species':' choices');
    prev.disabled=!page;next.disabled=end>=hits.length;
    prev.hidden=next.hidden=hits.length<=batch;
    nav.hidden=!wildlife&&hits.length<=batch;
  }
  query.oninput=()=>{page=0;render();};
  sheet.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();exit();}
    else if(e.key==='Enter'&&e.target===query&&!e.isComposing){
      e.preventDefault();list.querySelector('button')?.click();
    }
  };
  render();
  panel.append(sheet);
  button.setAttribute('aria-expanded','true');
  (wildlife&&matchMedia('(pointer: fine)').matches?query:back).focus({preventScroll:true});
  if(scroller)scroller.scrollTop+=sheet.getBoundingClientRect().top-scroller.getBoundingClientRect().top-10;
}

export function sampleField<T>(label:string,menu:HTMLSelectElement,items:readonly T[],picture:(k:T)=>Child) {
  const options=items.map((k,i)=>{
    const [name,hint]=menu.options[i].text.split(' · ');
    return {name,hint,picture:()=>picture(k)};
  });
  const title='Show '+label.toLowerCase()+' samples';
  const button=h('button',{class:'sample-open','aria-expanded':'false',title,'aria-label':title});
  const show=()=>button.replaceChildren(h('span',{class:'sample-sketch'},options[menu.selectedIndex]?.picture()??icon('minus')),icon('grid','sample-badge'));
  button.onclick=()=>compare(button,label,menu,options);
  menu.addEventListener('change',show);
  show();
  return h('div',{class:'sample-field'},h('span',null,label),h('div',null,button,menu));
}

export function animalPicker(app:App,menu:HTMLSelectElement,ids:SpeciesId[]) {
  const title='Browse animals';
  const button=h('button',{class:'hp-browse',title,'aria-label':title,'aria-expanded':'false'});
  const show=()=>{
    const id=ids[menu.selectedIndex];
    button.replaceChildren(app.portrait('species',id),h('span',null,icon('grid'),'Browse'));
  };
  button.onclick=()=>compare(button,title,menu,ids.map(id=>{
    const s=SPECIES[id];
    return {animal:id,name:s.name,hint:BIOME[s.biome]+' · '+starterGroup(s)+' to start',picture:()=>app.portrait('species',id)};
  }),true);
  menu.addEventListener('change',show);
  show();
  return button;
}
