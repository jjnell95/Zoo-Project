import type { Animal, Building, Sim } from '../core/types.ts';
import { runTime, type MarineProgram } from '../core/marine.ts';
import { SPECIES } from '../content/index.ts';
import { buildingTrial } from './sim.ts';
import { arena, casting, chooseStage, perform, startShow } from './shows.ts';
import { keepIn } from './animal-nav.ts';
import { bodyFor } from './animal-mind.ts';

/** Rehearse on a private copy. Record only the cast's positions, so that
 * scrubbing backwards never replays a month's business or restarts WebGL. */
export function rehearse(source:Sim,stadium:Building,p:MarineProgram) {
  const sim=buildingTrial(source), st=sim.state, b=sim.d.byId.building(stadium.id)!;
  const tank=chooseStage(sim,b,p);
  if (!tank) throw Error('Choose a tank before rehearsing.');
  const cast=casting(sim,b,tank.id,p);
  if (!cast.length) throw Error('Nobody is ready to rehearse.');
  const start=st.tick, length=runTime(p), ring=arena(sim,b,tank);
  b.program=structuredClone(p);
  b.show={bill:b.program,next:start,until:0,performers:[],tank:tank.id};
  startShow(sim,b,b.show,cast);
  const frame=({x,y,z,heading,tx,ty,tz}:Animal)=>({x,y,z,heading,tx,ty,tz});
  const poses=[cast.map(frame)];
  for(let k=0;k<length;k++){
    st.tick=start+k;
    for(const a of cast){
      perform(sim,a,SPECIES[a.species]);
      keepIn(sim,a,{mask:0,body:bodyFor(sim,a)},0,0);
    }
    poses.push(cast.map(frame));
  }
  function seek(tick:number){
    const k=Math.max(0,Math.min(length-1,Math.floor(tick)));
    st.tick=start+k;
    cast.forEach((a,i)=>{
      const {x,y,z}=poses[k][i];
      Object.assign(a,poses[k+1][i],{px:x,py:y,pz:z});
    });
  }
  seek(0);
  return {sim,venue:b.id,cast,ring,length,seek};
}
export type Rehearsal = ReturnType<typeof rehearse>;
