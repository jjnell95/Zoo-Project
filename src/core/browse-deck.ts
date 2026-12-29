import type { Building } from './types.ts';

// A small group at the rail and one behind. An educator supervises the
// handover of a single branch. Companions attend the same free talk.
export const BROWSE_GROUPS=2, BROWSE_TICKS=19, BROWSE_PORTION=.2;
export const BROWSE_REST=200;
export const DECK_RISE=.795, RAIL_X=.526, RAIL_Z=-.249, LEAF_Z=-.601, LEAF_Y=1.188;
export const BROWSE_PHASES=['waiting','coming','offering','eating','talk'] as const;
export const BROWSE_REASONS={
  shared:'A guest offered browse and a giraffe took it.',
  declined:'No adult chose to approach. The guide gave a diet talk.',
  quiet:'The giraffe needed a break. The guide continued with a talk.',
  ration:'No browse portion was available. The guide gave a diet talk.',
  rest:'The giraffes are between browse portions. The guide gave a diet talk.',
  late:'The giraffe did not arrive in time. The guide gave a diet talk.',
  withdrawn:'The group left the rail. The guide continued with a talk.',
  empty:'No group reached the rail in time.',
  staff:'The tour guide was unavailable. Session canceled.',
  access:'The deck or its approach was blocked. Session canceled.',
  closed:'The station closed. Session canceled.',
  canceled:'The director canceled this session.',
  moved:'The session could not resume. The reserved places have been released.'
} as const;
export type BrowseResult=keyof typeof BROWSE_REASONS;
export interface BrowseDeck{
  phase:typeof BROWSE_PHASES[number]; since:number;
  queue:number[]; // group ids in front-to-back order, first offers the branch
  last?:BrowseResult; total:number; refused:number; canceled:number;
}
export const working=(b:Pick<Building,'feeding'>)=>!!(b.feeding?.deck&&(b.feeding.guide||b.feeding.animal||b.feeding.until));
export const WAIT_FOR_DECK='Finish or cancel the browse session first.';
export const newDeck=():BrowseDeck=>({phase:'waiting',since:0,queue:[],total:0,refused:0,canceled:0});
export type Station=Pick<Building,'x'|'y'|'rot'|'def'>;
export function atDeck(b:Station,u:number,z:number){
  const dx=[1,0,-1,0][b.rot],dy=[0,1,0,-1][b.rot];
  return {x:b.x+(dx?1:.5)+dx*u-dy*z,y:b.y+(dx?.5:1)+dy*u+dx*z};
}
export const deckStop=(b:Station,slot:number)=>slot?atDeck(b,-.47,.06):atDeck(b,RAIL_X,RAIL_Z);
export const presenting=(deck:BrowseDeck,tick:number)=>
  deck.phase==='offering'?Math.min(1,Math.max(0,(tick-deck.since)/11)):
  deck.phase==='eating'?Math.max(0,1-(tick-deck.since)/12):0;
