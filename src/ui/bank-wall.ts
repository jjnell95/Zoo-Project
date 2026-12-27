import { BARRIERS } from '../content/index.ts';
import type { BarrierId, Sim } from '../core/types.ts';
import { bankWalls } from '../sim/shared-fence.ts';
import { h } from './dom.ts';

/** Leave both choices visible when planning a dense stretch of coast.
 * The price of moving the boundary is included in the live quote. */
export function wallMenu(s:Sim,change:(id?:BarrierId)=>void){
  const menu=h('select',{'aria-label':'Land and water',
    title:'Leave a path between a tank and a land exhibit, or share a solid retaining wall.'},
    h('option',{value:''},'Separate paths'),
    bankWalls(s).map(id=>h('option',{value:id},BARRIERS[id].name)));
  menu.onchange=()=>change(menu.value?menu.value as BarrierId:undefined);
  const field=h('label',{class:'rw-bank'},h('span',null,'Land and water'),menu);
  const value=()=>menu.value?menu.value as BarrierId:undefined;
  return {field,menu,value,show:(yes:boolean)=>{field.hidden=!yes||menu.length<2;}};
}
