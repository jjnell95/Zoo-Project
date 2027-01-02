import type { PropId, SpeciesId } from './types.ts';

/** Foraging supplements keeper meals. Fall height is a fraction of the plant's drawn height. */
type Crop={name:string;kind:'windfall'|'berry'|'melon'|'pods';color:string;fall:number;radius:number};
const fruit=(name:string,color:string,fall=.72,radius=.063):Crop=>({name,color,fall,radius,kind:'windfall'});
const berry=(name:string,color:string,fall=.63):Crop=>({name,color,fall,kind:'berry',radius:.028});
export const crops:Partial<Record<PropId,Crop>>={
  moreton_fig:fruit('figs','#C64B54',.647,.047),lychee:fruit('lychees','#E85C51',.62,.048),
  crabapple:fruit('crab apples','#E04124',.633,.052),
  persimmon:fruit('persimmons','#F98C28'),mulberry:berry('mulberries','#662242',.69),
  marula:fruit('marula fruit','#ECBD3D',.74,.052),guava:fruit('guavas','#CAD339'),
  mango:fruit('mangoes','#FF9121',.71,.076),strangler_fig:fruit('figs','#983D46',.55,.043),
  mesquite:{name:'mesquite pods',kind:'pods',color:'#CB8532',fall:.69,radius:.048},
  tsamma:{name:'tsamma melons',kind:'melon',color:'#A7C349',fall:0,radius:.097},
  wild_strawberry:berry('wild strawberries','#DF2F21',.492),bearberry:berry('bearberries','#DC382B'),
  blackberry:berry('blackberries','#502444'),blueberry:berry('blueberries','#4F5899'),
  gooseberry:berry('gooseberries','#CCA44C'),buckthorn:berry('sea buckthorn berries','#FF942E'),
  buffaloberry:berry('buffaloberries','#D02720'),salmonberry:berry('salmonberries','#ED7532'),
  cloudberry:berry('cloudberries','#E99B30'),lingonberry:berry('lingonberries','#CB192D'),
  bilberry:berry('bilberries','#3A3766'),crowberry:berry('crowberries','#3D284B'),
  berry_bush:berry('berries','#AE1F39'),rowan:berry('rowan berries','#CC3517',.721)
};
export type CropType=Crop['kind'];
const menus=new Map<SpeciesId,ReadonlySet<CropType>>();
function menu(types:CropType[],ids:SpeciesId[]){
  const choices=new Set(types);
  for(const id of ids)menus.set(id,choices);
}
menu(['berry','windfall'],[
  'brown_bear','black_bear','spectacled_bear','sloth_bear','sun_bear','red_fox','raccoon','crab_raccoon',
  'coati','skunk','european_badger','coyote','maned_wolf','binturong','lemur','red_ruffed','mandrill',
  'gorilla','orangutan','chimpanzee','japanese_macaque','lion_tailed_macaque','siamang','spider_monkey',
  'tapir','bairds_tapir','lowland_tapir','black_howler','tufted_capuchin','cassowary','red_river_hog','brush_tailed_porcupine','peafowl','whitetail',
  'crowned_pigeon','bali_myna','tree_kangaroo','quokka',
  'red_deer','elk','fallow_deer','wild_turkey','box_turtle','dodo','sasquatch'
]);
menu(['berry'],['arctic_fox','sable','red_panda','emu','sandhill_crane','red_crowned_crane','golden_pheasant','tanuki','kiwi']);
menu(['windfall','pods'],[
  'elephant','asian_elephant','black_rhino','sumatran_rhino','javan_rhino','indian_rhino',
  'bongo','okapi','chital','gaur','nilgai','waterbuck','impala','kudu','eland'
]);
menu(['melon','pods','windfall'],[
  'warthog','patas','hamadryas_baboon','guineafowl','ostrich','crested_porcupine','cape_porcupine','gemsbok','addax',
  'scimitar_oryx','dromedary','wild_ass'
]);

export const fruitMenu=(id:SpeciesId)=>menus.get(id);
export function bearsFruit(menu:ReadonlySet<CropType>,id:PropId){
  const crop=crops[id];
  return !!crop&&menu.has(crop.kind);
}
