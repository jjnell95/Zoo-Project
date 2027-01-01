/** Driven by the guest view's frame clock, so closing the view never
 * leaves a timer behind. Each arrival gets its own reading time. */
export function tourProgress(ids:number[],onStop?:(id:number)=>boolean|void){
  const seen=new Set<number>();
  let remaining=0,standing=-1;
  return {
    seen,
    get playing(){return remaining>0;},
    get seconds(){return Math.ceil(remaining);},
    // Count only displayed stops. A replay, a scrub through a route or a
    // canceled jump can all select a stop without showing the exhibit.
    observe(index:number){
      if(index===standing)return;
      standing=index;
      if(index<0)return false;
      seen.add(index);
      return onStop?.(ids[index])===true;
    },
    startAt(current:number,viewing:boolean){
      if(current===ids.length-1)return 0;
      return viewing?current:current+1;
    },
    hold(index:number,fact:string){
      remaining=index>=0&&index<ids.length-1?Math.max(8,2+Math.ceil(fact.trim().split(/\s+/).length/3)):0;
    },
    stop(){remaining=0;},
    advance(seconds:number){
      if(!remaining)return false;
      // A tab that just woke up must not skip a stop.
      remaining=Math.max(0,remaining-Math.max(0,Math.min(seconds,.5)));
      return remaining===0;
    }
  };
}
