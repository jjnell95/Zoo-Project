// Start from the same editable opening as the tour. Each play-through
// has its own rules, ledger and replay, leaving the tour unchanged.
import { openStore } from '../saves.ts';
import { editOpening, playOpening, setOpeningRules, type OpeningRules } from './opening.ts';
import { loadSim, saveSim } from './sim.ts';

export const SOUTHERN_SKIES_CHALLENGE: OpeningRules = {
  name:'Southern Skies · Ranger Days', budget:0, research:true, months:0, staged:true,
  brief:'Keep the habitats healthy. Guests earn a pin at the club after spotting three species. Use Park office to raise the guest target from 500 to 1,000, then keep the crowd happy. You have unlimited funds and no deadline.',
  tasks:[
    {kind:'exhibit_quality',target:94},
    {kind:'ranger_pins',target:100},
    {kind:'attendance',target:850},
    {kind:'guest_happiness',target:80},
  ],
};
export const GARDEN_FESTIVAL_CHALLENGE: OpeningRules = {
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
