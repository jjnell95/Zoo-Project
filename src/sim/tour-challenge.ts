// Start from the same editable opening as the tour. Each play-through
// has its own rules, ledger and replay, leaving the tour unchanged.
import { openStore } from '../saves.ts';
import { editOpening, playOpening, setOpeningRules, type OpeningRules } from './opening.ts';
import { loadSim, saveSim } from './sim.ts';

export type TourChallenge=OpeningRules & {title:string};
export const STARFALL_FESTIVAL:TourChallenge={
  title:'Starfall Festival',name:'Mythic Isles · Starfall Festival',budget:0,research:true,months:0,staged:true,
  brief:'Adopt two more unicorns in Starlight Glade. Encourage guests to walk the full length of a glass gallery and collect every stamp on a trail. Keep the festival crowd happy for a month.',
  tasks:[
    {kind:'have_species',target:6,species:'unicorn'},
    {kind:'glass_crossings',target:80},
    {kind:'trail_passports',target:90},
    {kind:'guest_happiness',target:80},
  ],
};
export const TITAN_WALK:TourChallenge={
  title:'Titan Walk',name:'Thunder Basin · Titan Walk',budget:0,research:true,months:0,staged:true,
  brief:'Welcome a third Dreadnoughtus to Titan Grove. Guests count when they leave a raised boardwalk at the far end. Raise the guest target above 400 in Park office and keep every habitat in good shape for a month.',
  tasks:[
    {kind:'have_species',target:3,species:'dreadnoughtus'},
    {kind:'raised_crossings',target:200},
    {kind:'attendance',target:400},
    {kind:'exhibit_quality',target:92},
  ],
};
export const RIVER_TO_SEA:TourChallenge={
  title:'River to Sea',name:'Giant River · River to Sea',budget:0,research:true,months:0,staged:true,
  brief:'Plant the river walk with Path gardens. Try Orchid river, Lush and All paths. Lead guests through the glass galleries and above the forest on raised boardwalks. Help them see every animal on a trail.',
  tasks:[
    {kind:'planted_paths',target:325},
    {kind:'glass_crossings',target:100},
    {kind:'raised_crossings',target:120},
    {kind:'trail_passports',target:180},
  ],
};
export const SPRING_WALK:TourChallenge={
  title:'Spring Walk',name:'Blossom Valley · Spring Walk',budget:0,research:true,months:0,staged:true,
  brief:'Open Paths and choose Path gardens. Try Lush on All paths. Guests fill a passport by spotting animals at every stop on a trail. In Park office, raise the guest target above 360 and keep guests happy for a month.',
  tasks:[
    {kind:'planted_paths',target:400},
    {kind:'trail_passports',target:80},
    {kind:'attendance',target:360},
    {kind:'guest_happiness',target:80},
  ],
};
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
