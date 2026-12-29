import { build,field,hire,must,pave,yard } from './fixture-people.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { atDeck, RAIL_X } from '../src/core/browse-deck.ts';
import type { Rot } from '../src/core/types.ts';

export function browseDemo(guide=true,mode=true,rot:Rot=0){
  const s=field({zooName:'Acacia overlook'}),{x,y}=s.state.entrance;
  const e=yard(s,x-6,y-21,12,12,'glass_wall','savanna');
  // A public loop with the terrace on one edge. The guide works at
  // its front door. The rear rail abuts the ordinary enclosure fence.
  pave(s,x,y-8,1,9);
  pave(s,x-8,y-8,16,1);pave(s,x-8,y-23,1,16);
  pave(s,x+7,y-23,1,16);pave(s,x-8,y-23,16,1);
  const b=build(s,'encounter',x+[-1,-7,-1,6][rot],y+[-9,-16,-22,-16][rot],rot);
  const p=atDeck(b,RAIL_X,-3.8),q=atDeck(b,-2.6,-4.6);
  const a=spawnAnimal(s,'giraffe','m',p.x,p.y),mate=spawnAnimal(s,'giraffe','f',q.x,q.y);
  for(const one of [a,mate]){
    one.act='idle';one.actUntil=180;one.plan=null;
    one.heading=rot*Math.PI/2+Math.PI/2;one.tx=one.x-Math.sin(rot*Math.PI/2);one.ty=one.y+Math.cos(rot*Math.PI/2);
    one.hunger=75;one.composure=94;
  }
  e.food=4.5;
  const educator=guide?hire(s,'educator'):undefined;
  if(mode)must(s,{type:'browseDeck',building:b.id,mode:'open'});
  for(let i=0;i<12;i++)spawnGroup(s);
  return {s,e,b,a,mate,educator,x,y};
}
