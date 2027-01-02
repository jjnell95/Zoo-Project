import type { Animal, AnimalGroup, Exhibit, GroupPlans, SpeciesDef, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { youngWord } from './animal-names.ts';

// Only offer a mother and dependent young where that is a natural group.
// Several fish also have "pups" and "calves" in the field guide.
const otherFamilies = new Set<SpeciesId>([
  'unicorn','griffin','nine_tailed_fox','hippocampus','dragon','phoenix',
  'crocodile','alligator','gharial','south_american_sea_lion','sea_lion','fur_seal','sea_otter','ribbon_seal',
  'harbor_seal','leopard_seal','elephant_seal','mammoth','elasmotherium','irish_elk','woolly_rhino','megatherium',
  'smilodon','thylacine','basilosaurus','livyatan',
]);
export function canAdoptFamily(id:SpeciesId) {
  const sp=SPECIES[id];
  if(sp.groupMax<2)return false;
  if(otherFamilies.has(id))return true;
  if(sp.group==='marine')return youngWord(id)==='calf';
  if(sp.group!=='land'||id==='emu'||id==='cassowary')return false;
  return !['hatchling','newborn'].includes(youngWord(id));
}

export const familySize=(id:SpeciesId,n:number)=>
  (n===2?'Mother':(n-1)+' adults')+' + '+youngWord(id);

/** Keep the family relationships, even for a calf born at another zoo.
 * Those relationships alone cannot award a birth or conservation credit. */
export const bornHere=(a:Animal)=>!a.adoptedYoung && !!(a.sire||a.dam);

export function arrivalSex(k:number,n:number,sex:'m'|'f',family:boolean,id?:SpeciesId){
  if(n===1||family&&k===n-1)return sex;
  if(id==='anglerfish')return k===0?'f':'m';
  if(family&&k<2)return k?'m':'f';
  return k%3===0?'m':'f';
}

type Plan=Pick<Exhibit,'intended'|'community'|'family'|'groups'>;

/** Some earlier saves lost the primary species when a companion arrived first.
 * A different explicit choice still lets the player try a new single species. */
export function plannedSpecies(e:Plan,intended=e.intended):SpeciesId[]{
  if(e.community?.length&&(!intended||e.community.includes(intended)))return [...e.community];
  if(intended)return Object.hasOwn(SPECIES,intended)?[intended]:[];
  return Object.keys(e.groups??{}) as SpeciesId[];
}

/** Live care follows the residents. Until the first arrival, consider the entire drawing. */
export function exhibitSpecies(e:Plan,herd:readonly Animal[],intended=e.intended){
  return herd.length?[...new Set(herd.map(a=>a.species))]:plannedSpecies(e,intended);
}

/** Changing the plan is independent of undoing building work. Keep its
 * four fields together so an old community cannot return on the next edit. */
export function setPlan(e:Exhibit,plan:Plan){
  if(plan.intended)e.intended=plan.intended;else e.intended = undefined;
  if(plan.community)e.community=plan.community;else e.community = undefined;
  if(plan.groups)e.groups=plan.groups;else e.groups = undefined;
  if(plan.family)e.family=true;else e.family = undefined;
}

export const starterGroup=(sp:SpeciesDef)=>Math.min(sp.groupMax,Math.max(2,sp.groupMin));

export const dependents=(g:AnimalGroup)=>g.youngFemales+g.youngMales;
export const groupSize=(g:AnimalGroup)=>g.females+g.males+dependents(g);
export function plannedNumber(id:SpeciesId,groups?:GroupPlans){
  const g=groups?.[id];
  return g?groupSize(g):starterGroup(SPECIES[id]);
}
export function adultGroup(id:SpeciesId,count:number){
  const g:AnimalGroup={males:0,females:0,youngMales:0,youngFemales:0};
  for(let i=0;i<count;i++){
    if(arrivalSex(i,count,'f',false,id)==='m')g.males++;else g.females++;
  }
  return {[id]:g};
}

export function suggestedGroup(id:SpeciesId,family=false):AnimalGroup {
  const n=starterGroup(SPECIES[id]),include=family&&canAdoptFamily(id);
  const g:AnimalGroup={females:0,males:0,youngFemales:+include,youngMales:0};
  for(let k=0;k<n-Number(include);k++){
    if(arrivalSex(k,n,'f',include,id)==='m')g.males++;else g.females++;
  }
  return g;
}

export const groupKeys=['females','males','youngFemales','youngMales'] as const;
export function validGroup(id:SpeciesId,value:unknown):value is AnimalGroup {
  if(!Object.hasOwn(SPECIES,id)||!value||typeof value!=='object'||Array.isArray(value))return false;
  const sp=SPECIES[id],g=value as AnimalGroup;
  if(Object.keys(value).length!==4||!groupKeys.every(k=>Object.hasOwn(g,k)&&
    Number.isSafeInteger(g[k])&&g[k]>=0&&g[k]<=sp.groupMax))return false;
  return g.males+g.females>0&&groupSize(g)<=sp.groupMax&&
    (!dependents(g)||canAdoptFamily(id)&&dependents(g)<=g.females*sp.litter[1]);
}

/** Stored counts are bounded and checked on import and before placement.
 * A plan with more than one species still needs a valid community. */
export function validGroups(value:unknown,ids?:readonly SpeciesId[]):value is GroupPlans {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const entries=Object.entries(value);
  return entries.length>0&&entries.length<=3&&entries.every(([key,g])=>{
    const id=key as SpeciesId;
    return (!ids||ids.includes(id))&&validGroup(id,g);
  });
}

export function member(g:AnimalGroup,index:number){
  // Register the first pair before their young. The rest of the
  // adults alternate sexes until one set runs out.
  const young=index-g.females-g.males;
  if(young>=0){
    const dam=young%g.females;
    return {young:true,male:young>=g.youngFemales,dam,sire:g.males?dam%g.males:-1};
  }
  const pairs=Math.min(g.females,g.males);
  const male=index<2*pairs?index%2===1:g.males>g.females;
  return {young:false,male,dam:-1,sire:-1};
}


/** For a portrait or a landing site, give each mother and her dependent
 * young adjacent places. Adoption itself still records all parents first. */
export function familyOrder(g:AnimalGroup){
  const order=Array.from({length:groupSize(g)},(_,index)=>({index,...member(g,index)}));
  if(!dependents(g))return order;
  const first:typeof order=[],rest:typeof order=[];
  let dam=0;
  for(const part of order)if(!part.young){
    if(part.male||dam>=dependents(g))rest.push(part);
    else{
      first.push(part,...order.filter(q=>q.dam===dam));
      dam++;
    }
  }
  return first.concat(rest);
}
