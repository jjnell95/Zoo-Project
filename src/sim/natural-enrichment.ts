import { PROPS, TERRAIN } from '../content/index.ts';
import type { PropId, SpeciesDef, TerrainId } from '../core/types.ts';
import { forageMenus } from '../core/foraging.ts';
import { pondMenu } from '../core/waterfowl.ts';
import { BATHERS, ROLLERS } from './animal-ground.ts';

export type Features={
  land:Set<PropId>;water:Set<PropId>;
  paint:Set<TerrainId>;
};
export const beds=():Features=>({land:new Set(),water:new Set(),paint:new Set()});

/** Credit one activity once, even if a bed contains hundreds of individual
 * stems. The same menu and water rules feed the invitation and garden. */
export function naturalEnrichment(sp:SpeciesDef,features:Features,tank:boolean){
  const menu=forageMenus([sp.id])[0],pond=pondMenu(sp.id);
  const out:string[]=[];
  if(menu){
    const wet=tank||!!pond;
    const plants=wet?features.water:features.land;
    // Drawing order changes when the player rotates or builds an enclosure.
    // Pick the same example for the preview, live exhibit and saved park.
    let example:PropId|undefined;
    for(const p of plants)if((!example||p<example)&&menu(p,wet))example=p;
    if(example){
      const name=PROPS[example].name.toLowerCase();
      out.push((sp.id==='beaver'?'Gnaw branches at ':sp.id==='sea_otter'?'Dive for shellfish at ':sp.id==='archerfish'?'Hunt by ':pond?'Feed by ':'Forage at ')+name);
    }
  }
  if(tank)return out;
  const ground=features.paint;
  if(BATHERS.has(sp.id)&&ground.has('wallow'))out.push('Wallow in mud');
  if(sp.diet==='grazer'&&(ground.has('pasture')||ground.has('tall_grass')))out.push('Grazing pasture');
  if(ROLLERS[sp.id]&&ground.has('wind_sand'))out.push('Dust bath');
  return out;
}

export function addBed(f:Features,p:PropId,wet:boolean){
  const side=wet?'water':'land';
  return {...f,[side]:new Set([...f[side],p])};
}
export function addSite(f:Features,id:TerrainId){
  if(TERRAIN[id].water)return f;
  return {...f,paint:new Set([...f.paint,id])};
}
