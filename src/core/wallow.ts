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
