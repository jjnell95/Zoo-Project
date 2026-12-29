// (+z) path and reception, (−z) wildlife rail. Coordinates are shared by
// the restaurant, service slots and the occupied seat animation.
import type {Building} from './types.ts';
type Site=Pick<Building,'x'|'y'|'rot'>;
export const DINING_WIDTH=4,DINING_DEPTH=3;
export const TABLE_X=[-1.455,-.485,.485,1.455];
export const TABLE_Z=-.855;
export const BOARD_TOP=.138,CUSHION=BOARD_TOP+.185;
export const TERRACE_SEATS=TABLE_X.flatMap(x=>[
  {x:x-.307,z:TABLE_Z-.143,heading:0},
  {x:x+.307,z:TABLE_Z-.143,heading:Math.PI},
  {x:x-.307,z:TABLE_Z+.163,heading:0},
  {x:x+.307,z:TABLE_Z+.163,heading:Math.PI},
  {x,z:TABLE_Z+.478,heading:-Math.PI/2}
].map(q=>({...q,y:CUSHION,sit:true})));
export const PLACES=TERRACE_SEATS.length/TABLE_X.length;
export function onTerrace(b:Site,x:number,z:number){
  const turn=b.rot,dx=[1,0,-1,0][turn],dy=[0,1,0,-1][turn];
  return {x:b.x+(turn%2?DINING_DEPTH:DINING_WIDTH)/2+dx*x-dy*z,
    y:b.y+(turn%2?DINING_WIDTH:DINING_DEPTH)/2+dy*x+dx*z};
}
export function tableAt(b:Site,slot:number){
  return onTerrace(b,TABLE_X[slot]??0,TABLE_Z);
}
// Walk around the hearth and turn into the central aisle, including
// parties entering from the far end of a queue. The trip out follows
// those same corners in reverse. It needs only the saved guest position.
export function aislePoint(b:Site,slot:number,x:number,y:number,out=false){
  const center=onTerrace(b,0,0);
  const depth=[y-center.y,center.x-x,center.y-y,x-center.x][b.rot];
  const across=[x-center.x,y-center.y,center.x-x,center.y-y][b.rot];
  const target=TABLE_X[slot]??0;
  if(out){
    if(depth<.07)return onTerrace(b,target,.1);
    if(Math.abs(across)>.025&&depth<1.5)return onTerrace(b,0,.1);
    return onTerrace(b,0,1.62);
  }
  if(depth>1.51&&Math.abs(across)>.18)return onTerrace(b,0,1.62);
  if(depth>.15)return onTerrace(b,0,.1);
  if(Math.abs(target-across)>.025)return onTerrace(b,target,.1);
  return tableAt(b,slot);
}
// Only the rear rail overlooks the exhibit. Don't count a sight through
// the solid front block that holds the kitchen.
export function overRail(b:Site,x:number,y:number){
  return b.rot===0?y<b.y:b.rot===1?x>=b.x+DINING_DEPTH:b.rot===2?y>=b.y+DINING_DEPTH:x<b.x;
}
