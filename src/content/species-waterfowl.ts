import type { SpeciesDef } from '../core/types.ts';
import type { WaterfowlId } from './ids.ts';

// Shallows, deeper diving pools and grassy feeding lawns call for three
// different proportions of water. Each bird still needs a dry nesting bank.
const duck:Omit<SpeciesDef,'id'|'name'|'plural'|'latin'|'range'|'fact'|'designNote'|'mixes'>={
  group:'land',biome:'wetland',status:'LC',diet:'omnivore',
  cost:175,release:7,popularity:45,babyAppeal:2.3,lifespan:10,maturity:1,gestation:1,litter:[3,5],breed:.135,
  size:.15,space:15,spaceEach:3,groupMin:3,groupMax:16,terrain:{fresh:.51,mud:.18,lawn:.21,woodland:.1},
  foliage:.22,rocks:.18,relief:0,shelter:['nest','open'],coldHardy:true,heatHardy:true,water:'swim',
  flight:2.35,force:4,jump:1.15,climbs:false,danger:0,prey:[],foodCost:6,speed:.48
};
const trees={...duck,groupMin:2,groupMax:12,foliage:.31,terrain:{fresh:.47,mud:.12,lawn:.1,woodland:.31}};
const deeper={...duck,space:20,spaceEach:4,flight:3.44,terrain:{fresh:.64,mud:.11,lawn:.15,woodland:.1}};
const goose={...duck,size:.232,cost:360,release:14,popularity:56,lifespan:17,foodCost:10,diet:'grazer' as const,
  space:23,spaceEach:5,groupMax:12,force:8,jump:1.34,maturity:2.5,breed:.125,litter:[2,4] as [number,number],
  foliage:.16,terrain:{fresh:.36,mud:.1,lawn:.41,woodland:.13}};
const swan={...goose,groupMin:2,groupMax:8,space:28,spaceEach:7,force:11,jump:1.43,lifespan:21,foodCost:14,
  maturity:3,gestation:2,breed:.107,flight:3.87,foliage:.2,terrain:{fresh:.54,mud:.12,lawn:.24,woodland:.1}};

export const WATERFOWL:Record<WaterfowlId,SpeciesDef>={
  mallard:{
    ...duck,id:'mallard',name:'Mallard',plural:'Mallards',latin:'Anas platyrhynchos',
    range:'Ponds, rivers and marshes across the Northern Hemisphere',
    fact:'The shiny patch on each wing is called a speculum. Both male and female mallards have this blue patch with a white border.',
    designNote:'Draw a shallow pond with a patch of duckweed on one side. Leave a clear way for the ducklings to reach dry grass.',
    mixes:['pintail','shoveler','wood_duck','canada_goose','ruddy_duck','hooded_merganser','sandhill_crane']
  },
  mandarin_duck:{
    ...trees,id:'mandarin_duck',name:'Mandarin duck',plural:'Mandarin ducks',latin:'Aix galericulata',
    range:'Forest lakes and streams of eastern Asia',
    fact:'Each bright orange sail on the back of a male is a single broad wing feather.',
    designNote:'Give the pair a wooded bank with low cover, a nest and a small clearing at the water’s edge.',
    research:'forest_floor',cost:430,release:16,popularity:76,flight:3.23,breed:.11,foodCost:8,
    mixes:['wood_duck','bar_headed_goose','pintail','shoveler']
  },
  wood_duck:{
    ...trees,id:'wood_duck',name:'Wood duck',plural:'Wood ducks',latin:'Aix sponsa',
    range:'Wooded swamps, quiet rivers and beaver ponds of North America',
    fact:'Wood ducklings climb out of the hole where they hatched. They can jump from a high tree well before they learn to fly.',
    designNote:'Surround a quiet arm of water with trees and let floating leaves collect beneath the branches.',
    cost:310,release:12,popularity:65,flight:2.86,
    mixes:['hooded_merganser','canada_goose','pintail','beaver','ruddy_duck']
  },
  shoveler:{
    ...duck,id:'shoveler',name:'Northern shoveler',plural:'Northern shovelers',latin:'Spatula clypeata',
    range:'Shallow wetlands in Eurasia, Africa and the Americas',
    fact:'More than a hundred fine plates line each side of its broad bill. They strain little animals and seeds out of the water.',
    designNote:'Make a wide patch of shallow water with a few beds of floating plants. Leave room to swim in circles.',
    cost:235,release:10,popularity:53,flight:3.08,terrain:{fresh:.56,mud:.2,lawn:.17,woodland:.07},
    mixes:['pintail','ruddy_duck','bar_headed_goose','wood_duck','sandhill_crane']
  },
  pintail:{
    ...duck,id:'pintail',name:'Northern pintail',plural:'Northern pintails',latin:'Anas acuta',
    range:'Open wetlands across North America, Eurasia and parts of Africa',
    fact:'Two long central tail feathers give the male his name. A slender neck helps pintails feed a little deeper than most dabbling ducks.',
    designNote:'Plant a strip of reeds along a long open pond and leave low grass on the other bank.',
    cost:265,popularity:55,release:10,flight:3.62,foliage:.17,size:.19,space:18,spaceEach:4,
    mixes:['ruddy_duck','canada_goose','bar_headed_goose','hooded_merganser']
  },
  ruddy_duck:{
    ...deeper,id:'ruddy_duck',name:'Ruddy duck',plural:'Ruddy ducks',latin:'Oxyura jamaicensis',
    range:'Reedy marshes and lakes in North and Central America',
    fact:'A male can beat his blue bill against his chest so quickly that bubbles rise around him. His stiff tail often points straight up.',
    designNote:'Give these diving ducks a deep open pool with a fringe of reeds and a sheltered nest.',
    cost:285,release:12,popularity:57,groupMax:12,flight:3.13,
    mixes:['hooded_merganser','canada_goose']
  },
  hooded_merganser:{
    ...deeper,id:'hooded_merganser',name:'Hooded merganser',plural:'Hooded mergansers',latin:'Lophodytes cucullatus',
    range:'Small wooded ponds and streams in North America',
    fact:'The male can spread his crest to reveal a white fan. Tiny ridges along the narrow bill help the bird hold slippery fish.',
    designNote:'Make the center of the pool deep enough for a dive and shelter the banks with trees.',
    research:'forest_floor',cost:405,popularity:68,release:15,diet:'piscivore',foliage:.26,groupMin:2,groupMax:10,foodCost:11,
    mixes:['canada_goose','beaver','shoveler']
  },
  canada_goose:{
    ...goose,id:'canada_goose',name:'Canada goose',plural:'Canada geese',latin:'Branta canadensis',
    range:'Lakes, rivers and grasslands across North America',
    fact:'After the breeding season adults shed their long flight feathers all at once. Open water offers a safe retreat until the feathers grow back.',
    designNote:'Run a generous strip of lawn right down to the water. Put the busiest viewing path on the other side.',
    size:.275,cost:230,popularity:49,release:9,lifespan:20,heatHardy:false,flight:2.9,
    mixes:['sandhill_crane','whitetail']
  },
  nene:{
    ...goose,id:'nene',name:'Nēnē',plural:'Nēnē',latin:'Branta sandvicensis',
    range:'Grassland, shrubland and lava fields of the Hawaiian Islands',
    fact:'This Hawaiian goose walks across rough lava. Its toes have much less webbing than those of most geese.',
    designNote:'Keep the freshwater pool small. Let the geese graze among grassy slopes, low bushes and volcanic rocks.',
    research:'forest_floor',biome:'prairie',status:'NT',size:.17,cost:690,release:32,popularity:69,groupMin:2,groupMax:9,
    space:19,spaceEach:5,relief:1,terrain:{lawn:.41,prairie:.19,fresh:.13,woodland:.11,scree:.16},foliage:.24,
    rocks:1.09,coldHardy:false,shelter:['heated','nest','open'],lifespan:21,breed:.091,litter:[1,3],flight:3.4,
    mixes:[]
  },
  bar_headed_goose:{
    ...goose,id:'bar_headed_goose',name:'Bar-headed goose',plural:'Bar-headed geese',latin:'Anser indicus',
    range:'High lakes in Central Asia and winter wetlands of South Asia',
    fact:'Some bar-headed geese cross the Himalayas on migration. Their blood binds oxygen especially well in the thin mountain air.',
    designNote:'Make a broad grazing lawn above a lake, with a few low rocky rises well back from the shore.',
    research:'cold_country',size:.195,cost:390,release:16,popularity:62,lifespan:16,relief:1,rocks:.62,flight:3.6,
    mixes:['painted_stork']
  },
  black_swan:{
    ...swan,id:'black_swan',name:'Black swan',plural:'Black swans',latin:'Cygnus atratus',
    range:'Marshes, estuaries and lakes across Australia',
    fact:'Large white flight feathers lie hidden under the dark, curled feathers of a folded wing.',
    designNote:'Grow soft water plants along a broad lake. Leave open water between the beds for a pair of swans.',
    size:.348,cost:620,release:22,popularity:74,coldHardy:false,shelter:['heated','nest','open'],litter:[2,5],
    mixes:['australian_pelican']
  },
  black_necked_swan:{
    ...swan,id:'black_necked_swan',name:'Black-necked swan',plural:'Black-necked swans',latin:'Cygnus melancoryphus',
    range:'Shallow lakes and coastal lagoons of southern South America',
    fact:'Young cygnets ride on a parent’s back, tucked between the wings. Both parents can carry them.',
    designNote:'Leave a broad lane through the water plants and put a nest behind a low screen of reeds on the bank.',
    research:'forest_floor',size:.302,cost:680,release:26,popularity:77,flight:3.78,space:25,lifespan:19,
    mixes:['capybara','scarlet_ibis']
  }
};
