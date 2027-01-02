import type { Animal, SpeciesId } from './types.ts';
import { hash2 } from './rng.ts';

/** The swatches map to pigment treatments in view-pigment.ts. A species
 * has its own small set. Order within a set is stable in saved families. */
export const PIGMENTS=[
  'natural','ivory','melanistic','silver','coal','pale','blond','cinnamon',
  'chocolate','fawn','charcoal','darkSpots','honey','whiteBird','amber','slate','lacustrine','goldenGill','redSponge','sanke','bekko','ogon',
] as const;
export interface Colorway {
  name:string;
  pigment:typeof PIGMENTS[number];
  swatch:string;
  weight:number;
  dominant?:boolean;
}
const base=(name:string,swatch:string,weight:number):Colorway=>({name,pigment:'natural',swatch,weight});
const color=(name:string,pigment:Colorway['pigment'],swatch:string,weight:number,dominant=false):Colorway=>({name,pigment,swatch,weight,dominant});

// A simplified inheritance model for play. Weights control variety on
// adoption and are not estimates of frequencies in wild populations.
const families: Partial<Record<SpeciesId,Colorway[]>>={
  koi:[base('Kohaku','#E83717',.34),color('Sanke','sanke','#B62122',.29),color('Shiro Bekko','bekko','#363342',.19),color('Yamabuki Ogon','ogon','#FFBE31',.18)],
  axolotl:[base('Leucistic','#f4b4ac',.51),color('Wild type','lacustrine','#645849',.38,true),color('Golden','goldenGill','#efa34e',.11)],
  frogfish:[base('Ochre','#e38428',.63),color('Sponge red','redSponge','#b64639',.37)],
  red_fox:[base('Red','#d35d29',.75),color('Silver','silver','#64616a',.25)],
  gray_wolf:[base('Timber gray','#9e9082',.66),color('Black','coal','#383335',.09,true),color('Pale','pale','#eee2cf',.25)],
  jaguar:[base('Golden','#d99c48',.93),color('Black','melanistic','#2d2527',.07,true)],
  tiger:[base('Orange','#e18231',.91),color('White','ivory','#f5edd9',.09)],
  amur_tiger:[base('Golden orange','#ec9c48',.58),color('Deep amber','amber','#c76d35',.42)],
  lion:[base('Tawny','#d49c5a',.9),color('Pale cream','ivory','#f7e9ce',.1)],
  alpaca:[base('Cream','#fae9b9',.31),color('Fawn','fawn','#d89956',.25),color('Chestnut','chocolate','#895134',.24),color('Charcoal','charcoal','#483930',.2)],
  black_bear:[base('Black','#362726',.62),color('Cinnamon','cinnamon','#a8643f',.38)],
  brown_bear:[base('Brown','#784632',.56),color('Blond','blond','#d0a76d',.44)],
  giraffe:[base('Chestnut','#974421',.44),color('Dark patches','darkSpots','#572819',.29),color('Honey','honey','#cf803b',.27)],
  peafowl:[base('Blue','#1758a3',.77),color('White','whiteBird','#f8f5e9',.23)],
  eland:[base('Sandy','#c7955b',.64),color('Gray brown','slate','#817169',.36)],
};

export type ColorGenes=[number,number];
export const colorsFor=(species:SpeciesId):readonly Colorway[]=>families[species]??[];
export function colorIndex(a:Pick<Animal,'species'|'colors'>):number {
  if(!a.colors)return 0;
  const [p,q]=a.colors,palette=colorsFor(a.species);
  if(!palette[p]||!palette[q])return 0;
  if(p===q || palette[p].dominant)return p;
  if(palette[q].dominant)return q;
  // A recessive pale coat, for example, needs a copy from both parents.
  // Without a dominant trait, prefer the usual coloration when carried.
  return Math.min(p,q);
}
export const coatOfAnimal=(a: Pick<Animal,'species'|'colors'>)=>colorsFor(a.species)[colorIndex(a)];
export function pigmentIndex(species:SpeciesId,index?:number){
  return PIGMENTS.indexOf(colorsFor(species)[index??0]?.pigment??'natural');
}

/** Each parent passes on one copy. Use stable hashes so appearance
 * never changes the stream of random draws used for health or behaviour. */
type Parent=Pick<Animal,'colors'>;
export function inheritColor(a:Animal,seed:number,mother?:Parent,father?:Parent,choice?:number){
  const palette=colorsFor(a.species);
  if(!palette.length)return;
  if(choice!==undefined && palette[choice]){
    a.colors=[choice,choice];
    return;
  }
  const from=(parent:Parent|undefined,salt:number)=>{
    let r=hash2(a.id,salt,seed);
    if(parent){
      const copy=parent.colors?.[r<.5?0:1];
      return copy!==undefined && palette[copy] ? copy : 0;
    }
    for(let i=0;i<palette.length;i++){
      r-=palette[i].weight;
      if(r<=0)return i;
    }
    return 0;
  };
  a.colors=[from(mother,113),from(father,289)];
}

/** Four equally likely ways to pass on two copies. Combine cases
 * showing the same coat. These are the game's odds for a single birth. */
export function offspringColors(one:Animal,two:Animal){
  const counts=new Map<number,number>();
  if(one.species!==two.species||!colorsFor(one.species).length)return counts;
  for(const p of one.colors??[0,0])for(const q of two.colors??[0,0]){
    const id=colorIndex({species:one.species,colors:[p,q]});
    counts.set(id,(counts.get(id)??0)+25);
  }
  return counts;
}
