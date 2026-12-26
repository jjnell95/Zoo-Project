import type { Exhibit, Sim } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { printZoo } from './print-zoo.ts';
import { derive } from './derive.ts';
import { roomTiles } from './blueprint.ts';
import { plannedNumber } from './adoption.ts';
import { groupForecast } from './suitability.ts';

/** Read a habitat drawing in the zoo's climate and season. This uses the
 * normal exhibit assessment on a clean, newly built enclosure. Its state
 * stays independent of the live zoo and the cached miniature for rendering. */
export function plannedCare(sim:Sim,p:Blueprint){
  const room=p.rooms[0];
  const ids=room.community??(room.species?[room.species]:[]);
  const model=printZoo(p);
  const ex:Exhibit={
    id:1,name:p.name,groups:room.groups,tiles:roomTiles(p,room),tank:!!room.salinity,salinity:room.salinity??'fresh',
    waterQuality:100,gate:-1,gateManual:false,foodAt:room.at,food:0,dirt:0,
    donations:0,donationsLast:0,viewers:0,viewersLast:0,quality:0,
  };
  const {climate,tick,research,startMonth}=sim.state;
  const state={...model.state,exhibits:[ex],climate,tick,research,startMonth};
  const preview:Sim={...model,state,d:derive(state),
    scenario:sim.scenario,unlocked:item=>sim.unlocked(item)
  };
  return groupForecast(preview,ex,new Map(ids.map(id=>[id,plannedNumber(id,room.groups)])),!!room.family);
}
