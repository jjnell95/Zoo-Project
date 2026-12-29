import {field,pave,yard,must,hire} from './fixture-people.ts';
import { walkLines } from '../src/sim/aviary.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { idx } from '../src/core/grid.ts';
import type { Sim } from '../src/core/types.ts';

export function flightGarden(open=true){
  const s=field(),{x,y}=s.state.entrance,w=s.state.world;
  const e=yard(s,x-5,y-17,10,10,'glass_wall','woodland');
  pave(s,x,y-7,1,8);pave(s,x-6,y-7,12,1);pave(s,x-6,y-18,1,12);pave(s,x+5,y-18,1,12);
  for(const [dx,dy]of [[-3,-10],[3,-10],[-3,-15],[3,-15]])
    must(s,{type:'prop',items:[{def:'oak',x:x+dx+.5,y:y+dy+.5,rot:0,scale:1}]});
  const r=walkLines(s,e).find(q=>q.r.from===idx(w,x-5,y-12))!;
  const cmd={type:'aviary',exhibit:e.id,route:{...r.r,closed:false}} as const;
  const adopt={type:'buyAnimal',species:'lorikeet',sex:'m',group:true,x:x-2.5,y:y-13.5} as const;
  if(open){must(s,cmd);must(s,adopt);hire(s,'keeper');}
  return {s,e,x,y,cmd,adopt,doors:r.doors.map(q=>q.tile)};
}
export function admitted(s:Sim){
  for(let i=0;i<6;i++)spawnGroup(s);
  for(let i=0;i<750;i++){
    s.step();
    const g=s.state.guests.find(q=>q.visit?.aviary==='watch');
    if(g)return g;
  }
  throw Error('No bird walk by tick '+s.state.tick);
}

