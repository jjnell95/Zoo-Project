import type { AnimalStudy, SpeciesId } from '../core/types.ts';
import { SPECIES, SPECIES_IDS } from '../content/index.ts';
import { regionalAnimals } from '../content/regions.ts';
import type { ZooDesign } from '../content/zoo-design.ts';
import { starterArea, starterGroup } from '../sim/community.ts';
import type { App } from './app.ts';
import { animalTable } from './animal-study.ts';
import { animalTerms, normalize } from './samples.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn, speciesName } from './parts.ts';
import { BIOME, plural } from './text.ts';

const first:SpeciesId[]=['giraffe','lion','amur_tiger','elephant','zebra','giant_panda','penguin','white_rhino','red_panda'];
const groups=['All','Land','Marine','Prehistoric','Cryptids','New','Planned'] as const;
const sizes=9;

/** The park can carry a list of intended species, but it never spends
 * money or reserves space. The player chooses the actual exhibits. */
export function animalPlan(app:App,design:()=>ZooDesign,set:(ids:SpeciesId[])=>void){
  const rest=SPECIES_IDS.filter(id=>!first.includes(id)).sort((a,b)=>SPECIES[a].name.localeCompare(SPECIES[b].name));
  const index=[...first,...rest].map(id=>({id,...animalTerms(id)}));
  const wanted=()=>design().wishlist??[];
  let suggested:SpeciesId[]=[];
  let group:typeof groups[number]='All',page=0;
  const look:AnimalStudy={species:wanted()[0]??first[0],sex:'f',stage:'family',color:0};
  const boardTitle=h('b'),facts=h('span'),note=h('p');
  const toggle=btn('',()=>{
    const id=look.species,list=wanted();
    const removing=list.includes(id);
    set(removing?list.filter(k=>k!==id):[...list,id]);
    app.sfx(removing?'click':'good');
    show();render();
  });
  const lead=btn('Make first',()=>{
    const id=look.species;
    set([id,...wanted().filter(k=>k!==id)]);
    show();render();toggle.focus({preventScroll:true});
  },{icon:'up'});
  lead.setAttribute('aria-label','Move to first in plan');
  const listen=iconBtn('paw','Hear animal call',()=>app.sfx('animal',{species:look.species,sex:look.sex,young:look.stage==='young'}));
  const ages=(['adult','young','family'] as const).map((stage,i)=>h('button',{onclick:()=>{
    look.stage=stage;look.sex=stage==='adult'?'m':'f';
    show();table.draw();
  }},['Adult','Young','Family'][i]));
  const table=animalTable(app,look,h('div',{class:'zda-ages',role:'group','aria-label':'Animal preview'},ages));
  const preview=h('section',{class:'zda-preview','aria-label':'Selected animal'},
    table.el,h('div',{class:'zda-choice'},h('div',{'aria-live':'polite'},boardTitle,facts),listen,lead,toggle),note);
  const query=h('input',{type:'search',placeholder:'Name, biome or region','aria-label':'Find animals',autocomplete:'off'});
  const grid=h('div',{class:'sample-grid'}),count=h('span',{role:'status'});
  const prev=iconBtn('left','Previous animals',()=>{page--;render();});
  const next=iconBtn('right','More animals',()=>{page++;render();});
  const tabs=groups.map(g=>btn(g,()=>{group=g;page=0;render();}));
  const filters=h('div',{class:'sample-tabs',role:'group','aria-label':'Animal group'},tabs);
  const simple=h('select',{'aria-label':'Animal group'},groups.map(g=>h('option',{value:g},g)));
  simple.onchange=()=>{group=groups[simple.selectedIndex];page=0;render();};
  const controls=h('section',{class:'zda-browser sample-animals'},
    h('div',{class:'zda-find'},h('div',{class:'sample-search'},icon('search'),query),simple),
    filters,grid,h('div',{class:'sample-pages'},prev,count,next));
  function show(){
    const id=look.species,s=SPECIES[id],n=starterGroup(s),list=wanted(),i=list.indexOf(id);
    boardTitle.textContent=s.name;
    facts.textContent=(s.group==='cryptid'?'Folklore · ':'')+BIOME[s.biome]+' · '+n+' '+speciesName(id,n)+' · '+plural(starterArea([id]),'tile');
    table.board.alt=s.name+', '+look.stage;
    ages.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===(look.stage==='adult'?0:look.stage==='young'?1:2))));
    toggle.classList.toggle('btn-main',i<0);
    toggle.classList.toggle('btn-plain',i>=0);
    toggle.title=i<0?'Include this species in your building plan':'Remove this species from the plan';
    fill(toggle,icon(i<0?'plus':'check'),h('span',null,i<0?'Add to plan':'In plan'));
    toggle.setAttribute('aria-pressed',String(i>=0));
    lead.hidden=i<=0;
    note.textContent=list.length?'Build first opens the habitat designer for '+SPECIES[list[0]].name+'. You choose where to build and when to adopt.':
      suggested.length?'Animals from your map’s biomes come first in All. Choose one to start a habitat.':
      'Choose animals to design habitats for. You can change the list before you build.';
  }
  function render(){
    const list=wanted(),words=normalize(query.value).split(' ');
    const hits=(group==='Planned'?list.map(id=>({id,...animalTerms(id)})):index)
      .filter(k=>(group==='All'||group==='Planned'||(group==='New'?k.fresh:k.group===(group==='Cryptids'?'cryptid':group.toLowerCase())))&&words.every(w=>k.terms.includes(w)));
    if(suggested.length&&group==='All'){
      const rank=new Map(suggested.map((id,i)=>[id,i]));
      hits.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
    }
    page=Math.max(0,Math.min(page,Math.ceil(hits.length/sizes)-1));
    const start=page*sizes,end=Math.min(start+sizes,hits.length);
    prev.disabled=!start;next.disabled=end===hits.length;
    count.textContent=hits.length?String(start+1)+'–'+end+' of '+hits.length:'0 matches';
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(groups[i]===group)));
    simple.value=group;
    const caption='Planned'+(list.length?' '+list.length:'');
    tabs.at(-1)!.querySelector('span')!.textContent=caption;
    simple.options[groups.length-1].textContent=caption;
    fill(grid,hits.slice(start,end).map(({id})=>{
      const s=SPECIES[id],rank=list.indexOf(id);
      const b=h('button',{class:'sample-tile sample-'+s.group,'aria-label':s.name,title:s.latin,
        'aria-pressed':String(id===look.species),onclick:()=>{
          look.species=id;show();table.draw();
          for(const el of grid.querySelectorAll('button'))el.setAttribute('aria-pressed',String(b===el));
        }},
        h('span',{class:'sample-sketch'},app.portrait('species',id)),
        h('span',{class:'sample-name'},s.name),h('small',null,s.group==='cryptid'?'Folklore':BIOME[s.biome]),
        rank>=0&&h('b',{class:'sample-check',title:'Number '+(rank+1)+' in plan'},rank+1));
      return b;
    }));
    if(!hits.length)grid.append(h('p',null,group==='Planned'&&!list.length?
      'Use Add to plan to put your animals here.':'No matches. Try another name or group.'));
  }
  query.oninput=()=>{page=0;render();};
  return {preview,controls,refresh(){
    const local=regionalAnimals(design());
    if(local.join()!==suggested.join()){
      suggested=local;
      if(!query.value&&group==='All'){
        look.species=wanted()[0]??local[0]??first[0];page=0;
      }
    }
    show();render();table.draw();
  }};
}
