import type { Animal, Command, Sim, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { grown, yearsOld } from './animal-memory.ts';

export const fatherBroods=(id:SpeciesId)=>id==='kiwi'||id==='seahorse'||id==='leafy_seadragon';

/** A plan can be made ahead of time. The animals still need to be
 * healthy and settled together when the next month starts. */
export function breedingPlan(s:Sim,cmd:Extract<Command,{type:'breeding'}>){
  const a=s.d.byId.animal(cmd.id);
  if(!a)return 'That animal is no longer here.';
  const current=a.breedWith?s.d.byId.animal(a.breedWith):undefined;
  if(cmd.partner==='auto'||cmd.partner==='pause'){
    return ()=>{
      const set=(q:Animal)=>{
        if(cmd.partner==='pause')q.breedWith=0;
        else q.breedWith = undefined;
      };
      if(current?.breedWith===a.id)set(current);
      set(a);
    };
  }
  const p=Number.isSafeInteger(cmd.partner)?s.d.byId.animal(cmd.partner):undefined;
  if(!p || a.species!==p.species || a.sex===p.sex)return 'Choose a male and a female of the same species.';
  if(!a.exhibit||a.exhibit!==p.exhibit||a.escaped||p.escaped)return 'The pair must live in the same exhibit.';
  if(!grown(s,a)||!grown(s,p))return 'Both animals need to grow up first.';
  if(a.breedWith!==undefined||p.breedWith!==undefined)return 'Set both animals to automatic breeding first.';
  if(a.species==='mole_rat'){
    const q=queen(s,a.exhibit);
    if(q&&q!==p&&q!==a&&(q.pregnant||q.breedWith))
      return q.pregnant?'The colony queen is expecting.':'Unpair the colony queen before choosing another pair.';
  }
  return ()=>{a.breedWith=p.id;p.breedWith=a.id;};
}

/** A pregnant queen stays queen for the litter. After that, give
 * priority to a selected pair, then the oldest available adult. */
export function queen(s:Sim,exhibit:number){
  const eligible=s.d.animalsIn(exhibit).filter(q=>q.species==='mole_rat'&&q.sex==='f'&&!q.escaped&&
    (q.pregnant||q.breedWith!==0&&grown(s,q)&&yearsOld(s,q)<SPECIES[q.species].lifespan*.85));
  const rank=(q:Animal)=>q.pregnant?2:q.breedWith?1:0;
  return eligible.sort((a,b)=>rank(b)-rank(a)||a.born-b.born||a.id-b.id)[0];
}

export function colonyPair(s:Sim,a:Animal,b:Animal){
  return a.species!=='mole_rat'||queen(s,a.exhibit)===(a.sex==='f'?a:b);
}

export function waitingFor(s:Sim,a:Animal) {
  if(a.breedWith===0)return 'Breeding is paused.';
  if(a.pregnant)return 'Already expecting.';
  if(!grown(s,a))return 'Still growing.';
  if(yearsOld(s,a)>=SPECIES[a.species].lifespan*.85)return 'Past breeding age.';
  if(a.escaped||!a.exhibit)return 'Needs an exhibit.';
  if(a.species==='mole_rat'&&a.sex==='f'&&queen(s,a.exhibit)!==a)return 'Only the colony queen breeds.';
  if(a.sick||a.health<=45)return 'Needs to recover.';
  if(a.happiness<=65)return 'Happiness must be above 65.';
  return '';
}

export function canPair(a:Animal,b:Animal){
  return (a.breedWith===undefined && b.breedWith===undefined) ||
    (a.breedWith===b.id && b.breedWith===a.id);
}

export function raisingYoung(s:Sim,f:Animal,group:readonly Animal[]){
  const sp=SPECIES[f.species];
  if(fatherBroods(f.species)&&group.some(a=>a.damOfYoung===f.id))return true;
  return group.some(a=>a.dam===f.id&&yearsOld(s,a)<Math.min(1,sp.maturity*.6));
}
