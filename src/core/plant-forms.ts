import type { Prop, PropDef } from './types.ts';
import { hash2 } from './rng.ts';

export const FORMS=[0,1,2] as const;
export type PlantForm=typeof FORMS[number];

export function plantForm(value:unknown):value is PlantForm{
  return value===0||value===1||value===2;
}

/** New beds choose among all three drawings, whether planted by hand
 * or grown in a habitat. The choice belongs to the plant after that. */
export function mixedForm(site:number,seed:number):PlantForm{
  return FORMS[Math.floor(hash2(site,3,seed)*FORMS.length)];
}

/** Saved parks predating the form tool used the plant ID. Keep their
 * exact appearance. Freeze this result before a copy gets a new ID. */
export function plantedForm(p:Pick<Prop,'form'|'id'>,kind:PropDef['kind']):PlantForm{
  const count=kind==='tree'||kind==='rock'?3:2;
  return p.form??FORMS[Math.floor(hash2(p.id,3,11)*count)];
}
