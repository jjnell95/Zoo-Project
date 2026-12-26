import { grow, meets, within, type Box } from './boxes.ts';

export type LabelEdge='right'|'left'|'above'|'below'|'none';
interface StopMarker {x:number;y:number;width:number;height:number}

/** First reserve every station number. Fit the names into what remains,
 * trying either side of a stop before going above or below it. A dense
 * interchange keeps just the numbered dots until the camera moves in. */
export function stopLabels(points:StopMarker[],radius:number,page:Box,panels:Box[],raised:boolean):LabelEdge[] {
  const used=panels.slice();
  for(const {x,y} of points)used.push(grow({l:x,r:x,t:y,b:y+(raised?11:0)},radius+1));
  return points.map(({x,y,width:w,height:h})=>{
    const d=radius+3;
    const choices:[LabelEdge,number,number][]=[
      ['right',x+d,y-h/2],['left',x-d-w,y-h/2],['above',x-w/2,y-d-h],
    ];
    if(!raised)choices.push(['below',x-w/2,y+d]);
    for(const [side,l,t] of choices) {
      const box={l,t,r:l+w,b:t+h};
      if(within(box,page)&&!used.some(q=>meets(box,q))){
        used.push(grow(box,4));return side;
      }
    }
    return 'none';
  });
}
