import { twigTrees } from './lodge.ts';
import { pondMenu } from './waterfowl.ts';
import type { PropId, SpeciesId } from './types.ts';
import { bearsFruit, fruitMenu } from './orchard.ts';
import { dietFor, foragesOn } from './reef-life.ts';

/** Match plants against every planned or resident forager in a mixed exhibit. */
type Menu=(plant:PropId,wet?:boolean)=>boolean;
export function forageMenus(ids:readonly SpeciesId[]):Menu[]{
  return ids.flatMap<Menu>(species=>{
    if(species==='beaver')return [(p,wet)=>wet!==true&&twigTrees.has(p)];
    const diet=dietFor({species}),fruit=fruitMenu(species);
    const pond=pondMenu(species);
    if(pond)return [(p,wet)=>wet!==false&&pond.has(p)];
    if(diet)return [(p,wet)=>wet!==false&&foragesOn(diet,p)];
    return fruit?[(p,wet)=>wet!==true&&bearsFruit(fruit,p)]:[];
  });
}
