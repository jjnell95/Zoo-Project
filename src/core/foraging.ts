import type { PropId, SpeciesId } from './types.ts';
import { bearsFruit, fruitMenu } from './orchard.ts';
import { dietFor, foragesOn } from './reef-life.ts';

/** Match plants against every planned or resident forager in a mixed exhibit. */
export function forageMenus(ids:readonly SpeciesId[]){
  return ids.flatMap(species=>{
    const diet=dietFor({species}),fruit=fruitMenu(species);
    if(diet)return [(p:PropId)=>foragesOn(diet,p)];
    return fruit?[(p:PropId)=>bearsFruit(fruit,p)]:[];
  });
}
