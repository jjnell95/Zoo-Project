import { SPECIES_IDS, SPECIES } from '../content/index.ts';
import type { Animal, Goal, SpeciesId } from '../core/types.ts';
import { endangered } from '../core/wildlife.ts';
import { isAdult } from '../sim/animals.ts';
import { compatible } from '../sim/community.ts';
import type { App } from './app.ts';
import { h, type Binds } from './dom.ts';
import { icon, type IconId } from './icons.ts';

/** Each animal objective can take the director back to the animals that
 * need attention. Look up the resident again on click as the zoo is live. */
export function goalLink(app:App,g:Goal,b:Binds) {
  const target=()=>{
    const sim=app.sim(),st=sim.state;
    const links=(a:Animal)=>a.exhibit&&!a.escaped&&(!g.species||a.species===g.species);
    if(g.kind==='exhibit_quality'){
      let worst=Infinity,home=0;
      for(const e of st.exhibits)if(e.quality<worst&&sim.d.animalsIn(e.id).length){home=e.id;worst=e.quality;}
      return home?st.animals.filter(a=>a.exhibit===home).sort((x,y)=>x.suitability-y.suitability)[0]:undefined;
    }
    if(g.kind==='births'){
      const parents=st.animals.filter(a=>links(a)&&isAdult(sim,a));
      return parents.find(a=>a.pregnant)||parents.find(a=>a.sex==='f')||parents[0];
    }
    if(g.kind==='animal_happiness')return st.animals.filter(links).sort((x,y)=>x.happiness-y.happiness)[0];
    if(g.kind==='endangered_species')return st.animals.find(a=>links(a)&&endangered(SPECIES[a.species])&&a.suitability<80);
    if(g.kind==='mixed_exhibits')return st.animals.find(a=>links(a)&&a.suitability<80&&sim.d.animalsIn(a.exhibit).some(o=>o.species!==a.species));
  };
  function start(){
    const sim=app.sim(),st=sim.state;
    const pool=[...(st.design?.wishlist??[]),...SPECIES_IDS];
    const open=(id:SpeciesId)=>sim.canBuy(id).ok;
    if(g.kind==='endangered_species'){
      const housed=new Set(st.animals.map(a=>a.species));
      return pool.find(id=>endangered(SPECIES[id])&&!housed.has(id)&&open(id));
    }
    if(g.kind==='mixed_exhibits'){
      return pool.find(id=>open(id)&&SPECIES[id].mixes.some(other=>compatible(id,other)&&open(other)));
    }
    return g.species;
  }
  const care=g.kind==='births'?'family':g.kind==='animal_happiness'?'needs':'habitat';
  const symbol:IconId=care==='family'?'family':care==='needs'?'heart':g.kind==='endangered_species'?'leaf':'paw';
  if(!['births','exhibits','have_species','mixed_exhibits','exhibit_quality','animal_happiness','endangered_species','species_count'].includes(g.kind))return;
  const label=()=>{
    const a=target();
    if(a)return (care==='family'?'Check family':care==='needs'?'See advice':'Check habitat')+' · '+a.name;
    if(g.species&&!app.sim().canBuy(g.species).ok)return 'Check availability';
    return g.kind==='mixed_exhibits'?'Choose exhibit mates':g.kind==='endangered_species'?'Plan for an endangered species':'Design habitat';
  };
  return h('button',{class:'goal-link',onclick:()=>{
    const a=target();
    app.list(null);
    if(a)app.show({type:'animal',id:a.id},9,care);
    else if(g.species&&!app.sim().canBuy(g.species).ok)app.book('species',g.species);
    else{
      const id=start();
      if(!id&&['mixed_exhibits','endangered_species'].includes(g.kind))app.book('research');
      else app.habitat(id);
    }
  }},icon(symbol),b.text(h('span'),label));
}
