// A sketch has its own coordinates, independent of paths, external
// furniture, the preview angle or where the player eventually builds.
import type { BarrierId } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { edgeInfo, hEdge, vEdge } from '../core/grid.ts';

export interface SectionPattern {w:number;h:number;fence:[number,BarrierId][]}
export interface EnclosureFrame {x:number;y:number;w:number;h:number}

/** Copy only differences from the automatic back and viewing walls.
 * Keeping both coordinate spaces out of the save format lets an ordinary
 * blueprint carry the finished enclosure through every existing tool. */
export function sectionPattern(base:Blueprint,frame:EnclosureFrame,current:Map<number,BarrierId>):SectionPattern{
  const fence:SectionPattern['fence']=[];
  for(const [edge,original] of base.fence){
    const id=current.get(edge);
    if(!id||id===original)continue;
    const {x,y,horizontal}=edgeInfo(base,edge);
    fence.push([(horizontal?hEdge:vEdge)(frame,x-frame.x,y-frame.y),id]);
  }
  return {w:frame.w,h:frame.h,fence};
}

export function applySections(print:Blueprint,frame:EnclosureFrame,pattern:SectionPattern,safe:ReadonlySet<BarrierId>){
  const overrides=new Map(pattern.fence);
  for(const f of print.fence){
    const {x,y,horizontal}=edgeInfo(print,f[0]);
    // Match a fence line to its nearest original line and a panel
    // along that line to its original midpoint when the plan is resized.
    const a=(x-frame.x)*pattern.w/frame.w,b=(y-frame.y)*pattern.h/frame.h;
    const old=horizontal?hEdge(pattern,Math.floor(a+.5*pattern.w/frame.w),Math.round(b)):
      vEdge(pattern,Math.round(a),Math.floor(b+.5*pattern.h/frame.h));
    const material=overrides.get(old);
    if(material&&safe.has(material))f[1]=material;
  }
}
