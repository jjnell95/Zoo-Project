import type { SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

export const WALLOW_TICKS=103;
const ease=(v:number)=>{ const t=clamp(v,0,1);return t*t*(3-2*t); };

/** Kneel front first, rock against one shoulder, then push up to stand.
 * The rhythm comes from game time so a saved animal can finish its bath. */
export function wallowAt(left:number){
  const t=clamp(WALLOW_TICKS-left,0,WALLOW_TICKS);
  const down=ease(t/17)*ease(left/17);
  const back=ease((t-5)/17)*ease((left-4)/19);
  const rub=ease((t-19)/13)*ease((left-18)/12);
  const sweep=(t-26)*Math.PI/10;
  return {front:down,back,rub,lean:rub*(.76+.224*Math.cos(sweep)),sweep,
    splash:rub>.6?Math.floor((t-20)/10):-1};
}
export type Wallow=ReturnType<typeof wallowAt>;

export const DUST_TICKS=88;
const FLANK=new Set<SpeciesId>(['forest_elephant','elephant','asian_elephant','mammoth','hippo','javan_rhino','sumatran_rhino',
  'wild_water_buffalo','giant_forest_hog','elasmotherium','white_rhino','woolly_rhino','elk','gaur','bison','camel','dromedary','wildebeest']);

/** An animal with antlers or a broad back rubs one side. Lighter
 * animals rock through the shoulder and alternate the tucked legs. */
export function dustAt(left:number,id:SpeciesId,planned=true) {
  const t=DUST_TICKS-left;
  const front=(planned?ease(t/13):1)*ease(left/15);
  const back=(planned?ease((t-5)/12):1)*ease((left-3)/13);
  const rock=(planned?ease((t-12)/12):1)*ease((left-11)/12);
  const phase=(t-19)*Math.PI/11;
  return {front,back,rock,phase,flank:FLANK.has(id),puff:rock>.67?Math.floor((t-18)/11):-1};
}
export type Dust=ReturnType<typeof dustAt>;
