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
  elephant_seal:{
    id:'elephant_seal',name:'Southern elephant seal',plural:'Southern elephant seals',latin:'Mirounga leonina',group:'marine',
    biome:'polar',range:'Islands and coasts around the Southern Ocean',status:'VU',diet:'piscivore',
    fact:'It is the largest seal in the world. One cow stayed underwater for two hours on a single breath.',
    designNote:'Keep one bull with several cows. Give them a wide open beach beside a cold saltwater pool, or a roomy tank.',
    cost:2380,release:41,popularity:87,babyAppeal:2.06,lifespan:21,maturity:4,gestation:5,litter:[1,1],breed:.071,research:'kelp_forest',
    size:.93,space:44,spaceEach:12,groupMin:3,groupMax:10,salinity:'salt',terrain:{sand:.88,reef:.12},
    foliage:.05,rocks:.57,relief:0,shelter:[],coldHardy:true,heatHardy:false,water:'aquatic',flight:2.9,
    force:64,jump:0,climbs:false,danger:2,prey:[],mixes:['commerson','fur_seal'],foodCost:78,speed:.61,
  },
  hamadryas_baboon:{
    id:'hamadryas_baboon',name:'Hamadryas baboon',plural:'Hamadryas baboons',latin:'Papio hamadryas',group:'land',
    biome:'desert',range:'Rocky hills in the Horn of Africa and southwestern Arabia',status:'LC',diet:'omnivore',
    fact:'The ancient Egyptians held it sacred to Thoth, the god of writing and wisdom. Only grown males have the long silver cape.',
    designNote:'Keep a big troop. Set flat rocks on open, level ground so pairs have room to sit and groom each other.',
    cost:410,release:14,popularity:64,babyAppeal:2.05,lifespan:23,maturity:3,gestation:4,litter:[1,1],breed:.108,research:'primates',
    size:.3,space:28,spaceEach:2.4,groupMin:8,groupMax:30,terrain:{redearth:.36,scree:.3,sand:.21,savanna:.13},
    foliage:.08,rocks:.94,relief:2,shelter:['open','heated'],coldHardy:false,heatHardy:true,water:'none',flight:3.9,
    force:22,jump:2.1,climbs:true,danger:1,prey:[],mixes:['wild_ass'],foodCost:9,speed:.52,
  },
};
