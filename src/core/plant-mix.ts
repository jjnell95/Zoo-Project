// The array in zd-planting-v1 and the original mix fields stay intact.
// Only explicitly tuned recipes need this optional record. A brush consumes
// no simulation random numbers and realized plants remain ordinary props.
import type {PropId} from './types.ts';
import type {Layout} from '../content/wilds.ts';
export type Density = 'light' | 'natural' | 'lush';
export type GardenMix = { name: string; ids: PropId[]; density: Density; width: 3 | 5 | 7; layout?: Layout; blend?: Blend };
export const NORMAL_WEIGHT=3;
export const BREADTHS=[50,75,100,150,200] as const;
export type Breadth=typeof BREADTHS[number];
export type Weights=Partial<Record<PropId,number>>;
export interface Blend {v:1; breadth:Breadth; weights:Weights}
export function readBlend(input:unknown,ids:readonly PropId[]):Blend|undefined{
  if(!input||typeof input!=='object'||!('v' in input)||input.v!==1)return;
  const data=input as Partial<Blend>;
  const breadth=BREADTHS.find(b=>b===data.breadth)??100;
  const weights:Weights={};
  for(const id of ids){
    const n=data.weights?.[id];
    if(typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=9&&n!==NORMAL_WEIGHT)weights[id]=n;
  }
  if(breadth===100&&!Object.keys(weights).length)return;
  return {v:1,breadth,weights};
}
export function mixWeight(id:PropId,blend?:Blend){
  return blend?.weights[id]??NORMAL_WEIGHT;
}
export function chooseWeighted<T>(list:readonly T[],draw:number,blend:Blend|undefined,id:(item:T)=>PropId):T{
  if(!blend||list.length<=1)return list[Math.min(list.length-1,Math.floor(draw*list.length))];
  let sum=0;
  for(const entry of list)sum+=mixWeight(id(entry),blend);
  let seek=draw*sum;
  for(const entry of list)if((seek-=mixWeight(id(entry),blend))<0)return entry;
  return list[list.length-1];
}
export function groupWeight<T>(list:readonly T[],blend:Blend|undefined,id:(item:T)=>PropId){
  if(!blend||!list.length)return 1;
  let sum=0;
  for(const entry of list)sum+=mixWeight(id(entry),blend);
  return sum/(list.length*NORMAL_WEIGHT);
}
