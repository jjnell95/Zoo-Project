import type { Animal } from '../core/types.ts';
import { colorIndex, colorsFor, coatOfAnimal, offspringColors } from '../core/animal-colors.ts';
import { SPECIES } from '../content/index.ts';
import { waitingFor, raisingYoung, queen } from '../sim/breeding.ts';
import { tooMany } from '../sim/animals.ts';
import { herdFull, noRoom } from '../sim/population.ts';
import { api } from './simapi.ts';
import type { App } from './app.ts';
import { Binds, h, type Child } from './dom.ts';
import { section, btn, refLink } from './parts.ts';
import { sitter } from './animal-study.ts';
import { icon } from './icons.ts';
import { spark } from './chart.ts';
import { boldWord, inbreedingWord } from './text.ts';

const swatch=(color:string)=>{
  const dot=h('i',{class:'kin-swatch'});
  dot.style.backgroundColor=color;
  return dot;
};

function lineage(a:Animal){
  const palette=colorsFor(a.species),coat=coatOfAnimal(a);
  if(!coat)return;
  const alleles=a.colors??[0,0],hidden=alleles.find(i=>palette[i]&&i!==colorIndex(a));
  return section(a.species==='peafowl'?'Plumage':'Coat',
    h('div',{class:'kin-traits'},
      h('b',null,swatch(coat.swatch),coat.name),
      hidden!==undefined&&h('span',null,swatch(palette[hidden].swatch),'Also carries '+palette[hidden].name.toLowerCase())),
    h('p',{class:'dim'},hidden!==undefined?'A baby can inherit either color.':'Passes this color on to every baby.'));
}

function relative(app:App,a:Animal,role?:string){
  const adult=api.isAdult(app.sim(),a),color=coatOfAnimal(a);
  return refLink(app,()=>({type:'animal',id:a.id}),[
    app.portrait('species',sitter(a.species,a.sex,!adult,colorIndex(a))),
    h('span',null,role&&h('small',null,role),h('b',null,a.name),color&&h('small',null,swatch(color.swatch),color.name)),
    icon(a.sex==='m'?'male':'female')
  ],'kin-relative');
}

function offspring(app:App,a:Animal,p:Animal){
  const r=api.pairInbreeding(app.sim(),a,p),palette=colorsFor(a.species);
  const odds=[...offspringColors(a,p)].sort((x,y)=>y[1]-x[1]);
  const related=!r?'No known relation':r<.06?'Distant relatives':'Close relatives';
  return h('div',{class:'kin-estimate'},
    h('strong',{class:r>=.06?'kin-warning':''},r>=.06?icon('alert'):null,related),
    r>=.06?h('p',null,'Babies may have poorer health. Consider an unrelated partner.'):null,
    odds.length?h('div',{class:'kin-chances'},
      h('b',null,a.species==='peafowl'?'Possible plumage':'Possible coats'),
      odds.map(([i,v])=>h('span',null,swatch(palette[i].swatch),palette[i].name,h('b',null,v+'%')))):null);
}

/** A plan applies to both animals. The readiness line follows the same
 * state as the monthly breeding check, independently of the selection. */
function breeding(app:App,b:Binds,get:()=>Animal){
  const sim=app.sim(),a=get();
  let choice=0,expanded=false;
  const group=()=>sim.d.animalsIn(get().exhibit).filter(p=>p.species===a.species);
  const adults=()=>group().filter(p=>p.sex!==a.sex&&api.isAdult(sim,p)&&!p.escaped&&p.breedWith===undefined);
  const mate=()=>get().breedWith?sim.d.byId.animal(get().breedWith!):undefined;
  const set=(partner:number|'pause'|'auto')=>{
    const result=app.run({type:'breeding',id:a.id,partner},'click');
    if(result.ok){expanded=false;choice=0;}
  };
  const check=(q:Animal,herd:Animal[])=>{
    const why=waitingFor(sim,q);
    if(why)return q.name+' · '+why;
    if(q.sex==='f'&&raisingYoung(sim,q,herd))return q.name+' is raising young.';
    return '';
  };
  const room=()=>!herdFull(sim,get().exhibit,a.species)?'':noRoom(sim,get().exhibit,a.species)==='full'?
    'This herd is at the size you set, so it has no young for now.':
    'A full litter could take this herd past the size you set, so it waits for more room.';
  const condition=()=>{
    const q=get(),p=mate(),herd=group();
    if(q.breedWith===0)return q.pregnant?'Already expecting. The pause applies to future litters.':'No new pregnancies while paused.';
    if(p&&p.exhibit!==q.exhibit)return 'Bring the pair into the same exhibit.';
    const reason=check(q,herd)||(p?check(p,herd):'');
    if(reason)return reason;
    if(room())return room();
    if(herd.length>=tooMany(SPECIES[a.species]))return 'Too many of this species in one exhibit.';
    if(!p&&!adults().some(other=>!check(other,herd)))return 'Needs an available adult partner in this exhibit.';
    return 'Ready for the monthly breeding check.';
  };
  const opts=()=>[get().breedWith,api.isAdult(sim,get()),get().exhibit,mate()?.name,
    ...(expanded?adults().map(p=>p.id+p.name):[]),expanded,choice].join('|');
  const actions=b.swap(h('div',{class:'kin-control'}),opts,inner=>{
    const q=get(),p=mate(),paused=q.breedWith===0;
    const status=h('div',{class:'kin-mode'},icon('paw'),p?'Exclusive pair':paused?'Paused':'Automatic');
    const resume=btn(p?'Unpair':'Resume breeding',()=>set('auto'));
    const pause=btn(p?'Pause both':'Pause breeding',()=>set('pause'));
    const more=btn(expanded?'Cancel':'Choose partner',()=>{expanded=!expanded;},{kind:expanded?undefined:'main'});
    const details:Child[]=[status,p&&relative(app,p,'Partner'),inner.text(h('p',{class:'kin-health'}),condition)];
    if(q.species==='mole_rat')details.push(inner.text(h('small'),()=>{
      const lead=queen(sim,q.exhibit);
      return (lead?'Colony queen · '+lead.name+'. ':'')+'Only one female breeds. Select an exclusive pair to choose the queen.';
    }));
    if(paused)return [...details,resume];
    if(p)return [...details,offspring(app,q,p),h('div',{class:'kin-actions'},resume,pause),h('small',null,'Unpair returns both animals to automatic breeding.')];
    if(expanded) {
      const list=adults().sort((x,y)=>api.pairInbreeding(sim,q,x)-api.pairInbreeding(sim,q,y)||x.name.localeCompare(y.name));
      const selected=list.find(r=>r.id===choice)??list[0];
      if(!selected)return [...details,h('p',null,'No other available adults. Move a partner here or resume breeding in their Family tab.'),more];
      const select=h('select',{'aria-label':'Breeding partner'},list.map(v=>h('option',{value:v.id,selected:v.id===selected.id},v.name)));
      select.onchange=()=>{choice=Number(select.value);};
      const confirm=btn('Pair',()=>set(selected.id),{kind:'main',icon:'check'});
      return [h('b',null,'Choose a partner'),select,relative(app,selected),offspring(app,q,selected),
        inner.text(h('p',{class:'kin-health'}),()=>check(q,group())||check(selected,group())||room()||'Both animals will breed only with each other.'),
        h('div',{class:'kin-actions'},more,confirm)];
    }
    return [...details,api.isAdult(sim,q)&&!q.escaped&&more,pause];
  });
  return section('Breeding',actions);
}

export function familyPanel(app:App,b:Binds,get:()=>Animal){
  const sim=app.sim(),a=get();
  const kids=()=>sim.state.animals.filter(k=>k.sire===a.id||k.dam===a.id);
  const family=b.swap(h('div',{class:'kin-tree'}),()=>[
    ...[a.sire,a.dam].map(i=>sim.d.byId.animal(i)?.name),
    ...kids().map(q=>q.id+q.name+api.isAdult(sim,q)),api.isAdult(sim,get()),a.name
  ].join('|'),()=>{
    const parent=(id:number,role:string)=>{
      const p=id&&sim.d.byId.animal(id);
      return p?relative(app,p,role):h('div',{class:'kv'},h('span',null,role),h('b',null,id?'No longer here':'Came from another zoo'));
    };
    const children=kids();
    return [a.adoptedYoung&&h('p',{class:'note'},'Adopted with '+(a.sire?'both parents':'mother')+'.'),
      parent(a.dam,'Mother'),parent(a.sire,'Father'),
      (a.sire||a.dam)?h('p',{class:'note'},inbreedingWord(a.inbreeding)+'.'):null,
      section('Babies',children.length?h('div',{class:'kin-kids'},children.map(p=>relative(app,p))):
        h('p',{class:'dim'},api.isAdult(sim,get())?'None yet. A happy pair may have some.':get().name+' is still growing up.'))];
  });
  return [family,breeding(app,b,get),lineage(a),
    section('Character',h('p',null,boldWord(a.bold)+'.')),
    b.swap(h('div'),()=>get().welfareLog.join(),()=>get().welfareLog.length>1?
      section('Happiness, month by month',spark(get().welfareLog)):null)];
}
