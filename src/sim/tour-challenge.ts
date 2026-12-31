// Start from the same editable opening as the tour. Each play-through
// has its own rules, ledger and replay, leaving the tour unchanged.
import { openStore } from '../saves.ts';
import { editOpening, playOpening, setOpeningRules, type OpeningRules } from './opening.ts';
import { loadSim, saveSim } from './sim.ts';

export type TourChallenge=OpeningRules & {title:string};
export const COAST_PATROL: TourChallenge={
  title:'Coast Patrol',name:'Whale Coast · Coast Patrol',budget:0,research:true,months:0,staged:true,
  brief:'Give guests a clear view from the telescopes and hides. Each guest who sees an animal there adds one sighting. Use Park office to raise the guest target from 430 to 650. Keep the crowd happy for a month.',
  tasks:[
    {kind:'whale_sightings',target:60},
    {kind:'predator_sightings',target:70},
    {kind:'attendance',target:550},
    {kind:'guest_happiness',target:78},
  ],
};
export const QUOKKA_QUEST: TourChallenge={
  title:'Quokka Quest',name:'Emerald Isles · Quokka Quest',budget:0,research:true,months:0,staged:true,
  brief:'Grow the family at Sunlit Hollow to seven quokkas and keep them happy. Give guests a turn on the manta gliders. Help families spot three species before they visit the Junior ranger club to collect their pins.',
  tasks:[
    {kind:'have_species',target:7,species:'quokka'},
    {kind:'animal_happiness',target:84,species:'quokka'},
    {kind:'glider_rides',target:30},
    {kind:'ranger_pins',target:40},
  ],
};
export const SOUTHERN_SKIES_CHALLENGE: TourChallenge = {
  title:'Ranger Days',
  name:'Southern Skies · Ranger Days', budget:0, research:true, months:0, staged:true,
  brief:'Keep the habitats healthy. Guests earn a pin at the club after spotting three species. Use Park office to raise the guest target from 500 to 1,000, then keep the crowd happy. You have unlimited funds and no deadline.',
  tasks:[
    {kind:'exhibit_quality',target:94},
    {kind:'ranger_pins',target:100},
    {kind:'attendance',target:850},
    {kind:'guest_happiness',target:80},
  ],
};
export const GARDEN_FESTIVAL_CHALLENGE: TourChallenge = {
  title:'Garden Festival',
  name:'Andean Gardens · Garden Festival', budget:0, research:true, months:0, staged:true,
  brief:'Use Workshop to give two buildings a festival look. Try the market and tide lab. In Park office, raise the guest target to 1,000. Keep your animals and guests happy as the crowd grows. You have unlimited funds and no deadline.',
  tasks:[
    {kind:'facilities',target:2},
    {kind:'animal_happiness',target:84},
    {kind:'attendance',target:850},
    {kind:'guest_happiness',target:84},
  ],
};
export async function tourChallenge(code: string, rules: OpeningRules) {
  const store=openStore();
  const plan=editOpening(loadSim(await store.unpack(code)));
  setOpeningRules(plan,rules);
  return store.pack(saveSim(playOpening(plan)));
}
