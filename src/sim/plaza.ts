// The plaza editor draws an ordinary blueprint. Its paths, doors and furniture
// follow the same rules as hand-placed pieces and remain individually editable.
import type { Blueprint, PrintStand } from '../core/blueprint.ts';
import type { BuildingId, Coat, EdgingId, Facade, PathId, PropId, Rot, Sim, StampCommand } from '../core/types.ts';
import { tx, ty } from '../core/grid.ts';
import { waterside } from './waterside.ts';
import { REDWOOD_STYLE,STYLES } from '../content/architecture.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { PROPS } from '../content/props.ts';
import { PATHS } from '../content/paths.ts';
import { turnPrint } from './blueprint.ts';

export const CENTERS = ['station','open','garden','gazebo','picnic_pavilion','forest_table','quiet_garden','orchid_court','cloud_glasshouse','valley_market','fountain','whale_fountain','lion_statue','mammoth_statue','sculpture'] as const;
export const SHOPS = ['snack_kiosk','soda_fountain','gift_shop','restroom','family_room','info_booth','lemonade','coffee','pizza_stand','smoothie','face_paint','safari_hats','sponsor','orchard_cart','trail_lodge','coral_nursery','spring_washrooms','tide_lab'] as const;
export const TREES = ['cherry','oak','stone_pine','maple','coconut','japanese_maple','royal_palm','monkey_puzzle','lenga'] as const;
export const BLOOMS = ['azalea','lavender','hydrangea','copihue','mountain_puya','inca_lily','firebush'] as const;
export const ARCHES = ['flower_arch','welcome_arch','trail_sign','mist_arch'] as const;
export interface PlazaStyle { name:string; facade:Facade; paint:Coat }
export interface PlazaPlan {
  waterside?:boolean;
  name:string; side:9|11|13|15; avenue:1|3; turn:Rot; flip:boolean;
  base:PathId; inlay:PathId|null; trim:EdgingId|null;
  center:typeof CENTERS[number]; arch:typeof ARCHES[number]|null;
  tree:typeof TREES[number]|null; flowers:typeof BLOOMS[number]|null;
  shops:(typeof SHOPS[number]|null)[];
  style:PlazaStyle|null; signs:string[];
  bench:boolean; bin:boolean; drink:boolean; lamps:boolean;
}

export function newPlaza(s:Sim):PlazaPlan {
  return { name:'Garden Square', side:9, avenue:3, turn:0, flip:false,
    base:s.unlocked(PATHS.terracotta)?'terracotta':'concrete', inlay:'paw_stones', trim:'lanterns',
    center:s.state.transport?.length?'station':'gazebo', arch:null,
    tree:s.unlocked(PROPS.cherry)?'cherry':'oak', flowers:s.unlocked(PROPS.azalea)?'azalea':null,
    shops:['snack_kiosk','soda_fountain',null,null],style:STYLES[0],signs:['','','',''],
    bench:true, bin:true, drink:false, lamps:false };
}

export function newWaterside(s:Sim):PlazaPlan{
  return {...newPlaza(s),name:'Waterside terrace',waterside:true,side:11,center:'open',trim:null,
    base:'limestone',inlay:'hardwood',style:REDWOOD_STYLE,drink:true,lamps:true,signs:['Fern Café','Washrooms','','']};
}
export function plazaPrint(p:PlazaPlan):Blueprint {
  if(p.waterside)return waterside(p);
  const w=p.side, c=w>>1, n=w*w, last=w-1;
  const blank=()=>Array(n).fill(null);
  const b:Blueprint={name:p.name.trim()||'Plaza', w, h:w, path:blank(), soil:blank(), edging:blank(), stands:[], plants:[], fence:[], rooms:[]};
  const at=(x:number,y:number)=>x+y*w;
  const stand=(def:BuildingId,x:number,y:number,rot:Rot,corner?:number)=>{
    const d=BUILDINGS[def], item:PrintStand={def,x,y,rot};
    if(corner!==undefined && p.style){
      item.facade={...p.style.facade,sign:p.signs[corner]};
      item.paint=[...p.style.paint];
    }
    if(!d.onPath) for(let i=0;i<d.w;i++) for(let j=0;j<d.d;j++){
      const t=at(x+i,y+j); b.edging![t]=b.path[t]=null;
    }
    b.stands.push(item);
  };
  const plant=(def:PropId|null,x:number,y:number,flowers=false)=>{
    if(!def) return;
    const t=at(x,y); b.path[t]=b.edging![t]=null;
    b.soil[t]='lawn';
    const spots=PROPS[def].size===2?[[.5,.5]]:flowers?[[.25,.25],[.75,.75]]:[[x<c?.75:.25,y<c?.75:.25]];
    for(const [ox,oy] of spots) b.plants.push({def,x:x+ox,y:y+oy,rot:(t*37+Math.floor(ox*20))%62/10,scale:flowers?.92:1});
  };
  // Cross paths touch all four edges. An uninterrupted approach fits
  // through the square even when all four corner lots are occupied.
  for(let y=0;y<w;y++) for(let x=0;x<w;x++) {
    const a=Math.abs(x-c), d=Math.abs(y-c), ring=Math.max(a,d);
    const cross=Math.min(a,d)<=p.avenue/2;
    if(!(cross || (a<c && d<=c-2))) continue;
    const accent=p.center==='station'?ring===1: ring===c-2 || (cross && ring>c-2 && a*d===0);
    b.path[at(x,y)]=accent&&p.inlay?p.inlay:p.base;
    b.edging![at(x,y)]=p.trim;
  }
  for(let i=0;i<4;i++){
    const east=i%2!==0, south=i>=2;
    const x=east?last:0, y=south?last:0, f=south?-1:1;
    const id=p.shops[i];
    if(id) {
      const d=BUILDINGS[id];
      // The inner edge of every shop is exactly one step from the path.
      stand(id,east?w-3:3-d.w,south?w-2:2-d.d,south?2:0,i);
    } else {
      plant(p.flowers,east?w-3:2,y+f,true);
    }
    plant(p.tree,x,y);
    plant(p.flowers,x,y+f,true);
    const seatY=y+f*2;
    const seat=i===0&&p.drink?'drinking_fountain':p.bench?'bench':null;
    if(seat) stand(seat,east?w-2:1,seatY,east?1:3);
    if(p.bin && (i===1||i===2)) stand('bin',east?w-3:2,seatY,south?2:0);
    if(p.lamps) stand('lamp',east?w-4:3,seatY,south?2:0);
    // Frame the extra lawn on larger sites without obscuring the doors.
    for(let k=2;k<c-p.avenue/2;k++) if(!b.path[at(x,y+f*k)])
      plant(k===3?p.tree:p.flowers,x,y+f*k,k!==3);
  }
  if(p.arch) stand(p.arch,c,last,0);
  if(p.center==='garden') {
    plant(p.tree??'oak',c,c);
    for(const [x,y] of [[0,-1],[1,0],[-1,0],[0,1]]) plant(p.flowers,c+x,c+y,true);
  } else if(p.center!=='station' && p.center!=='open'){
    const d=BUILDINGS[p.center];
    stand(p.center,c-(d.w>>1),c-(d.d>>1),0);
  }
  if(!p.trim) delete b.edging;
  const print=turnPrint(b,p.turn,p.flip);
  // Keep the same row order as the portable blueprint encoding.
  print.plants.sort((a,b)=>Math.floor(a.y*2)-Math.floor(b.y*2)||a.x-b.x);
  return print;
}

export function stationPlaza(s:Sim,print:Blueprint,tile:number):StampCommand {
  const w=s.state.world;
  return {type:'stamp',print,rot:0,x:tx(w,tile)-(print.w>>1),y:ty(w,tile)-(print.h>>1)};
}
