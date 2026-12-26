import type { Animal, Command, Sim, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { grown, yearsOld } from './animal-memory.ts';

export const carriesEggs=(id:SpeciesId)=>id==='seahorse'||id==='leafy_seadragon';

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
        else delete q.breedWith;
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
  return ()=>{a.breedWith=p.id;p.breedWith=a.id;};
}

export function waitingFor(s:Sim,a:Animal) {
  if(a.breedWith===0)return 'Breeding is paused.';
  if(a.pregnant)return 'Already expecting.';
  if(!grown(s,a))return 'Still growing.';
  if(yearsOld(s,a)>=SPECIES[a.species].lifespan*.85)return 'Past breeding age.';
  if(a.escaped||!a.exhibit)return 'Needs an exhibit.';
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
  if(carriesEggs(f.species)&&group.some(a=>a.damOfYoung===f.id))return true;
  return group.some(a=>a.dam===f.id&&yearsOld(s,a)<Math.min(1,sp.maturity*.6));
}
