import type { SpeciesDef } from '../core/types.ts';
import type { OUTCROP_ANIMALS } from './ids.ts';

export const OUTCROP_LIFE:Record<typeof OUTCROP_ANIMALS[number],SpeciesDef>={
  blue_footed_booby:{
    id:'blue_footed_booby',name:'Blue-footed booby',plural:'Blue-footed boobies',latin:'Sula nebouxii',group:'land',
    biome:'coast',range:'Pacific coasts and islands from Mexico to Peru',status:'LC',diet:'piscivore',
    fact:'Fresh fish keeps the feet bright. After two days without food they start to fade, so a dancing booby shows its partner how well it hunts.',
    designNote:'Leave a level clearing for dancing beside a deep saltwater pool. Set bare rocks along the back.',
    cost:890,release:29,popularity:83,babyAppeal:2.12,lifespan:17,maturity:3,gestation:2,litter:[1,3],breed:.112,research:'forest_floor',
    size:.225,space:22,spaceEach:3,groupMin:4,groupMax:18,salinity:'salt',terrain:{salt:.42,sand:.27,scree:.25,lawn:.06},
    foliage:.07,rocks:.62,relief:1,shelter:['open','heated'],coldHardy:false,heatHardy:true,water:'swim',flight:2.1,
    force:7,jump:1.1,climbs:false,danger:0,prey:[],mixes:['brown_pelican','marine_iguana'],foodCost:14,speed:.49,
  },
};
