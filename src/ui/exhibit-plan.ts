import { arrivalReview, awaiting, type Palette } from './arrival-review.ts';
import { homeSpecies, pinniped } from '../sim/coastal.ts';
import type { AnimalGroup, SpeciesId, Suitability } from '../core/types.ts';
import { colorsFor, colorIndex } from '../core/animal-colors.ts';
import { sitter } from './animal-study.ts';
import { api } from './simapi.ts';
import { SPECIES, TERRAIN } from '../content/index.ts';
import type { Enclosure } from '../sim/habitat-print.ts';
import { canAdoptFamily, dependents, familySize, groupKeys, plannedNumber, plannedSpecies, suggestedGroup } from '../sim/adoption.ts';
import { groupCounts, groupWords } from './group-counts.ts';
import { youngWord } from '../sim/animal-names.ts';
import { MAX_GROUPS, compatible, plannedArrival, starterArea, starterGroup } from '../sim/community.ts';
import { sharedFences } from '../sim/habitats.ts';
import { groupForecast } from '../sim/suitability.ts';
import type { App } from './app.ts';
import { h,fill } from './dom.ts';
import { btn,iconBtn,speciesName } from './parts.ts';
import { icon } from './icons.ts';
import { BIOME,money,plural } from './text.ts';

const tone=(v:number)=>v>=85?'fit':v>=70?'fair':'poor';
export const markOf=(v:number)=>h('b',{class:'hp-mark hp-'+tone(v)},icon('paw'),Math.round(v)+'%');
const names=(id:SpeciesId,n=plannedNumber(id))=>n+' '+speciesName(id,n);

export function groupPlan(app:App,p:Enclosure,change:(neighbors:SpeciesId[])=>void,refresh:()=>void,edit:()=>void){
  const s=app.sim(),sp=homeSpecies(p.species,!p.shore);
  const planned=s.state.design?.wishlist??[];
  const others=p.neighbors??[],members=[p.species,...others];
  const matches=sp.mixes.filter(id=>members.every(one=>compatible(one,id))&&s.canBuy(id).ok&&
    (!p.shore||pinniped(id))&&sharedFences(s,sp,[...others,id].map(v=>homeSpecies(v,!p.shore))).length)
    .sort((a,b)=>Number(planned.includes(b))-Number(planned.includes(a))||
      Number(SPECIES[b].biome===sp.biome)-Number(SPECIES[a].biome===sp.biome)||SPECIES[a].name.localeCompare(SPECIES[b].name));
  const chosen=others.map(id=>{
    const remove=iconBtn('close','Remove '+SPECIES[id].name,()=>change(others.filter(q=>q!==id)));
    return h('div',{class:'hp-member'},app.portrait('species',id),h('b',null,names(id,plannedNumber(id,p.groups))),remove);
  });
  const info=h('div',{class:'hp-intro'},h('b',null,BIOME[sp.biome]),' · ',sp.range,h('p',null,sp.designNote));
  const strip=h('div',{class:'hp-mates'});
  const prev=iconBtn('left','Previous companions',()=>{page--;show();});
  const next=iconBtn('right','Next companions',()=>{page++;show();});
  const count=h('small');
  const pages=h('div',{class:'hp-more'},prev,count,next);
  let page=0;
  const batch=6;
  function show(){
    prev.disabled=page===0;next.disabled=(page+1)*batch>=matches.length;
    count.textContent=String(page+1)+' / '+Math.ceil(matches.length/batch);
    fill(strip,matches.slice(page*batch,page*batch+batch).map(id=>{
      const d=SPECIES[id],n=starterGroup(d),label='Add '+d.name;
      const extra=starterArea([...members,id],p.groups)-starterArea(members,p.groups);
      return h('button',{class:'sample-tile hp-friend','aria-label':label,
        title:label+' · '+names(id)+' · '+plural(extra,'extra tile'),onclick:()=>change([...others,id])},
        h('span',{class:'sample-sketch'},app.portrait('species',id)),
        h('span',{class:'sample-name'},d.name),
        h('small',null,n+' to start · +'+extra+' tiles'),icon('plus','sample-check'));
    }));
  }
  const full=members.length>=MAX_GROUPS;
  if(!full)show();
  const head=h('div',{class:'hp-friend-head'},h('b',null,others.length?'Sharing this exhibit':'Compatible companions'),
    full||!matches.length?null:matches.length>batch?pages:h('small',null,'Optional'));
  const raising=members.some(id=>p.groups?.[id]?dependents(p.groups[id]!)>0:p.family&&canAdoptFamily(id));
  const summary=h('div',{class:'hp-sum'},h('span',null,plural(members.reduce((sum,id)=>sum+plannedNumber(id,p.groups),0),'animal')),
    h('span',null,plural(starterArea(members,p.groups),'tile')+(raising?' at maturity':' needed')),
    !s.state.freeBuild&&h('span',null,money(members.reduce((sum,id)=>sum+plannedNumber(id,p.groups)*SPECIES[id].cost,0))+' to adopt'));
  const eligible=members.filter(canAdoptFamily);
  const include=h('input',{type:'checkbox','aria-label':'Include young',checked:!!p.family,
    onchange:()=>{p.family=include.checked;refresh();}});
  const label=eligible.length===1?familySize(eligible[0],starterGroup(SPECIES[eligible[0]])):
    eligible.map(youngWord).join(' · ');
  const families=eligible.length>0&&h('label',{class:'tick hp-family'},include,h('i',null,icon('check')),
    h('span',null,h('b',null,'Include young'),h('small',null,label)));
  const choice=p.groups?.[p.species];
  const setup=h('div',{class:'gc-choice'},btn('Edit group',edit,{icon:'paw',title:'Choose adult and young animals for each species'}),
    p.groups?h('span',null,groupWords(p.species,choice??suggestedGroup(p.species,p.family))):families);
  return [info,setup,head,chosen.length>0&&h('div',{class:'hp-members'},chosen),
    full?h('small',null,'Three species selected. Remove one to compare other groups.'):
      matches.length?strip:h('small',null,others.length?'No other groups match all the animals in this plan.':
        'No compatible companions are available in this zoo. Plan this exhibit for '+speciesName(p.species,2)+' only.'),
    (!matches.length||full)&&h('div',{class:'hp-fact'},sp.fact),summary];
}

/** Compare each species using the same weighted checks as the live exhibit.
 * No projected running-cost or guest information goes into these ratings. */
export function careBreakdown(app:App,fits:Map<SpeciesId,Suitability>,tank:boolean){
  const body=h('div',{class:'hp-care'});
  const ids=[...fits.keys()].sort((a,b)=>fits.get(a)!.score-fits.get(b)!.score);
  const switches=ids.map(id=>h('button',{title:SPECIES[id].name,onclick:()=>show(id)},
    app.portrait('species',id),h('span',null,SPECIES[id].name),markOf(fits.get(id)!.score)));
  function show(id:SpeciesId){
    const fit=fits.get(id)!;
    switches.forEach((b,i)=>b.setAttribute('aria-pressed',String(ids[i]===id)));
    const parts=[...fit.parts].sort((a,b)=>a.score-b.score);
    const tip=parts.find(p=>p.advice);
    const rows=parts.map(p=>{
      const bar=h('span',{class:'hp-gauge'},h('i',{class:'hp-'+tone(p.score),style:'width:'+Math.round(p.score)+'%'}));
      return h('div',{class:'hp-score',title:p.advice},h('span',null,p.label),bar,h('b',null,Math.round(p.score)+'%'));
    });
    const soils=Object.entries(homeSpecies(id,tank).terrain).map(([key,qty])=>{
      const ground=TERRAIN[key as keyof typeof TERRAIN];
      return h('span',null,app.portrait('terrain',key),ground.name+' '+Math.round(qty*100)+'%');
    });
    const natural=parts.find(v=>v.key==='enrichment')?.activities;
    fill(body,h('div',{class:'hp-score-list'},rows),tip&&h('p',null,tip.advice),
      natural?.length?h('div',{class:'hp-nature-text'},h('small',null,h('b',null,'Natural enrichment · '),natural.join(' · '))):null,
      h('b',null,'Preferred ground'),h('div',{class:'hp-soil'},soils),
      h('small',null,'Estimated for all planned animals together, with clean water in the current season.'));
  }
  if(!ids.length)return h('small',null,'Finish the enclosure to estimate suitability.');
  show(ids[0]);return [h('div',{class:'hp-care-tabs'},switches),body];
}

export function arrivals(app:App,id:number,close:()=>void,ids?:number[],reviewFirst=false):HTMLElement{
  const s=app.sim(),e=s.d.byId.exhibit(id);
  if(!e)return h('p',null,'This exhibit no longer exists.');
  const walk=ids?.length?ids:[id];
  if(!reviewFirst&&walk.length===1&&plannedSpecies(e).length<2)return oneArrival(app,id,close,new Map());
  const sheet=h('div',{class:'rw-arrivals'}),body=h('div'),title=h('b');
  const menu=h('select',{'aria-label':'Choose exhibit to populate'});
  const coats=new Map<number,Palette>(),skip=new Set<number>();
  for(const q of walk)coats.set(q,new Map());
  let i=Math.max(0,walk.indexOf(id));
  const review=btn('Review arrivals',()=>{
    fill(sheet,arrivalReview(app,walk,coats,skip,q=>pick(walk.indexOf(q)),()=>pick(i),(animals,homes)=>{
      const success=h('div',{class:'batch-success'},icon('check'),
        h('b',null,plural(animals.length,'animal')+' arrived in '+plural(homes.length,'exhibit')),
        btn('Name arrivals',()=>app.nameAnimals(animals),{icon:'pencil',kind:'quiet'}));
      pick(walk.indexOf(homes[0]));
      sheet.prepend(success);
    }));
  },{icon:'paw'});
  function report(){
    let waiting=0,groups=0;
    const options=walk.map((id,k)=>{
      const e=s.d.byId.exhibit(id)!;
      const missing=awaiting(s,e);
      if(missing.length)waiting++;
      groups+=missing.length;
      return h('option',{value:k,selected:i===k},(missing.length?'':'✓ ')+e.name);
    });
    fill(menu,options);
    title.textContent=waiting?(walk.length>1?plural(waiting,'exhibit')+' awaiting animals':plural(groups,'group')+' to arrive'):'All groups have arrived';
    review.hidden=!waiting;
  }
  function pick(n:number){
    i=(n+walk.length)%walk.length;
    const current=walk[i];
    fill(body,oneArrival(app,current,close,coats.get(current)!,report));
    report();
    fill(sheet,h('header',null,title,review),
      walk.length>1&&h('div',{class:'arr-walk-choose'},iconBtn('left','Previous exhibit',()=>pick(i-1)),menu,iconBtn('right','Next exhibit',()=>pick(i+1))),body);
  }
  pick(i);
  if(reviewFirst&&!review.hidden)review.click();
  return sheet;
}

function oneArrival(app:App,id:number,close:()=>void,colors:Palette,notify?:()=>void):HTMLElement{
  const s=app.sim(),sheet=h('div',{class:'arrivals'});
  const ex=s.d.byId.exhibit(id);
  const planned=ex?plannedSpecies(ex):[];
  if(!ex||!planned.length)return h('p',null,'This exhibit has no group plan.');
  function remember(species:SpeciesId,composition:AnimalGroup){
    const r=s.apply({type:'planGroup',exhibit:id,species,composition});
    if(!r.ok)app.toast(r.reason??'Check this group.','bad');
    show();
  }
  let latest:number[]=[];
  const done=btn('View exhibit',()=>{close();app.show({type:'exhibit',id});},{kind:'main',icon:'check'});
  const name=btn('Name arrivals',()=>{app.nameAnimals(latest);},{icon:'pencil'});
  function show(){
    notify?.();
    const e=s.d.byId.exhibit(id)!;
    const fits=groupForecast(s,e);
    const rows=planned.map(species=>{
      const g=e.groups?.[species],family=g?dependents(g)>0:!!e.family&&canAdoptFamily(species);
      const starter=suggestedGroup(species,family);
      const simple=!g||groupKeys.every(k=>g[k]===starter[k]);
      const sp=SPECIES[species],{cmd,number,cost,count,reason}=plannedArrival(s,e,species,family,g);
      const fit=fits.get(species)!;
      const space=fit.parts.find(p=>p.key==='space')?.advice;
      const include=h('input',{type:'checkbox','aria-label':'Include young for '+sp.name,checked:family,
        onchange:()=>remember(species,suggestedGroup(species,include.checked))});
      const adopt=btn('Adopt '+number,()=>{
        if(!cmd)return;
        const result=app.run(cmd.type==='buyAnimal'?{...cmd,color:colors.get(species)}:cmd);
        if(result.ok){
          app.sfx('animal',{species});
          latest=result.created??[];
        }
        show();
      },{kind:'main'});
      adopt.setAttribute('aria-label','Adopt '+names(species,number));
      adopt.disabled=!cmd;
      const resident=count?s.d.animalsIn(id).find(a=>a.species===species):undefined;
      const palette=colorsFor(species),color=resident?colorIndex(resident):colors.get(species);
      const sex=g?(family?g.youngFemales:g.females)?'f':'m':family?'f':'m';
      const sample=resident?sitter(species,resident.sex,!api.isAdult(s,resident),color):sitter(species,sex,family,color);
      const edit=h('button',{class:'arr-color','aria-label':'Edit group for '+sp.name,onclick:()=>{
        let choice=g??starter;
        fill(sheet,groupCounts(app,species,{initial:choice,color,
          suitability:v=>groupForecast(s,{...e,groups:{...e.groups,[species]:v}}).get(species)!.score,
          change:v=>{choice=v;},done:()=>remember(species,choice)}));
      }},'Edit group',icon('right'));
      const preview=h('button',{class:'arr-picture','aria-label':'Preview '+sp.name,
        title:palette.length&&!count?'Choose a color':'Preview '+sp.name,onclick:()=>app.study(species,{
          color,group:number,family:family&&!resident,sex:resident?.sex??sex,young:resident&&!api.isAdult(s,resident),
          choose:count?undefined:v=>{if(v===undefined)colors.delete(species);else colors.set(species,v);show();}
        })},app.portrait('species',sample),icon('eye'));
      return h('div',{class:'arr-group'},preview,
        h('div',{class:'arr-detail'},h('b',null,sp.name),
          count?h('span',null,icon('check'),count+' living here'):
            h('span',null,g?groupWords(species,g):family?familySize(species,number):names(species),s.state.freeBuild?'':' · '+money(cost??sp.cost*number)),
          !count&&simple&&canAdoptFamily(species)&&h('label',{class:'tick arr-young'},include,h('i',null,icon('check')),h('span',null,'Include young')),
          !count&&h('div',{class:'arr-options'},edit,palette.length>0&&h('button',{class:'arr-color',onclick:()=>preview.click()},
            color===undefined?'Choose color':palette[color]?.name,icon('right'))),
          !count&&reason&&h('small',null,reason),space&&h('small',{class:'warn'},space)),markOf(fit.score),!count&&adopt);
    });
    const pay=s.state.freeBuild?'Unlimited funds':money(s.state.money)+' available';
    fill(sheet,h('div',{class:'arr-title'},h('b',null,e.name),pay),rows,
      h('p',null,'Ratings include current residents and all groups still to arrive. Group sizes are saved with the exhibit.'),
      h('div',{class:'arr-footer'},latest.length>0&&name,done));
  }
  show();return sheet;
}
