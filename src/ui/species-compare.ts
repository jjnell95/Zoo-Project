/** A temporary field notebook, scoped to one park. No reservations,
 * purchases, overrides to a saved group, or simulation state. */
import { SPECIES, SPECIES_IDS, TERRAIN } from '../content/index.ts';
import type { Sim, SpeciesId, TerrainId } from '../core/types.ts';
import { starterArea, compatible, isCommunity } from '../sim/community.ts';
import { starterGroup } from '../sim/adoption.ts';
import { pinniped } from '../sim/coastal.ts';
import type { App } from './app.ts';
import type { Dialogs } from './dialogs.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { groupWords, researchName, shelterWord } from './catalogue.ts';
import { BIOME, money, plural } from './text.ts';

export function compareProfile(sim: Sim, id: SpeciesId) {
  const a = SPECIES[id], size = starterGroup(a), place = a.salinity === 'salt' ? 'Saltwater' : 'Freshwater';
  const terrain = Object.entries(a.terrain).sort(([,a],[,b])=>b-a).slice(0,3).map(([id,n])=>
    TERRAIN[id as TerrainId].name+' '+Math.round(100*n)+'%').join(' · ');
  const water = pinniped(id) ? 'Saltwater tank or shore' : a.water==='aquatic' ? place+' tank' :
    a.water==='swim' ? place+' pool' : a.water==='drink' ? 'Drinking water' : 'No pool needed';
  const home = a.shelter.map(shelterWord).join(' or ') || 'No building required';
  const usable = sim.canBuy(id);
  return {
    id, size, area: starterArea([id]), biome: BIOME[a.biome], terrain, water, home,
    cost: size*a.cost, feed: size*a.foodCost, group: groupWords(a),
    research: !usable.ok ? usable.reason! : a.research ? researchName(a.research)+' · available' : 'Available',
    unlocked: usable.ok,
  };
}

export class Comparison {
  private ids: SpeciesId[] = [];
  constructor(private app: App, private dialogs: Dialogs) {}
  clear() { this.ids=[]; }
  button(id: SpeciesId) {
    return btn('Compare',()=>this.open(id),{cls:'cq-compare',title:'Compare up to four species'});
  }

  private open(id: SpeciesId) {
    const {app}=this,sim=app.sim(),only=sim.scenario.only;
    const choices=SPECIES_IDS.filter(k=>!only||only.includes(k)).sort((a,b)=>SPECIES[a].name.localeCompare(SPECIES[b].name));
    const add=(k:SpeciesId)=>{if(!this.ids.includes(k)&&this.ids.length<4&&choices.includes(k)) this.ids.push(k);};
    add(id);
    this.dialogs.show('Compare wildlife',close=>{
      const body=h('div',{class:'cp-body'}), hint=h('p',{role:'status'}), actions=h('div',{class:'cp-actions'});
      const remove=(k:SpeciesId)=>{
        this.ids=this.ids.filter(x=>x!==k);
        if(!this.ids.length)close();else draw();
      };
      const card=(k:SpeciesId)=>{
        const view=compareProfile(sim,k), species=SPECIES[k];
        const row=(title:string,value:string)=>h('div',null,h('dt',null,title),h('dd',null,value));
        return h('article',{class:'cp-card'},
          h('header',null,app.portrait('species',k),h('div',null,h('b',null,species.name),h('i',null,species.latin)),
            iconBtn('close','Remove '+species.name,()=>remove(k))),
          h('dl',null,
            row('Starter group',view.size+' · '+plural(view.area,'tile')),
            row('Social needs',view.group),
            row('Group price',money(view.cost)),
            row('Feed per month',money(view.feed)),
            row('Habitat',view.biome),row('Water',view.water),row('Shelter',view.home),
            row('Main terrain',view.terrain),
            row('Research',view.research)),
          btn(view.unlocked?'Design habitat':'Animal facts',()=>{
            close();
            if(view.unlocked)app.habitat(k);else app.book('species',k,true);
          },{kind:'main',icon:view.unlocked?'brush':'book'}));
      };
      const draw=()=>{
        const select=h('select',{'aria-label':'Add species',onchange:()=>{
          if(select.value){add(select.value as SpeciesId);draw();}
        }},h('option',{value:''},'Add a species…'),choices.filter(k=>!this.ids.includes(k)).map(k=>h('option',{value:k},SPECIES[k].name)));
        const full=this.ids.length===4;
        const together=isCommunity(this.ids);
        fill(hint, full&&!this.ids.includes(id)?'Four selected. Remove one to add '+SPECIES[id].name+'.':
          this.ids.length===1?'Choose up to three more species here or return to the catalog.':
          together?'Compatible starter groups · '+plural(starterArea(this.ids),'tile')+' together. Check the habitat preview before building.':
          full?'Habitat plans support up to three species. Check which pairs can share below.':
          'Plan separate exhibits. The pair guide below uses the game’s mixed-habitat rules.');
        fill(actions,!full && select,btn('Clear all',()=>{this.clear();close();}),
          btn('Back to catalog',close,{icon:'left',kind:'main'}));
        const pairs=this.ids.flatMap((a,i)=>this.ids.slice(i+1).map(b=>{
          const safe=compatible(a,b);
          return h('li',{class:safe?'cp-together':''},SPECIES[a].name+' + '+SPECIES[b].name,
            h('b',null,safe?'Can mix':'Keep separate'));
        }));
        body.style.setProperty('--cards',String(this.ids.length));
        fill(body, h('div',{class:'cp-cards'},this.ids.map(card)),
          pairs.length>0 && h('ul',{class:'cp-pairs'},pairs),
          h('small',null,'Areas allow for grown starter groups. Prices exclude construction. Feed estimates use a full month before savings from zookeeper stations. Unlimited funds leave these prices for reference.'));
      };
      draw();
      return h('section',{class:'cp'},actions,hint,body);
    },{cls:'species-compare'});
  }
}
